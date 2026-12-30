import * as THREE from 'three';
import type { EntityBehavior, EntitySyncState, EntityType, StoryAct, StoryStage } from './types';
import {
  buildKaperosaModel,
  buildManananggalModel,
  buildTikbalangModel,
  type ArticulatedEntityRig,
} from './EntityModels';
import { evaluateEntityGate, type EscalationMode } from './EntityAI';

export { evaluateEntityGate, type EscalationMode };

export interface EntityUpdateContext {
  dt: number;
  elapsed: number;
  playerPos: THREE.Vector3;
  playerVisible: boolean;
  playerNoiseLevel: number; // 0 (still/crouch), 0.48 (walk), 1.0 (sprint)
  playerStaringAtKaperosa: number; // 0..1 inverted gaze pull (ONLY when <=11m, center cone & clear LOS)
  playerSanity?: number; // 0..100 for high-sanity stare retreat in STALK mode
  act: StoryAct;
  stage: StoryStage;
  crestsPlaced?: number; // 0..3
  houseBlackout: boolean;
  falseVictoryTriggered?: boolean;
  dawnBreaking: boolean;
  endingTriggered?: boolean;
  ritualStepsDone: number;
  isAuthoritative: boolean;
  playerCount?: number;
  isolatedPlayerPos?: THREE.Vector3 | null;
  dualThreatActive?: boolean;
  chapelHoldoutActive?: boolean;
  isBlocked?: (x: number, z: number, y: number) => boolean;
  onInvestigateStart: (entity: FolkloreEntity) => void;
  onChaseStart: (entity: FolkloreEntity) => void;
  onPlayerCaught: (entity: FolkloreEntity) => void;
  onTikbalangHoofStep?: (worldPos: THREE.Vector3) => void;
  onEntityFootstep?: (entity: FolkloreEntity, worldPos: THREE.Vector3) => void;
  onTikbalangSilenceCue?: (active: boolean) => void;
}

const _tmpDir = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _steerTest = new THREE.Vector3();

/**
 * Pre-allocated folklore entity AI wrapper (Elena / Kaperosa, Manananggal, Tikbalang).
 * Uses smooth velocity acceleration/deceleration, quaternion.slerp turning,
 * obstacle avoidance steering, dynamic doorway/stalking pauses, and fair 8s hit cooldowns.
 */
export class FolkloreEntity {
  public readonly id: string;
  public readonly type: EntityType;
  public readonly group: THREE.Group;
  public behavior: EntityBehavior = 'patrol';
  public active = false;
  public escalationMode: EscalationMode = 'dormant';
  private gateSpeedMult = 1;
  private gateHearMult = 1;
  private gateRetreatOnStare = false;

  private rig: ArticulatedEntityRig;
  private waypoints: THREE.Vector3[];
  private waypointIndex = 0;
  private investigateTarget: THREE.Vector3 | null = null;
  private investigateTimer = 0;
  private chaseTimer = 0;
  private pauseTimer = 0;
  private stalkTimer = 0;
  private stalkCooldown = 0;
  private catchCooldown = 0; // 8-second invulnerability/retreat window after attack hit
  private attackPoseTimer = 0;
  private velocity = new THREE.Vector3();
  private lastPos = new THREE.Vector3();
  private lastYaw = 0;
  private currentSpeed = 0;
  private currentTurnRate = 0;

  // Tikbalang signature sound-hunt scare: hoofbeats pan -> 1.5s dead silence -> lunge ahead
  private silenceLungeTimer = 0;
  private silenceLungeCooldown = 0;
  private stepAudioAcc = 0;

  constructor(id: string, type: EntityType, waypoints: THREE.Vector3[]) {
    this.id = id;
    this.type = type;
    this.waypoints = waypoints;

    if (type === 'kaperosa') {
      this.rig = buildKaperosaModel();
    } else if (type === 'tikbalang') {
      this.rig = buildTikbalangModel();
    } else {
      this.rig = buildManananggalModel();
    }

    this.group = this.rig.group;
    this.group.visible = false;

    if (waypoints.length > 0) {
      this.group.position.copy(waypoints[0]);
      this.lastPos.copy(waypoints[0]);
    }
  }

  public resetPosition(): void {
    this.behavior = 'patrol';
    this.waypointIndex = 0;
    this.investigateTarget = null;
    this.investigateTimer = 0;
    this.chaseTimer = 0;
    this.pauseTimer = 0;
    this.stalkTimer = 0;
    this.stalkCooldown = 0;
    this.catchCooldown = 0;
    this.attackPoseTimer = 0;
    this.silenceLungeTimer = 0;
    this.silenceLungeCooldown = 0;
    this.velocity.set(0, 0, 0);
    this.currentSpeed = 0;
    this.currentTurnRate = 0;
    if (this.waypoints.length > 0) {
      this.group.position.copy(this.waypoints[0]);
      this.lastPos.copy(this.waypoints[0]);
    }
    this.group.quaternion.identity();
    this.lastYaw = 0;
    this.group.visible = false;
  }

  public stun(duration = 2.5): void {
    if (!this.active) return;
    this.behavior = 'stunned';
    this.pauseTimer = Math.max(this.pauseTimer, duration);
    this.velocity.set(0, 0, 0);
    this.currentSpeed = 0;
  }

  public forceInvestigate(target: THREE.Vector3, duration = 7.0): void {
    if (!this.active || this.behavior === 'stunned' || this.behavior === 'chase') return;
    this.behavior = 'investigate';
    this.investigateTarget = target.clone();
    this.investigateTimer = Math.max(this.investigateTimer, duration);
  }

  public applySyncState(sync: EntitySyncState): void {
    this.active = sync.active;
    this.group.visible = sync.active;
    this.behavior = sync.behavior;
    this.group.position.lerp(_tmpTarget.set(sync.x, sync.y, sync.z), 0.25);
    _targetQuat.setFromAxisAngle(_yAxis, sync.yaw);
    this.group.quaternion.slerp(_targetQuat, 0.22);
  }

  public toSyncState(): EntitySyncState {
    return {
      id: this.id,
      type: this.type,
      x: this.group.position.x,
      y: this.group.position.y,
      z: this.group.position.z,
      yaw: this.group.rotation.y,
      behavior: this.behavior,
      active: this.active,
    };
  }

  private findMostDistantWaypoint(fromPos: THREE.Vector3): THREE.Vector3 {
    let bestIdx = 0;
    let bestDist = -1;
    this.waypoints.forEach((wp, i) => {
      const d = Math.hypot(wp.x - fromPos.x, wp.z - fromPos.z);
      if (d > bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    this.waypointIndex = bestIdx;
    return this.waypoints[bestIdx] ?? this.group.position;
  }

  public update(ctx: EntityUpdateContext): void {
    const gate = evaluateEntityGate({
      type: this.type,
      act: ctx.act,
      stage: ctx.stage,
      playerZ: ctx.playerPos.z,
      crestsPlaced: ctx.crestsPlaced ?? 0,
      houseBlackout: ctx.houseBlackout,
      chapelHoldoutActive: Boolean(ctx.chapelHoldoutActive),
      falseVictoryTriggered: Boolean(ctx.falseVictoryTriggered),
      dawnBreaking: ctx.dawnBreaking,
      endingTriggered: Boolean(ctx.endingTriggered),
      dualThreatActive: ctx.dualThreatActive,
    });

    this.escalationMode = gate.mode;
    this.gateSpeedMult = gate.speedMultiplier;
    this.gateHearMult = gate.hearingMultiplier;
    this.gateRetreatOnStare = gate.retreatOnHighSanityStare;
    this.active = gate.active;

    if (gate.mode === 'frozen') {
      this.velocity.set(0, 0, 0);
      this.currentSpeed = 0;
      this.group.visible = false;
      if (this.type === 'tikbalang') ctx.onTikbalangSilenceCue?.(false);
      return;
    }

    this.group.visible = this.active;
    if (!this.active) {
      if (this.type === 'tikbalang') ctx.onTikbalangSilenceCue?.(false);
      return;
    }

    if (this.catchCooldown > 0) this.catchCooldown -= ctx.dt;
    if (this.attackPoseTimer > 0) this.attackPoseTimer -= ctx.dt;
    if (this.silenceLungeCooldown > 0) this.silenceLungeCooldown -= ctx.dt;
    if (this.stalkCooldown > 0) this.stalkCooldown -= ctx.dt;

    if (ctx.isAuthoritative) {
      this.updateAI(ctx);
    }

    const moved = Math.hypot(
      this.group.position.x - this.lastPos.x,
      this.group.position.z - this.lastPos.z
    );
    const instSpeed = ctx.dt > 0.001 ? moved / ctx.dt : 0;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, instSpeed, 8, ctx.dt);
    this.lastPos.copy(this.group.position);

    const yawDelta =
      ((this.group.rotation.y - this.lastYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const instTurnRate = ctx.dt > 0.001 ? yawDelta / ctx.dt : 0;
    this.currentTurnRate = THREE.MathUtils.damp(this.currentTurnRate, instTurnRate, 7, ctx.dt);
    this.lastYaw = this.group.rotation.y;

    const playerDist = Math.hypot(
      this.group.position.x - ctx.playerPos.x,
      this.group.position.z - ctx.playerPos.z
    );

    this.rig.updateAnimation({
      dt: ctx.dt,
      elapsed: ctx.elapsed,
      speed: this.currentSpeed,
      behavior: this.behavior,
      attacking: this.attackPoseTimer > 0,
      turnRate: this.currentTurnRate,
      playerDistance: playerDist,
      onHoofStep:
        this.type === 'tikbalang' && this.silenceLungeTimer <= 0 && ctx.onTikbalangHoofStep
          ? () => ctx.onTikbalangHoofStep?.(this.group.position)
          : undefined,
    });

    if (this.type === 'kaperosa' && this.currentSpeed > 0.6 && ctx.onEntityFootstep) {
      this.stepAudioAcc += ctx.dt * (this.behavior === 'chase' ? 2.4 : 1.25);
      if (this.stepAudioAcc >= 1) {
        this.stepAudioAcc = 0;
        ctx.onEntityFootstep(this, this.group.position);
      }
    }
  }

  private updateAI(ctx: EntityUpdateContext): void {
    const playerCount = ctx.playerCount ?? 1;
    const speedScale = (playerCount >= 6 ? 1.28 : playerCount >= 3 ? 1.18 : 1.0) * this.gateSpeedMult;
    const hearScale = (playerCount >= 6 ? 1.45 : playerCount >= 3 ? 1.3 : 1.0) * this.gateHearMult;
    const hitCooldown = playerCount >= 6 ? 5.0 : playerCount >= 3 ? 6.5 : 8.0;

    // STALK mode retreat: if player stares directly at Elena with high sanity (>=55), she recedes into mist!
    if (
      this.type === 'kaperosa' &&
      this.gateRetreatOnStare &&
      ctx.playerStaringAtKaperosa > 0.35 &&
      (ctx.playerSanity ?? 100) >= 55 &&
      this.catchCooldown <= 0
    ) {
      this.catchCooldown = 6.0;
      this.behavior = 'stunned';
      this.findMostDistantWaypoint(ctx.playerPos);
      return;
    }

    // Isolation targeting: strays >22m from teammates pull monster priority!
    const targetRefPos = ctx.isolatedPlayerPos ?? ctx.playerPos;
    const distToPlayer = Math.hypot(
      this.group.position.x - ctx.playerPos.x,
      this.group.position.z - ctx.playerPos.z
    );
    const distToTarget = Math.hypot(
      this.group.position.x - targetRefPos.x,
      this.group.position.z - targetRefPos.z
    );

    const playerIndoors =
      Math.abs(ctx.playerPos.x) < 14 && ctx.playerPos.z > -14 && ctx.playerPos.z < 14;

    const sameFloor =
      this.type !== 'kaperosa' ||
      this.escalationMode === 'active_chase' ||
      this.escalationMode === 'clearing' ||
      Math.abs(this.group.position.y - (ctx.playerPos.y - 1.6)) < 2.2;

    const canEngagePlayer =
      this.type === 'kaperosa'
        ? (playerIndoors || Boolean(ctx.chapelHoldoutActive) || ctx.act === 5) && ctx.playerVisible && (sameFloor || Boolean(ctx.chapelHoldoutActive))
        : this.type === 'manananggal'
          ? !playerIndoors && ctx.playerVisible && (ctx.playerPos.z <= -13 && ctx.playerPos.z >= -32)
          : !playerIndoors && ctx.playerVisible && (ctx.playerPos.z < -31 || ctx.act === 5 || Boolean(ctx.falseVictoryTriggered));

    const ritualAggro = ctx.act >= 5 ? ctx.ritualStepsDone * 1.8 : 0;

    // Retreating after a hit (8s invulnerability/cooldown window so players get a fair escape!)
    if (this.behavior === 'stunned') {
      const retreatWp = this.waypoints[this.waypointIndex] ?? this.group.position;
      this.steerToward(retreatWp, this.type === 'manananggal' ? 5.2 : 4.2, ctx);
      const reachedRetreat =
        Math.hypot(this.group.position.x - retreatWp.x, this.group.position.z - retreatWp.z) < 2.0;
      if (this.catchCooldown <= 0 || (this.catchCooldown < 3.5 && reachedRetreat)) {
        this.behavior = 'patrol';
      }
      return;
    }

    // Tikbalang signature sound-hunt: sprinting triggers 1.5s eerie silence before lunging ahead
    if (this.type === 'tikbalang') {
      if (this.silenceLungeTimer > 0) {
        this.silenceLungeTimer -= ctx.dt;
        ctx.onTikbalangSilenceCue?.(true);
        this.velocity.multiplyScalar(0.85);
        if (this.silenceLungeTimer <= 0) {
          ctx.onTikbalangSilenceCue?.(false);
          this.group.position.set(
            THREE.MathUtils.clamp(ctx.playerPos.x + (Math.random() - 0.5) * 4, -18, 18),
            0,
            ctx.playerPos.z - 8.5
          );
          this.behavior = 'chase';
          this.chaseTimer = 6.2;
          ctx.onChaseStart(this);
        }
        return;
      } else {
        ctx.onTikbalangSilenceCue?.(false);
      }

      if (
        canEngagePlayer &&
        this.catchCooldown <= 0 &&
        ctx.playerNoiseLevel > 0.8 &&
        distToPlayer < 22 + ritualAggro &&
        distToPlayer > 9 &&
        this.behavior === 'patrol' &&
        this.silenceLungeCooldown <= 0
      ) {
        this.silenceLungeTimer = 1.5;
        this.silenceLungeCooldown = 22;
        ctx.onTikbalangSilenceCue?.(true);
        return;
      }
    }

    // Silent stalking pause: briefly lingers 15–20m away staring from the fog before retreating
    if (
      this.stalkTimer > 0 &&
      this.behavior === 'patrol' &&
      canEngagePlayer &&
      distToPlayer > 11
    ) {
      this.stalkTimer -= ctx.dt;
      this.velocity.lerp(_desiredVel.set(0, 0, 0), Math.min(1, ctx.dt * 4));
      this.faceToward(ctx.playerPos, ctx.dt, 3.0);
      if (this.stalkTimer <= 0) {
        this.findMostDistantWaypoint(ctx.playerPos);
      }
      return;
    }

    if (
      this.stalkCooldown <= 0 &&
      this.behavior === 'patrol' &&
      this.type !== 'manananggal' &&
      canEngagePlayer &&
      distToPlayer >= 14.5 &&
      distToPlayer <= 20.5 &&
      Math.random() < ctx.dt * 0.22
    ) {
      this.stalkTimer = 2.6 + Math.random() * 2.0;
      this.stalkCooldown = 28;
      return;
    }

    const isolationBoost = ctx.isolatedPlayerPos ? 4.5 : 0;
    const sightRange =
      (this.type === 'kaperosa'
        ? 9.5 + ctx.playerStaringAtKaperosa * 3.5
        : this.type === 'manananggal'
          ? 12.5
          : 7.5 + ritualAggro) + isolationBoost;

    const hearRange =
      (this.type === 'tikbalang'
        ? ctx.playerNoiseLevel > 0.75
          ? 22 + ritualAggro
          : ctx.playerNoiseLevel > 0.3
            ? 12 + ritualAggro
            : 3.0
        : ctx.playerNoiseLevel > 0.75
          ? 13.5
          : ctx.playerNoiseLevel > 0.3
            ? 6.5
            : 2.2) * hearScale + isolationBoost;

    if (this.catchCooldown <= 0 && (canEngagePlayer || (ctx.isolatedPlayerPos && distToTarget < 18))) {
      const gazePull =
        this.type === 'kaperosa' && ctx.playerStaringAtKaperosa > 0.35 && distToPlayer <= 11;
      if ((canEngagePlayer && distToPlayer < sightRange) || gazePull) {
        if (this.behavior !== 'chase') {
          this.behavior = 'chase';
          this.pauseTimer = 0;
          ctx.onChaseStart(this);
        }
        this.chaseTimer = this.type === 'tikbalang' ? 7.2 : 5.8;
        this.investigateTarget = ctx.playerPos.clone();
      } else if (distToTarget < hearRange && this.behavior !== 'chase') {
        if (this.behavior !== 'investigate') {
          this.behavior = 'investigate';
          this.pauseTimer = playerCount >= 3 ? 0.25 : 0.6;
          ctx.onInvestigateStart(this);
        }
        this.investigateTarget = targetRefPos.clone();
        this.investigateTimer = 5.4;
      }
    } else if (!canEngagePlayer && this.behavior === 'chase') {
      this.chaseTimer -= ctx.dt * 2.4;
      if (this.chaseTimer <= 0) {
        this.behavior = 'patrol';
        this.investigateTarget = null;
      }
    }

    // Dynamic unpredictable pauses at doorways/waypoints (shorter for 3-8 player squads)
    if (this.pauseTimer > 0 && this.behavior !== 'chase') {
      this.pauseTimer -= ctx.dt;
      this.velocity.lerp(_desiredVel.set(0, 0, 0), Math.min(1, ctx.dt * 5.0));
      if (this.investigateTarget && this.behavior === 'investigate') {
        this.faceToward(this.investigateTarget, ctx.dt, 2.2);
      }
      return;
    }

    let target = this.waypoints[this.waypointIndex] ?? this.group.position;
    let speed =
      (this.type === 'kaperosa' ? 1.8 : this.type === 'manananggal' ? 3.5 : 2.25) * speedScale;

    if (this.behavior === 'chase') {
      target = canEngagePlayer ? ctx.playerPos : this.investigateTarget ?? target;
      const gazeBoost = this.type === 'kaperosa' ? ctx.playerStaringAtKaperosa * 0.9 : 0;
      speed =
        ((this.type === 'kaperosa' ? 3.25 + gazeBoost : this.type === 'manananggal' ? 4.45 : 4.2) +
          (ctx.act === 3 ? ctx.ritualStepsDone * 0.16 : 0)) *
        Math.min(1.18, speedScale);
      this.chaseTimer -= ctx.dt;
      if (this.chaseTimer <= 0) this.behavior = 'patrol';
    } else if (this.behavior === 'investigate' && this.investigateTarget) {
      target = this.investigateTarget;
      speed = (this.type === 'kaperosa' ? 2.25 : this.type === 'tikbalang' ? 2.95 : 3.4) * speedScale;
      this.investigateTimer -= ctx.dt;
      if (
        this.investigateTimer <= 0 ||
        Math.hypot(this.group.position.x - target.x, this.group.position.z - target.z) < 1.5
      ) {
        this.behavior = 'patrol';
        this.investigateTarget = null;
        this.pauseTimer = (playerCount >= 6 ? 0.65 : 1.4) + Math.random() * 1.1;
      }
    } else {
      const targetFloorDist =
        this.type === 'kaperosa' ? Math.abs(this.group.position.y - target.y) : 0;
      if (
        Math.hypot(this.group.position.x - target.x, this.group.position.z - target.z) < 1.5 &&
        targetFloorDist < 0.8
      ) {
        this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
        target = this.waypoints[this.waypointIndex];
        if (Math.random() < (playerCount >= 6 ? 0.18 : 0.35)) {
          this.pauseTimer = 1.1 + Math.random() * 1.6;
        }
      }
    }

    // Smooth vertical drift for Elena switching floors between ground and upper
    if (this.type === 'kaperosa') {
      this.group.position.y = THREE.MathUtils.damp(this.group.position.y, target.y, 3.8, ctx.dt);
    }

    this.steerToward(target, speed, ctx);

    // Physical contact attack ONLY when closing to <= 1.6m!
    const catchRadius = 1.6;
    if (this.catchCooldown <= 0 && canEngagePlayer && distToPlayer <= catchRadius) {
      this.catchCooldown = hitCooldown; // 8s solo/duo, 6.5s 3-5p, 5s 6-8p!
      this.attackPoseTimer = 1.25;
      this.behavior = 'stunned';
      this.velocity.set(0, 0, 0);
      this.findMostDistantWaypoint(ctx.playerPos);
      ctx.onPlayerCaught(this);
    }
  }

  private faceToward(target: THREE.Vector3, dt: number, rate: number): void {
    const dx = target.x - this.group.position.x;
    const dz = target.z - this.group.position.z;
    if (dx * dx + dz * dz < 0.002) return;
    const desiredYaw = Math.atan2(dx, dz);
    _targetQuat.setFromAxisAngle(_yAxis, desiredYaw);
    this.group.quaternion.slerp(_targetQuat, Math.min(1, dt * rate));
  }

  private steerToward(target: THREE.Vector3, speed: number, ctx: EntityUpdateContext): void {
    _tmpDir.subVectors(target, this.group.position);
    _tmpDir.y = 0;
    const len = _tmpDir.length();
    if (len < 0.08) {
      this.velocity.lerp(_desiredVel.set(0, 0, 0), Math.min(1, ctx.dt * 6));
      return;
    }
    _tmpDir.divideScalar(len);

    // Lightweight left/right obstacle avoidance probe so entities never stall against corners
    if (ctx.isBlocked && this.type !== 'manananggal') {
      const probeDist = 1.25;
      const px = this.group.position.x + _tmpDir.x * probeDist;
      const pz = this.group.position.z + _tmpDir.z * probeDist;
      if (ctx.isBlocked(px, pz, this.group.position.y)) {
        const perpX = -_tmpDir.z;
        const perpZ = _tmpDir.x;
        const leftOpen = !ctx.isBlocked(
          this.group.position.x + perpX * probeDist,
          this.group.position.z + perpZ * probeDist,
          this.group.position.y
        );
        const rightOpen = !ctx.isBlocked(
          this.group.position.x - perpX * probeDist,
          this.group.position.z - perpZ * probeDist,
          this.group.position.y
        );
        if (leftOpen) {
          _steerTest.set(_tmpDir.x * 0.35 + perpX * 0.9, 0, _tmpDir.z * 0.35 + perpZ * 0.9).normalize();
          _tmpDir.copy(_steerTest);
        } else if (rightOpen) {
          _steerTest.set(_tmpDir.x * 0.35 - perpX * 0.9, 0, _tmpDir.z * 0.35 - perpZ * 0.9).normalize();
          _tmpDir.copy(_steerTest);
        }
      }
    }

    // Smooth acceleration / deceleration velocity interpolation
    _desiredVel.copy(_tmpDir).multiplyScalar(speed);
    this.velocity.lerp(_desiredVel, Math.min(1, ctx.dt * (this.behavior === 'chase' ? 6.5 : 4.0)));

    const nx = this.group.position.x + this.velocity.x * ctx.dt;
    const nz = this.group.position.z + this.velocity.z * ctx.dt;

    if (this.type === 'manananggal' && Math.abs(nx) < 13.5 && nz > -14.5 && nz < 14.5) {
      this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
    } else if (ctx.isBlocked && this.type !== 'manananggal') {
      if (!ctx.isBlocked(nx, this.group.position.z, this.group.position.y)) {
        this.group.position.x = nx;
      } else {
        this.velocity.x *= -0.25;
      }
      if (!ctx.isBlocked(this.group.position.x, nz, this.group.position.y)) {
        this.group.position.z = nz;
      } else {
        this.velocity.z *= -0.25;
      }
    } else {
      this.group.position.x = nx;
      this.group.position.z = nz;
    }

    // Smooth quaternion.slerp turning toward actual movement direction
    const vLenSq = this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z;
    if (vLenSq > 0.04) {
      const desiredYaw = Math.atan2(this.velocity.x, this.velocity.z);
      _targetQuat.setFromAxisAngle(_yAxis, desiredYaw);
      this.group.quaternion.slerp(_targetQuat, Math.min(1, ctx.dt * (this.behavior === 'chase' ? 7.5 : 4.8)));
    }
  }
}
