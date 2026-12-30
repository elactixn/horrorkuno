import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CoopHoldStation,
  DiaryEntry,
  EntitySyncState,
  EntityType,
  HudSnapshot,
  NpcId,
  PingMarker,
  RemotePlayerState,
  ScreenMarker,
  StorySubtitleEvent,
  WorldActionPayload,
  WorldProgressState,
} from './types';
import { getEntityWhisperSubtitle, getStoryBeatSubtitle, NPC_DEFINITIONS, STORY_NOTES } from './DialogueData';
import { buildRobloxFilipinoAvatar, type RobloxAvatarRig } from './PlayerAvatar';
import { AudioEngine } from './AudioEngine';
import { createProceduralTextures, disposeTextures, type GameTextureSet } from './ProceduralTextures';
import { FolkloreEntity } from './Entities';
import { createSeededRng } from './StoryState';

type FloorLevel = 'exterior' | 'ground' | 'upper' | 'basement';

interface ColliderBox {
  id: string;
  floor: FloorLevel;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled: boolean;
}

interface InteractableNode {
  id: string;
  kind:
    | 'watch'
    | 'sari_shutter'
    | 'bolt_cutters'
    | 'archway_gate'
    | 'outpost_key'
    | 'matchbox'
    | 'chapel_candle'
    | 'well_winch'
    | 'fuel_can'
    | 'crank_fuse'
    | 'generator'
    | 'brass_crest'
    | 'stair_gate'
    | 'study_plaque'
    | 'trapdoor'
    | 'amulet'
    | 'diary'
    | 'altar'
    | 'ritual_scroll'
    | 'back_gate_switch'
    | 'incense'
    | 'aparador'
    | 'sampaguita'
    | 'shawl'
    | 'balete_altar'
    | 'elena_grave'
    | 'dawn_gate'
    | 'sacrifice_lever'
    | 'backroad_gate'
    | 'fuel_valve'
    | 'pressure_plate'
    | 'basement_grate'
    | 'extra_part'
    | 'decoy_relic'
    | 'battery'
    | 'gasera'
    | 'polaroid'
    | 'elena_locket'
    | 'npc';
  floor: FloorLevel;
  label: string;
  subtext: string;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Object3D;
  isFake?: boolean;
  npcId?: NpcId;
  diaryEntry?: DiaryEntry;
  hidePos?: THREE.Vector3;
  exitPos?: THREE.Vector3;
  hideYaw?: number;
  consumed?: boolean;
  hiddenUntilUnlocked?: boolean;
}

interface RemoteAvatar {
  rig: RobloxAvatarRig;
  presetIndex: number;
  group: THREE.Group;
  state: RemotePlayerState;
  targetPos: THREE.Vector3;
}

interface PooledPing {
  active: boolean;
  ping: PingMarker | null;
  mesh: THREE.Mesh;
}

export interface SceneManagerCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPickupDelta: (id: string, action: WorldActionPayload) => void;
  onWorldAction: (action: WorldActionPayload) => void;
  onLocalPlayerTransform: (state: Omit<RemotePlayerState, 'id' | 'name' | 'color' | 'avatarPreset' | 'lastUpdated'>) => void;
  onEntitiesAuthoritativeSync: (entities: EntitySyncState[]) => void;
  onPingCreated: (x: number, y: number, z: number, label: string) => void;
  onStorySubtitle: (event: StorySubtitleEvent) => void;
  onEntityWhisper: (event: StorySubtitleEvent) => void;
  onLocalDowned: () => void;
  onReviveTeammate: (targetPlayerId: string) => void;
  onFogTimerTick: (secondsLeft: number) => void;
  onCoopHoldChanged?: (station: CoopHoldStation | null) => void;
  onIsolationChanged?: (isolatedPlayerIds: string[]) => void;
  onSpiritPingCreated?: (x: number, y: number, z: number) => void;
  onMimicCallTriggered?: (x: number, y: number, z: number, line: string) => void;
  onStatDelta?: (delta: { revives?: number; cluesFound?: number; sanitySample?: number; timesDowned?: number }) => void;
  onChapelComplete?: () => void;
  onSanityCollapsed: () => void;
  onPauseRequested: () => void;
}

// Reusable zero-GC math scratchpad
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _toEntity = new THREE.Vector3();
const _toProp = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();
const _dummyEuler = new THREE.Euler();
const _flashDir = new THREE.Vector3(0, 0, -1);
const _flashQuat = new THREE.Quaternion();
const _entityLookTarget = new THREE.Vector3();
const _nightFogColor = new THREE.Color(0x0e1420);
const _houseFogColor = new THREE.Color(0x1a140e);
const _blackoutFogColor = new THREE.Color(0x200b0f);
const _dawnFogColor = new THREE.Color(0x3a2a1d);
const _targetFogColor = new THREE.Color(0x0e1420);
const _nightHemiSky = new THREE.Color(0x1b263b);
const _dawnHemiSky = new THREE.Color(0xd99b52);
const _nightMoon = new THREE.Color(0x6b88b0);
const _dawnSun = new THREE.Color(0xf5b362);
const _isolatedPosTmp = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Helper to attach a zero-light additive glow halo mesh to pickups instead of PointLight.
 * Eliminates shader recompilation freezes completely when hiding picked-up items!
 */
function makeGlowHalo(color: number, size = 0.42): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.RingGeometry(size * 0.4, size, 16), mat);
  m.rotation.x = -Math.PI / 2;
  return m;
}

/**
 * Snap an object's bounding-box bottom flush onto a target surface Y coordinate.
 */
function groundToSurface(obj: THREE.Object3D, surfaceY: number): void {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (!box.isEmpty() && Number.isFinite(box.min.y)) {
    obj.position.y += surfaceY - box.min.y;
    obj.updateMatrixWorld(true);
  }
}

export class SceneManager {
  private container: HTMLElement;
  private audio: AudioEngine;
  private callbacks: SceneManagerCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: GameTextureSet;

  // Fixed, permanent scene lighting rig (<= 10 PointLights, NEVER added/removed/hidden at runtime!)
  private hemiLight!: THREE.HemisphereLight;
  private moonLight!: THREE.DirectionalLight;
  private waitingShedLight!: THREE.PointLight;
  private plazaLight!: THREE.PointLight;
  private outpostLight!: THREE.PointLight;
  private chapelLight!: THREE.PointLight;
  private capizLight!: THREE.PointLight;
  private salaLight!: THREE.PointLight;
  private upperLight!: THREE.PointLight;
  private basementLight!: THREE.PointLight;
  private brazierLight!: THREE.PointLight;
  private dawnLight!: THREE.PointLight;
  private dawnBlend = 0;

  // Player state (strictly decoupled from React state!)
  private playing = false;
  private paused = false;
  private isAuthoritative = true;
  private localPlayerName = 'Survivor';
  private playerPos = new THREE.Vector3(0, 1.68, 52.5);
  private currentFloor: FloorLevel = 'exterior';
  private yaw = 0;
  private pitch = 0;
  private stamina = 100;
  private sanity = 100;
  private flashlightOn = true;
  private isCrouching = false;
  private isHiding = false;
  private currentAparador: InteractableNode | null = null;
  private grabsRemaining = 3;
  private downed = false;
  private mouseSensitivity = 0.0022;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Modals & Hold-to-Interact
  private activeDiary: DiaryEntry | null = null;
  private activeNpcId: NpcId | null = null;
  private studyLockOpen = false;
  private trapdoorLockOpen = false;
  private brazierChoiceOpen = false;
  private holdProgress = 0;
  private holdLabel: string | null = null;
  private holdTargetId: string | null = null;
  private crankTickAcc = 0;

  // Aparador Spacebar Heartbeat Minigame
  private heartbeatGameActive = false;
  private heartbeatCursor = 0;
  private heartbeatDir = 1;
  private heartbeatFeedback: 'ok' | 'miss' | null = null;
  private heartbeatFeedbackTimer = 0;

  // Camera FX & Zoom / Flashlight Lag
  private headBobPhase = 0;
  private footstepAcc = 0;
  private cameraShake = 0;
  private cameraRoll = 0;
  private currentFov = 72;
  private isZooming = false;
  private jumpscareTimer = 0;
  private jumpscareEntity: EntityType | null = null;
  private jumpscareFocusPos = new THREE.Vector3();
  private crimsonFlash = 0;
  private flashlightNoisePulse = 0;
  private deadSilenceActive = false;

  // Weighted random scare cooldown scheduler (1 every 45–90s)
  private nextScareTimer = 50;
  private shadowDashMesh!: THREE.Group;
  private shadowDashTimer = 0;
  private shadowDashStart = new THREE.Vector3();
  private shadowDashEnd = new THREE.Vector3();
  private fakeFootstepsLeft = 0;
  private fakeFootstepAcc = 0;
  private fakeFootstepStartYaw = 0;

  // Line-of-sight raycaster (zero-allocation reusable)
  private losRaycaster = new THREE.Raycaster();
  private losOccluders: THREE.Object3D[] = [];
  private bambooInstMesh: THREE.InstancedMesh | null = null;
  private grassInstMesh: THREE.InstancedMesh | null = null;
  private hangingRibbons: THREE.Mesh[] = [];
  private laundryLines: THREE.Mesh[] = [];
  private mistSheets: THREE.Mesh[] = [];

  // Anti-speedrun co-op scaling state
  private localPlayerId = 'solo-local';
  private localHoldStation: CoopHoldStation | null = null;
  private coopHolds: Map<string, CoopHoldStation> = new Map();
  private generatorHoldProgress = 0;
  private brazierHoldProgress = 0;
  private chapelHoldoutBellAcc = 0;
  private chapelBellTolls = 0;
  private wellAnimTimer = 0;
  private lastIsolationCheck = 0;
  private isIsolated = false;
  private sealMeshes: Record<string, THREE.Mesh> = {};
  private brazierCircleMesh: THREE.Mesh | null = null;

  // v3.0 Next-Gen Horror Expansion state
  private batteryLevel = 100;
  private batteriesHeld = 1;
  private hasGasera = false;
  private gaseraOn = false;
  private hasPolaroid = false;
  private polaroidFilm = 3;
  private polaroidFlashAlpha = 0;
  private oracionClueMeshes: THREE.Mesh[] = [];
  private oracionRevealTimer = 0;
  private radioActive = false;
  private radioBattery = 100;
  private isSpirit = false;
  private spiritCooldown = 0;
  private downedTimeLeft = 45;
  private isPossessed = false;
  private possessionTimer = 0;
  private weatherIntensity = 0.25;
  private lightningTimer = 18;
  private lightningFlash = 0;
  private creakAlertTimer = 0;
  private creakCooldown = 0;
  private floorHazards: { x: number; z: number; floor: FloorLevel; r: number; isGlass: boolean }[] = [];
  private directorCalmTimer = 0;
  private directorCooldown = 35;
  private mimicCallTimer = 68;
  private lastStatSampleAt = 0;
  private spiritBeaconMeshes: { mesh: THREE.Mesh; timer: number }[] = [];

  // Player flashlight
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private flashlightCone: THREE.Mesh;

  // World dynamic meshes & animation refs
  private keysPressed: Record<string, boolean> = {};
  private colliders: ColliderBox[] = [];
  private interactables: InteractableNode[] = [];
  private tallGrassZones: { x: number; z: number; r: number }[] = [];

  private sariShutterMesh!: THREE.Mesh;
  private archwayChainMesh!: THREE.Object3D;
  private outpostDoorPivot!: THREE.Group;
  private outpostDoorScareDone = false;
  private chapelCandleFlames: THREE.Mesh[] = [];
  private chapelKeyNode!: InteractableNode;
  private wellBucketMesh!: THREE.Mesh;
  private fuelCanNode!: InteractableNode;
  private locketNode!: InteractableNode;
  private npcRigs: { id: NpcId; node: InteractableNode; rig: RobloxAvatarRig }[] = [];
  private frontDoorLeft!: THREE.Group;
  private frontDoorRight!: THREE.Group;
  private stairGateMesh!: THREE.Mesh;
  private trapdoorMesh!: THREE.Mesh;
  private rearDoorLeft!: THREE.Group;
  private rearDoorRight!: THREE.Group;
  private backGateLeft!: THREE.Group;
  private backGateRight!: THREE.Group;
  private upstairsElenaSilhouette!: THREE.Group;
  private rockingChairGroup!: THREE.Group;
  private rockingChairTriggered = false;
  private rockingChairAmp = 0;
  private mothPoints!: THREE.Points;
  private rainLines!: THREE.LineSegments;
  private sporePoints!: THREE.Points;
  private radioPos = new THREE.Vector3(-6.2, 0.8, 49.7);

  // Entities & Pre-Allocated Ping Pool (zero scene.add/remove during play!)
  private entities: FolkloreEntity[] = [];
  private remoteAvatars: Map<string, RemoteAvatar> = new Map();
  private pingPool: PooledPing[] = [];
  private pingPoolIdx = 0;
  private progress: WorldProgressState | null = null;

  // Loop & throttling
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private lastHudEmit = 0;
  private lastTransformEmit = 0;
  private lastEntitySync = 0;
  private lastFogTick = 0;

  // Bound handlers
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(container: HTMLElement, audio: AudioEngine, callbacks: SceneManagerCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = _nightFogColor.clone();
    this.scene.fog = new THREE.FogExp2(0x0e1420, 0.036);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.14;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      72,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      150
    );

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Player flashlight (primary dynamic revealing light for matte dark horror monsters)
    this.flashlight = new THREE.SpotLight(0xfff0d4, 11.5, 30, Math.PI / 5.0, 0.52, 1.42);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    const coneGeo = new THREE.ConeGeometry(2.1, 9.5, 16, 1, true);
    coneGeo.translate(0, -4.75, 0);
    coneGeo.rotateX(Math.PI / 2);
    this.flashlightCone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe6bd,
        transparent: true,
        opacity: 0.025,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.scene.add(this.flashlightCone);

    this.setupPermanentLighting();
    this.buildWorld();
    this.buildPingPool();
    this.buildAtmosphereParticles();
    this.setupEntities();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onPointerLockChangeBound = () => this.handlePointerLockChange();
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e: MouseEvent) => {
      if (e.button === 0) this.isDraggingLook = false;
      if (e.button === 2) this.isZooming = false;
    };
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('mouseup', this.onMouseUpBound);

    this.lastTime = performance.now();
    this.tick();
  }

  private setupPermanentLighting(): void {
    // Moonlight sky #1b263b / ground #0a0c10 keeps shadows deep navy-charcoal (never crushed black!)
    this.hemiLight = new THREE.HemisphereLight(0x1b263b, 0x0a0c10, 0.56);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0x6b88b0, 0.68);
    this.moonLight.position.set(18, 36, 28);
    if (!this.isSoftwareGl) {
      this.moonLight.castShadow = true;
      this.moonLight.shadow.mapSize.set(1024, 1024);
      this.moonLight.shadow.camera.left = -55;
      this.moonLight.shadow.camera.right = 55;
      this.moonLight.shadow.camera.top = 55;
      this.moonLight.shadow.camera.bottom = -55;
      this.moonLight.shadow.camera.far = 120;
      this.moonLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.moonLight);

    // Exactly 10 PERMANENT static PointLights covering all 6 zones.
    // NEVER add, remove, or toggle .visible — ONLY modulate .intensity!
    const mk = (color: number, intensity: number, dist: number, x: number, y: number, z: number) => {
      const l = new THREE.PointLight(color, intensity, dist, 1.75);
      l.position.set(x, y, z);
      this.scene.add(l);
      return l;
    };

    this.waitingShedLight = mk(0xffa24d, 5.2, 22, -2.85, 4.55, 48.0);
    this.plazaLight = mk(0xff9c47, 1.4, 24, 0, 4.6, 29.0);
    this.outpostLight = mk(0xff9c47, 2.6, 12, 12.2, 2.6, 33.5);
    this.chapelLight = mk(0xff8c24, 2.5, 13, -14.8, 2.1, 29.0);
    this.capizLight = mk(0x9e1c1c, 3.6, 18, 4.8, 5.4, 16.0);
    this.salaLight = mk(0xffa644, 2.6, 17, 0, 3.6, 5.0);
    this.upperLight = mk(0xd97706, 2.3, 18, 0, 7.6, -2.5);
    this.basementLight = mk(0x9e1c1c, 2.8, 14, 0, 0.2, -10.8);
    this.brazierLight = mk(0xff9c47, 3.8, 16, 0, 1.8, -64.5);
    this.dawnLight = mk(0xd99b52, 2.4, 18, 0, 3.5, -83.5);
  }

  private buildPingPool(): void {
    const geo = new THREE.OctahedronGeometry(0.24, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.scene.add(m);
      this.pingPool.push({ active: false, ping: null, mesh: m });
    }
  }

  private addCollider(
    id: string,
    floor: FloorLevel,
    x: number,
    z: number,
    w: number,
    d: number,
    enabled = true
  ): ColliderBox {
    const box: ColliderBox = {
      id,
      floor,
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      enabled,
    };
    this.colliders.push(box);
    return box;
  }

  private buildWorld(): void {
    // Dark brooding Philippine night sky dome (#070a12 zenith -> #111827 horizon) + subtle stars
    const skyGeo = new THREE.SphereGeometry(132, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x070a12) },
        horizonColor: { value: new THREE.Color(0x111827) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.4, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.72));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);

    // Subtle dialed-back distant stars (no bright snowy dots!)
    const starCount = 140;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 122;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPos[i * 3 + 1] = Math.cos(phi) * r;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.34, transparent: true, opacity: 0.32, fog: false, depthWrite: false })
    );
    this.scene.add(stars);

    // Extended provincial ground plane with damp soil & subtle bump relief
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({
        map: this.textures.barrioMud,
        bumpMap: this.textures.adobeStoneBump,
        bumpScale: 0.04,
        roughness: 0.9,
        metalness: 0.05,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Rain-soaked wet asphalt road with puddle roughness map catching streetlight glares
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 44),
      new THREE.MeshStandardMaterial({
        map: this.textures.wetAsphalt,
        roughnessMap: this.textures.wetAsphaltRough,
        roughness: 0.92,
        metalness: 0.14,
      })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.025, 36);
    road.receiveShadow = true;
    this.scene.add(road);

    this.buildZone1BridgeAndShed();
    this.buildZone2DeadPlaza();
    this.buildZone3And4And5BahayNaBato();
    this.buildZone6CourtyardMazeAndBalete();
    this.buildBarrioEnvironmentDetails();
    this.buildVolumetricLightShaftsAndMist();
    this.buildCollectiblesAndNotes();
    this.buildCoopGatesAndScaledItems();
    this.buildInteractiveNpcs();
  }

  /**
   * Zero-PointLight volumetric additive light shafts + drifting low ground mist sheets.
   */
  private buildVolumetricLightShaftsAndMist(): void {
    // Crisp unshadowed SpotLight on the road side of the Waiting Shed streetlamp for ground pool
    const shedSpot = new THREE.SpotLight(0xffa955, 16, 18, Math.PI / 4.2, 0.78, 1.35);
    shedSpot.position.set(-2.75, 4.9, 48.0);
    shedSpot.target.position.set(-2.1, 0, 48.0);
    shedSpot.castShadow = false;
    this.scene.add(shedSpot, shedSpot.target);

    // Soft radial/vertical fading ShaderMaterial halo (zero hard cone edges, alpha -> 0 at sides & bottom!)
    const addShaft = (
      color: number,
      x: number,
      y: number,
      z: number,
      radius: number,
      height: number,
      opacity: number,
      rotX = 0,
      rotZ = 0
    ) => {
      const geo = new THREE.ConeGeometry(radius, height, 24, 1, true);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacity },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            float vFade = smoothstep(0.0, 0.62, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
            float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.2);
            float alpha = vFade * fresnel * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });
      const cone = new THREE.Mesh(geo, mat);
      cone.position.set(x, y, z);
      cone.rotation.set(rotX, 0, rotZ);
      this.scene.add(cone);
    };

    // Streetlamp soft amber halos (Waiting Shed halo sits cleanly over the road, outside roof overhang!)
    addShaft(0xffa955, -2.75, 2.45, 48.0, 2.6, 4.9, 0.14);
    addShaft(0xffa44c, 0, 2.3, 29.0, 3.0, 4.6, 0.11);
    addShaft(0xffa44c, 12.2, 1.4, 33.5, 1.8, 2.8, 0.11);
    // Old Chapel stained-glass crimson light shaft
    addShaft(0xb91c1c, -14.8, 1.9, 29.0, 2.4, 3.8, 0.13, 0, 0.25);
    // Bahay na Bato 2nd floor red capiz window shafts angled outward
    [-6.5, -2.5, 2.5, 6.5].forEach((wx) => {
      addShaft(0x9e1c1c, wx, 4.3, 15.2, 1.35, 3.6, 0.11, 0.65, 0);
    });
    // Giant Balete clearing golden brazier halo
    addShaft(0xffa838, 0, 3.0, -64.5, 3.4, 6.0, 0.08, Math.PI, 0);

    // Drifting ground mist sheets hugging the road, plaza, courtyard & bamboo grove
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 128;
    const mCtx = mistCanvas.getContext('2d')!;
    const grad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(130, 152, 182, 0.24)');
    grad.addColorStop(0.55, 'rgba(92, 114, 146, 0.09)');
    grad.addColorStop(1, 'rgba(20, 28, 42, 0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 128, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);

    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistPositions: [number, number, number, number][] = [
      [0, 0.32, 46, 18],
      [-2, 0.36, 33, 22],
      [3, 0.35, 22, 20],
      [-4, 0.4, -20, 24],
      [4, 0.38, -26, 22],
      [0, 0.44, -44, 24],
      [-5, 0.42, -55, 22],
      [0, 0.48, -68, 28],
    ];
    mistPositions.forEach(([mx, my, mz, size]) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mistMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(mx, my, mz);
      this.mistSheets.push(sheet);
      this.scene.add(sheet);
    });
  }

  /**
   * Anti-speedrun co-op gates & scaled items (pre-allocated once at startup, zero runtime alloc!).
   */
  private buildCoopGatesAndScaledItems(): void {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a038,
      emissive: 0x6b4510,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.85,
    });
    const valveRedMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x450a0a,
      emissiveIntensity: 0.35,
      roughness: 0.48,
      metalness: 0.65,
    });
    const decoyMat = new THREE.MeshStandardMaterial({
      color: 0x5c463c,
      emissive: 0x3b1212,
      emissiveIntensity: 0.38,
      roughness: 0.85,
      metalness: 0.25,
    });

    // 1. Generator Fuel Valve station (paired with Generator Crank at 6.8, 19.5)
    const valveGroup = new THREE.Group();
    valveGroup.position.set(9.1, 0, 19.5);
    const vPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.35, 8), new THREE.MeshStandardMaterial({ color: 0x3b3b3b, roughness: 0.6, metalness: 0.8 }));
    vPipe.position.y = 0.68;
    const vWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 16), valveRedMat);
    vWheel.position.set(0, 1.25, 0.18);
    valveGroup.add(vPipe, vWheel, makeGlowHalo(0xd97706, 0.65));
    this.scene.add(valveGroup);
    this.interactables.push({
      id: 'fuel_valve',
      kind: 'fuel_valve',
      floor: 'exterior',
      label: 'Hold [E] on Fuel Valve',
      subtext: 'Hold simultaneously while a teammate cranks the Generator!',
      position: new THREE.Vector3(9.1, 0.9, 19.5),
      radius: 2.3,
      mesh: valveGroup,
    });

    // 2. Three Ancestral Brass Floor Seals (Dining, Sala, East Hall — simultaneous press!)
    const sealConfigs: { id: 'plate_dining' | 'plate_sala' | 'plate_upper'; label: string; pos: [number, number, number] }[] = [
      { id: 'plate_dining', label: 'Hold [E] Dining Brass Seal', pos: [-8.5, 0.06, 6.2] },
      { id: 'plate_sala', label: 'Hold [E] Sala Brass Seal', pos: [0, 0.06, 7.6] },
      { id: 'plate_upper', label: 'Hold [E] East Hall Brass Seal', pos: [8.6, 0.06, 6.2] },
    ];
    sealConfigs.forEach((sc) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xc2922f,
        emissive: 0x5c3a0a,
        emissiveIntensity: 0.42,
        roughness: 0.4,
        metalness: 0.8,
      });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.08, 16), mat);
      plate.position.set(...sc.pos);
      this.scene.add(plate);
      this.sealMeshes[sc.id] = plate;
      this.interactables.push({
        id: sc.id,
        kind: 'pressure_plate',
        floor: 'ground',
        label: sc.label,
        subtext: 'Activate simultaneously with teammates to break the staircase seals',
        position: new THREE.Vector3(...sc.pos),
        radius: 2.0,
        mesh: plate,
      });
    });

    // 3. Basement Iron Grate Crank (18s mechanical holdout before the Oracion Altar!)
    const grateCrank = new THREE.Group();
    grateCrank.position.set(-1.4, 0, -8.2);
    const gPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.1, 0.32), new THREE.MeshStandardMaterial({ color: 0x2c2824, roughness: 0.7, metalness: 0.75 }));
    gPost.position.y = 0.55;
    const gWheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 14), brassMat);
    gWheel.position.set(0, 0.98, 0.22);
    grateCrank.add(gPost, gWheel, makeGlowHalo(0xd97706, 0.52));
    this.scene.add(grateCrank);
    this.interactables.push({
      id: 'basement_grate',
      kind: 'basement_grate',
      floor: 'ground',
      label: 'Hold [E] to Crank Iron Grate',
      subtext: 'Slowly lifts the rusted cellar grate to the Oracion Altar',
      position: new THREE.Vector3(-1.4, 0.9, -8.2),
      radius: 2.4,
      mesh: grateCrank,
    });

    // 4. Scaled Relay Fuse Parts (active when playerCount >= 4!)
    const extraParts: { id: string; pos: [number, number, number]; loc: string }[] = [
      { id: 'part_1', pos: [11.5, 0.7, 25.0], loc: 'East Plaza fence alcove' },
      { id: 'part_2', pos: [-9.2, 0.7, 23.0], loc: 'Behind Old Chapel pews' },
      { id: 'part_3', pos: [4.2, 0.7, 36.2], loc: 'Barangay signpost crates' },
      { id: 'part_4', pos: [-11.5, 0.7, 39.2], loc: 'West bamboo border shrine' },
    ];
    extraParts.forEach((ep) => {
      const g = new THREE.Group();
      g.position.set(...ep.pos);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.32), brassMat), makeGlowHalo(0xf59e0b, 0.42));
      g.visible = false;
      this.scene.add(g);
      this.interactables.push({
        id: ep.id,
        kind: 'extra_part',
        floor: 'exterior',
        label: 'Take Relay Fuse Part',
        subtext: ep.loc,
        position: new THREE.Vector3(...ep.pos),
        radius: 2.4,
        mesh: g,
        hiddenUntilUnlocked: true,
      });
    });

    // 5. Extra Blessed Incense Sticks for 4–8 player expanded Bamboo Maze objective
    const extraIncense: { id: string; pos: [number, number, number]; loc: string }[] = [
      { id: 'incense_4', pos: [-10.5, 0.65, -52.5], loc: 'Deep West bamboo dead-end' },
      { id: 'incense_5', pos: [10.5, 0.65, -40.5], loc: 'Deep East bamboo thicket' },
    ];
    extraIncense.forEach((ei) => {
      const g = new THREE.Group();
      g.position.set(...ei.pos);
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.48, 8),
        new THREE.MeshStandardMaterial({ color: 0xb03030, emissive: 0xd97706, emissiveIntensity: 0.5 })
      );
      stick.rotation.z = 0.25;
      g.add(stick, makeGlowHalo(0xd97706, 0.38));
      g.visible = false;
      this.scene.add(g);
      this.interactables.push({
        id: ei.id,
        kind: 'incense',
        floor: 'exterior',
        label: 'Take Blessed Incense Stick',
        subtext: ei.loc,
        position: new THREE.Vector3(...ei.pos),
        radius: 2.4,
        mesh: g,
        hiddenUntilUnlocked: true,
      });
    });

    // 6. Decoy / False Lead Relics (warn squads to cross-check notes!)
    const decoys: { id: string; floor: FloorLevel; pos: [number, number, number]; label: string }[] = [
      { id: 'decoy_fuse', floor: 'exterior', pos: [8.8, 0.72, 28.5], label: 'Corroded Fuse Box (Inspect)' },
      { id: 'decoy_incense', floor: 'exterior', pos: [3.2, 0.65, -45.5], label: 'Blackened Bark Stick (Inspect)' },
    ];
    decoys.forEach((d) => {
      const g = new THREE.Group();
      g.position.set(...d.pos);
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), decoyMat), makeGlowHalo(0x7f1d1d, 0.38));
      this.scene.add(g);
      this.interactables.push({
        id: d.id,
        kind: 'decoy_relic',
        floor: d.floor,
        label: d.label,
        subtext: 'Something feels wrong about this piece...',
        position: new THREE.Vector3(...d.pos),
        radius: 2.2,
        mesh: g,
      });
    });

    // 7. Balete Ritual Circle Ring (30s co-op simultaneous holdout!)
    const ringGeo = new THREE.RingGeometry(3.8, 4.35, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd97706,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const circle = new THREE.Mesh(ringGeo, ringMat);
    circle.rotation.x = -Math.PI / 2;
    circle.position.set(0, 0.06, -64.5);
    this.brazierCircleMesh = circle;
    this.scene.add(circle);

    // 8. v3.0 Spare D-Cell Batteries, Brass Gasera Lamp, 1984 Polaroid Camera
    const batMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.55 });
    const batCapMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.85 });
    const batterySpots: { id: string; floor: FloorLevel; pos: [number, number, number]; surfaceY?: number }[] = [
      { id: 'bat_shed', floor: 'exterior', pos: [-6.72, 0.52, 48.65], surfaceY: 0.52 },
      { id: 'bat_outpost', floor: 'exterior', pos: [12.9, 0.88, 34.4], surfaceY: 0.88 },
      { id: 'bat_chapel', floor: 'exterior', pos: [-11.8, 0.55, 31.3], surfaceY: 0.55 },
      { id: 'bat_sala', floor: 'ground', pos: [-7.2, 0.94, 5.2] },
      { id: 'bat_study', floor: 'upper', pos: [-8.6, 5.1, -6.8] },
      { id: 'bat_maze', floor: 'exterior', pos: [-5.8, 0.04, -42.0], surfaceY: 0.02 },
    ];
    batterySpots.forEach((b) => {
      const g = new THREE.Group();
      g.position.set(...b.pos);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10), batMat);
      cyl.rotation.z = Math.PI / 2;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8), batCapMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = 0.09;
      g.add(cyl, cap, makeGlowHalo(0xf59e0b, 0.24));
      if (b.surfaceY !== undefined) groundToSurface(g, b.surfaceY);
      this.scene.add(g);
      this.interactables.push({
        id: b.id,
        kind: 'battery',
        floor: b.floor,
        label: 'D-Cell Battery',
        subtext: 'Press [R] to reload flashlight',
        position: new THREE.Vector3(...b.pos),
        radius: 2.2,
        mesh: g,
      });
    });

    // Brass Gasera (Kerosene Lamp) on Waiting Shed / Plaza table
    const gaseraGroup = new THREE.Group();
    gaseraGroup.position.set(11.4, 0.94, 32.8);
    const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0xb0843c, roughness: 0.4, metalness: 0.78 }));
    const gGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.18, 10), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.65 }));
    gGlass.position.y = 0.17;
    gaseraGroup.add(gBase, gGlass, makeGlowHalo(0xff9933, 0.42));
    this.scene.add(gaseraGroup);
    this.interactables.push({
      id: 'pickup_gasera',
      kind: 'gasera',
      floor: 'exterior',
      label: 'Brass Gasera (Kerosene Lamp)',
      subtext: 'Press [G] to toggle wide warm glow — attracts monsters',
      position: new THREE.Vector3(11.4, 0.94, 32.8),
      radius: 2.4,
      mesh: gaseraGroup,
    });

    // 1984 Polaroid Camera in Bahay na Bato Upper Study
    const polGroup = new THREE.Group();
    polGroup.position.set(-7.6, 5.1, -6.2);
    const polBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e1d1c, roughness: 0.55, metalness: 0.35 }));
    const polLens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.15, metalness: 0.9 }));
    polLens.rotation.x = Math.PI / 2;
    polLens.position.z = 0.12;
    polGroup.add(polBody, polLens, makeGlowHalo(0xe2e8f0, 0.32));
    this.scene.add(polGroup);
    this.interactables.push({
      id: 'pickup_polaroid',
      kind: 'polaroid',
      floor: 'upper',
      label: '1984 Polaroid Camera (3 Film)',
      subtext: 'Press [P] to flash — stuns Elena 2.5s & reveals hidden chalk',
      position: new THREE.Vector3(-7.6, 5.1, -6.2),
      radius: 2.4,
      mesh: polGroup,
    });

    // Hidden chalk oracion clue planes (only visible briefly after Polaroid flash!)
    const chalkMat = new THREE.MeshBasicMaterial({ color: 0xcbe8ff, transparent: true, opacity: 0.85, depthWrite: false });
    const chalkSpots: [number, number, number, number][] = [
      [-10.2, 5.5, -5.8, Math.PI / 2], // Study wall "1924" hint
      [0.0, 2.0, -13.1, 0], // Ground rear wall warning
      [0.0, -0.3, -10.8, 0], // Basement wall arrow
    ];
    chalkSpots.forEach(([x, y, z, ry]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), chalkMat.clone());
      m.position.set(x, y, z);
      m.rotation.y = ry;
      m.visible = false;
      this.oracionClueMeshes.push(m);
      this.scene.add(m);
    });

    // 9. Creaky Floorboard & Shattered Glass Noise Hazards inside Bahay na Bato
    this.floorHazards = [
      { x: -1.8, z: 6.2, floor: 'ground', r: 1.5, isGlass: false },
      { x: 5.4, z: 2.4, floor: 'ground', r: 1.4, isGlass: true },
      { x: -6.2, z: -2.2, floor: 'ground', r: 1.5, isGlass: false },
      { x: -3.5, z: -3.0, floor: 'upper', r: 1.45, isGlass: true },
      { x: 4.8, z: -5.4, floor: 'upper', r: 1.5, isGlass: false },
    ];
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.52 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.92 });
    this.floorHazards.forEach((h) => {
      const hy = h.floor === 'upper' ? 4.23 : 0.09;
      if (h.isGlass) {
        for (let i = 0; i < 6; i++) {
          const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.02, 3), glassMat);
          shard.position.set(h.x + (Math.random() - 0.5) * 1.4, hy, h.z + (Math.random() - 0.5) * 1.4);
          shard.rotation.y = Math.random() * Math.PI * 2;
          this.scene.add(shard);
        }
      } else {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 0.36), boardMat);
        plank.position.set(h.x, hy, h.z);
        plank.rotation.z = 0.035;
        this.scene.add(plank);
      }
    });

    // Pre-allocated subtle Spirit Chime beacon pool (zero runtime scene.add!)
    const spiritGeo = new THREE.SphereGeometry(0.26, 12, 12);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        spiritGeo,
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      this.spiritBeaconMeshes.push({ mesh: m, timer: 0 });
    }
  }

  /**
   * Layered 1984 Barrio San Isidro details (zero extra PointLights — GPU-friendly!):
   * - Weathered wooden electric poles with sagging power lines
   * - Specular rain puddles & roadside drainage ditches
   * - Hanging laundry lines, swaying red ribbons, wooden provincial benches
   * - Pre-allocated Shadow Dash silhouette for cooldown-protected random scares
   * - Invisible LOS occluder boxes matching walls so Elena gaze check respects walls/doors
   */
  private buildBarrioEnvironmentDetails(): void {
    const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.narraWood, bumpMap: this.textures.narraWoodBump, bumpScale: 0.04, color: 0x35291f, roughness: 0.92 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x0a0d12 });
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x162233,
      roughness: 0.08,
      metalness: 0.85,
      transparent: true,
      opacity: 0.68,
    });
    const ditchMat = new THREE.MeshStandardMaterial({ color: 0x181715, roughness: 0.95 });
    const clothColors = [0xb91c1c, 0xc7bfb4, 0x3b4d63, 0x9c8f7a];

    // Electric utility poles + crossbars + sagging CatmullRom power lines along west road
    const poleXs = [-4.6, -4.6, -4.6, -4.6];
    const poleZs = [50, 38, 25, 16];
    const wireAnchors: THREE.Vector3[] = [];
    for (let i = 0; i < poleZs.length; i++) {
      const px = poleXs[i];
      const pz = poleZs[i];
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6), woodMat);
      pole.position.set(px, 3.1, pz);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.12), woodMat);
      cross.position.set(px, 5.7, pz);
      this.scene.add(pole, cross);
      wireAnchors.push(new THREE.Vector3(px, 5.72, pz));

      if (i > 0) {
        [-0.65, 0.65].forEach((offsetX) => {
          const a = wireAnchors[i - 1].clone().add(new THREE.Vector3(offsetX, 0, 0));
          const b = wireAnchors[i].clone().add(new THREE.Vector3(offsetX, 0, 0));
          const mid = a.clone().lerp(b, 0.5);
          mid.y -= 0.72;
          const wireCurve = new THREE.CatmullRomCurve3([a, mid, b]);
          const wire = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 10, 0.02, 4, false), wireMat);
          this.scene.add(wire);
        });
      }
    }

    // Cracked asphalt roadside drainage ditches (west & east of road)
    [-3.15, 3.15].forEach((dx) => {
      const ditch = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 42), ditchMat);
      ditch.position.set(dx, 0.02, 36);
      this.scene.add(ditch);
    });

    // Rain puddles catching cool moonlit & warm amber streetlamp reflections
    const puddles: [number, number, number, number][] = [
      [-1.1, 49.0, 2.2, 1.3],
      [1.3, 44.5, 1.9, 1.1],
      [-0.8, 37.5, 2.8, 1.5],
      [0.9, 31.2, 2.4, 1.2],
      [-1.4, 24.0, 2.1, 1.4],
      [0.4, 18.2, 2.5, 1.1],
      [-2.2, -21.0, 2.6, 1.4],
      [2.8, -26.5, 2.2, 1.3],
    ];
    puddles.forEach(([x, z, rx, rz]) => {
      const p = new THREE.Mesh(new THREE.CircleGeometry(1, 14), puddleMat);
      p.rotation.x = -Math.PI / 2;
      p.scale.set(rx, rz, 1);
      p.position.set(x, 0.04, z);
      this.scene.add(p);
    });

    // Roadside wooden provincial benches
    [
      [4.2, 45.2, Math.PI / 2],
      [-6.8, 30.8, Math.PI / 2],
      [6.4, 27.5, -Math.PI / 2],
    ].forEach(([bx, bz, ry]) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      bench.rotation.y = ry;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.45), woodMat);
      seat.position.y = 0.46;
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.4), woodMat);
      legL.position.set(-0.62, 0.23, 0);
      const legR = legL.clone();
      legR.position.x = 0.62;
      bench.add(seat, legL, legR);
      this.scene.add(bench);
    });

    // Hanging laundry line near Sari-Sari store & swaying red ribbons
    const lineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.2, 2.9, 46.8),
      new THREE.Vector3(8.5, 2.6, 46.2),
      new THREE.Vector3(10.8, 2.9, 46.8),
    ]);
    this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 8, 0.015, 4, false), wireMat));
    for (let i = 0; i < 4; i++) {
      const pt = lineCurve.getPoint(0.18 + i * 0.21);
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.72),
        new THREE.MeshStandardMaterial({
          color: clothColors[i % clothColors.length],
          roughness: 0.9,
          side: THREE.DoubleSide,
        })
      );
      cloth.position.set(pt.x, pt.y - 0.36, pt.z);
      this.laundryLines.push(cloth);
      this.scene.add(cloth);
    }

    // Glowing red capiz window grid accents on Bahay na Bato 2nd floor facade
    const capizGlowMat = new THREE.MeshBasicMaterial({
      color: 0x9e1c1c,
      transparent: true,
      opacity: 0.32,
    });
    const mullionMat = new THREE.MeshBasicMaterial({ color: 0x1a1410 });
    [-6.5, -2.5, 2.5, 6.5].forEach((wx) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), capizGlowMat);
      pane.position.set(wx, 5.5, 13.72);
      this.scene.add(pane);
      for (let gx = -0.55; gx <= 0.6; gx += 0.55) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.04), mullionMat);
        bar.position.set(wx + gx, 5.5, 13.73);
        this.scene.add(bar);
      }
      for (let gy = -0.45; gy <= 0.5; gy += 0.45) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.04), mullionMat);
        bar.position.set(wx, 5.5 + gy, 13.73);
        this.scene.add(bar);
      }
    });

    // Pre-allocated Shadow Dash silhouette (hidden until random doorway scare!)
    this.shadowDashMesh = new THREE.Group();
    const sMat = new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.88 });
    const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.55, 7), sMat);
    sBody.position.y = 0.85;
    const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), sMat);
    sHead.position.y = 1.75;
    this.shadowDashMesh.add(sBody, sHead);
    this.shadowDashMesh.visible = false;
    this.scene.add(this.shadowDashMesh);

    // Lightweight invisible LOS occluder planes for major walls (so gaze raycast respects walls/doors!)
    const occluderMat = new THREE.MeshBasicMaterial({ visible: false });
    const addOccluder = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), occluderMat);
      m.position.set(x, y, z);
      m.updateMatrixWorld();
      this.scene.add(m);
      this.losOccluders.push(m);
    };
    // House exterior walls + interior ground partition walls
    addOccluder(-8.2, 4, 13.6, 8.8, 8, 0.5);
    addOccluder(8.2, 4, 13.6, 8.8, 8, 0.5);
    addOccluder(0, 4, -13.6, 25, 8, 0.5);
    addOccluder(-12.6, 4, 0, 0.5, 8, 27);
    addOccluder(12.6, 4, 0, 0.5, 8, 27);
    addOccluder(-4.2, 2.0, 5.5, 0.4, 4, 10);
    addOccluder(4.2, 2.0, 5.5, 0.4, 4, 10);
    addOccluder(0, 6.2, -2.5, 16, 4, 0.4);
  }

  // =========================================================================
  // ZONE 1: BRIDGE & WAITING SHED (Chapter 1)
  // =========================================================================
  private buildZone1BridgeAndShed(): void {
    const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.narraWood, bumpMap: this.textures.narraWoodBump, bumpScale: 0.04, color: 0x3d2f24, roughness: 0.9 });
    const yeroMat = new THREE.MeshStandardMaterial({ map: this.textures.rustedIron, roughnessMap: this.textures.rustedIronRough, roughness: 0.85, metalness: 0.52 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.adobeStone, bumpMap: this.textures.adobeStoneBump, bumpScale: 0.05, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x201e1c, roughness: 0.55, metalness: 0.82 });

    // Collapsed wooden footbridge + caution ropes behind spawn (Z = 56.5)
    for (let i = -2; i <= 2; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 2.2), woodMat);
      plank.position.set(i * 1.15, i === 0 ? 0.18 : 0.45 - Math.abs(i) * 0.08, 56.2 + (i % 2) * 0.4);
      plank.rotation.x = i === 0 ? 0.42 : 0.12;
      this.scene.add(plank);
    }
    const ropeMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });
    [-2.4, 2.4].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 6), woodMat);
      p.position.set(px, 0.7, 55.2);
      this.scene.add(p);
    });
    const rope = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, 0.06), ropeMat);
    rope.position.set(0, 1.1, 55.2);
    this.scene.add(rope);

    // Waiting Shed (-6.2, 0, 49.0) — slanted corrugated tin roof, 4 wooden posts, curb, slat bench, vintage sign, hanging lantern
    const waitGroup = new THREE.Group();
    waitGroup.position.set(-6.2, 0, 49.0);
    // Concrete curb pad
    const wCurb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 4.1), stoneMat);
    wCurb.position.set(0, 0.06, 0);
    wCurb.receiveShadow = true;
    // Flaking concrete half-back wall
    const wBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.55, 3.8), stoneMat);
    wBack.position.set(-1.12, 1.28, 0);
    wBack.castShadow = !this.isSoftwareGl;
    wBack.receiveShadow = true;
    // 4 Wooden support posts
    [
      [-1.0, -1.75],
      [-1.0, 1.75],
      [1.0, -1.75],
      [1.0, 1.75],
    ].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.6, 8), woodMat);
      col.position.set(px, 1.3, pz);
      col.castShadow = !this.isSoftwareGl;
      waitGroup.add(col);
    });
    // Wooden slat bench (top exactly at y = 0.52)
    const wBenchLegL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.14), woodMat);
    wBenchLegL.position.set(-0.56, 0.22, -1.25);
    const wBenchLegR = wBenchLegL.clone();
    wBenchLegR.position.z = 1.25;
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 3.25), woodMat);
      slat.position.set(-0.76 + s * 0.2, 0.49, 0);
      slat.receiveShadow = true;
      waitGroup.add(slat);
    }
    // Slanted corrugated tin roof (yeroMat) with fascia trim
    const wRoof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 4.35), yeroMat);
    wRoof.position.set(0.05, 2.62, 0);
    wRoof.rotation.z = -0.14;
    wRoof.castShadow = !this.isSoftwareGl;
    wRoof.receiveShadow = true;
    // Corrugation ribs across the tin roof
    for (let r = -1.9; r <= 1.9; r += 0.38) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.03, 0.06), yeroMat);
      rib.position.set(0.05, 2.68, r);
      rib.rotation.z = -0.14;
      waitGroup.add(rib);
    }
    // Vintage green/yellow 1980s "WAITING SHED" sign mounted on front eaves facing the road
    const shedSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.52),
      new THREE.MeshStandardMaterial({ map: this.textures.shedSign, roughness: 0.72, metalness: 0.18 })
    );
    shedSignMesh.rotation.y = Math.PI / 2;
    shedSignMesh.position.set(1.48, 2.38, 0);
    // Hanging rusted lantern inside eaves
    const lanChain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 6), ironMat);
    lanChain.position.set(0.42, 2.38, 0.9);
    const lanCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 8), yeroMat);
    lanCap.position.set(0.42, 2.18, 0.9);
    const lanGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff8c2b, emissiveIntensity: 0.9, roughness: 0.3 })
    );
    lanGlass.position.set(0.42, 2.08, 0.9);
    // Flickering 1980s AM radio grounded flush on bench corner (top at y = 0.52)
    const radioBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.18, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.65, metalness: 0.2 })
    );
    radioBox.position.set(-0.56, 0.61, 1.15);
    const radioDial = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.055, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xffc86b, emissive: 0xd97706, emissiveIntensity: 0.85 })
    );
    radioDial.position.set(-0.44, 0.63, 1.15);
    waitGroup.add(wCurb, wBack, wBenchLegL, wBenchLegR, wRoof, shedSignMesh, lanChain, lanCap, lanGlass, radioBox, radioDial);
    this.scene.add(waitGroup);
    this.addCollider('wait_back', 'exterior', -7.3, 49.0, 0.4, 3.8);

    // Streetlamp Pole positioned cleanly outside the Waiting Shed roof overhang with curved gooseneck arm over the road
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.13, 5.2, 8), woodMat);
    lampPole.position.set(-3.55, 2.6, 48.0);
    lampPole.castShadow = !this.isSoftwareGl;
    const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.07), ironMat);
    lampArm.position.set(-3.12, 5.1, 48.0);
    const lampHood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 10), yeroMat);
    lampHood.position.set(-2.75, 5.0, 48.0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xff9d2e, emissiveIntensity: 1.8 })
    );
    bulb.position.set(-2.75, 4.9, 48.0);
    this.scene.add(lampPole, lampArm, lampHood, bulb);

    // Shuttered Sari-Sari Store (East side: 11.5, 0, 49.5) — wooden awning, shelves + snack jars, dusty window, slatted shutter
    const sariGroup = new THREE.Group();
    sariGroup.position.set(11.5, 0, 49.5);
    const sFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 4.8), stoneMat);
    sFloor.position.set(0, 0.05, 0);
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.05, 4.8), stoneMat);
    sBack.position.set(2.1, 1.52, 0);
    const sN = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.05, 0.3), stoneMat);
    sN.position.set(0, 1.52, -2.25);
    const sS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.05, 0.3), stoneMat);
    sS.position.set(0, 1.52, 2.25);
    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.16, 5.5), yeroMat);
    sRoof.position.set(0, 3.12, 0);
    sRoof.castShadow = !this.isSoftwareGl;
    // Slanted protruding wooden front awning
    const sAwning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 4.7), yeroMat);
    sAwning.position.set(-2.55, 2.52, 0);
    sAwning.rotation.z = 0.24;
    [-1.95, 1.95].forEach((az) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), woodMat);
      brace.position.set(-2.25, 2.22, az);
      brace.rotation.z = 0.65;
      sariGroup.add(brace);
    });
    // Dusty side window with wooden grille bars on north wall
    const winPane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x3a424d, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    winPane.position.set(0.2, 1.75, -2.41);
    for (let gx = -0.45; gx <= 0.46; gx += 0.3) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.05), ironMat);
      bar.position.set(0.2 + gx, 1.75, -2.43);
      sariGroup.add(bar);
    }
    // Wooden counter (top flush at y = 0.90)
    const sCounter = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.9, 3.6), woodMat);
    sCounter.position.set(0.8, 0.45, 0);
    sCounter.receiveShadow = true;
    // Interior back shelves stocked with muted glass snack jars & tins
    const jarColors = [0x8b3a2e, 0x3f5e42, 0x9b7a38, 0x455a73];
    for (let sy = 1.15; sy <= 2.15; sy += 0.5) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 3.8), woodMat);
      shelf.position.set(1.76, sy, 0);
      sariGroup.add(shelf);
      for (let j = 0; j < 6; j++) {
        const jar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.085, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: jarColors[(j + Math.round(sy * 3)) % jarColors.length], roughness: 0.45, metalness: 0.2 })
        );
        jar.position.set(1.72, sy + 0.14, -1.45 + j * 0.58);
        sariGroup.add(jar);
      }
    }
    // Sliding slatted steel roll-up shutter
    const shutterGroup = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 4.2), yeroMat);
    shutterGroup.position.set(-1.95, 1.35, 0);
    for (let sl = -1.1; sl <= 1.1; sl += 0.22) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 4.18), ironMat);
      slat.position.set(-0.01, sl, 0);
      shutterGroup.add(slat);
    }
    this.sariShutterMesh = shutterGroup;
    sariGroup.add(sFloor, sBack, sN, sS, sRoof, sAwning, winPane, sCounter, this.sariShutterMesh);
    this.scene.add(sariGroup);

    this.addCollider('sari_back', 'exterior', 13.6, 49.5, 0.4, 4.8);
    this.addCollider('sari_n', 'exterior', 11.5, 47.25, 4.2, 0.4);
    this.addCollider('sari_s', 'exterior', 11.5, 51.75, 4.2, 0.4);
    this.addCollider('sari_shutter', 'exterior', 9.55, 49.5, 0.4, 4.2, true);

    this.interactables.push({
      id: 'sari_shutter_btn',
      kind: 'sari_shutter',
      floor: 'exterior',
      label: 'Hold [E] to Pry Rusted Sari-Sari Shutter',
      subtext: 'Bolt Cutters are locked inside Mang Kiko’s store',
      position: new THREE.Vector3(8.5, 1.2, 49.5),
      radius: 3.0,
      mesh: this.sariShutterMesh,
    });

    // Barrio Archway Gate (Z = 42.5) — flaking arched concrete pillars, weathered wooden signboard, rusted iron double-gate + chain + brass padlock
    const brassPadlockMat = new THREE.MeshStandardMaterial({ color: 0xb88b32, roughness: 0.42, metalness: 0.85 });
    [-3.3, 3.3].forEach((ax) => {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 1.15), stoneMat);
      plinth.position.set(ax, 0.24, 42.5);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.82, 3.85, 0.82), stoneMat);
      p.position.set(ax, 2.38, 42.5);
      p.castShadow = !this.isSoftwareGl;
      p.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.24, 1.08), stoneMat);
      cap.position.set(ax, 4.38, 42.5);
      this.scene.add(plinth, p, cap);
    });
    // Overhead concrete arch lintel + wooden "BARRIO SAN ISIDRO" signboard
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.62, 0.72), stoneMat);
    archTop.position.set(0, 4.48, 42.5);
    const archCrown = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 0.68), stoneMat);
    archCrown.position.set(0, 4.95, 42.5);
    const barrioSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 1.05),
      new THREE.MeshStandardMaterial({ map: this.textures.barrioSign, roughness: 0.82, metalness: 0.08 })
    );
    barrioSignMesh.position.set(0, 4.58, 42.9);
    const barrioSignBack = barrioSignMesh.clone();
    barrioSignBack.rotation.y = Math.PI;
    barrioSignBack.position.set(0, 4.58, 42.1);
    this.scene.add(archTop, archCrown, barrioSignMesh, barrioSignBack);

    // Rusted iron double-gate bars + chain + brass padlock (hidden as one Group when cut!)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 42.5);
    // Horizontal cross rails
    [0.4, 1.5, 2.5].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.08, 0.09), ironMat);
      rail.position.set(0, ry, 0);
      gateGroup.add(rail);
    });
    // Vertical iron pickets across double gate
    for (let bx = -2.7; bx <= 2.75; bx += 0.32) {
      if (Math.abs(bx) < 0.08) continue;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.75, 6), ironMat);
      bar.position.set(bx, 1.4, 0);
      gateGroup.add(bar);
    }
    // Center meeting posts
    [-0.08, 0.08].forEach((cx) => {
      const mp = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.85, 0.12), ironMat);
      mp.position.set(cx, 1.42, 0);
      gateGroup.add(mp);
    });
    // Wrapped rusted iron chain links across the center + hanging brass padlock
    for (let ci = -3; ci <= 3; ci++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 10), yeroMat);
      link.position.set(ci * 0.09, 1.46 + Math.abs(ci) * 0.015, 0.13);
      link.rotation.y = ci % 2 === 0 ? 0 : Math.PI / 2;
      gateGroup.add(link);
    }
    const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.08), brassPadlockMat);
    lockBody.position.set(0, 1.24, 0.17);
    const lockShackle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI), ironMat);
    lockShackle.position.set(0, 1.35, 0.17);
    gateGroup.add(lockBody, lockShackle);
    this.archwayChainMesh = gateGroup;
    this.scene.add(this.archwayChainMesh);

    this.addCollider('arch_l', 'exterior', -11.5, 42.5, 16.5, 0.8);
    this.addCollider('arch_r', 'exterior', 11.5, 42.5, 16.5, 0.8);
    this.addCollider('arch_gate', 'exterior', 0, 42.5, 6.0, 0.6, true);

    this.interactables.push({
      id: 'archway_gate',
      kind: 'archway_gate',
      floor: 'exterior',
      label: 'Cut Chain on Barrio Archway Gate',
      subtext: 'Requires Bolt Cutters from the Sari-Sari Store',
      position: new THREE.Vector3(0, 1.3, 43.2),
      radius: 3.2,
      mesh: this.archwayChainMesh,
    });

    // Side Road Exit (South-West edge — triggers Ending 4: Abandoned)
    const exitPost = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 2.8), ironMat);
    exitPost.position.set(-18.2, 1.2, 52.5);
    this.scene.add(exitPost);
    this.interactables.push({
      id: 'backroad_gate',
      kind: 'backroad_gate',
      floor: 'exterior',
      label: 'Flee via Side Road Exit',
      subtext: 'Abandon Barrio San Isidro without finishing the ritual (Ending 4)',
      position: new THREE.Vector3(-17.0, 1.2, 52.5),
      radius: 3.2,
      mesh: exitPost,
    });

    this.addCollider('south_bound', 'exterior', 0, 56.0, 42, 1.2);
    this.addCollider('zone1_w', 'exterior', -20, 49, 1.5, 16);
    this.addCollider('zone1_e', 'exterior', 20, 49, 1.5, 16);
  }

  // =========================================================================
  // ZONE 2: THE DEAD PLAZA & THREE TRIALS (Chapter 2)
  // =========================================================================
  private buildZone2DeadPlaza(): void {
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.adobeStone, bumpMap: this.textures.adobeStoneBump, bumpScale: 0.055, roughness: 0.9 });
    const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.narraWood, bumpMap: this.textures.narraWoodBump, bumpScale: 0.04, color: 0x3d2f24, roughness: 0.9 });
    const yeroMat = new THREE.MeshStandardMaterial({ map: this.textures.rustedIron, roughnessMap: this.textures.rustedIronRough, roughness: 0.85, metalness: 0.52 });

    // 1. Barangay Outpost (East: 12.5, 0, 33.5)
    const op = new THREE.Group();
    op.position.set(12.5, 0, 33.5);
    const opBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.1, 5.2), stoneMat);
    opBack.position.set(2.3, 1.55, 0);
    const opN = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.1, 0.32), stoneMat);
    opN.position.set(0, 1.55, -2.5);
    const opS = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.1, 0.32), stoneMat);
    opS.position.set(0, 1.55, 2.5);
    const opRoof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 5.8), yeroMat);
    opRoof.position.set(0, 3.2, 0);
    const opDesk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.88, 2.6), woodMat);
    opDesk.position.set(0.8, 0.44, 0);
    this.outpostDoorPivot = new THREE.Group();
    this.outpostDoorPivot.position.set(-2.2, 0, -1.2);
    const opDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 1.4), woodMat);
    opDoor.position.set(0, 1.2, 0.7);
    this.outpostDoorPivot.add(opDoor);
    op.add(opBack, opN, opS, opRoof, opDesk, this.outpostDoorPivot);
    this.scene.add(op);
    this.addCollider('op_back', 'exterior', 14.8, 33.5, 0.5, 5.2);
    this.addCollider('op_n', 'exterior', 12.5, 31.0, 4.6, 0.5);
    this.addCollider('op_s', 'exterior', 12.5, 36.0, 4.6, 0.5);

    // 2. Old Stone Chapel (West: -13.2, 0, 29.0) — 3 unlit candles + Matchbox + Chapel Key drop
    const ch = new THREE.Group();
    ch.position.set(-13.2, 0, 29.0);
    const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.0, 7.6), stoneMat);
    chBack.position.set(-3.0, 2.0, 0);
    const chN = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.8, 0.45), stoneMat);
    chN.position.set(0, 1.9, -3.6);
    const chS = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.8, 0.45), stoneMat);
    chS.position.set(0, 1.9, 3.6);
    const chRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), stoneMat);
    chRoof.position.set(0, 4.9, 0);
    chRoof.rotation.y = Math.PI / 4;
    const chAltar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 2.8), stoneMat);
    chAltar.position.set(-2.0, 0.52, 0);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), woodMat);
    crossV.position.set(-2.5, 1.85, 0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.72), woodMat);
    crossH.position.set(-2.5, 2.15, 0);
    const bell = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b3224, roughness: 0.6, metalness: 0.75 })
    );
    bell.position.set(2.4, 4.1, 0);
    const pew = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 2.4), woodMat);
    pew.position.set(1.2, 0.28, 2.3);
    ch.add(chBack, chN, chS, chRoof, chAltar, crossV, crossH, bell, pew);
    this.scene.add(ch);
    this.addCollider('ch_back', 'exterior', -16.2, 29.0, 0.6, 7.6);
    this.addCollider('ch_n', 'exterior', -13.2, 25.4, 6.2, 0.6);
    this.addCollider('ch_s', 'exterior', -13.2, 32.6, 6.2, 0.6);

    // 3 Unlit Altar Candles
    this.chapelCandleFlames = [];
    ['c1', 'c2', 'c3'].forEach((cid, i) => {
      const cz = 28.0 + i * 1.0;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.065, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: 0xe6d8b5, roughness: 0.75 })
      );
      body.position.set(-15.0, 1.22, cz);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffa838 })
      );
      flame.position.set(-15.0, 1.44, cz);
      flame.visible = false;
      this.scene.add(body, flame);
      this.chapelCandleFlames.push(flame);

      this.interactables.push({
        id: cid,
        kind: 'chapel_candle',
        floor: 'exterior',
        label: `Light Altar Candle ${i + 1}/3`,
        subtext: 'Requires Matchbox from the chapel confessional',
        position: new THREE.Vector3(-14.3, 1.2, cz),
        radius: 2.2,
        mesh: body,
      });
    });

    // Hidden Chapel Key (drops visible once 3 candles lit)
    const ckGroup = new THREE.Group();
    ckGroup.position.set(-15.0, 1.15, 29.0);
    ckGroup.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.026, 8, 12),
        new THREE.MeshStandardMaterial({ color: 0xc99c46, roughness: 0.35, metalness: 0.85 })
      ),
      makeGlowHalo(0xd99b52, 0.38)
    );
    ckGroup.visible = false;
    this.scene.add(ckGroup);
    this.chapelKeyNode = {
      id: 'chapel_key_drop',
      kind: 'crank_fuse', // reference overridden in sync
      floor: 'exterior',
      label: 'Chapel Key',
      subtext: 'Unlocks the Tool Shed',
      position: new THREE.Vector3(-15.0, 1.15, 29.0),
      radius: 0,
      mesh: ckGroup,
      consumed: true,
    };

    // 3. Dry Well Courtyard (East: 13.2, 0, 22.8) — generous 3.0m radius around well + raised rim
    const wellGroup = new THREE.Group();
    const wellRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 1.0, 14),
      stoneMat
    );
    wellRing.position.set(13.2, 0.5, 22.8);
    const wellCap = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.14, 8, 16),
      stoneMat
    );
    wellCap.rotation.x = Math.PI / 2;
    wellCap.position.set(13.2, 1.0, 22.8);
    const wellPostL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.14), woodMat);
    wellPostL.position.set(12.15, 1.65, 22.8);
    const wellPostR = wellPostL.clone();
    wellPostR.position.x = 14.25;
    const wellCrossbar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.14), woodMat);
    wellCrossbar.position.set(13.2, 2.38, 22.8);
    const wellRoof = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.1, 1.35), yeroMat);
    wellRoof.position.set(13.2, 2.55, 22.8);
    wellRoof.rotation.x = 0.12;
    this.wellBucketMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.22, 0.36, 10),
      yeroMat
    );
    this.wellBucketMesh.position.set(13.2, 1.65, 22.8);
    wellGroup.add(wellRing, wellCap, wellPostL, wellPostR, wellCrossbar, wellRoof, this.wellBucketMesh);
    this.scene.add(wellGroup);
    this.addCollider('dry_well', 'exterior', 13.2, 22.8, 2.2, 2.2);

    this.interactables.push({
      id: 'well_winch',
      kind: 'well_winch',
      floor: 'exterior',
      label: 'Lower Well Bucket',
      subtext: 'Pull up the rusted bucket from the cold shaft',
      position: new THREE.Vector3(13.2, 1.0, 22.8),
      radius: 3.0,
      mesh: wellRing,
    });

    // Generator Fuel Can (appears flush on the well ledge after bucket rises!)
    const fuelGroup = new THREE.Group();
    fuelGroup.position.set(12.25, 1.0, 22.8);
    const jerryCan = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.44, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x7c201b, roughness: 0.6, metalness: 0.35 })
    );
    const jerryCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x262320, roughness: 0.45, metalness: 0.8 })
    );
    jerryCap.position.set(0.07, 0.26, 0);
    fuelGroup.add(jerryCan, jerryCap, makeGlowHalo(0xd97706, 0.38));
    groundToSurface(fuelGroup, 1.12);
    fuelGroup.visible = false;
    this.scene.add(fuelGroup);
    this.fuelCanNode = {
      id: 'fuel_can',
      kind: 'fuel_can',
      floor: 'exterior',
      label: 'Take Generator Fuel Can',
      subtext: 'Pulled up from the cold mud at the bottom of the well',
      position: new THREE.Vector3(12.25, 1.2, 22.8),
      radius: 3.0,
      mesh: fuelGroup,
      hiddenUntilUnlocked: true,
    };
    this.interactables.push(this.fuelCanNode);

    // Elena's Tarnished Locket (appears flush beside the Fuel Can on the well ledge!)
    const locketGroup = new THREE.Group();
    locketGroup.position.set(13.2, 1.12, 23.9);
    const locketRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: 0x9c824c, roughness: 0.42, metalness: 0.82 })
    );
    const locketChain = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.012, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0x73623e, roughness: 0.5, metalness: 0.78 })
    );
    locketChain.rotation.x = Math.PI / 2;
    locketChain.position.z = -0.09;
    locketGroup.add(locketRim, locketChain, makeGlowHalo(0xd4a038, 0.3));
    groundToSurface(locketGroup, 1.12);
    locketGroup.visible = false;
    this.scene.add(locketGroup);
    this.locketNode = {
      id: 'elena_locket',
      kind: 'elena_locket',
      floor: 'exterior',
      label: "Take Elena's Tarnished Locket",
      subtext: 'Recovered from the dry well bucket — engraved 1924',
      position: new THREE.Vector3(13.2, 1.16, 23.9),
      radius: 3.0,
      mesh: locketGroup,
      hiddenUntilUnlocked: true,
    };
    this.interactables.push(this.locketNode);

    // 4. Tool Shed (West: -12.5, 0, 19.5)
    const ts = new THREE.Group();
    ts.position.set(-12.5, 0, 19.5);
    const tsBack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 3.8), yeroMat);
    tsBack.position.set(-1.6, 1.3, 0);
    const tsNorth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 0.25), yeroMat);
    tsNorth.position.set(0, 1.3, -1.8);
    const tsSouth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 0.25), yeroMat);
    tsSouth.position.set(0, 1.3, 1.8);
    const tsRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 4.3), yeroMat);
    tsRoof.position.set(0, 2.7, 0);
    ts.add(tsBack, tsNorth, tsSouth, tsRoof);
    this.scene.add(ts);
    this.addCollider('ts_back', 'exterior', -14.1, 19.5, 0.4, 3.8);

    // 5. Bahay na Bato Diesel Generator (6.8, 0, 19.5)
    const genGroup = new THREE.Group();
    genGroup.position.set(6.8, 0, 19.5);
    const genBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.95, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x54221c, roughness: 0.62, metalness: 0.45 })
    );
    genBody.position.set(0, 0.5, 0);
    genGroup.add(genBody, makeGlowHalo(0xd97706, 0.72));
    this.scene.add(genGroup);
    this.addCollider('generator', 'exterior', 6.8, 19.5, 1.6, 1.1);
    this.interactables.push({
      id: 'generator',
      kind: 'generator',
      floor: 'exterior',
      label: 'Hold [E] to Crank Gate Generator',
      subtext: 'Requires Fuel Can, Crank & Heavy Fuse',
      position: new THREE.Vector3(5.8, 1.0, 19.5),
      radius: 2.9,
      mesh: genGroup,
    });

    this.addCollider('plaza_w', 'exterior', -20, 29, 1.5, 28);
    this.addCollider('plaza_e', 'exterior', 20, 29, 1.5, 28);
  }

  // =========================================================================
  // ZONES 3, 4 & 5: MULTI-FLOOR BAHAY NA BATO (Ground 0m, Upper +4.2m, Basement -1.8m)
  // =========================================================================
  private buildZone3And4And5BahayNaBato(): void {
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.adobeStone, bumpMap: this.textures.adobeStoneBump, bumpScale: 0.06, roughness: 0.9, metalness: 0.05 });
    const narraMat = new THREE.MeshStandardMaterial({ map: this.textures.narraWood, bumpMap: this.textures.narraWoodBump, bumpScale: 0.045, roughness: 0.74, metalness: 0.08 });
    const floorMat = new THREE.MeshStandardMaterial({ map: this.textures.floorPlanks, bumpMap: this.textures.floorPlanksBump, bumpScale: 0.04, roughness: 0.62, metalness: 0.08 });
    const capizMat = new THREE.MeshStandardMaterial({
      map: this.textures.capizRed,
      emissive: 0x7f1d1d,
      emissiveMap: this.textures.capizRed,
      emissiveIntensity: 1.35,
      roughness: 0.4,
    });
    const roofMat = new THREE.MeshStandardMaterial({ map: this.textures.rustedIron, roughnessMap: this.textures.rustedIronRough, color: 0x241c18, roughness: 0.88, metalness: 0.45 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x201e1c, roughness: 0.55, metalness: 0.82 });

    // Ground floor slab
    const gFloor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.14, 28), floorMat);
    gFloor.position.set(0, 0.0, 0);
    gFloor.receiveShadow = true;
    this.scene.add(gFloor);

    // Upper floor slab (+4.2m) with cutout over the Grand Staircase (X: 1.8..4.4, Z: -6.5..1.5)
    const uSlabW = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.22, 28), floorMat);
    uSlabW.position.set(-5.6, 4.1, 0);
    const uSlabE = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.22, 28), floorMat);
    uSlabE.position.set(8.7, 4.1, 0);
    const uSlabN = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 7.5), floorMat);
    uSlabN.position.set(3.1, 4.1, -10.25);
    const uSlabS = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 12.5), floorMat);
    uSlabS.position.set(3.1, 4.1, 7.75);
    this.scene.add(uSlabW, uSlabE, uSlabN, uSlabS);

    // Pitched overhanging corrugated galvanized tin roof with dark wooden eaves, gutters & weathered rust
    const roofGroup = new THREE.Group();
    const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(23.8, 5.4, 4), roofMat);
    hipRoof.position.set(0, 10.95, 0);
    hipRoof.rotation.y = Math.PI / 4;
    hipRoof.castShadow = !this.isSoftwareGl;
    roofGroup.add(hipRoof);
    // Wooden eaves fascia & dark rainwater gutters around overhanging roof perimeter
    const eaveMat = new THREE.MeshStandardMaterial({ color: 0x201610, roughness: 0.9 });
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x3a2e26, roughness: 0.78, metalness: 0.55 });
    const eaveF = new THREE.Mesh(new THREE.BoxGeometry(31.4, 0.34, 0.28), eaveMat);
    eaveF.position.set(0, 8.22, 15.6);
    const eaveB = eaveF.clone();
    eaveB.position.z = -15.6;
    const eaveL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 31.4), eaveMat);
    eaveL.position.set(-15.6, 8.22, 0);
    const eaveR = eaveL.clone();
    eaveR.position.x = 15.6;
    const gutterF = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 31.6, 8), gutterMat);
    gutterF.rotation.z = Math.PI / 2;
    gutterF.position.set(0, 8.05, 15.72);
    const gutterB = gutterF.clone();
    gutterB.position.z = -15.72;
    roofGroup.add(eaveF, eaveB, eaveL, eaveR, gutterF, gutterB);
    this.scene.add(roofGroup);

    // Architectural Exterior Facade: overhanging 2nd-floor narra skirt, carved corbels, mullioned capiz & ventanillas
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb68a3e, roughness: 0.38, metalness: 0.85 });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x273222, roughness: 0.95 });
    const capizAmberMat = new THREE.MeshStandardMaterial({
      map: this.textures.capizRed,
      color: 0xd9a268,
      emissive: 0x994c14,
      emissiveIntensity: 0.72,
      roughness: 0.42,
    });
    const frameDarkMat = new THREE.MeshStandardMaterial({ color: 0x1d140f, roughness: 0.86 });

    // Overhanging 2nd-floor dark narra sill band projecting slightly outward (+0.52m) over carved wooden corbels
    const overhangF = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.38, 1.05), narraMat);
    overhangF.position.set(0, 4.18, 14.32);
    const overhangL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.38, 29.2), narraMat);
    overhangL.position.set(-13.32, 4.18, 0);
    const overhangR = overhangL.clone();
    overhangR.position.x = 13.32;
    this.scene.add(overhangF, overhangL, overhangR);

    for (let cx = -12; cx <= 12; cx += 2.4) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.62), frameDarkMat);
      corbel.position.set(cx, 3.74, 14.42);
      const corbelStep = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.38), frameDarkMat);
      corbelStep.position.set(cx, 3.38, 14.28);
      this.scene.add(corbel, corbelStep);
    }

    // Ground-floor mossy adobe mortar pilasters & damp stone skirt
    [-12.6, -7.2, -2.5, 2.5, 7.2, 12.6].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 4.05, 0.34), stoneMat);
      pil.position.set(px, 2.02, 14.32);
      const moss = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.38), mossMat);
      moss.position.set(px, 0.21, 14.36);
      this.scene.add(pil, moss);
    });

    // Arched zaguan carriage doorway frame + brass knockers + stone steps
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.3, 8, 16, Math.PI), stoneMat);
    archTop.position.set(0, 3.25, 14.32);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.42), stoneMat);
    keystone.position.set(0, 5.15, 14.38);
    this.scene.add(archTop, keystone);
    [-0.42, 0.42].forEach((kx) => {
      const knocker = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), brassMat);
      knocker.position.set(kx, 1.52, 14.16);
      this.scene.add(knocker);
    });
    // Stone front steps + hanging wrought-iron porch lantern
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.2 - s * 0.4, 0.16, 0.55), stoneMat);
      step.position.set(0, 0.08 + (2 - s) * 0.14, 14.65 + s * 0.52);
      step.receiveShadow = true;
      this.scene.add(step);
    }
    const porchChain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), ironMat);
    porchChain.position.set(0, 3.68, 14.95);
    const porchCage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.14, 0.34, 6, 1, true),
      ironMat
    );
    porchCage.position.set(0, 3.28, 14.95);
    const porchBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc66e })
    );
    porchBulb.position.set(0, 3.28, 14.95);
    const porchHalo = makeGlowHalo(0xffb454, 0.95);
    porchHalo.position.set(0, 3.24, 14.95);
    this.scene.add(porchChain, porchCage, porchBulb, porchHalo);

    // Wraparound 2nd-floor wooden balcony railing on front overhang
    const balRail = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.12, 0.14), frameDarkMat);
    balRail.position.set(0, 5.2, 14.78);
    this.scene.add(balRail);
    for (let bx = -13; bx <= 13; bx += 0.9) {
      const baluster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), frameDarkMat);
      baluster.position.set(bx, 4.74, 14.78);
      this.scene.add(baluster);
    }

    // Flanking sampaguita / fern stone planters on front steps
    const fernMat = new THREE.MeshStandardMaterial({ color: 0x243b22, roughness: 0.9 });
    const whitePetalMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d3, roughness: 0.72 });
    [-3.1, 3.1].forEach((px) => {
      const pot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.75), stoneMat);
      pot.position.set(px, 0.28, 15.1);
      this.scene.add(pot);
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 5), fernMat);
        frond.position.set(px + Math.cos(ang) * 0.16, 0.76, 15.1 + Math.sin(ang) * 0.16);
        frond.rotation.z = Math.cos(ang) * -0.55;
        frond.rotation.x = Math.sin(ang) * 0.55;
        this.scene.add(frond);
      }
      for (let fl = 0; fl < 3; fl++) {
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), whitePetalMat);
        blossom.position.set(px + (fl - 1) * 0.16, 0.88 + (fl % 2) * 0.1, 15.22);
        this.scene.add(blossom);
      }
    });

    // Mullioned Sliding Capiz Windows (2nd floor: warm amber/crimson mix) & Iron-Grilled Ventanillas (ground floor)
    [-9.5, -4.8, 4.8, 9.5].forEach((cx, idx) => {
      const wMat = idx === 2 ? capizMat : capizAmberMat;
      const uFrame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.2, 0.26), frameDarkMat);
      uFrame.position.set(cx, 6.08, 14.34);
      const uWin = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.9, 0.16), wMat);
      uWin.position.set(cx, 6.08, 14.42);
      this.scene.add(uFrame, uWin);
      // Dark sliding window mullions grid
      [-0.68, 0, 0.68].forEach((mx) => {
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.94, 0.08), frameDarkMat);
        vBar.position.set(cx + mx, 6.08, 14.51);
        this.scene.add(vBar);
      });
      [-0.45, 0.45].forEach((my) => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.07, 0.08), frameDarkMat);
        hBar.position.set(cx, 6.08 + my, 14.51);
        this.scene.add(hBar);
      });
      // Ground-floor iron-grilled ventanilla window with timber sill
      const lFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 0.28), stoneMat);
      lFrame.position.set(cx, 2.22, 14.28);
      const lGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.32, 0.14), wMat);
      lGlass.position.set(cx, 2.22, 14.36);
      this.scene.add(lFrame, lGlass);
      for (let gx = -0.75; gx <= 0.75; gx += 0.3) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.36, 6), ironMat);
        bar.position.set(cx + gx, 2.22, 14.48);
        this.scene.add(bar);
      }
    });

    // Motionless Elena silhouette behind 2nd-floor red capiz window (revealed on Generator Start!)
    this.upstairsElenaSilhouette = new THREE.Group();
    const silMat = new THREE.MeshStandardMaterial({ color: 0x090808, roughness: 0.95 });
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 1.05, 8), silMat);
    st.position.y = 0.55;
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), silMat);
    sh.position.y = 1.22;
    sh.rotation.z = 0.48;
    this.upstairsElenaSilhouette.add(st, sh);
    this.upstairsElenaSilhouette.position.set(4.8, 5.1, 14.62);
    this.upstairsElenaSilhouette.visible = false;
    this.scene.add(this.upstairsElenaSilhouette);

    const addHouseWall = (
      id: string,
      floor: FloorLevel,
      x: number,
      yBase: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, yBase + h / 2, z);
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.addCollider(id, floor, x, z, w, d);
    };

    // Exterior walls (Ground + Upper shell)
    (['ground', 'upper'] as FloorLevel[]).forEach((fl) => {
      const yb = fl === 'ground' ? 0 : 4.2;
      addHouseWall(`${fl}_sl`, fl, -7.4, yb, 14, 11.2, 4.0, 0.55, fl === 'ground' ? stoneMat : narraMat);
      addHouseWall(`${fl}_sr`, fl, 7.4, yb, 14, 11.2, 4.0, 0.55, fl === 'ground' ? stoneMat : narraMat);
      addHouseWall(`${fl}_nl`, fl, -7.4, yb, -14, 11.2, 4.0, 0.55, fl === 'ground' ? stoneMat : narraMat);
      addHouseWall(`${fl}_nr`, fl, 7.4, yb, -14, 11.2, 4.0, 0.55, fl === 'ground' ? stoneMat : narraMat);
      addHouseWall(`${fl}_w`, fl, -13, yb, 0, 0.55, 4.0, 28, fl === 'ground' ? stoneMat : narraMat);
      addHouseWall(`${fl}_e`, fl, 13, yb, 0, 0.55, 4.0, 28, fl === 'ground' ? stoneMat : narraMat);
    });

    // Ground-floor partitions (Sala center, Dining/Kitchen west, Servant Pantry east)
    addHouseWall('g_w1', 'ground', -4.5, 0, 11.2, 0.35, 4.0, 5.4, narraMat);
    addHouseWall('g_w2', 'ground', -4.5, 0, 2.0, 0.35, 4.0, 6.2, narraMat);
    addHouseWall('g_e1', 'ground', 4.5, 0, 11.2, 0.35, 4.0, 5.4, narraMat);
    addHouseWall('g_e2', 'ground', 4.5, 0, 2.0, 0.35, 4.0, 6.2, narraMat);

    // Upper-floor partitions (Study NW, Master Bedroom NE, Front Balcony rail)
    addHouseWall('u_w1', 'upper', -4.5, 4.2, -10.2, 0.35, 3.8, 7.2, narraMat);
    addHouseWall('u_w2', 'upper', -4.5, 4.2, 4.5, 0.35, 3.8, 12.0, narraMat);
    addHouseWall('u_e1', 'upper', 4.5, 4.2, -10.2, 0.35, 3.8, 7.2, narraMat);
    addHouseWall('u_e2', 'upper', 4.5, 4.2, 4.5, 0.35, 3.8, 12.0, narraMat);

    // Walkable Grand Staircase Ramp (East-Center: X 1.9..4.3, Z 1.5 -> -6.5, Y 0 -> 4.2)
    const stairRamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 9.0), narraMat);
    stairRamp.position.set(3.1, 2.02, -2.5);
    stairRamp.rotation.x = Math.atan2(4.2, 8.0);
    this.scene.add(stairRamp);

    // Grand Staircase Gate (locks ramp until Brass Crest used!)
    this.stairGateMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 0.16), ironMat);
    this.stairGateMesh.position.set(3.1, 1.1, 1.5);
    this.scene.add(this.stairGateMesh);
    this.addCollider('stair_gate', 'ground', 3.1, 1.5, 2.6, 0.6, true);
    this.interactables.push({
      id: 'stair_gate',
      kind: 'stair_gate',
      floor: 'ground',
      label: 'Unlock Grand Staircase Gate',
      subtext: 'Requires Brass Crest from Servant’s Pantry (East Wing)',
      position: new THREE.Vector3(3.1, 1.2, 2.3),
      radius: 2.8,
      mesh: this.stairGateMesh,
    });

    // Double Front & Rear Doors
    const buildDoubleDoor = (zPos: number, colliderId: string) => {
      const l = new THREE.Group();
      l.position.set(-1.75, 0, zPos);
      const lp = new THREE.Mesh(new THREE.BoxGeometry(1.72, 3.3, 0.22), narraMat);
      lp.position.set(0.86, 1.65, 0);
      l.add(lp);
      const r = new THREE.Group();
      r.position.set(1.75, 0, zPos);
      const rp = new THREE.Mesh(new THREE.BoxGeometry(1.72, 3.3, 0.22), narraMat);
      rp.position.set(-0.86, 1.65, 0);
      r.add(rp);
      this.scene.add(l, r);
      this.addCollider(colliderId, 'ground', 0, zPos, 3.6, 0.55, true);
      return [l, r] as const;
    };
    [this.frontDoorLeft, this.frontDoorRight] = buildDoubleDoor(14, 'front_door');
    [this.rearDoorLeft, this.rearDoorRight] = buildDoubleDoor(-14, 'rear_door');

    // Scratched-out 1924 Family Portrait in Grand Sala
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 192;
    pCanvas.height = 240;
    const pctx = pCanvas.getContext('2d');
    if (pctx) {
      pctx.fillStyle = '#2c2218';
      pctx.fillRect(0, 0, 192, 240);
      pctx.fillStyle = '#5e4c38';
      pctx.fillRect(14, 14, 164, 212);
      pctx.fillStyle = '#1e1610';
      pctx.beginPath();
      pctx.ellipse(66, 94, 18, 22, 0, 0, Math.PI * 2);
      pctx.ellipse(126, 96, 18, 22, 0, 0, Math.PI * 2);
      pctx.fill();
      pctx.fillRect(42, 118, 48, 96);
      pctx.fillRect(102, 120, 48, 94);
      pctx.strokeStyle = '#070606';
      pctx.lineWidth = 5;
      for (let s = 0; s < 5; s++) {
        pctx.beginPath();
        pctx.moveTo(106 + s * 6, 72);
        pctx.lineTo(148 - s * 3, 122);
        pctx.stroke();
      }
    }
    const pTex = new THREE.CanvasTexture(pCanvas);
    pTex.colorSpace = THREE.SRGBColorSpace;
    const portrait = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.35),
      new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.88 })
    );
    portrait.rotation.y = Math.PI / 2;
    portrait.position.set(-4.26, 2.2, 2.4);
    this.scene.add(portrait);

    // Kitchen & Dining Table + Cold Rice Pot + Circling Dark Moths
    const diningTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.5), narraMat);
    diningTable.position.set(-8.8, 0.5, 7.2);
    const ricePot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.18, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.72 })
    );
    ricePot.position.set(-8.8, 1.06, 7.2);
    this.scene.add(diningTable, ricePot);
    this.addCollider('dining_table', 'ground', -8.8, 7.2, 2.6, 1.5);

    const mothPos = new Float32Array(20 * 3);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      mothPos[i * 3] = -8.8 + Math.cos(a) * 0.45;
      mothPos[i * 3 + 1] = 1.35 + (i % 4) * 0.1;
      mothPos[i * 3 + 2] = 7.2 + Math.sin(a) * 0.45;
    }
    const mothGeo = new THREE.BufferGeometry();
    mothGeo.setAttribute('position', new THREE.BufferAttribute(mothPos, 3));
    this.mothPoints = new THREE.Points(mothGeo, new THREE.PointsMaterial({ color: 0x161412, size: 0.08 }));
    this.scene.add(this.mothPoints);

    // Servant's Pantry Table (East Wing Ground Floor: 9.2, 0, 8.2) — Brass Crest!
    const pantryTable = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.2), narraMat);
    pantryTable.position.set(9.2, 0.45, 8.2);
    this.scene.add(pantryTable);

    // Second Floor: Master Bedroom Rocking Chair + Elena's Wedding Veil (Y = 4.2)
    this.rockingChairGroup = new THREE.Group();
    this.rockingChairGroup.position.set(9.5, 4.22, -5.8);
    this.rockingChairGroup.rotation.y = -Math.PI / 2.6;
    const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.72), narraMat);
    cSeat.position.y = 0.52;
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.92, 0.08), narraMat);
    cBack.position.set(0, 0.98, -0.32);
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 1.15, 2, 3),
      new THREE.MeshStandardMaterial({ color: 0x7d776b, roughness: 0.94, side: THREE.DoubleSide })
    );
    veil.position.set(0, 0.95, -0.22);
    veil.rotation.x = -0.22;
    this.rockingChairGroup.add(cSeat, cBack, veil);
    this.scene.add(this.rockingChairGroup);

    // Second Floor: Study / Library Wall Plaque (1924)
    const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.95), narraMat);
    studyDesk.position.set(-9.4, 4.65, -5.8);
    const plaqueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.42, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xc29843, roughness: 0.35, metalness: 0.85 })
    );
    plaqueMesh.position.set(-9.4, 5.5, -6.15);
    this.scene.add(studyDesk, plaqueMesh);
    this.interactables.push({
      id: 'study_plaque',
      kind: 'study_plaque',
      floor: 'upper',
      label: 'Align Ancestral Wall Plaque (4 Dates)',
      subtext: 'Opens hidden shelf holding Amulet #3 (Crossed Key)',
      position: new THREE.Vector3(-9.4, 5.2, -5.2),
      radius: 2.6,
      mesh: plaqueMesh,
    });

    // Second Floor Balcony Broken Case (holds FAKE Cracked Eye!)
    const casePed = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.92, 0.85), narraMat);
    casePed.position.set(0, 4.66, 11.4);
    this.scene.add(casePed);

    // Basement Trapdoor (Center-West: X -1.4, Z -6.5) -> Stone Cellar Oracion Altar (Y = -1.8)
    this.trapdoorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.18), ironMat);
    this.trapdoorMesh.position.set(-1.4, 1.1, -6.5);
    this.scene.add(this.trapdoorMesh);
    this.addCollider('trapdoor', 'ground', -1.4, -6.5, 2.6, 0.6, true);
    this.interactables.push({
      id: 'trapdoor',
      kind: 'trapdoor',
      floor: 'ground',
      label: 'Unlock Basement Trapdoor (4-Dial Brass Lock)',
      subtext: 'Code revealed in the Study Confession / 1924 pact',
      position: new THREE.Vector3(-1.4, 1.1, -5.6),
      radius: 2.8,
      mesh: this.trapdoorMesh,
    });

    // Basement Oracion Stone Altar (X: -1.4, Z: -10.8)
    const altarGroup = new THREE.Group();
    altarGroup.position.set(-1.4, 0, -10.8);
    const altarPed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.05, 1.25), stoneMat);
    altarPed.position.y = 0.52;
    const altarCloth = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 0.12, 1.32),
      new THREE.MeshStandardMaterial({ color: 0x4a1111, roughness: 0.92 })
    );
    altarCloth.position.y = 1.06;
    altarGroup.add(altarPed, altarCloth);
    this.scene.add(altarGroup);
    this.addCollider('oracion_altar', 'ground', -1.4, -10.8, 2.4, 1.3);
    this.interactables.push({
      id: 'oracion_altar',
      kind: 'altar',
      floor: 'ground',
      label: 'Place 3 True Brass Amulets on Oracion Altar',
      subtext: 'Unlocks Lola Soling’s Final Letter beneath the stone',
      position: new THREE.Vector3(-1.4, 1.1, -9.8),
      radius: 2.8,
      mesh: altarGroup,
    });

    // Lola's Final Letter / Scroll (revealed after altar consecrated!)
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(-1.4, 1.22, -10.65);
    const scrollRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0xd8c69a, roughness: 0.88 })
    );
    scrollRoll.rotation.z = Math.PI / 2;
    scrollGroup.add(scrollRoll, makeGlowHalo(0xf59e0b, 0.36));
    scrollGroup.visible = false;
    this.scene.add(scrollGroup);
    this.interactables.push({
      id: 'ritual_scroll',
      kind: 'ritual_scroll',
      floor: 'ground',
      label: "Read Lola's Final Letter (Note #8)",
      subtext: 'Triggers the storm blackout — be ready to run!',
      position: new THREE.Vector3(-1.4, 1.22, -9.8),
      radius: 2.8,
      mesh: scrollGroup,
      hiddenUntilUnlocked: true,
    });

    // 5 Narra Aparador Hiding Wardrobes (Ground & Upper Floors!)
    const aparadorDefs: { id: string; floor: FloorLevel; x: number; y: number; z: number; rotY: number }[] = [
      { id: 'ap_sala', floor: 'ground', x: -3.7, y: 0, z: 10.6, rotY: Math.PI / 2 },
      { id: 'ap_dining', floor: 'ground', x: -12.1, y: 0, z: 6.2, rotY: Math.PI / 2 },
      { id: 'ap_pantry', floor: 'ground', x: 12.1, y: 0, z: 6.8, rotY: -Math.PI / 2 },
      { id: 'ap_study', floor: 'upper', x: -12.1, y: 4.2, z: -7.5, rotY: Math.PI / 2 },
      { id: 'ap_master', floor: 'upper', x: 12.1, y: 4.2, z: -7.5, rotY: -Math.PI / 2 },
    ];
    aparadorDefs.forEach((ap) => {
      const g = new THREE.Group();
      g.position.set(ap.x, ap.y, ap.z);
      g.rotation.y = ap.rotY;
      const apBody = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.45, 0.9), narraMat);
      apBody.position.set(0, 1.22, 0);
      const apTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.18, 1.02), narraMat);
      apTop.position.set(0, 2.48, 0);
      g.add(apBody, apTop);
      this.scene.add(g);
      const fx = Math.sin(ap.rotY);
      const fz = Math.cos(ap.rotY);
      this.interactables.push({
        id: ap.id,
        kind: 'aparador',
        floor: ap.floor,
        label: 'Hide inside Narra Aparador',
        subtext: 'Stay concealed from Elena — tap [Space] on heartbeat cue',
        position: new THREE.Vector3(ap.x + fx * 1.0, ap.y + 1.3, ap.z + fz * 1.0),
        radius: 2.3,
        mesh: g,
        hidePos: new THREE.Vector3(ap.x + fx * 0.2, ap.y + 1.55, ap.z + fz * 0.2),
        exitPos: new THREE.Vector3(ap.x + fx * 1.35, ap.y + 1.68, ap.z + fz * 1.35),
        hideYaw: ap.rotY + Math.PI,
      });
    });
  }

  // =========================================================================
  // ZONE 6: COURTYARD, BAMBOO MAZE & GIANT BALETE CLEARING (Ch. 6–8)
  // =========================================================================
  private buildZone6CourtyardMazeAndBalete(): void {
    const barkMat = new THREE.MeshStandardMaterial({ map: this.textures.baleteBark, roughness: 0.94, metalness: 0.04 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0b120d, roughness: 0.95 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: this.textures.adobeStone, bumpMap: this.textures.adobeStoneBump, bumpScale: 0.055, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.52, metalness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ map: this.textures.narraWood, bumpMap: this.textures.narraWoodBump, bumpScale: 0.04, color: 0x36281e, roughness: 0.9 });

    // 2-Switch Back Gate at Z = -32.0 leading into Bamboo Grove
    this.backGateLeft = new THREE.Group();
    this.backGateLeft.position.set(-1.8, 0, -32.0);
    const backGateLeftMesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.8, 0.2), ironMat);
    backGateLeftMesh.position.set(0.88, 1.4, 0);
    this.backGateLeft.add(backGateLeftMesh);
    this.backGateRight = new THREE.Group();
    this.backGateRight.position.set(1.8, 0, -32.0);
    const backGateRightMesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.8, 0.2), ironMat);
    backGateRightMesh.position.set(-0.88, 1.4, 0);
    this.backGateRight.add(backGateRightMesh);
    this.scene.add(this.backGateLeft, this.backGateRight);
    this.addCollider('back_gate_l', 'exterior', -11.5, -32.0, 16.5, 0.8);
    this.addCollider('back_gate_r', 'exterior', 11.5, -32.0, 16.5, 0.8);
    this.addCollider('back_gate_door', 'exterior', 0, -32.0, 4.0, 0.6, true);

    [
      { id: 'sw_left', label: 'Flip West Back Gate Switch', x: -8.5, z: -30.8 },
      { id: 'sw_right', label: 'Flip East Back Gate Switch', x: 8.5, z: -30.8 },
    ].forEach((sw) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 1.25, 0.45),
        new THREE.MeshStandardMaterial({ color: 0x6b201b, roughness: 0.5, metalness: 0.6 })
      );
      box.position.set(sw.x, 0.62, sw.z);
      this.scene.add(box);
      this.interactables.push({
        id: sw.id,
        kind: 'back_gate_switch',
        floor: 'exterior',
        label: sw.label,
        subtext: 'Both switches open the Bamboo Grove gate',
        position: new THREE.Vector3(sw.x, 1.1, sw.z + 0.6),
        radius: 2.6,
        mesh: box,
      });
    });

    // Instanced Bamboo Perimeter + Maze (Z: -33 .. -59)
    const bambooMat = new THREE.MeshStandardMaterial({ map: this.textures.bambooStalk, roughness: 0.78, metalness: 0.05 });
    const stalkGeo = new THREE.CylinderGeometry(0.09, 0.13, 8.8, 6);
    stalkGeo.translate(0, 4.4, 0);
    const positions: [number, number, number][] = [];

    for (let z = -88; z <= 58; z += 2.6) {
      positions.push([-22.5 - Math.random() * 6, 0, z]);
      positions.push([22.5 + Math.random() * 6, 0, z]);
    }

    // Dense curved clustered bamboo framing BOTH sides of the Chapter 1 & 2 road (clears buildings!)
    const clearsBuildings = (x: number, z: number): boolean => {
      if (x > -9.2 && x < -3.2 && z > 45.8 && z < 52.2) return false; // Waiting Shed
      if (x > 8.2 && x < 14.8 && z > 46.2 && z < 52.8) return false; // Sari-Sari Store
      if (x > 9.0 && x < 16.0 && z > 30.0 && z < 37.0) return false; // Outpost
      if (x > -17.5 && x < -9.0 && z > 24.5 && z < 33.5) return false; // Chapel
      if (x > -15.5 && x < -9.5 && z > 16.5 && z < 22.5) return false; // Tool Shed
      if (x > 4.5 && x < 15.5 && z > 17.5 && z < 25.0) return false; // Generator & Well
      if (Math.abs(x) < 4.5 && z > 40.5 && z < 44.5) return false; // Archway opening
      if (x < -14 && z > 49.5 && z < 55.5) return false; // Side road exit
      return true;
    };
    const roadClusters: [number, number][] = [];
    for (let z = 17; z <= 54.5; z += 3.0) {
      roadClusters.push([-5.6 - Math.random() * 3.8, z], [5.8 + Math.random() * 4.2, z]);
      roadClusters.push([-12.5 - Math.random() * 5.0, z], [12.8 + Math.random() * 5.0, z]);
    }
    roadClusters.forEach(([cx, cz]) => {
      if (!clearsBuildings(cx, cz)) return;
      const clusterSize = 3 + Math.floor(Math.random() * 3);
      for (let k = 0; k < clusterSize; k++) {
        positions.push([cx + (Math.random() - 0.5) * 1.4, 0, cz + (Math.random() - 0.5) * 1.4]);
      }
    });

    const mazeWalls: { x: number; z: number; w: number; d: number }[] = [
      { x: -11.5, z: -38.5, w: 9.0, d: 2.2 },
      { x: 11.5, z: -38.5, w: 9.0, d: 2.2 },
      { x: 0, z: -45.5, w: 8.5, d: 2.2 },
      { x: -12.5, z: -52.5, w: 8.0, d: 2.2 },
      { x: 12.5, z: -52.5, w: 8.0, d: 2.2 },
    ];
    mazeWalls.forEach((mw, idx) => {
      this.addCollider(`maze_${idx}`, 'exterior', mw.x, mw.z, mw.w - 0.5, mw.d - 0.4);
      const count = Math.floor(mw.w * 2.2);
      for (let i = 0; i < count; i++) {
        positions.push([mw.x + (Math.random() - 0.5) * mw.w, 0, mw.z + (Math.random() - 0.5) * mw.d]);
      }
    });

    const bambooInst = new THREE.InstancedMesh(stalkGeo, bambooMat, positions.length);
    bambooInst.frustumCulled = false;
    const leafGeo = new THREE.ConeGeometry(0.85, 2.2, 5);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x162617, roughness: 0.94, metalness: 0.02 });
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, positions.length);
    leafInst.frustumCulled = false;
    const tint = new THREE.Color();
    positions.forEach(([x, y, z], i) => {
      _dummyPos.set(x, y, z);
      const tiltX = (Math.random() - 0.5) * 0.22;
      const tiltZ = (Math.random() - 0.5) * 0.22;
      _dummyEuler.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
      _dummyQuat.setFromEuler(_dummyEuler);
      const s = 0.82 + Math.random() * 0.36;
      const sy = 0.85 + Math.random() * 0.45;
      _dummyScale.set(s, sy, s);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      bambooInst.setMatrixAt(i, _dummyMatrix);
      tint.setHSL(0.26 + (Math.random() - 0.5) * 0.04, 0.24, 0.2 + Math.random() * 0.1);
      bambooInst.setColorAt(i, tint);

      // Subtle foliage crown tuft atop each stalk curving gently inward
      _dummyPos.set(x + tiltZ * 2.5, y + 6.9 * sy, z - tiltX * 2.5);
      _dummyEuler.set(Math.random() * 0.4, Math.random() * Math.PI * 2, Math.random() * 0.4);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.set(0.8 + Math.random() * 0.7, 0.65 + Math.random() * 0.6, 0.8 + Math.random() * 0.7);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      leafInst.setMatrixAt(i, _dummyMatrix);
    });
    bambooInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (bambooInst.instanceColor) bambooInst.instanceColor.needsUpdate = true;
    this.bambooInstMesh = bambooInst;
    this.scene.add(bambooInst, leafInst);

    // Red Cloth Ribbons (ZERO PointLights — emissive fabric only!)
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x5c1111,
      emissiveIntensity: 0.65,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    [
      [0, -35.5], [-5.2, -41.5], [5.2, -41.5], [-7.2, -48.5], [7.2, -48.5], [0, -56.5],
    ].forEach(([rx, rz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.3, 6), bambooMat);
      post.position.set(rx, 1.15, rz);
      const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.78), ribbonMat);
      rib.position.set(rx, 1.72, rz + 0.09);
      this.hangingRibbons.push(rib);
      this.scene.add(post, rib);
    });

    // Tall Cogon Stealth Grass Patches (Courtyard, Maze & Balete Clearing)
    this.tallGrassZones = [
      { x: -6.2, z: -20.5, r: 2.8 },
      { x: 6.2, z: -21.5, r: 2.8 },
      { x: -6.8, z: -27.5, r: 2.6 },
      { x: 6.8, z: -27.5, r: 2.6 },
      { x: -8.5, z: -42.5, r: 2.5 },
      { x: 8.5, z: -49.5, r: 2.5 },
      { x: -9.0, z: -66.5, r: 2.8 },
      { x: 9.0, z: -66.5, r: 2.8 },
      // Chapter 1 road-border wild cogon grass patches
      { x: -4.8, z: 53.4, r: 2.1 },
      { x: 5.2, z: 53.2, r: 2.3 },
      { x: -5.4, z: 44.8, r: 2.0 },
      { x: 5.6, z: 45.2, r: 2.2 },
      { x: 7.4, z: 47.0, r: 1.8 },
      { x: -8.8, z: 45.2, r: 2.3 },
      { x: 6.2, z: 39.2, r: 2.4 },
      { x: -6.0, z: 39.2, r: 2.4 },
    ];
    const bladeGeo = new THREE.ConeGeometry(0.09, 1.35, 4);
    bladeGeo.translate(0, 0.67, 0);
    const grassInst = new THREE.InstancedMesh(
      bladeGeo,
      new THREE.MeshStandardMaterial({ color: 0x1b2915, roughness: 0.94 }),
      this.tallGrassZones.length * 36
    );
    grassInst.frustumCulled = false;
    let gi = 0;
    this.tallGrassZones.forEach((gz) => {
      for (let b = 0; b < 36; b++) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * gz.r;
        _dummyPos.set(gz.x + Math.cos(a) * r, 0, gz.z + Math.sin(a) * r);
        _dummyEuler.set((Math.random() - 0.5) * 0.34, Math.random() * Math.PI, (Math.random() - 0.5) * 0.34);
        _dummyQuat.setFromEuler(_dummyEuler);
        const s = 0.72 + Math.random() * 0.5;
        _dummyScale.set(s, s, s);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        grassInst.setMatrixAt(gi++, _dummyMatrix);
      }
    });
    grassInst.instanceMatrix.needsUpdate = true;
    this.grassInstMesh = grassInst;
    this.scene.add(grassInst);

    // Massive Gnarled Giant Balete Tree (0, 0, -72)
    const baleteGroup = new THREE.Group();
    baleteGroup.position.set(0, 0, -72);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.3, 12.5, 12), barkMat);
    trunk.position.y = 6.0;
    baleteGroup.add(trunk);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 1.5, 9.8, Math.sin(a) * 1.5),
        new THREE.Vector3(Math.cos(a) * 4.6, 6.2, Math.sin(a) * 4.6),
        new THREE.Vector3(Math.cos(a) * 5.2, 2.2, Math.sin(a) * 5.2),
        new THREE.Vector3(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6),
      ]);
      baleteGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.28, 7, false), barkMat));
    }
    [[0, 12.8, 0, 7.2], [-4.5, 11.0, 2.8, 5.0], [4.5, 11.2, -2.5, 5.2]].forEach(([cx, cy, cz, r]) => {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), canopyMat);
      c.position.set(cx, cy, cz);
      c.scale.set(1.2, 0.58, 1.2);
      baleteGroup.add(c);
    });
    this.scene.add(baleteGroup);
    this.addCollider('balete_trunk', 'exterior', 0, -72, 5.0, 5.0);

    // Lola Soling's Dropped Knit Shawl (-3.2, 0.42, -67.5)
    const shawlGroup = new THREE.Group();
    shawlGroup.position.set(-3.2, 0.42, -67.5);
    const shawlMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x8f6b50, roughness: 0.94, side: THREE.DoubleSide })
    );
    shawlMesh.rotation.set(-Math.PI / 2.6, 0, 0.4);
    shawlGroup.add(shawlMesh, makeGlowHalo(0xd99b52, 0.55));
    this.scene.add(shawlGroup);
    this.interactables.push({
      id: 'lola_shawl',
      kind: 'shawl',
      floor: 'exterior',
      label: "Inspect Lola Soling's Dropped Shawl",
      subtext: 'Left beneath the aerial roots',
      position: new THREE.Vector3(-3.2, 0.6, -67.0),
      radius: 2.6,
      mesh: shawlGroup,
    });

    // Cleansing Brazier (0, 0, -64.5)
    const brazierGroup = new THREE.Group();
    brazierGroup.position.set(0, 0, -64.5);
    const brazierBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.32, 0.92, 8), stoneMat);
    brazierBase.position.set(0, 0.46, 0);
    const brazierBowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.28, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x35291d, metalness: 0.72, roughness: 0.45 })
    );
    brazierBowl.position.set(0, 1.06, 0);
    brazierGroup.add(brazierBase, brazierBowl);
    this.scene.add(brazierGroup);
    this.addCollider('balete_altar', 'exterior', 0, -64.5, 2.2, 2.2);
    this.interactables.push({
      id: 'balete_altar',
      kind: 'balete_altar',
      floor: 'exterior',
      label: 'Light Cleansing Brazier',
      subtext: 'Requires 3 Blessed Incense Sticks & 3 true brass amulets',
      position: new THREE.Vector3(0, 1.1, -63.4),
      radius: 3.4,
      mesh: brazierGroup,
    });

    // Elena's Grave Marker (-5.5, 0, -72.0 — Secret Ending 6)
    const graveGroup = new THREE.Group();
    graveGroup.position.set(-5.5, 0, -72.0);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x26211c, roughness: 0.95 })
    );
    mound.scale.set(0.85, 0.32, 1.4);
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.08), woodMat);
    cv.position.set(0, 0.55, -0.65);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.08), woodMat);
    ch.position.set(0, 0.78, -0.65);
    graveGroup.add(mound, cv, ch, makeGlowHalo(0xa5d8eb, 0.6));
    this.scene.add(graveGroup);
    this.interactables.push({
      id: 'elena_grave',
      kind: 'elena_grave',
      floor: 'exterior',
      label: "Elena's Grave Marker (Offer 3 Sampaguita)",
      subtext: 'Secret Folklore Ending 6',
      position: new THREE.Vector3(-5.5, 0.8, -71.2),
      radius: 2.9,
      mesh: graveGroup,
    });

    // North Dawn Gate & Iron Gate Sacrifice Lever (Z = -83.5)
    [-3.2, 3.2].forEach((gx) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.2, 0.85), stoneMat);
      p.position.set(gx, 2.1, -83.5);
      this.scene.add(p);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 0.65), ironMat);
    beam.position.set(0, 4.1, -83.5);
    this.scene.add(beam);
    this.interactables.push({
      id: 'dawn_gate',
      kind: 'dawn_gate',
      floor: 'exterior',
      label: 'Cross the Dawn Gate to Escape',
      subtext: 'Requires Cleansing Brazier ritual (3/3)',
      position: new THREE.Vector3(0, 1.4, -82.2),
      radius: 3.4,
      mesh: beam,
    });

    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.35, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x8c1d1d, roughness: 0.48, metalness: 0.65 })
    );
    lever.position.set(3.8, 0.68, -81.0);
    this.scene.add(lever);
    this.interactables.push({
      id: 'sacrifice_lever',
      kind: 'sacrifice_lever',
      floor: 'exterior',
      label: 'Pull Iron Gate Lever (Ending 2: Sacrifice)',
      subtext: 'Seal yourself inside with the Tikbalang so teammates escape',
      position: new THREE.Vector3(3.8, 1.2, -80.4),
      radius: 2.6,
      mesh: lever,
    });

    this.addCollider('balete_n', 'exterior', 0, -85.0, 44, 1.5);
    this.addCollider('balete_w', 'exterior', -21.0, -58.0, 1.5, 58);
    this.addCollider('balete_e', 'exterior', 21.0, -58.0, 1.5, 58);
  }

  // =========================================================================
  // PRE-ALLOCATED COLLECTIBLES & NOTES (ZERO PointLights, Zero Runtime Alloc!)
  // =========================================================================
  private buildCollectiblesAndNotes(): void {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a038,
      emissive: 0x4a2f08,
      emissiveIntensity: 0.32,
      roughness: 0.32,
      metalness: 0.88,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x2b2d30,
      roughness: 0.45,
      metalness: 0.85,
    });
    const gripRedMat = new THREE.MeshStandardMaterial({
      color: 0x7c201b,
      roughness: 0.82,
      metalness: 0.08,
    });
    const paperMat = new THREE.MeshStandardMaterial({
      map: this.textures.paperNote,
      emissive: 0x2b1d0c,
      emissiveIntensity: 0.22,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xe8e6de,
      emissive: 0x5c9ab0,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    });

    // Helper: curled sepia paper sheet (never a glowing white cube!)
    const makeCurledNoteMesh = (): THREE.Mesh => {
      const geo = new THREE.PlaneGeometry(0.32, 0.38, 4, 4);
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const curl = (vx * vx + vy * vy) * 0.45;
        posAttr.setZ(i, curl);
      }
      geo.computeVertexNormals();
      const sheet = new THREE.Mesh(geo, paperMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.rotation.z = (Math.random() - 0.5) * 0.45;
      return sheet;
    };

    // Helper: detailed twin-handle steel Bolt Cutters leaning at an angle
    const makeBoltCuttersGroup = (): THREE.Group => {
      const bc = new THREE.Group();
      const hL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8), gripRedMat);
      hL.position.set(-0.07, 0.28, 0);
      hL.rotation.z = -0.14;
      const hR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.56, 8), gripRedMat);
      hR.position.set(0.07, 0.28, 0);
      hR.rotation.z = 0.14;
      const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.03), darkSteelMat);
      jawL.position.set(-0.035, 0.6, 0);
      jawL.rotation.z = -0.22;
      const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.03), darkSteelMat);
      jawR.position.set(0.035, 0.6, 0);
      jawR.rotation.z = 0.22;
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 8), darkSteelMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(0, 0.53, 0);
      bc.add(hL, hR, jawL, jawR, bolt);
      bc.rotation.x = -0.35; // leaning back naturally against the counter!
      return bc;
    };

    // Helper: Lola's round brass pocket watch with top bail + chain loop
    const makePocketWatchGroup = (): THREE.Group => {
      const pw = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.032, 18), brassMat);
      const face = new THREE.Mesh(
        new THREE.CircleGeometry(0.088, 16),
        new THREE.MeshStandardMaterial({ color: 0xe6dbc0, roughness: 0.5, metalness: 0.1 })
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.017;
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 12), brassMat);
      bail.position.set(0, 0.01, -0.125);
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.005, 6, 18, Math.PI * 1.4), brassMat);
      chain.rotation.x = Math.PI / 2;
      chain.position.set(0.09, 0.008, -0.14);
      pw.add(body, face, bail, chain);
      return pw;
    };

    const addSimplePickup = (
      id: string,
      kind: InteractableNode['kind'],
      floor: FloorLevel,
      label: string,
      subtext: string,
      pos: [number, number, number],
      color: number,
      opts?: {
        shape?: 'box' | 'disc' | 'key' | 'flower' | 'stick' | 'watch' | 'bolt_cutters';
        isFake?: boolean;
        diaryEntry?: DiaryEntry;
        surfaceY?: number;
      }
    ) => {
      const g = new THREE.Group();
      g.position.set(...pos);
      const shape = opts?.shape ?? 'disc';
      if (shape === 'watch') {
        g.add(makePocketWatchGroup());
      } else if (shape === 'bolt_cutters') {
        g.add(makeBoltCuttersGroup());
      } else if (shape === 'box') {
        g.add(makeCurledNoteMesh());
      } else if (shape === 'key') {
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 12), brassMat));
      } else if (shape === 'flower') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 8, 14), flowerMat);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
      } else if (shape === 'stick') {
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.48, 8),
          new THREE.MeshStandardMaterial({ color: 0xb03030, emissive: 0xd97706, emissiveIntensity: 0.45 })
        );
        stick.rotation.z = 0.25;
        g.add(stick);
      } else {
        g.add(
          new THREE.Mesh(
            new THREE.OctahedronGeometry(0.16, 0),
            new THREE.MeshStandardMaterial({
              color,
              emissive: opts?.isFake ? 0x5c1111 : color,
              emissiveIntensity: 0.32,
              roughness: opts?.isFake ? 0.88 : 0.3,
              metalness: opts?.isFake ? 0.1 : 0.85,
            })
          )
        );
      }
      g.add(makeGlowHalo(color, shape === 'box' ? 0.28 : 0.34));
      if (opts?.surfaceY !== undefined) {
        groundToSurface(g, opts.surfaceY);
      }
      this.scene.add(g);

      this.interactables.push({
        id,
        kind,
        floor,
        label,
        subtext,
        position: new THREE.Vector3(pos[0], g.position.y, pos[2]),
        radius: 2.5,
        mesh: g,
        isFake: opts?.isFake,
        diaryEntry: opts?.diaryEntry,
      });
    };

    // Chapter 1 items (Box3-grounded flush on Waiting Shed bench y=0.52 & Sari-Sari counter y=0.90!)
    addSimplePickup('lola_watch', 'watch', 'exterior', "Pick up Lola Soling's Pocket Watch", 'Stopped at 3:00 AM', [-6.75, 0.52, 48.2], 0xd4a038, { shape: 'watch', surfaceY: 0.52 });
    addSimplePickup('bolt_cutters', 'bolt_cutters', 'exterior', 'Take Bolt Cutters', 'Cuts the chain on the Barrio Archway Gate', [12.15, 0.9, 48.9], 0xd97706, { shape: 'bolt_cutters', surfaceY: 0.9 });

    // Chapter 2 items
    addSimplePickup('outpost_key', 'outpost_key', 'exterior', 'Take Outpost Key', 'Unlocks the Dry Well winch', [13.2, 0.88, 32.8], 0xd4a038, { shape: 'key', surfaceY: 0.88 });
    addSimplePickup('matchbox', 'matchbox', 'exterior', 'Take Confessional Matchbox', 'Lights the 3 chapel altar candles', [-14.8, 0.85, 31.8], 0xd97706, { shape: 'box', surfaceY: 0.85 });
    addSimplePickup('crank_fuse', 'crank_fuse', 'exterior', 'Take Generator Crank & Heavy Fuse', 'Tool Shed — restores power to the Bahay na Bato gate', [-13.2, 0.88, 19.5], 0xd4a038, { shape: 'key', surfaceY: 0.04 });

    // Chapter 3 & 4 items (Ground Floor & Upper Floor)
    addSimplePickup('brass_crest', 'brass_crest', 'ground', 'Take Brass Crest', 'Unlocks the Grand Staircase Gate', [9.2, 0.9, 8.2], 0xd4a038, { shape: 'key', surfaceY: 0.9 });
    addSimplePickup('amulet_sun', 'amulet', 'ground', 'Take Amulet #1 (Sun Anting-Anting)', 'Inside the cold rice pot — genuine brass', [-8.8, 1.24, 7.2], 0xd4a038, { isFake: false });
    addSimplePickup('amulet_moon', 'amulet', 'upper', 'Take Amulet #2 (Crescent Moon)', 'Master Bedroom vanity — genuine silver-brass', [8.8, 5.1, -9.8], 0xb8c2cc, { isFake: false });
    addSimplePickup('amulet_key', 'amulet', 'upper', 'Take Amulet #3 (Crossed Key)', 'Hidden Study shelf — genuine brass', [-10.2, 5.1, -9.4], 0xd9b36c, { isFake: false });
    addSimplePickup('amulet_cracked_eye', 'amulet', 'upper', 'Take Amulet #4 (Cracked Eye — Balete Bark)', 'Balcony display case — feels cold and cursed...', [0, 5.12, 11.4], 0x991b1b, { isFake: true, surfaceY: 5.12 });

    // Chapter 7: 3 Blessed Incense Sticks in Bamboo Maze sub-clearings
    addSimplePickup('incense_1', 'incense', 'exterior', 'Take Blessed Incense Stick (1/3)', 'West red-ribbon clearing', [-9.2, 0.65, -42.5], 0xd97706, { shape: 'stick', surfaceY: 0.05 });
    addSimplePickup('incense_2', 'incense', 'exterior', 'Take Blessed Incense Stick (2/3)', 'East red-ribbon clearing', [9.2, 0.65, -49.5], 0xd97706, { shape: 'stick', surfaceY: 0.05 });
    addSimplePickup('incense_3', 'incense', 'exterior', 'Take Blessed Incense Stick (3/3)', 'North maze bend', [0, 0.65, -55.5], 0xd97706, { shape: 'stick', surfaceY: 0.05 });

    // 3 Hidden White Sampaguita Garlands (Ending 6)
    addSimplePickup('sampaguita_chapel', 'sampaguita', 'exterior', 'Gather Sampaguita Offering #1', 'Chapel back pew', [-11.8, 0.56, 31.3], 0xa5d8eb, { shape: 'flower', surfaceY: 0.56 });
    addSimplePickup('sampaguita_kitchen', 'sampaguita', 'ground', 'Gather Sampaguita Offering #2', 'Kitchen windowsill', [-12.1, 1.2, 9.6], 0xa5d8eb, { shape: 'flower' });
    addSimplePickup('sampaguita_bedroom', 'sampaguita', 'upper', 'Gather Sampaguita Offering #3', 'Master Bedroom window sill', [12.1, 5.3, -7.8], 0xa5d8eb, { shape: 'flower' });

    // Notes #1–#7 (Note #8 is the Basement Ritual Scroll) — curled aged sepia paper sheets grounded flush!
    const notePlacements: { id: string; floor: FloorLevel; pos: [number, number, number]; surfaceY?: number }[] = [
      { id: 'note_telegram', floor: 'exterior', pos: [-6.7, 0.52, 49.05], surfaceY: 0.52 },
      { id: 'note_storekeeper', floor: 'exterior', pos: [12.35, 0.9, 50.0], surfaceY: 0.9 },
      { id: 'note_logbook', floor: 'exterior', pos: [13.2, 0.88, 34.1], surfaceY: 0.88 },
      { id: 'note_diary_1', floor: 'ground', pos: [0.6, 1.05, 6.2] },
      { id: 'note_diary_2', floor: 'ground', pos: [-7.8, 0.94, 7.2], surfaceY: 0.94 },
      { id: 'note_diary_3', floor: 'upper', pos: [10.6, 5.1, -5.8] },
      { id: 'note_confession', floor: 'upper', pos: [-8.6, 5.1, -9.4] },
    ];
    notePlacements.forEach((np) => {
      const entry = STORY_NOTES.find((n) => n.id === np.id);
      if (!entry) return;
      addSimplePickup(entry.id, 'diary', np.floor, `Read: ${entry.title}`, entry.location, np.pos, 0xc98f46, {
        shape: 'box',
        diaryEntry: entry,
        surfaceY: np.surfaceY,
      });
    });
  }

  private buildInteractiveNpcs(): void {
    const spots: { id: NpcId; pos: [number, number, number]; yaw: number; startVisible: boolean }[] = [
      { id: 'mang_ernesto', pos: [10.4, 0, 33.8], yaw: Math.PI / 2, startVisible: true },
      { id: 'aling_pilar', pos: [-11.4, 0, 30.8], yaw: -Math.PI / 2, startVisible: false },
      { id: 'lola_soling', pos: [-1.8, 0, -64.0], yaw: 0, startVisible: false },
    ];
    this.npcRigs = [];
    spots.forEach((sp) => {
      const def = NPC_DEFINITIONS[sp.id];
      const rig = buildRobloxFilipinoAvatar(def.avatarPreset);
      rig.group.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);
      rig.group.rotation.y = sp.yaw;
      rig.flashlightLight.intensity = 0;
      const halo = makeGlowHalo(0xd99b52, 0.55);
      halo.position.set(0, 0.04, 0);
      rig.group.add(halo);
      rig.group.visible = sp.startVisible;
      this.scene.add(rig.group);
      this.scene.add(rig.flashlightTarget);

      const node: InteractableNode = {
        id: `npc_${sp.id}`,
        kind: 'npc',
        npcId: sp.id,
        floor: 'exterior',
        label: `Speak with ${def.name}`,
        subtext: def.role,
        position: new THREE.Vector3(sp.pos[0], 1.2, sp.pos[2]),
        radius: 3.1,
        mesh: rig.group,
      };
      this.interactables.push(node);
      this.npcRigs.push({ id: sp.id, node, rig });
    });
  }

  private buildAtmosphereParticles(): void {
    // Crisp thin angled rain streaks using LineSegments (replaces flat blocky square Points!)
    const rainCount = this.isSoftwareGl ? 320 : 850;
    const rainVerts = new Float32Array(rainCount * 2 * 3);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 19;
      const rz = (Math.random() - 0.5) * 44;
      const streakLen = 0.55 + Math.random() * 0.45;
      const base = i * 6;
      rainVerts[base] = rx;
      rainVerts[base + 1] = ry;
      rainVerts[base + 2] = rz;
      rainVerts[base + 3] = rx - 0.08;
      rainVerts[base + 4] = ry - streakLen;
      rainVerts[base + 5] = rz - 0.06;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: 0x9ab4d1,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    const sporePos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      sporePos[i * 3] = (Math.random() - 0.5) * 32;
      sporePos[i * 3 + 1] = 0.45 + Math.random() * 8;
      sporePos[i * 3 + 2] = -70 + (Math.random() - 0.5) * 28;
    }
    const sporeGeo = new THREE.BufferGeometry();
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
    this.sporePoints = new THREE.Points(
      sporeGeo,
      new THREE.PointsMaterial({
        color: 0xf4c368,
        size: 0.14,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.sporePoints);
  }

  private setupEntities(): void {
    // Pre-build ALL 3 dark matte PBR entities ONCE at startup (hidden until stage cue!)
    const kaperosa = new FolkloreEntity('entity_kaperosa', 'kaperosa', [
      new THREE.Vector3(0, 0, -2.5),
      new THREE.Vector3(-8.4, 0, 7.2),
      new THREE.Vector3(0, 0, 9.0),
      new THREE.Vector3(8.5, 0, 7.2),
      new THREE.Vector3(8.5, 4.2, -5.5),
      new THREE.Vector3(-8.5, 4.2, -5.5),
    ]);
    this.scene.add(kaperosa.group);
    this.entities.push(kaperosa);

    const manananggal = new FolkloreEntity('entity_manananggal', 'manananggal', [
      new THREE.Vector3(-12.5, 0, -18.5),
      new THREE.Vector3(12.5, 0, -20.5),
      new THREE.Vector3(13.0, 0, -27.5),
      new THREE.Vector3(-13.0, 0, -27.0),
    ]);
    this.scene.add(manananggal.group);
    this.entities.push(manananggal);

    const tikbalang = new FolkloreEntity('entity_tikbalang', 'tikbalang', [
      new THREE.Vector3(-8.5, 0, -40.0),
      new THREE.Vector3(8.5, 0, -42.5),
      new THREE.Vector3(9.5, 0, -56.0),
      new THREE.Vector3(-9.5, 0, -68.0),
      new THREE.Vector3(9.5, 0, -68.0),
    ]);
    this.scene.add(tikbalang.group);
    this.entities.push(tikbalang);
  }

  // =========================================================================
  // Public Control API
  // =========================================================================

  public startSession(params: {
    playerId?: string;
    playerName: string;
    isAuthoritative: boolean;
    progress: WorldProgressState;
  }): void {
    this.localPlayerId = params.playerId ?? 'solo-local';
    this.localPlayerName = params.playerName;
    this.isAuthoritative = params.isAuthoritative;
    this.progress = params.progress;
    this.localHoldStation = null;
    this.coopHolds.clear();
    this.generatorHoldProgress = 0;
    this.brazierHoldProgress = 0;
    this.chapelHoldoutBellAcc = 0;
    this.chapelBellTolls = 0;
    this.wellAnimTimer = 0;
    this.activeNpcId = null;
    this.isIsolated = false;
    this.playing = true;
    this.paused = false;

    this.playerPos.set((Math.random() - 0.5) * 1.4, 1.68, 52.5);
    this.currentFloor = 'exterior';
    this.yaw = 0;
    this.pitch = 0;
    this.stamina = 100;
    this.sanity = 100;
    this.flashlightOn = true;
    this.isCrouching = false;
    this.isHiding = false;
    this.currentAparador = null;
    this.grabsRemaining = 3;
    this.downed = false;
    this.isZooming = false;
    this.currentFov = 72;
    this.cameraRoll = 0;
    this.nextScareTimer = 45 + Math.random() * 45;
    this.shadowDashTimer = 0;
    this.shadowDashMesh.visible = false;
    this.fakeFootstepsLeft = 0;
    this.activeDiary = null;
    this.studyLockOpen = false;
    this.trapdoorLockOpen = false;
    this.brazierChoiceOpen = false;
    this.heartbeatGameActive = false;
    this.heartbeatFeedback = null;
    this.holdProgress = 0;
    this.holdLabel = null;
    this.holdTargetId = null;
    this.jumpscareTimer = 0;
    this.jumpscareEntity = null;
    this.crimsonFlash = 0;
    this.dawnBlend = 0;
    this.outpostDoorScareDone = false;
    this.rockingChairTriggered = false;
    this.rockingChairAmp = 0;
    this.upstairsElenaSilhouette.visible = false;
    this.chapelCandleFlames.forEach((f) => {
      f.visible = false;
      (f.material as THREE.MeshBasicMaterial).color.setHex(0xffa838);
    });
    this.chapelLight.color.setHex(0xff8c24);
    this.entities.forEach((e) => e.resetPosition());
    this.interactables.forEach((it) => {
      it.consumed = false;
      it.mesh.visible = !it.hiddenUntilUnlocked;
    });
    // v3.0 Reset states & apply deterministic lobby seed shuffle
    this.batteryLevel = 100;
    this.batteriesHeld = 1;
    this.hasGasera = false;
    this.gaseraOn = false;
    this.hasPolaroid = false;
    this.polaroidFilm = 3;
    this.polaroidFlashAlpha = 0;
    this.oracionRevealTimer = 0;
    this.oracionClueMeshes.forEach((m) => (m.visible = false));
    this.radioActive = false;
    this.radioBattery = 100;
    this.isSpirit = false;
    this.spiritCooldown = 0;
    this.downedTimeLeft = 45;
    this.isPossessed = false;
    this.possessionTimer = 0;
    this.weatherIntensity = 0.25;
    this.lightningTimer = 18;
    this.lightningFlash = 0;
    this.creakAlertTimer = 0;
    this.creakCooldown = 0;
    this.directorCalmTimer = 0;
    this.directorCooldown = 35;
    this.mimicCallTimer = 60 + Math.random() * 25;
    this.applySeededItemShuffle(params.progress.runSeed || 1984);
    this.pingPool.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });

    this.syncProgressToWorld(params.progress);
    this.requestPointerLock();
  }

  private applySeededItemShuffle(seed: number): void {
    const rng = createSeededRng(seed);
    // Shuffle positions among the 3 Sampaguita nodes so every run plays differently!
    const sampNodes = this.interactables.filter((n) => n.kind === 'sampaguita');
    const sampPos = sampNodes.map((n) => n.position.clone());
    for (let i = sampPos.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [sampPos[i], sampPos[j]] = [sampPos[j], sampPos[i]];
    }
    sampNodes.forEach((n, idx) => {
      n.position.copy(sampPos[idx]);
      n.mesh.position.copy(sampPos[idx]);
    });
    // Shuffle decoy/relic glows slightly along safe verified spots
    const amuNodes = this.interactables.filter((n) => n.kind === 'amulet' && !n.isFake);
    const amuFloorsMatch = amuNodes.every((n) => n.floor === 'upper');
    if (amuFloorsMatch && amuNodes.length >= 2) {
      const spots = amuNodes.map((n) => n.position.clone());
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      amuNodes.forEach((n, idx) => {
        n.position.copy(spots[idx]);
        n.mesh.position.copy(spots[idx]);
      });
    }
  }

  public stopSession(): void {
    this.playing = false;
    this.paused = false;
    this.activeDiary = null;
    this.activeNpcId = null;
    this.studyLockOpen = false;
    this.trapdoorLockOpen = false;
    this.brazierChoiceOpen = false;
    this.audio.stopChapelBell();
    this.releasePointerLock();
    this.clearRemoteAvatars();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) this.releasePointerLock();
  }

  public setMouseSensitivity(sens: number): void {
    this.mouseSensitivity = sens;
  }

  public closeDiary(): void {
    this.activeDiary = null;
    this.requestPointerLock();
  }

  public closeNpcModal(): void {
    this.activeNpcId = null;
    this.requestPointerLock();
  }

  public stopChapelBellLocal(): void {
    this.audio.stopChapelBell();
    this.chapelHoldoutBellAcc = 0;
  }

  public openJournal(entry: DiaryEntry): void {
    this.activeDiary = entry;
    this.releasePointerLock();
  }

  public closeStudyLock(): void {
    this.studyLockOpen = false;
    this.requestPointerLock();
  }

  public closeTrapdoorLock(): void {
    this.trapdoorLockOpen = false;
    this.requestPointerLock();
  }

  public submitStudyLockCode(code: string): boolean {
    if (code === '1924') {
      this.studyLockOpen = false;
      this.audio.playPickup('key');
      this.audio.playDoorCreak();
      this.callbacks.onPickupDelta('study_plaque', { kind: 'solve_study_plaque', playerName: this.localPlayerName });
      this.requestPointerLock();
      return true;
    }
    this.audio.playWoodSlam(0.25);
    return false;
  }

  public submitTrapdoorCode(code: string): boolean {
    if (code === '1924') {
      this.trapdoorLockOpen = false;
      this.audio.playPickup('key');
      this.audio.playDoorCreak();
      this.callbacks.onPickupDelta('trapdoor', { kind: 'unlock_trapdoor', playerName: this.localPlayerName });
      this.requestPointerLock();
      return true;
    }
    this.audio.playWoodSlam(0.25);
    return false;
  }

  public closeBrazierChoice(): void {
    this.brazierChoiceOpen = false;
    this.requestPointerLock();
  }

  public submitBrazierChoice(includeFake: boolean): void {
    this.brazierChoiceOpen = false;
    if (includeFake) {
      this.crimsonFlash = 1.0;
      this.cameraShake = 0.55;
      this.audio.playJumpscare('kaperosa');
    } else {
      this.audio.playPickup('amulet');
      this.cameraShake = 0.25;
    }
    this.callbacks.onWorldAction({
      kind: 'advance_ritual',
      useFake: includeFake,
      playerName: this.localPlayerName,
    });
    if (!includeFake) this.requestPointerLock();
  }

  public requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.renderer.domElement) {
        this.renderer.domElement.requestPointerLock?.();
      }
    } catch {
      // drag/arrow fallback active
    }
  }

  public releasePointerLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  public syncProgressToWorld(progress: WorldProgressState): void {
    const prev = this.progress;
    this.progress = progress;

    // Toggle visibility of pre-allocated meshes (ZERO scene.remove / ZERO dispose / ZERO PointLight changes!)
    this.interactables.forEach((it) => {
      if (it.id === 'lola_watch' && progress.watchFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'bolt_cutters' && progress.boltCuttersFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'outpost_key' && progress.outpostKeyFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'matchbox' && progress.matchboxFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'fuel_can') {
        it.consumed = progress.fuelCanFound;
        it.mesh.visible = progress.wellBucketLowered && !progress.fuelCanFound && this.wellAnimTimer <= 0;
      }
      if (it.id === 'elena_locket') {
        it.consumed = progress.tarnishedLocketFound;
        it.mesh.visible = progress.wellBucketLowered && !progress.tarnishedLocketFound && this.wellAnimTimer <= 0;
      }
      if (it.id === 'crank_fuse' && progress.crankFuseFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'brass_crest' && progress.brassCrestFound) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'study_plaque' && progress.studyPlaqueSolved) { it.consumed = true; }
      if (it.kind === 'amulet') {
        if (it.isFake && progress.hasFakeAmulet) { it.consumed = true; it.mesh.visible = false; }
        else if (!it.isFake && progress.amuletsCollected.includes(it.id)) { it.consumed = true; it.mesh.visible = false; }
      }
      if (it.id === 'ritual_scroll') {
        it.consumed = progress.scrollCollected;
        it.mesh.visible = progress.altarUnlocked && !progress.scrollCollected;
      }
      if (it.kind === 'incense') {
        const idx = parseInt(it.id.replace('incense_', ''), 10);
        const needed = !Number.isFinite(idx) || idx <= progress.requiredIncense;
        it.consumed = progress.incenseCollected.includes(it.id);
        it.mesh.visible = needed && !it.consumed;
      }
      if (it.kind === 'extra_part') {
        const idx = parseInt(it.id.replace('part_', ''), 10);
        const needed = Number.isFinite(idx) && idx <= progress.requiredParts;
        it.consumed = progress.extraPartsFound.includes(it.id);
        it.mesh.visible = needed && !it.consumed;
      }
      if (it.kind === 'decoy_relic') {
        it.consumed = progress.decoyItemsFound.includes(it.id);
        it.mesh.visible = progress.totalPlayers >= 3 && !it.consumed;
      }
      if (it.kind === 'sampaguita' && progress.sampaguitaCollected.includes(it.id)) { it.consumed = true; it.mesh.visible = false; }
      if (it.id === 'lola_shawl' && progress.shawlFound) { it.consumed = true; it.mesh.visible = false; }
    });

    // Chapel candles
    ['c1', 'c2', 'c3'].forEach((cid, i) => {
      if (this.chapelCandleFlames[i]) {
        this.chapelCandleFlames[i].visible = progress.chapelCandlesLit.includes(cid);
      }
    });
    if (progress.chapelBellTriggered && !progress.chapelBellCompleted && (!prev || !prev.chapelBellTriggered)) {
      this.chapelBellTolls = 1;
      this.chapelHoldoutBellAcc = 0;
      this.audio.playChapelBell3D({ x: -14.8, y: 5.0, z: 29.0 });
      this.chapelLight.color.setHex(0x991b1b);
      this.chapelCandleFlames.forEach((f) => (f.material as THREE.MeshBasicMaterial).color.setHex(0xdc2626));
    }
    if (progress.chapelBellCompleted && (!prev || !prev.chapelBellCompleted)) {
      this.audio.stopChapelBell();
      this.chapelKeyNode.mesh.visible = true;
      this.audio.playMetalGateSlam3D({ x: -14.8, y: 1.5, z: 29.0 });
    }
    // NPC visibility rules
    this.npcRigs.forEach((entry) => {
      if (entry.id === 'mang_ernesto') entry.rig.group.visible = true;
      else if (entry.id === 'aling_pilar') entry.rig.group.visible = progress.chapelBellCompleted;
      else if (entry.id === 'lola_soling') entry.rig.group.visible = progress.chapter >= 8 || progress.baleteEntered;
    });
    if (progress.chapelKeyFound && (!prev || !prev.chapelKeyFound)) {
      this.chapelKeyNode.mesh.visible = true;
    }
    if (progress.stairGateUnlocked && (!prev || !prev.stairGateUnlocked)) {
      this.audio.playMetalGateSlam3D({ x: 3.1, y: 1.5, z: 1.5 });
    }

    // One-shot sound cues & doors
    if (progress.outpostKeyFound && !this.outpostDoorScareDone) {
      this.outpostDoorScareDone = true;
      this.audio.playDoorCreak();
      this.callbacks.onStorySubtitle(getStoryBeatSubtitle('outpost_scare'));
    }
    if (progress.wellBucketLowered && (!prev || !prev.wellBucketLowered)) {
      this.audio.playWellSobbing();
      this.wellAnimTimer = 2.5;
    }
    if (progress.archwayCut && (!prev || !prev.archwayCut)) {
      this.audio.playChainSnap();
      this.archwayChainMesh.visible = false;
    }
    if (progress.generatorRestored && (!prev || !prev.generatorRestored)) {
      this.audio.playGeneratorStart();
      this.upstairsElenaSilhouette.visible = true;
    }
    if (progress.houseBlackout && (!prev || !prev.houseBlackout)) {
      this.audio.playWoodSlam(0.95);
      this.cameraShake = 0.42;
      window.setTimeout(() => {
        if (!this.disposed) this.audio.playManananggalShriek();
      }, 420);
    }

    // Colliders updated safely without removing meshes
    const setCol = (id: string, enabled: boolean) => {
      const c = this.colliders.find((x) => x.id === id);
      if (c) c.enabled = enabled;
    };
    setCol('sari_shutter', !progress.sariShutterOpen);
    setCol('arch_gate', !progress.archwayCut);
    setCol('front_door', !progress.houseDoorUnlocked);
    setCol('stair_gate', !progress.stairGateUnlocked);
    setCol('trapdoor', !progress.trapdoorUnlocked);
    setCol('rear_door', !progress.backDoorUnlocked);
    setCol('back_gate_door', !progress.courtyardCleared);
  }

  public reviveLocalPlayer(reviverName: string): void {
    if (!this.downed) return;
    this.downed = false;
    this.isSpirit = false;
    this.isPossessed = false;
    this.downedTimeLeft = 45;
    this.sanity = Math.max(60, this.sanity);
    this.grabsRemaining = Math.max(2, this.grabsRemaining);
    this.audio.playPickup('sampaguita');
    this.callbacks.onStorySubtitle({
      id: `revived-${Date.now()}`,
      speaker: reviverName,
      text: `${reviverName} pulled you back onto your feet.`,
      tagalogText: 'Tumayo ka—hindi pa tayo tapos!',
      style: 'character',
      durationMs: 3600,
    });
  }

  public updateRemotePlayer(state: RemotePlayerState): void {
    const presetIdx = state.avatarPreset ?? 0;
    let av = this.remoteAvatars.get(state.id);
    if (!av || av.presetIndex !== presetIdx) {
      if (av) {
        av.group.visible = false;
        av.rig.flashlightTarget.parent?.remove(av.rig.flashlightTarget);
      }
      const rig = buildRobloxFilipinoAvatar(presetIdx);
      rig.group.position.set(state.x, 0, state.z);
      av = {
        rig,
        group: rig.group,
        state,
        presetIndex: presetIdx,
        targetPos: new THREE.Vector3(state.x, state.y, state.z),
      };
      this.remoteAvatars.set(state.id, av);
      this.scene.add(av.group);
      this.scene.add(av.rig.flashlightTarget);
    }
    av.state = state;
    av.targetPos.set(state.x, state.y, state.z);
  }

  public removeRemotePlayer(playerId: string): void {
    const av = this.remoteAvatars.get(playerId);
    if (av) {
      av.group.visible = false;
      this.remoteAvatars.delete(playerId);
    }
    this.coopHolds.delete(playerId);
  }

  public setRemoteCoopHold(playerId: string, station: CoopHoldStation | null): void {
    if (station) this.coopHolds.set(playerId, station);
    else this.coopHolds.delete(playerId);
  }

  public setIsolatedPlayerIds(ids: string[]): void {
    if (this.progress) {
      this.progress.isolatedPlayerIds = ids;
    }
    this.isIsolated = ids.includes(this.localPlayerId);
  }

  private clearRemoteAvatars(): void {
    this.remoteAvatars.forEach((a) => {
      a.group.visible = false;
    });
    this.remoteAvatars.clear();
  }

  public applyEntitiesSync(states: EntitySyncState[]): void {
    states.forEach((s) => {
      const ent = this.entities.find((e) => e.id === s.id);
      if (ent) ent.applySyncState(s);
    });
  }

  public addPingVisual(ping: PingMarker): void {
    this.audio.playPing();
    const slot = this.pingPool[this.pingPoolIdx % this.pingPool.length];
    this.pingPoolIdx += 1;
    slot.active = true;
    slot.ping = ping;
    slot.mesh.position.set(ping.x, ping.y + 0.5, ping.z);
    slot.mesh.visible = true;
  }

  // =========================================================================
  // Input Handlers
  // =========================================================================

  private isModalOpen(): boolean {
    return Boolean(this.activeDiary || this.activeNpcId || this.studyLockOpen || this.trapdoorLockOpen || this.brazierChoiceOpen);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.playing || this.paused || this.isModalOpen()) return;
    if (e.button === 2) {
      this.isZooming = true;
      return;
    }
    if (!this.pointerLocked && e.button === 0) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.playing || this.paused || this.isModalOpen()) return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * this.mouseSensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * this.mouseSensitivity, -Math.PI / 2.2, Math.PI / 2.2);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * this.mouseSensitivity * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * this.mouseSensitivity * 1.4, -Math.PI / 2.2, Math.PI / 2.2);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.playing) return;
    const wasHeld = Boolean(this.keysPressed[e.code]);
    this.keysPressed[e.code] = true;

    if (e.code === 'Escape') {
      if (this.activeDiary) this.closeDiary();
      else if (this.activeNpcId) this.closeNpcModal();
      else if (this.studyLockOpen) this.closeStudyLock();
      else if (this.trapdoorLockOpen) this.closeTrapdoorLock();
      else if (this.brazierChoiceOpen) this.closeBrazierChoice();
      else this.callbacks.onPauseRequested();
      return;
    }
    if (this.paused || this.downed) return;

    if (this.activeDiary) {
      if (e.code === 'KeyE' || e.code === 'Tab' || e.code === 'Space') {
        e.preventDefault();
        this.closeDiary();
      }
      return;
    }
    if (this.activeNpcId || this.studyLockOpen || this.trapdoorLockOpen || this.brazierChoiceOpen) return;

    // Aparador Spacebar heartbeat minigame check
    if (this.isHiding && this.heartbeatGameActive && e.code === 'Space' && !wasHeld) {
      e.preventDefault();
      if (this.heartbeatCursor >= 0.36 && this.heartbeatCursor <= 0.64) {
        this.heartbeatFeedback = 'ok';
        this.heartbeatFeedbackTimer = 0.45;
        this.audio.playHeartbeat(0.35);
      } else {
        this.heartbeatFeedback = 'miss';
        this.heartbeatFeedbackTimer = 0.55;
        this.sanity = Math.max(0, this.sanity - 12);
        this.audio.playWoodSlam(0.45);
      }
      return;
    }

    if (wasHeld) return;
    if (this.isSpirit && e.code === 'Space') {
      e.preventDefault();
      if (this.spiritCooldown <= 0) {
        this.spiritCooldown = 20;
        this.triggerSpiritChimeLocal(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        this.callbacks.onSpiritPingCreated?.(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      }
      return;
    }
    if (e.code === 'KeyF') {
      if (this.batteryLevel > 0 || !this.flashlightOn) {
        this.flashlightOn = !this.flashlightOn;
        if (this.batteryLevel <= 0) this.flashlightOn = false;
        this.audio.playFlashlightClick(this.flashlightOn);
        this.flashlightNoisePulse = 0.85;
      }
    } else if (e.code === 'KeyR') {
      if (this.batteriesHeld > 0 && this.batteryLevel < 98) {
        this.batteriesHeld -= 1;
        this.batteryLevel = 100;
        this.audio.playFlashlightClick(true);
      }
    } else if (e.code === 'KeyG') {
      if (this.hasGasera) {
        this.gaseraOn = !this.gaseraOn;
        this.audio.playFlashlightClick(this.gaseraOn);
      }
    } else if (e.code === 'KeyP') {
      this.triggerPolaroidFlash();
    } else if (e.code === 'KeyT') {
      if ((this.progress?.totalPlayers ?? 1) > 1 && !this.isSpirit && this.radioBattery > 0) {
        this.radioActive = true;
        this.audio.playRadioBeep(true);
        this.audio.setRadioStatic(true);
        this.flashlightNoisePulse = 1.0;
        // Talking on radio too close to monsters lures Elena!
        this.entities.forEach((ent) => {
          const d = Math.hypot(ent.group.position.x - this.playerPos.x, ent.group.position.z - this.playerPos.z);
          if (ent.active && d < 18) ent.forceInvestigate(this.playerPos, 6.5);
        });
      }
    } else if (e.code === 'KeyC') {
      if (!this.isHiding) this.isCrouching = !this.isCrouching;
    } else if (e.code === 'KeyE') {
      this.triggerInteractPress();
    } else if (e.code === 'KeyQ') {
      if ((this.progress?.totalPlayers ?? 1) > 1) {
        this.dropProximityPing();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed[e.code] = false;
    if (e.code === 'KeyE') {
      this.holdProgress = 0;
      this.holdLabel = null;
      this.holdTargetId = null;
    } else if (e.code === 'KeyT' && this.radioActive) {
      this.radioActive = false;
      this.audio.setRadioStatic(false);
      this.audio.playRadioBeep(false);
    }
  }

  public triggerSpiritChimeLocal(x: number, y: number, z: number): void {
    const slot = this.spiritBeaconMeshes.find((b) => b.timer <= 0) ?? this.spiritBeaconMeshes[0];
    if (slot) {
      slot.mesh.position.set(x, y, z);
      slot.mesh.visible = true;
      slot.timer = 4.5;
    }
    this.audio.playSpiritChime3D(x, y, z);
  }

  public playRemoteMimicCall(x: number, y: number, z: number, line: string): void {
    this.audio.playMimicCall3D(x, y, z);
    this.callbacks.onEntityWhisper({
      id: `mimic-${Date.now()}`,
      speaker: 'Distant Voice...?',
      text: line,
      style: 'whisper',
      durationMs: 3000,
    });
  }

  private triggerPolaroidFlash(): void {
    if (!this.hasPolaroid || this.polaroidFilm <= 0 || this.isSpirit || this.isHiding) return;
    this.polaroidFilm -= 1;
    this.polaroidFlashAlpha = 1.0;
    this.oracionRevealTimer = 6.5;
    this.oracionClueMeshes.forEach((m) => (m.visible = true));
    this.audio.playCameraFlash();
    // Stun Elena for 2.5s if caught within camera cone & 14m!
    _camDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this.entities.forEach((ent) => {
      if (!ent.active) return;
      _toEntity.subVectors(ent.group.position, this.camera.position);
      const dist = _toEntity.length();
      if (dist < 14) {
        _toEntity.normalize();
        if (_camDir.dot(_toEntity) > 0.72) {
          ent.stun(ent.type === 'kaperosa' ? 2.5 : 1.4);
          this.callbacks.onStorySubtitle({
            id: `pol-stun-${Date.now()}`,
            speaker: 'Camera Flash',
            text: ent.type === 'kaperosa' ? 'Elena recoiled from the strobe!' : 'The flash blinded it for a heartbeat!',
            style: 'narrative',
            durationMs: 2200,
          });
        }
      }
    });
  }

  public updateRemoteVoiceSpatial(peerId: string, remotePos: THREE.Vector3, viaRadio: boolean): void {
    const dist = Math.hypot(remotePos.x - this.playerPos.x, remotePos.z - this.playerPos.z);
    const muffled = Math.abs(remotePos.y - this.playerPos.y) > 2.5 || dist > 10;
    this.audio.updateRemoteVoiceSpatial(peerId, remotePos.x, remotePos.y, remotePos.z, dist, muffled, viaRadio);
  }

  private dropProximityPing(): void {
    _camDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const nearest = this.findNearestInteractable();
    this.callbacks.onPingCreated(
      this.playerPos.x + _camDir.x * 4.5,
      this.playerPos.y - 0.6,
      this.playerPos.z + _camDir.z * 4.5,
      nearest ? nearest.label : 'Check here'
    );
  }

  private findNearestInteractable(): InteractableNode | null {
    if (this.isHiding && this.currentAparador) return this.currentAparador;
    let best: InteractableNode | null = null;
    let bestDist = Infinity;
    for (const node of this.interactables) {
      if (node.consumed || !node.mesh.visible) continue;
      if (Math.abs(node.position.y - this.playerPos.y) > 2.6) continue;
      const d = Math.hypot(node.position.x - this.playerPos.x, node.position.z - this.playerPos.z);
      if (d <= node.radius && d < bestDist) {
        best = node;
        bestDist = d;
      }
    }
    return best;
  }

  private triggerInteractPress(): void {
    if (this.isHiding && this.currentAparador) {
      this.isHiding = false;
      this.heartbeatGameActive = false;
      if (this.currentAparador.exitPos) this.playerPos.copy(this.currentAparador.exitPos);
      this.currentAparador = null;
      this.audio.playDoorCreak();
      return;
    }

    const node = this.findNearestInteractable();
    if (!node || !this.progress) return;

    // Instant optimistic hide + compact PICKUP delta emission for zero stutter!
    switch (node.kind) {
      case 'aparador':
        this.isHiding = true;
        this.isCrouching = false;
        this.currentAparador = node;
        if (node.hidePos) this.playerPos.copy(node.hidePos);
        if (node.hideYaw !== undefined) this.yaw = node.hideYaw;
        this.flashlightOn = false;
        this.audio.playDoorCreak();
        break;
      case 'watch':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_watch', playerName: this.localPlayerName });
        break;
      case 'bolt_cutters':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_bolt_cutters', playerName: this.localPlayerName });
        break;
      case 'archway_gate':
        if (this.progress.boltCuttersFound) {
          this.callbacks.onPickupDelta(node.id, { kind: 'cut_archway', playerName: this.localPlayerName });
        }
        break;
      case 'outpost_key':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_outpost_key', playerName: this.localPlayerName });
        break;
      case 'matchbox':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_matchbox', playerName: this.localPlayerName });
        break;
      case 'chapel_candle':
        if (this.progress.matchboxFound && !this.progress.chapelCandlesLit.includes(node.id)) {
          this.audio.playPickup('amulet');
          this.callbacks.onPickupDelta(node.id, { kind: 'light_chapel_candle', candleId: node.id, playerName: this.localPlayerName });
        }
        break;
      case 'fuel_can':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_fuel_can', playerName: this.localPlayerName });
        break;
      case 'elena_locket':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('amulet');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_locket', playerName: this.localPlayerName });
        break;
      case 'npc':
        if (node.npcId) {
          this.activeNpcId = node.npcId;
          this.releasePointerLock();
        }
        break;
      case 'crank_fuse':
        if (this.progress.chapelKeyFound) {
          node.consumed = true; node.mesh.visible = false;
          this.audio.playPickup('key');
          this.callbacks.onPickupDelta(node.id, { kind: 'collect_crank_fuse', playerName: this.localPlayerName });
        }
        break;
      case 'brass_crest':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_brass_crest', playerName: this.localPlayerName });
        break;
      case 'stair_gate':
        if (this.progress.brassCrestFound) {
          this.audio.playDoorCreak();
          this.callbacks.onPickupDelta(node.id, { kind: 'unlock_stair_gate', playerName: this.localPlayerName });
        }
        break;
      case 'study_plaque':
        if (!this.progress.studyPlaqueSolved) {
          this.studyLockOpen = true;
          this.releasePointerLock();
        }
        break;
      case 'trapdoor':
        if (!this.progress.trapdoorUnlocked) {
          this.trapdoorLockOpen = true;
          this.releasePointerLock();
        }
        break;
      case 'amulet':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('amulet');
        this.audio.playEntityWhisper('kaperosa', 0.72);
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_amulet', amuletId: node.id, isFake: Boolean(node.isFake), playerName: this.localPlayerName });
        break;
      case 'diary':
        if (node.diaryEntry) {
          this.audio.playPickup('paper');
          this.activeDiary = node.diaryEntry;
          this.releasePointerLock();
          this.callbacks.onPickupDelta(node.id, { kind: 'read_diary', id: node.diaryEntry.id });
        }
        break;
      case 'altar':
        if (
          !this.progress.altarUnlocked &&
          this.progress.trapdoorUnlocked &&
          this.progress.basementGrateCranked &&
          this.progress.amuletsCollected.length >= 3
        ) {
          this.audio.playPickup('sampaguita');
          this.callbacks.onPickupDelta(node.id, { kind: 'unlock_altar', playerName: this.localPlayerName });
        }
        break;
      case 'ritual_scroll':
        if (this.progress.altarUnlocked && !this.progress.scrollCollected) {
          node.consumed = true; node.mesh.visible = false;
          this.audio.playPickup('paper');
          const scrollEntry = STORY_NOTES.find((n) => n.id === 'note_ritual_scroll');
          if (scrollEntry) {
            this.activeDiary = scrollEntry;
            this.releasePointerLock();
          }
          this.callbacks.onPickupDelta(node.id, { kind: 'collect_scroll', playerName: this.localPlayerName });
        }
        break;
      case 'back_gate_switch':
        if (!this.progress.backGateSwitches.includes(node.id)) {
          this.audio.playDoorCreak();
          this.callbacks.onPickupDelta(node.id, { kind: 'flip_back_gate_switch', switchId: node.id, playerName: this.localPlayerName });
        }
        break;
      case 'incense':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('amulet');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_incense', incenseId: node.id, playerName: this.localPlayerName });
        break;
      case 'extra_part':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('key');
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_extra_part', partId: node.id, playerName: this.localPlayerName });
        break;
      case 'decoy_relic':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playWoodSlam(0.45);
        this.callbacks.onPickupDelta(node.id, { kind: 'inspect_decoy', decoyId: node.id, playerName: this.localPlayerName });
        break;
      case 'sampaguita':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('sampaguita');
        this.callbacks.onStatDelta?.({ cluesFound: 1 });
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_sampaguita', id: node.id, playerName: this.localPlayerName });
        break;
      case 'battery':
        node.consumed = true; node.mesh.visible = false;
        this.batteriesHeld += 1;
        this.audio.playPickup('key');
        break;
      case 'gasera':
        node.consumed = true; node.mesh.visible = false;
        this.hasGasera = true;
        this.gaseraOn = true;
        this.audio.playPickup('amulet');
        break;
      case 'polaroid':
        node.consumed = true; node.mesh.visible = false;
        this.hasPolaroid = true;
        this.polaroidFilm = 3;
        this.audio.playPickup('key');
        this.callbacks.onStatDelta?.({ cluesFound: 1 });
        this.callbacks.onPickupDelta(node.id, { kind: 'collect_polaroid', playerName: this.localPlayerName });
        break;
      case 'shawl':
        node.consumed = true; node.mesh.visible = false;
        this.audio.playPickup('paper');
        this.callbacks.onStatDelta?.({ cluesFound: 1 });
        this.callbacks.onPickupDelta(node.id, { kind: 'find_shawl', playerName: this.localPlayerName });
        break;
      case 'balete_altar':
        if (this.progress.act >= 3 && this.progress.ritualStepsDone < 3 && this.progress.incenseCollected.length >= 3) {
          if (this.progress.hasFakeAmulet && !this.progress.discardedFakeAmulet) {
            this.brazierChoiceOpen = true;
            this.releasePointerLock();
          }
        }
        break;
      case 'elena_grave':
        if (this.progress.act === 3 && this.progress.sampaguitaCollected.length >= 3) {
          this.audio.playPickup('sampaguita');
          this.callbacks.onWorldAction({ kind: 'offer_sampaguita_grave', playerName: this.localPlayerName });
        }
        break;
      case 'dawn_gate':
        if (this.progress.ritualStepsDone >= 3 && !this.progress.ritualPoisoned) {
          this.callbacks.onWorldAction({ kind: 'escape_dawn', playerName: this.localPlayerName });
        }
        break;
      case 'sacrifice_lever':
        if (this.progress.act === 3) {
          this.audio.playDoorCreak();
          this.callbacks.onWorldAction({ kind: 'pull_sacrifice_lever', playerName: this.localPlayerName });
        }
        break;
      case 'backroad_gate':
        if (this.progress.watchFound || this.progress.generatorRestored) {
          this.callbacks.onWorldAction({ kind: 'escape_backroad', playerName: this.localPlayerName });
        }
        break;
    }
  }

  private findDownedTeammateNearby(): RemoteAvatar | null {
    if (this.downed || this.isHiding) return null;
    let best: RemoteAvatar | null = null;
    let bestD = 2.6;
    this.remoteAvatars.forEach((av) => {
      if (av.state.alive) return;
      const d = Math.hypot(av.group.position.x - this.playerPos.x, av.group.position.z - this.playerPos.z);
      if (d < bestD && Math.abs(av.group.position.y - (this.playerPos.y - 1.65)) < 2.2) {
        best = av;
        bestD = d;
      }
    });
    return best;
  }

  private setLocalHoldStation(next: CoopHoldStation | null): void {
    if (this.localHoldStation === next) return;
    this.localHoldStation = next;
    if (next) this.coopHolds.set(this.localPlayerId, next);
    else this.coopHolds.delete(this.localPlayerId);
    this.callbacks.onCoopHoldChanged?.(next);
  }

  private updateHoldInteractions(dt: number, nearest: InteractableNode | null): void {
    if (!this.keysPressed['KeyE'] || !this.progress || this.isModalOpen() || this.isHiding) {
      this.holdProgress = 0;
      this.holdLabel = null;
      this.holdTargetId = null;
      this.setLocalHoldStation(null);
      // Decay dual-held generator progress smoothly when released
      if (this.generatorHoldProgress > 0 && !this.progress?.generatorRestored) {
        this.generatorHoldProgress = Math.max(0, this.generatorHoldProgress - dt * 0.14);
      }
      return;
    }

    // Hold E for 3s to revive a downed co-op teammate!
    const downedMate = this.findDownedTeammateNearby();
    if (downedMate) {
      this.setLocalHoldStation(null);
      if (this.holdTargetId !== `revive-${downedMate.state.id}`) {
        this.holdTargetId = `revive-${downedMate.state.id}`;
        this.holdProgress = 0;
      }
      this.holdLabel = `Reviving ${downedMate.state.name}...`;
      this.holdProgress = Math.min(1, this.holdProgress + dt / 3.0);
      if (this.holdProgress >= 1) {
        this.holdProgress = 0;
        this.holdLabel = null;
        this.holdTargetId = null;
        this.audio.playPickup('sampaguita');
        this.callbacks.onStatDelta?.({ revives: 1 });
        this.callbacks.onReviveTeammate(downedMate.state.id);
      }
      return;
    }

    if (!nearest) {
      this.holdProgress = 0;
      this.holdLabel = null;
      this.holdTargetId = null;
      this.setLocalHoldStation(null);
      return;
    }

    const advanceHold = (id: string, label: string, duration: number, onTick?: () => void, onDone?: () => void) => {
      if (this.holdTargetId !== id) {
        this.holdTargetId = id;
        this.holdProgress = 0;
        this.crankTickAcc = 0;
      }
      this.holdLabel = label;
      this.holdProgress = Math.min(1, this.holdProgress + dt / duration);
      if (onTick) onTick();
      if (this.holdProgress >= 1) {
        this.holdProgress = 0;
        this.holdLabel = null;
        this.holdTargetId = null;
        onDone?.();
      }
    };

    const partsReady =
      this.progress.fuelCanFound &&
      this.progress.crankFuseFound &&
      this.progress.extraPartsFound.length >= this.progress.requiredParts;

    if (nearest.kind === 'sari_shutter' && !this.progress.sariShutterOpen) {
      this.setLocalHoldStation(null);
      advanceHold('sari', 'Prying open rusted shutter...', 1.8, undefined, () => {
        this.audio.playDoorCreak();
        this.callbacks.onPickupDelta('sari_shutter', { kind: 'open_sari_shutter', playerName: this.localPlayerName });
      });
    } else if (nearest.kind === 'well_winch' && !this.progress.wellCompleted && this.wellAnimTimer <= 0) {
      this.setLocalHoldStation(null);
      advanceHold('well', 'Lowering bucket into Dry Well...', 1.2, undefined, () => {
        this.wellAnimTimer = 2.5;
        this.callbacks.onPickupDelta('well_winch', { kind: 'lower_well_bucket', playerName: this.localPlayerName });
      });
    } else if (nearest.kind === 'fuel_valve' && !this.progress.generatorRestored && partsReady) {
      this.setLocalHoldStation('fuel_valve');
      this.holdLabel = 'Holding Fuel Valve open — wait for Crank!';
      this.holdProgress = this.generatorHoldProgress;
    } else if (nearest.kind === 'pressure_plate' && !this.progress.stairSealsUnlocked) {
      const station = nearest.id as CoopHoldStation;
      this.setLocalHoldStation(station);
      const activeSeals = this.countActiveSeals();
      this.holdLabel = `Brass Seal active (${activeSeals}/${this.progress.requiredSeals}) — hold with team!`;
      this.holdProgress = Math.min(1, activeSeals / Math.max(1, this.progress.requiredSeals));
    } else if (nearest.kind === 'basement_grate' && this.progress.trapdoorUnlocked && !this.progress.basementGrateCranked) {
      this.setLocalHoldStation(null);
      const dur = this.progress.totalPlayers >= 3 ? 18.0 : 9.0;
      advanceHold(
        'grate',
        'Cranking heavy Basement Iron Grate...',
        dur,
        () => {
          this.crankTickAcc += dt;
          if (this.crankTickAcc >= 0.55) {
            this.crankTickAcc = 0;
            this.audio.playGeneratorCrankTick(this.holdProgress);
          }
        },
        () => {
          this.audio.playMetalGateSlam3D({ x: -1.4, y: 0.4, z: -8.2 });
          this.callbacks.onPickupDelta('basement_grate', { kind: 'complete_basement_grate', playerName: this.localPlayerName });
        }
      );
    } else if (nearest.kind === 'generator' && !this.progress.generatorRestored && partsReady) {
      if (this.progress.totalPlayers >= 2) {
        this.setLocalHoldStation('gen_crank');
        const valveHeld = this.isStationHeld('fuel_valve');
        if (valveHeld) {
          this.generatorHoldProgress = Math.min(1, this.generatorHoldProgress + dt / 5.5);
          this.holdLabel = 'Valve & Crank synced! Starting Generator...';
          this.crankTickAcc += dt;
          if (this.crankTickAcc >= 0.34) {
            this.crankTickAcc = 0;
            this.audio.playGeneratorCrankTick(this.generatorHoldProgress);
          }
          if (this.generatorHoldProgress >= 1) {
            this.generatorHoldProgress = 0;
            this.setLocalHoldStation(null);
            this.callbacks.onPickupDelta('generator', { kind: 'restore_generator', playerName: this.localPlayerName });
          }
        } else {
          this.generatorHoldProgress = Math.max(0, this.generatorHoldProgress - dt * 0.14);
          this.holdLabel = 'Need teammate holding Fuel Valve beside generator!';
        }
        this.holdProgress = this.generatorHoldProgress;
      } else {
        this.setLocalHoldStation(null);
        advanceHold(
          'gen',
          'Pull-starting diesel generator...',
          2.6,
          () => {
            this.crankTickAcc += dt;
            if (this.crankTickAcc >= 0.34) {
              this.crankTickAcc = 0;
              this.audio.playGeneratorCrankTick(this.holdProgress);
            }
          },
          () => {
            this.callbacks.onPickupDelta('generator', { kind: 'restore_generator', playerName: this.localPlayerName });
          }
        );
      }
    } else if (
      nearest.kind === 'balete_altar' &&
      this.progress.act === 3 &&
      this.progress.ritualStepsDone < 3 &&
      this.progress.incenseCollected.length >= this.progress.requiredIncense &&
      (!this.progress.hasFakeAmulet || this.progress.discardedFakeAmulet)
    ) {
      if (this.progress.totalPlayers >= 2) {
        this.setLocalHoldStation('brazier_circle');
        this.brazierHoldProgress = Math.min(1, this.brazierHoldProgress + dt / 10.0); // 3 steps x 10s = 30s co-op holdout!
        this.holdLabel = `Holding Balete Ritual Circle (${this.progress.ritualStepsDone + 1}/3)...`;
        this.holdProgress = this.brazierHoldProgress;
        if (this.brazierHoldProgress >= 1) {
          this.brazierHoldProgress = 0;
          this.audio.playPickup('amulet');
          this.cameraShake = 0.28;
          this.callbacks.onWorldAction({ kind: 'advance_ritual', useFake: false, playerName: this.localPlayerName });
        }
      } else {
        this.setLocalHoldStation(null);
        advanceHold('brazier', `Reciting Oracion (${this.progress.ritualStepsDone + 1}/3)...`, 3.2, undefined, () => {
          this.audio.playPickup('amulet');
          this.cameraShake = 0.25;
          this.callbacks.onWorldAction({ kind: 'advance_ritual', useFake: false, playerName: this.localPlayerName });
        });
      }
    } else {
      this.holdProgress = 0;
      this.holdLabel = null;
      this.holdTargetId = null;
      this.setLocalHoldStation(null);
    }
  }

  private isStationHeld(station: CoopHoldStation): boolean {
    let held = false;
    this.coopHolds.forEach((s) => {
      if (s === station) held = true;
    });
    return held;
  }

  private countActiveSeals(): number {
    let count = 0;
    if (this.isStationHeld('plate_dining')) count += 1;
    if (this.isStationHeld('plate_sala')) count += 1;
    if (this.isStationHeld('plate_upper')) count += 1;
    return count;
  }

  // =========================================================================
  // Main Loop & Multi-Floor Elevation Physics
  // =========================================================================

  private computeFloorHeight(x: number, z: number): { y: number; floor: FloorLevel } {
    const insideHouse = Math.abs(x) < 13 && z > -14 && z < 14;
    if (!insideHouse) return { y: 0, floor: 'exterior' };

    // On Grand Staircase ramp (X: 1.7..4.5, Z: 1.5..-6.5)
    if (x > 1.7 && x < 4.5 && z <= 1.5 && z >= -6.5) {
      const t = THREE.MathUtils.clamp((1.5 - z) / 8.0, 0, 1);
      return { y: t * 4.2, floor: t > 0.55 ? 'upper' : 'ground' };
    }

    // Stay on upper floor if already elevated inside house
    if (this.playerPos.y > 3.2) return { y: 4.2, floor: 'upper' };
    return { y: 0, floor: 'ground' };
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateAtmosphere(dt);
    if (!this.playing) this.updateTitleBackdropCamera();
    else if (!this.paused) this.updateGameplay(dt, now);

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateTitleBackdropCamera(): void {
    const angle = Math.sin(this.elapsed * 0.14) * 0.4;
    this.camera.position.set(Math.sin(angle) * 20, 4.8 + Math.sin(this.elapsed * 0.35) * 0.3, 30.5 + Math.cos(angle) * 4.0);
    this.camera.lookAt(0, 4.4, 6);
    this.flashlight.intensity = 0;
    this.flashlightCone.visible = false;
  }

  private updateAtmosphere(dt: number): void {
    // Dynamic weather escalation (light drizzle Ch1 -> storm Ch2-5 -> heavy monsoon Ch6-8)
    const targetWeather =
      !this.progress || this.progress.dawnBreaking
        ? 0.2
        : this.progress.chapter >= 6
          ? 1.0
          : this.progress.chapter >= 2
            ? 0.65
            : 0.25;
    this.weatherIntensity = THREE.MathUtils.damp(this.weatherIntensity, targetWeather, 0.25, dt);
    this.audio.setWeatherIntensity(this.weatherIntensity);

    // Real-time lightning flashes silhouetting entities against the canopy + scaled thunder
    if (this.playing && !this.progress?.dawnBreaking) {
      this.lightningTimer -= dt * (0.6 + this.weatherIntensity * 0.9);
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 14 + Math.random() * 18;
        this.lightningFlash = 1.0;
        const intensity = 0.55 + this.weatherIntensity * 0.45;
        window.setTimeout(() => {
          if (!this.disposed) this.audio.playThunderScaled(intensity);
        }, 450 + Math.random() * 1100);
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.4);
      this.hemiLight.intensity = 0.62 + this.lightningFlash * 2.4;
    } else if (!this.progress?.dawnBreaking) {
      this.hemiLight.intensity = THREE.MathUtils.damp(this.hemiLight.intensity, 0.62, 5, dt);
    }

    // Follow player horizontally so angled rain streaks always surround the camera cleanly
    this.rainLines.position.set(this.camera.position.x, 0, this.camera.position.z);
    const rainAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = rainAttr.array as Float32Array;
    const rainSpeed = 16 + this.weatherIntensity * 14;
    for (let i = 0; i < arr.length; i += 6) {
      const len = arr[i + 1] - arr[i + 4];
      arr[i + 1] -= rainSpeed * dt;
      arr[i + 4] -= rainSpeed * dt;
      if (arr[i + 1] < 0) {
        arr[i + 1] = 19;
        arr[i + 4] = 19 - len;
      }
    }
    rainAttr.needsUpdate = true;

    const sporeAttr = this.sporePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sArr = sporeAttr.array as Float32Array;
    for (let i = 0; i < sArr.length; i += 3) {
      sArr[i + 1] += Math.sin(this.elapsed * 1.4 + i) * 0.25 * dt;
    }
    sporeAttr.needsUpdate = true;

    const mAttr = this.mothPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const mArr = mAttr.array as Float32Array;
    for (let i = 0; i < mArr.length / 3; i++) {
      const a = this.elapsed * (1.8 + (i % 4) * 0.35) + i * 0.9;
      const r = 0.22 + (i % 3) * 0.14;
      mArr[i * 3] = -8.8 + Math.cos(a) * r;
      mArr[i * 3 + 1] = 1.32 + Math.sin(a * 1.7 + i) * 0.14;
      mArr[i * 3 + 2] = 7.2 + Math.sin(a) * r;
    }
    mAttr.needsUpdate = true;

    // Smooth sliding doors, shutters & gates
    const shutterY = this.progress?.sariShutterOpen ? 3.2 : 1.35;
    this.sariShutterMesh.position.y = THREE.MathUtils.damp(this.sariShutterMesh.position.y, shutterY, 5, dt);
    this.outpostDoorPivot.rotation.y = THREE.MathUtils.damp(this.outpostDoorPivot.rotation.y, this.outpostDoorScareDone ? -1.4 : 0, 2.2, dt);
    if (this.wellAnimTimer > 0) {
      this.wellAnimTimer = Math.max(0, this.wellAnimTimer - dt);
      const t = 1 - this.wellAnimTimer / 2.5; // 0 -> 1 over 2.5s
      // Drop into shaft during first half, rise back to rim during second half
      const yBucket = t < 0.5 ? THREE.MathUtils.lerp(1.65, -0.35, t * 2) : THREE.MathUtils.lerp(-0.35, 1.38, (t - 0.5) * 2);
      this.wellBucketMesh.position.y = yBucket;
      if (this.wellAnimTimer === 0 && this.progress?.wellBucketLowered) {
        if (!this.progress.fuelCanFound) this.fuelCanNode.mesh.visible = true;
        if (!this.progress.tarnishedLocketFound) this.locketNode.mesh.visible = true;
      }
    } else {
      this.wellBucketMesh.position.y = THREE.MathUtils.damp(this.wellBucketMesh.position.y, this.progress?.wellCompleted ? 1.38 : 1.65, 4.5, dt);
    }
    this.npcRigs.forEach((n) => {
      if (n.rig.group.visible) {
        n.rig.updateAnimation({
          dt,
          elapsed: this.elapsed,
          horizontalSpeed: 0,
          isCrouching: false,
          flashlightOn: false,
          alive: true,
          yaw: n.rig.group.rotation.y,
          pitch: 0,
        });
      }
    });
    this.stairGateMesh.position.y = THREE.MathUtils.damp(this.stairGateMesh.position.y, this.progress?.stairGateUnlocked ? 3.6 : 1.1, 4.5, dt);
    this.trapdoorMesh.position.y = THREE.MathUtils.damp(this.trapdoorMesh.position.y, this.progress?.trapdoorUnlocked ? 3.6 : 1.1, 4.5, dt);

    const fOpen = this.progress?.houseDoorUnlocked ? 1 : 0;
    this.frontDoorLeft.rotation.y = THREE.MathUtils.damp(this.frontDoorLeft.rotation.y, -fOpen * 1.85, 4.5, dt);
    this.frontDoorRight.rotation.y = THREE.MathUtils.damp(this.frontDoorRight.rotation.y, fOpen * 1.85, 4.5, dt);
    const rOpen = this.progress?.backDoorUnlocked ? 1 : 0;
    this.rearDoorLeft.rotation.y = THREE.MathUtils.damp(this.rearDoorLeft.rotation.y, rOpen * 1.85, 4.5, dt);
    this.rearDoorRight.rotation.y = THREE.MathUtils.damp(this.rearDoorRight.rotation.y, -rOpen * 1.85, 4.5, dt);
    const bgOpen = this.progress?.courtyardCleared ? 1 : 0;
    this.backGateLeft.rotation.y = THREE.MathUtils.damp(this.backGateLeft.rotation.y, -bgOpen * 1.85, 4.5, dt);
    this.backGateRight.rotation.y = THREE.MathUtils.damp(this.backGateRight.rotation.y, bgOpen * 1.85, 4.5, dt);

    if (this.rockingChairAmp > 0.002) {
      this.rockingChairAmp = THREE.MathUtils.damp(this.rockingChairAmp, 0, 0.75, dt);
      this.rockingChairGroup.rotation.x = Math.sin(this.elapsed * 3.4) * this.rockingChairAmp;
    }

    // Gentle wind sway on hanging ribbons, laundry & instanced bamboo/cogon grass
    this.hangingRibbons.forEach((r, idx) => {
      r.rotation.z = Math.sin(this.elapsed * 2.1 + idx * 0.9) * 0.14;
    });
    this.laundryLines.forEach((c, idx) => {
      c.rotation.x = Math.sin(this.elapsed * 1.65 + idx * 1.1) * 0.12;
    });
    if (this.bambooInstMesh) {
      this.bambooInstMesh.rotation.z = Math.sin(this.elapsed * 0.55) * 0.008;
    }
    if (this.grassInstMesh) {
      this.grassInstMesh.rotation.z = Math.sin(this.elapsed * 1.15) * 0.015;
    }

    // Drifting ground mist sheets & glowing brass floor seals / Balete ritual circle
    this.mistSheets.forEach((sheet, idx) => {
      sheet.position.x += Math.sin(this.elapsed * 0.14 + idx * 1.3) * 0.16 * dt;
      sheet.position.z += Math.cos(this.elapsed * 0.11 + idx * 0.9) * 0.12 * dt;
    });
    (['plate_dining', 'plate_sala', 'plate_upper'] as CoopHoldStation[]).forEach((sid) => {
      const mesh = this.sealMeshes[sid];
      if (!mesh) return;
      const active = this.isStationHeld(sid) || Boolean(this.progress?.stairSealsUnlocked);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = active ? 1.15 : 0.35 + Math.sin(this.elapsed * 2.5) * 0.1;
      mat.emissive.setHex(this.progress?.stairSealsUnlocked ? 0x065f46 : active ? 0xd97706 : 0x5c3a0a);
    });
    if (this.brazierCircleMesh) {
      const mat = this.brazierCircleMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = this.isStationHeld('brazier_circle')
        ? 0.55 + Math.sin(this.elapsed * 5) * 0.15
        : 0.18 + Math.sin(this.elapsed * 1.8) * 0.05;
    }

    // Smooth chapter-based FogExp2 transitions (rainy road -> amber house -> crimson blackout -> golden dawn)
    const targetDawn = this.progress?.dawnBreaking ? 1 : 0;
    this.dawnBlend = THREE.MathUtils.damp(this.dawnBlend, targetDawn, 0.65, dt);
    if (this.scene.fog instanceof THREE.FogExp2 && this.scene.background instanceof THREE.Color) {
      if (this.progress?.houseBlackout && !this.progress.dawnBreaking) {
        _targetFogColor.copy(_blackoutFogColor);
      } else if (this.currentFloor === 'ground' || this.currentFloor === 'upper') {
        _targetFogColor.copy(_houseFogColor);
      } else {
        _targetFogColor.copy(_nightFogColor);
      }
      _targetFogColor.lerp(_dawnFogColor, this.dawnBlend);
      this.scene.fog.color.lerp(_targetFogColor, Math.min(1, dt * 1.4));
      this.scene.background.copy(this.scene.fog.color);
      this.scene.fog.density = THREE.MathUtils.lerp(
        this.progress?.houseBlackout ? 0.044 : 0.035,
        0.02,
        this.dawnBlend
      );
    }
    this.hemiLight.color.lerpColors(_nightHemiSky, _dawnHemiSky, this.dawnBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.56, 0.88, this.dawnBlend);
    this.moonLight.color.lerpColors(_nightMoon, _dawnSun, this.dawnBlend);
    this.moonLight.intensity = THREE.MathUtils.lerp(0.68, 1.15, this.dawnBlend);

    const blackout = Boolean(this.progress?.houseBlackout);
    const hasPower = Boolean(this.progress?.generatorRestored);
    this.waitingShedLight.intensity = 4.6 + Math.sin(this.elapsed * 9) * 0.45;
    this.plazaLight.intensity = hasPower ? 4.8 + Math.sin(this.elapsed * 7) * 0.35 : 1.1 + (Math.sin(this.elapsed * 19) > 0.94 ? 1.5 : 0);
    this.outpostLight.intensity = 2.6 + Math.sin(this.elapsed * 11) * 0.25;
    this.chapelLight.intensity = 2.5 + Math.sin(this.elapsed * 8) * 0.3;
    this.capizLight.intensity = blackout ? 0 : 3.6 + Math.sin(this.elapsed * 5) * 0.35;
    this.salaLight.intensity = blackout ? 0 : 2.6 + Math.sin(this.elapsed * 9.5) * 0.25;
    this.upperLight.intensity = blackout ? 0 : 2.3 + Math.sin(this.elapsed * 7.2) * 0.25;
    this.basementLight.intensity = blackout ? 0 : 2.8 + Math.sin(this.elapsed * 12) * 0.3;
    this.brazierLight.intensity = 3.8 + Math.sin(this.elapsed * 14) * 0.5;
    this.dawnLight.intensity = 2.4 + this.dawnBlend * 3.2;

    // Spin pooled ping markers & auto-hide after 12s (zero scene.remove!)
    const wallNow = Date.now();
    this.pingPool.forEach((pv) => {
      if (!pv.active || !pv.ping) return;
      pv.mesh.rotation.y += dt * 2.4;
      if (wallNow - pv.ping.createdAt > 12000) {
        pv.active = false;
        pv.ping = null;
        pv.mesh.visible = false;
      }
    });
  }

  private updateGameplay(dt: number, now: number): void {
    if (this.keysPressed['ArrowLeft']) this.yaw += 2.1 * dt;
    if (this.keysPressed['ArrowRight']) this.yaw -= 2.1 * dt;
    if (this.keysPressed['ArrowUp']) this.pitch = Math.min(Math.PI / 2.2, this.pitch + 1.5 * dt);
    if (this.keysPressed['ArrowDown']) this.pitch = Math.max(-Math.PI / 2.2, this.pitch - 1.5 * dt);

    if (this.jumpscareTimer > 0) {
      this.jumpscareTimer -= dt;
      this.cameraShake = Math.max(this.cameraShake, 0.35);
      if (this.jumpscareTimer <= 0) this.jumpscareEntity = null;
    }

    const groundInfo = this.computeFloorHeight(this.playerPos.x, this.playerPos.z);
    this.currentFloor = groundInfo.floor;
    const indoors = this.currentFloor === 'ground' || this.currentFloor === 'upper';

    let inTallGrass = false;
    if (this.isCrouching && !indoors) {
      for (const gz of this.tallGrassZones) {
        if (Math.hypot(this.playerPos.x - gz.x, this.playerPos.z - gz.z) < gz.r) {
          inTallGrass = true;
          break;
        }
      }
    }

    let noiseLevel = this.flashlightNoisePulse;
    let moving = false;
    let sprinting = false;
    let strafeInput = 0;

    if (this.isSpirit) {
      // Haunted Spectator Spirit glides freely through fog and walls to scout for friends!
      const fInput = (this.keysPressed['KeyW'] ? 1 : 0) - (this.keysPressed['KeyS'] ? 1 : 0);
      const rInput = (this.keysPressed['KeyD'] ? 1 : 0) - (this.keysPressed['KeyA'] ? 1 : 0);
      if (fInput !== 0 || rInput !== 0) {
        _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        _moveDir.set(0, 0, 0).addScaledVector(_forward, fInput).addScaledVector(_right, rInput).normalize();
        this.playerPos.x += _moveDir.x * 7.2 * dt;
        this.playerPos.z += _moveDir.z * 7.2 * dt;
      }
      if (this.spiritCooldown > 0) this.spiritCooldown = Math.max(0, this.spiritCooldown - dt);
    } else if (this.isPossessed) {
      // Brief 3s possession hijack: slowly forces player forward toward the group!
      this.possessionTimer -= dt;
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const nx = this.playerPos.x + _forward.x * 2.4 * dt;
      const nz = this.playerPos.z + _forward.z * 2.4 * dt;
      if (!this.collidesAt(nx, this.playerPos.z, 0.42)) this.playerPos.x = nx;
      if (!this.collidesAt(this.playerPos.x, nz, 0.42)) this.playerPos.z = nz;
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      if (this.possessionTimer <= 0) this.isPossessed = false;
    } else if (this.downed && !this.isModalOpen()) {
      // Downed crawl + 45s bleedout into Haunted Spectator Spirit!
      this.downedTimeLeft = Math.max(0, this.downedTimeLeft - dt);
      const fInput = (this.keysPressed['KeyW'] ? 1 : 0) - (this.keysPressed['KeyS'] ? 1 : 0);
      const rInput = (this.keysPressed['KeyD'] ? 1 : 0) - (this.keysPressed['KeyA'] ? 1 : 0);
      if (fInput !== 0 || rInput !== 0) {
        _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        _moveDir.set(0, 0, 0).addScaledVector(_forward, fInput).addScaledVector(_right, rInput).normalize();
        const nx = this.playerPos.x + _moveDir.x * 0.95 * dt;
        const nz = this.playerPos.z + _moveDir.z * 0.95 * dt;
        if (!this.collidesAt(nx, this.playerPos.z, 0.42)) this.playerPos.x = nx;
        if (!this.collidesAt(this.playerPos.x, nz, 0.42)) this.playerPos.z = nz;
      }
      if (this.downedTimeLeft <= 0 && !this.isSpirit) {
        this.isSpirit = true;
        this.flashlightOn = false;
        this.callbacks.onStorySubtitle({
          id: `spirit-${Date.now()}`,
          speaker: 'Haunted Spirit',
          text: 'Your body fell to the fog. Glide freely and press [SPACE] every 20s to chime and warn your squad.',
          style: 'narrative',
          durationMs: 5500,
        });
      }
    } else if (!this.isHiding && !this.downed && !this.isModalOpen()) {
      const fInput = (this.keysPressed['KeyW'] ? 1 : 0) - (this.keysPressed['KeyS'] ? 1 : 0);
      const rInput = (this.keysPressed['KeyD'] ? 1 : 0) - (this.keysPressed['KeyA'] ? 1 : 0);
      strafeInput = rInput;
      if (fInput !== 0 || rInput !== 0) {
        moving = true;
        sprinting = Boolean((this.keysPressed['ShiftLeft'] || this.keysPressed['ShiftRight']) && !this.isCrouching && this.stamina > 6);
        const speed = this.isCrouching ? 2.15 : sprinting ? 6.15 : 3.9;
        noiseLevel = Math.max(noiseLevel, this.isCrouching ? 0.1 : sprinting ? 1.0 : 0.48);

        _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        _moveDir.set(0, 0, 0).addScaledVector(_forward, fInput).addScaledVector(_right, rInput).normalize();
        const nextX = this.playerPos.x + _moveDir.x * speed * dt;
        const nextZ = this.playerPos.z + _moveDir.z * speed * dt;
        if (!this.collidesAt(nextX, this.playerPos.z, 0.42)) this.playerPos.x = nextX;
        if (!this.collidesAt(this.playerPos.x, nextZ, 0.42)) this.playerPos.z = nextZ;

        // Creaky floorboard & broken glass hazards (crouching C crosses safely!)
        if (!this.isCrouching && this.creakCooldown <= 0 && indoors) {
          for (const h of this.floorHazards) {
            if (h.floor === this.currentFloor && Math.hypot(this.playerPos.x - h.x, this.playerPos.z - h.z) < h.r) {
              this.creakCooldown = 2.8;
              this.creakAlertTimer = 1.6;
              noiseLevel = 1.0;
              this.audio.playCreakHazard(h.isGlass);
              this.entities.forEach((ent) => {
                if (ent.active && Math.hypot(ent.group.position.x - this.playerPos.x, ent.group.position.z - this.playerPos.z) < 26) {
                  ent.forceInvestigate(this.playerPos, 7.5);
                }
              });
              break;
            }
          }
        }

        this.headBobPhase += dt * (sprinting ? 11.5 : this.isCrouching ? 5.2 : 8.0);
        this.footstepAcc += dt * (sprinting ? 2.8 : this.isCrouching ? 1.2 : 1.9);
        if (this.footstepAcc >= 1) {
          this.footstepAcc = 0;
          const surface: 'asphalt' | 'wood' | 'bamboo' | 'grass' = indoors
            ? 'wood'
            : inTallGrass
              ? 'grass'
              : this.playerPos.z < -30 && this.playerPos.z > -59
                ? 'bamboo'
                : 'asphalt';
          this.audio.playFootstep(indoors, sprinting, this.isCrouching, surface);
        }
      }
    }
    if (this.creakCooldown > 0) this.creakCooldown = Math.max(0, this.creakCooldown - dt);
    if (this.creakAlertTimer > 0) this.creakAlertTimer = Math.max(0, this.creakAlertTimer - dt);
    if (this.polaroidFlashAlpha > 0) this.polaroidFlashAlpha = Math.max(0, this.polaroidFlashAlpha - dt * 2.8);
    if (this.oracionRevealTimer > 0) {
      this.oracionRevealTimer = Math.max(0, this.oracionRevealTimer - dt);
      if (this.oracionRevealTimer <= 0) this.oracionClueMeshes.forEach((m) => (m.visible = false));
    }
    this.spiritBeaconMeshes.forEach((b) => {
      if (b.timer > 0) {
        b.timer -= dt;
        const s = 1 + (4.5 - b.timer) * 0.45;
        b.mesh.scale.setScalar(s);
        if (b.timer <= 0) b.mesh.visible = false;
      }
    });
    if (this.radioActive) {
      this.radioBattery = Math.max(0, this.radioBattery - 4.2 * dt);
      if (this.radioBattery <= 0) {
        this.radioActive = false;
        this.audio.setRadioStatic(false);
        this.audio.playRadioBeep(false);
      }
    }

    if (sprinting) this.stamina = Math.max(0, this.stamina - 22 * dt);
    else this.stamina = Math.min(100, this.stamina + (moving ? 12 : 20) * dt);

    // Smooth crouch height transition (1.65m standing <-> 0.95m crouched)
    const eyeOffset = this.isHiding ? 1.48 : this.isCrouching ? 0.95 : 1.65;
    const targetEyeY = groundInfo.y + eyeOffset;
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetEyeY, 10, dt);

    // Smooth vertical + horizontal sine-wave camera bob (idle gentle breathing -> walk -> sprint)
    const bobAmpY = this.isHiding ? 0.008 : moving ? (sprinting ? 0.068 : 0.034) : 0.011;
    const bobAmpX = this.isHiding ? 0 : moving ? (sprinting ? 0.032 : 0.016) : 0;
    const bobFreq = moving ? this.headBobPhase : this.elapsed * 1.6;
    const bobY = Math.sin(bobFreq) * bobAmpY;
    const bobX = Math.cos(bobFreq * 0.5) * bobAmpX;

    // Subtle strafe roll tilt (A/D)
    const targetRoll = -strafeInput * (sprinting ? 0.032 : 0.018);
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 9, dt);

    // Dynamic FOV (72° idle/walk -> 80° sprint -> 52° Right-Click / Z zoom; fast 72° -> 38° jumpscare punch!)
    const zoomHeld = this.isZooming || Boolean(this.keysPressed['KeyZ']);
    const targetFov =
      this.jumpscareTimer > 0.25
        ? 38
        : zoomHeld && !this.isModalOpen()
          ? 52
          : sprinting
            ? 80
            : 72;
    this.currentFov = THREE.MathUtils.damp(
      this.currentFov,
      targetFov,
      this.jumpscareTimer > 0.25 ? 24 : zoomHeld ? 11 : 7,
      dt
    );
    if (Math.abs(this.camera.fov - this.currentFov) > 0.04) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Aggressive camera snap toward entity face with erratic micro-jitter during jumpscare
    if (this.jumpscareTimer > 0.35) {
      const dx = this.jumpscareFocusPos.x - this.playerPos.x;
      const dz = this.jumpscareFocusPos.z - this.playerPos.z;
      const lookYaw = Math.atan2(-dx, -dz);
      const diff = ((lookYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.yaw += diff * Math.min(1, dt * 18);
      this.pitch = THREE.MathUtils.damp(this.pitch, 0.05 + (Math.random() - 0.5) * 0.14, 18, dt);
    }

    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.15);
    const jitter = this.jumpscareTimer > 0 ? 0.24 : 0.14;
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
    this.camera.position.set(
      this.playerPos.x + _right.x * bobX + (Math.random() - 0.5) * this.cameraShake * jitter,
      this.playerPos.y + bobY + (Math.random() - 0.5) * this.cameraShake * jitter,
      this.playerPos.z + _right.z * bobX
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = this.cameraRoll + (this.jumpscareTimer > 0 ? (Math.random() - 0.5) * 0.12 : 0);

    _camDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    // Sync Web Audio 3D AudioListener to player's live camera position & orientation
    this.audio.updateListener(this.camera.position, _camDir, this.camera.up);

    if (this.upstairsElenaSilhouette.visible && indoors) this.upstairsElenaSilhouette.visible = false;
    if (!this.rockingChairTriggered && this.flashlightOn && this.currentFloor === 'upper') {
      if (Math.hypot(this.playerPos.x - 9.5, this.playerPos.z - -5.8) < 8.5) {
        _toProp.set(9.5, 5.1, -5.8).sub(this.camera.position).normalize();
        if (_camDir.dot(_toProp) > 0.9) {
          this.rockingChairTriggered = true;
          this.rockingChairAmp = 0.24;
          this.audio.playRockingCreak();
          this.callbacks.onStorySubtitle(getStoryBeatSubtitle('veil_creak'));
        }
      }
    }
    if (this.progress?.act === 3 && !this.progress.baleteEntered && this.playerPos.z < -58.5) {
      this.callbacks.onPickupDelta('enter_balete', { kind: 'enter_balete', playerName: this.localPlayerName });
    }
    if (this.crimsonFlash > 0) this.crimsonFlash = Math.max(0, this.crimsonFlash - dt * 0.9);
    if (this.flashlightNoisePulse > 0) this.flashlightNoisePulse = Math.max(0, this.flashlightNoisePulse - dt * 1.4);

    const nearest = this.findNearestInteractable();
    this.updateHoldInteractions(dt, nearest);

    // STRICT 3-CONDITION GAZE CHECK on Elena (NO instant loss on peripheral/distant sight!):
    // 1. Distance <= 11m
    // 2. Center vision cone dot >= 0.90
    // 3. Unobstructed Line-of-Sight raycast (no walls/doors blocking view)
    let gazeTerror = 0;
    const kaperosa = this.entities.find((e) => e.type === 'kaperosa');
    if (kaperosa && kaperosa.active && !this.isHiding) {
      const kDist = Math.hypot(kaperosa.group.position.x - this.playerPos.x, kaperosa.group.position.z - this.playerPos.z);
      if (kDist <= 11.0 && Math.abs(kaperosa.group.position.y - groundInfo.y) < 2.2) {
        _toEntity.set(kaperosa.group.position.x, kaperosa.group.position.y + 1.55, kaperosa.group.position.z).sub(this.camera.position);
        const rawDist = _toEntity.length();
        _toEntity.divideScalar(Math.max(0.01, rawDist));
        const dot = _camDir.dot(_toEntity);
        if (dot >= 0.90) {
          this.losRaycaster.set(this.camera.position, _toEntity);
          this.losRaycaster.far = rawDist - 0.3;
          const hits = this.losRaycaster.intersectObjects(this.losOccluders, false);
          if (hits.length === 0) {
            gazeTerror = THREE.MathUtils.clamp(((dot - 0.90) / 0.10) * (1 - kDist / 13.5), 0.15, 1.0);
          }
        }
      }
    }

    const playerCount = this.progress?.totalPlayers ?? 1;
    const dualThreatActive = playerCount >= 6 && (this.progress?.act ?? 1) >= 2;
    const chapelHoldoutActive = Boolean(this.progress?.chapelHoldoutActive);

    // Authoritative one-shot Chapel Bell Holdout timer (14s total, max 4 tolls every 3.5s)
    if (
      this.isAuthoritative &&
      this.progress?.chapelHoldoutActive &&
      !this.progress.chapelBellCompleted
    ) {
      this.progress.chapelBellTimer = Math.max(0, (this.progress.chapelBellTimer || this.progress.chapelHoldoutRemaining) - dt);
      this.progress.chapelHoldoutRemaining = this.progress.chapelBellTimer;
      this.chapelHoldoutBellAcc += dt;
      if (this.chapelHoldoutBellAcc >= 3.5 && this.chapelBellTolls < 4 && this.progress.chapelBellTimer > 0) {
        this.chapelHoldoutBellAcc = 0;
        this.chapelBellTolls += 1;
        this.audio.playChapelBell3D({ x: -14.8, y: 5.0, z: 29.0 });
      }
      if (this.progress.chapelBellTimer <= 0) {
        this.progress.chapelBellCompleted = true;
        this.progress.chapelHoldoutActive = false;
        this.audio.stopChapelBell();
        this.callbacks.onChapelComplete?.();
        this.callbacks.onWorldAction({ kind: 'complete_chapel_holdout' });
      }
    }

    // Authoritative Brass Floor Seals simultaneous check (Ch. 3)
    if (
      this.isAuthoritative &&
      this.progress &&
      !this.progress.stairSealsUnlocked &&
      this.countActiveSeals() >= this.progress.requiredSeals
    ) {
      this.callbacks.onWorldAction({ kind: 'unlock_stair_seals', playerName: this.localPlayerName });
    }

    // Host-authoritative Isolation tracking (>22m from nearest alive teammate!)
    let isolatedPos: THREE.Vector3 | null = null;
    if (this.isAuthoritative && now - this.lastIsolationCheck > 800) {
      this.lastIsolationCheck = now;
      const isolatedIds: string[] = [];
      if (this.remoteAvatars.size > 0) {
        let nearestToLocal = Infinity;
        this.remoteAvatars.forEach((av) => {
          if (!av.state.alive) return;
          nearestToLocal = Math.min(
            nearestToLocal,
            Math.hypot(av.group.position.x - this.playerPos.x, av.group.position.z - this.playerPos.z)
          );
        });
        if (nearestToLocal > 22 && !this.downed) isolatedIds.push(this.localPlayerId);

        this.remoteAvatars.forEach((av) => {
          if (!av.state.alive) return;
          let minD = Math.hypot(av.group.position.x - this.playerPos.x, av.group.position.z - this.playerPos.z);
          this.remoteAvatars.forEach((other) => {
            if (other.state.id === av.state.id || !other.state.alive) return;
            minD = Math.min(minD, Math.hypot(av.group.position.x - other.group.position.x, av.group.position.z - other.group.position.z));
          });
          if (minD > 22) isolatedIds.push(av.state.id);
        });
      }
      this.isIsolated = isolatedIds.includes(this.localPlayerId);
      this.callbacks.onIsolationChanged?.(isolatedIds);
    }
    if (this.progress?.isolatedPlayerIds?.length) {
      const targetId = this.progress.isolatedPlayerIds[0];
      if (targetId === this.localPlayerId) {
        isolatedPos = this.playerPos;
      } else {
        const av = this.remoteAvatars.get(targetId);
        if (av) isolatedPos = _isolatedPosTmp.copy(av.group.position);
      }
    }

    const playerVisible = !this.isHiding && !inTallGrass && !this.downed && !this.isSpirit;
    if (this.gaseraOn && this.hasGasera) noiseLevel = Math.max(noiseLevel, 0.72);
    let closestEntityDist = 999;
    let silenceCue = false;

    for (const ent of this.entities) {
      ent.update({
        dt,
        elapsed: this.elapsed,
        playerPos: this.playerPos,
        playerVisible,
        playerNoiseLevel: noiseLevel * (this.isIsolated ? 1.3 : 1.0),
        playerStaringAtKaperosa: gazeTerror,
        act: this.progress?.act ?? 1,
        stage: this.progress?.stage ?? 'ch1_bridge',
        houseBlackout: Boolean(this.progress?.houseBlackout),
        dawnBreaking: Boolean(this.progress?.dawnBreaking),
        ritualStepsDone: this.progress?.ritualStepsDone ?? 0,
        isAuthoritative: this.isAuthoritative,
        playerCount,
        isolatedPlayerPos: isolatedPos,
        dualThreatActive,
        chapelHoldoutActive,
        isBlocked: (x, z, y) => this.collidesAtForEntity(x, z, y),
        onInvestigateStart: (e) => {
          const d = Math.hypot(e.group.position.x - this.playerPos.x, e.group.position.z - this.playerPos.z);
          if (d < 26) {
            this.audio.playEntityWhisper3D(e.type, e.group.position, Math.max(0.35, 1 - d / 28));
            this.callbacks.onEntityWhisper(getEntityWhisperSubtitle(e.type, 'investigate'));
          }
        },
        onChaseStart: (e) => {
          this.audio.playChaseStinger();
          this.audio.playEntityWhisper3D(e.type, e.group.position, 0.95);
          this.callbacks.onEntityWhisper(getEntityWhisperSubtitle(e.type, 'chase'));
        },
        onPlayerCaught: (e) => {
          this.jumpscareFocusPos.copy(e.group.position);
          this.triggerJumpscare(e.type);
        },
        onTikbalangHoofStep: (worldPos) => {
          const d = Math.hypot(worldPos.x - this.playerPos.x, worldPos.z - this.playerPos.z);
          if (d < 32) {
            this.audio.playSpatialHoofbeat3D(worldPos, Math.max(0.18, 1 - d / 32) * 0.95);
          }
        },
        onEntityFootstep: (e, worldPos) => {
          if (e.type !== 'kaperosa') return;
          const d = Math.hypot(worldPos.x - this.playerPos.x, worldPos.z - this.playerPos.z);
          if (d < 22) {
            this.audio.playEntityFootstep3D(worldPos, Math.max(0.14, 1 - d / 22));
          }
        },
        onTikbalangSilenceCue: (active) => {
          if (active) silenceCue = true;
        },
      });
      if (!ent.active) continue;
      const dist = Math.hypot(ent.group.position.x - this.playerPos.x, ent.group.position.z - this.playerPos.z);
      if (dist < closestEntityDist) closestEntityDist = dist;
      if (ent.type === 'manananggal' && dist < 26 && Math.sin(this.elapsed * 3.4) > 0.96) {
        this.audio.playManananggalSweep3D(
          { x: ent.group.position.x, y: ent.group.position.y + 3.2, z: ent.group.position.z },
          Math.max(0.28, 1 - dist / 26)
        );
      }
    }
    this.deadSilenceActive = silenceCue;

    // Weighted Random Scares (cooldown protected: 1 every 45–90s)
    this.updateRandomScares(dt, indoors, sprinting);

    // Aparador Spacebar Heartbeat Minigame activates when hiding while entity is close (< 9.5m)
    this.heartbeatGameActive = this.isHiding && closestEntityDist < 9.5;
    if (this.heartbeatGameActive) {
      this.heartbeatCursor += this.heartbeatDir * dt * 1.15;
      if (this.heartbeatCursor >= 1) { this.heartbeatCursor = 1; this.heartbeatDir = -1; }
      if (this.heartbeatCursor <= 0) { this.heartbeatCursor = 0; this.heartbeatDir = 1; }
    }
    if (this.heartbeatFeedbackTimer > 0) {
      this.heartbeatFeedbackTimer -= dt;
      if (this.heartbeatFeedbackTimer <= 0) this.heartbeatFeedback = null;
    }

    // Gradual sanity drain ONLY while staring directly at Elena (8–12%/sec) + steady +2%/sec regen when safe
    // Isolated strays (>22m from teammates) suffer gentle extra sanity tension!
    const nearTeammate = this.hasTeammateWithin(6.0);
    const dangerLevel = Math.max(0, Math.min(1, 1 - (closestEntityDist - 2) / 14));
    if (gazeTerror > 0.14) {
      const drainRate = 8 + gazeTerror * 4; // strictly 8–12%/sec!
      this.sanity = Math.max(0, this.sanity - drainRate * dt);
      this.cameraShake = Math.max(this.cameraShake, gazeTerror * 0.12);
    } else if (this.isIsolated) {
      this.sanity = Math.max(0, this.sanity - 1.1 * dt);
    } else if ((this.flashlightOn || nearTeammate) && dangerLevel < 0.35) {
      this.sanity = Math.min(100, this.sanity + (nearTeammate ? 2.6 : 2.0) * dt);
    }
    if (this.sanity <= 0 && !this.downed) {
      this.downed = true;
      this.callbacks.onSanityCollapsed();
    }

    // Real flashlight battery depletion + low-battery orange flicker + Gasera kerosene lamp glow
    if (this.flashlightOn && !this.isHiding && !this.isSpirit) {
      this.batteryLevel = Math.max(0, this.batteryLevel - 0.55 * dt);
      if (this.batteryLevel <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick(false);
      }
    }
    _flashQuat.slerp(this.camera.quaternion, Math.min(1, dt * 10.5));
    _flashDir.set(0, 0, -1).applyQuaternion(_flashQuat).normalize();
    this.flashlight.position.copy(this.camera.position);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_flashDir, 8);
    if (this.gaseraOn && this.hasGasera && !this.isHiding && !this.isSpirit) {
      // Brass Gasera provides wider warm kerosene light (attracts entities from farther!)
      this.flashlight.color.setHex(0xffb25e);
      this.flashlight.angle = Math.PI * 0.42;
      this.flashlight.intensity = 9.5 + Math.sin(this.elapsed * 14) * 1.1;
      this.flashlightCone.visible = false;
    } else if (this.flashlightOn && !this.isHiding && !this.isSpirit && this.batteryLevel > 0) {
      const lowBat = this.batteryLevel < 20;
      const dim = lowBat ? 0.35 + (this.batteryLevel / 20) * 0.65 : 1.0;
      const flicker =
        (dangerLevel > 0.6 && Math.sin(this.elapsed * 38) > 0.62) ||
        (lowBat && Math.sin(this.elapsed * 29) > 0.72)
          ? 0.22
          : 1.0;
      this.flashlight.color.setHex(lowBat ? 0xffae52 : 0xfff1dc);
      this.flashlight.angle = Math.PI * 0.25;
      this.flashlight.intensity = 12.2 * dim * flicker;
      this.flashlightCone.visible = true;
      this.flashlightCone.position.copy(this.camera.position).addScaledVector(_flashDir, 0.32);
      this.flashlightCone.quaternion.copy(_flashQuat);
    } else {
      this.flashlight.intensity = 0;
      this.flashlightCone.visible = false;
    }

    // Dynamic Event Director & Mimic Audio Call (host-authoritative pacing)
    if (this.isAuthoritative && !this.progress?.dawnBreaking) {
      if (dangerLevel > 0.55) {
        this.directorCalmTimer = 0;
        this.directorCooldown = 35;
      } else {
        if (this.directorCooldown > 0) this.directorCooldown -= dt;
        else {
          this.directorCalmTimer += dt;
          if (this.directorCalmTimer > 60) {
            this.directorCalmTimer = 0;
            this.directorCooldown = 38;
            this.mimicCallTimer = 0;
          }
        }
      }
      if ((this.progress?.totalPlayers ?? 1) > 1) {
        this.mimicCallTimer -= dt;
        if (this.mimicCallTimer <= 0) {
          this.mimicCallTimer = 55 + Math.random() * 40;
          const lines = ['Dito, tara!', 'Help me...!', 'Nandito ako...', 'Come look at this...'];
          const line = lines[Math.floor(Math.random() * lines.length)];
          const angle = this.yaw + Math.PI * (0.65 + Math.random() * 0.7);
          const mx = this.playerPos.x + Math.sin(angle) * 14;
          const mz = this.playerPos.z + Math.cos(angle) * 14;
          this.callbacks.onMimicCallTriggered?.(mx, this.playerPos.y, mz, line);
        }
      }
    }

    // Periodic sanity sample for Ending Screen "Most Scared" stat
    if (now - this.lastStatSampleAt > 8000 && !this.isSpirit) {
      this.lastStatSampleAt = now;
      this.callbacks.onStatDelta?.({ sanitySample: Math.round(this.sanity) });
    }

    // Remote Roblox-style Filipino teammate avatars
    this.remoteAvatars.forEach((av) => {
      const px = av.group.position.x;
      const pz = av.group.position.z;
      av.group.position.x = THREE.MathUtils.damp(px, av.targetPos.x, 12, dt);
      av.group.position.y = THREE.MathUtils.damp(av.group.position.y, Math.max(0, av.targetPos.y - 1.65), 12, dt);
      av.group.position.z = THREE.MathUtils.damp(pz, av.targetPos.z, 12, dt);
      const yd = ((av.state.yaw - av.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      av.group.rotation.y += yd * Math.min(1, dt * 14);
      av.group.visible = !av.state.isHiding; // keep downed teammates visible so friends can revive!
      if (av.state.isSpirit) {
        av.group.position.y += 0.35 + Math.sin(this.elapsed * 2.4) * 0.12;
      }
      this.updateRemoteVoiceSpatial(av.state.id, av.group.position, Boolean(av.state.radioActive));
      av.rig.updateAnimation({
        dt,
        elapsed: this.elapsed,
        horizontalSpeed: dt > 0.001 ? Math.hypot(av.group.position.x - px, av.group.position.z - pz) / dt : 0,
        isCrouching: av.state.isCrouching || Boolean(av.state.isDowned),
        flashlightOn: av.state.flashlightOn && !av.state.isSpirit,
        alive: av.state.alive && !av.state.isSpirit,
        yaw: av.group.rotation.y,
        pitch: av.state.pitch,
      });
    });

    // Waiting Shed AM Radio & amber streetlamp electric hum proximity
    const radioDist = Math.hypot(this.playerPos.x - this.radioPos.x, this.playerPos.z - this.radioPos.z);
    const radioProximity = Math.max(0, 1 - radioDist / 16);
    const lampDist = Math.min(
      Math.hypot(this.playerPos.x + 4.5, this.playerPos.z - 48.0),
      Math.hypot(this.playerPos.x, this.playerPos.z - 29.0)
    );
    const lampProximity = Math.max(0, 1 - lampDist / 12);
    const audioZone: 'exterior' | 'interior' | 'balete' = indoors
      ? 'interior'
      : this.playerPos.z < -58
        ? 'balete'
        : 'exterior';

    this.audio.update({
      dt,
      indoors,
      zone: audioZone,
      dangerLevel,
      gazeTerror,
      sanity: this.sanity,
      radioProximity,
      lampProximity,
      deadSilence: this.deadSilenceActive,
    });

    if (
      this.isAuthoritative &&
      this.progress &&
      this.progress.act === 3 &&
      !this.progress.dawnBreaking &&
      !this.progress.endingTriggered &&
      now - this.lastFogTick >= 1000
    ) {
      this.lastFogTick = now;
      this.callbacks.onFogTimerTick(this.progress.fogTimerSeconds - 1);
    }

    // Throttled transform sync (20Hz, co-op multiplayer ONLY — zero traffic in Solo Mode!)
    if ((this.progress?.totalPlayers ?? 1) > 1 && now - this.lastTransformEmit > 50) {
      this.lastTransformEmit = now;
      this.callbacks.onLocalPlayerTransform({
        x: this.playerPos.x,
        y: this.playerPos.y,
        z: this.playerPos.z,
        yaw: this.yaw,
        pitch: THREE.MathUtils.clamp(this.pitch, -1.1, 1.1),
        flashlightOn: this.flashlightOn,
        isCrouching: this.isCrouching,
        isHiding: this.isHiding,
        alive: !this.downed && !this.isSpirit,
        isDowned: this.downed && !this.isSpirit,
        downedTimeLeft: this.downedTimeLeft,
        isSpirit: this.isSpirit,
        isPossessed: this.isPossessed,
        radioActive: this.radioActive,
        gaseraOn: this.gaseraOn,
        batteryLevel: this.batteryLevel,
      });
    }

    if (this.isAuthoritative && now - this.lastEntitySync > 90) {
      this.lastEntitySync = now;
      this.callbacks.onEntitiesAuthoritativeSync(this.entities.map((e) => e.toSyncState()));
    }

    // Throttled React UI snapshot (~8Hz / 125ms)
    if (now - this.lastHudEmit > 125) {
      this.lastHudEmit = now;
      const { prompt, subtext } = this.resolvePromptText(nearest);
      this.callbacks.onHudUpdate({
        stamina: this.stamina,
        sanity: this.sanity,
        flashlightOn: this.flashlightOn,
        isCrouching: this.isCrouching,
        isHiding: this.isHiding,
        inTallGrass,
        pointerLocked: this.pointerLocked,
        interactionPrompt: prompt,
        interactionSubtext: subtext,
        holdProgress: this.holdProgress,
        holdLabel: this.holdLabel,
        dangerLevel,
        gazeTerror,
        zoneName: this.getZoneName(),
        activeDiary: this.activeDiary,
        activeNpcId: this.activeNpcId,
        studyLockOpen: this.studyLockOpen,
        trapdoorLockOpen: this.trapdoorLockOpen,
        brazierChoiceOpen: this.brazierChoiceOpen,
        heartbeatGameActive: this.heartbeatGameActive,
        heartbeatCursor: this.heartbeatCursor,
        heartbeatFeedback: this.heartbeatFeedback,
        jumpscareEntity: this.jumpscareEntity,
        crimsonFlash: this.crimsonFlash,
        downed: this.downed,
        grabsRemaining: this.grabsRemaining,
        isIsolated: this.isIsolated,
        dualThreatActive,
        activeHoldStation: this.localHoldStation,
        generatorHoldProgress: this.generatorHoldProgress,
        brazierHoldProgress: this.brazierHoldProgress,
        activeSealsCount: this.countActiveSeals(),
        batteryLevel: this.batteryLevel,
        batteriesHeld: this.batteriesHeld,
        hasGasera: this.hasGasera,
        gaseraOn: this.gaseraOn,
        hasPolaroid: this.hasPolaroid,
        polaroidFilm: this.polaroidFilm,
        polaroidFlashAlpha: this.polaroidFlashAlpha,
        radioActive: this.radioActive,
        radioBattery: this.radioBattery,
        isSpirit: this.isSpirit,
        spiritCooldown: this.spiritCooldown,
        downedTimeLeft: this.downedTimeLeft,
        isPossessed: this.isPossessed,
        weatherIntensity: this.weatherIntensity,
        creakAlert: this.creakAlertTimer > 0,
        screenMarkers: this.computeScreenMarkers(),
      });
    }
  }

  private hasTeammateWithin(radius: number): boolean {
    let found = false;
    this.remoteAvatars.forEach((av) => {
      if (!av.state.alive) return;
      if (Math.hypot(av.group.position.x - this.playerPos.x, av.group.position.z - this.playerPos.z) <= radius) {
        found = true;
      }
    });
    return found;
  }

  private updateRandomScares(dt: number, indoors: boolean, sprinting: boolean): void {
    // Animate active Shadow Dash silhouette darting across far doorway/road
    if (this.shadowDashTimer > 0) {
      this.shadowDashTimer -= dt;
      const t = 1 - Math.max(0, this.shadowDashTimer) / 0.65;
      this.shadowDashMesh.position.lerpVectors(this.shadowDashStart, this.shadowDashEnd, t);
      if (this.shadowDashTimer <= 0) this.shadowDashMesh.visible = false;
    }

    // Fake footsteps behind sprinting player — abruptly stop if player turns around!
    if (this.fakeFootstepsLeft > 0) {
      const turnDelta = Math.abs(
        ((this.yaw - this.fakeFootstepStartYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      );
      if (turnDelta > 1.15) {
        this.fakeFootstepsLeft = 0; // abruptly silenced!
      } else {
        this.fakeFootstepAcc -= dt;
        if (this.fakeFootstepAcc <= 0) {
          this.fakeFootstepAcc = 0.24 + Math.random() * 0.06;
          this.fakeFootstepsLeft -= 1;
          this.audio.playFakeFootstep((Math.random() - 0.5) * 0.9);
        }
      }
    }

    if (this.isHiding || this.downed || this.progress?.dawnBreaking) return;

    this.nextScareTimer -= dt;
    if (this.nextScareTimer > 0) return;

    // Cooldown protected: 1 random scare every 45–90 seconds
    this.nextScareTimer = 45 + Math.random() * 45;
    const roll = Math.random();
    const pan = Math.random() < 0.5 ? -0.78 : 0.78;

    if (sprinting && roll < 0.35) {
      this.fakeFootstepsLeft = 3;
      this.fakeFootstepAcc = 0.1;
      this.fakeFootstepStartYaw = this.yaw;
    } else if (roll < 0.58) {
      this.audio.playWindowTap(pan);
    } else if (roll < 0.8) {
      this.audio.playEarWhisper(pan);
      const whispers = [
        { tl: 'Huwag kang lilingon...', en: 'Don’t look back...' },
        { tl: 'Nandito ka na...', en: 'You are here now...' },
        { tl: 'Nasa likod mo siya...', en: 'She is behind you...' },
      ];
      const w = whispers[Math.floor(Math.random() * whispers.length)];
      this.callbacks.onEntityWhisper({
        id: `rand-whisper-${Date.now()}`,
        speaker: 'Whisper',
        tagalogText: w.tl,
        text: w.en,
        style: 'whisper',
        durationMs: 2600,
      });
    } else {
      // Distant Shadow Dash (16–20m ahead, zero unfair scream!)
      const dist = 16 + Math.random() * 4;
      _entityLookTarget.copy(this.playerPos).addScaledVector(_camDir, dist);
      const sideX = _right.x;
      const sideZ = _right.z;
      const yFloor = indoors ? (this.currentFloor === 'upper' ? 4.2 : 0) : 0;
      this.shadowDashStart.set(_entityLookTarget.x - sideX * 3.8, yFloor, _entityLookTarget.z - sideZ * 3.8);
      this.shadowDashEnd.set(_entityLookTarget.x + sideX * 3.8, yFloor, _entityLookTarget.z + sideZ * 3.8);
      this.shadowDashMesh.position.copy(this.shadowDashStart);
      this.shadowDashMesh.visible = true;
      this.shadowDashTimer = 0.65;
      this.audio.playShadowDashThump(pan * 0.5);
    }
  }

  private resolvePromptText(nearest: InteractableNode | null): { prompt: string | null; subtext: string | null } {
    if (this.isHiding) {
      return {
        prompt: this.heartbeatGameActive ? 'Tap [Space] on Pulse · [E] Exit' : 'Exit Narra Aparador',
        subtext: this.heartbeatGameActive ? 'Hold your breath while Elena pauses outside!' : 'Concealed from sight',
      };
    }
    const downedMate = this.findDownedTeammateNearby();
    if (downedMate) {
      return {
        prompt: `Hold [E] to Revive ${downedMate.state.name}`,
        subtext: 'Hold for 3 seconds to pull them back up',
      };
    }
    if (!nearest || !this.progress) return { prompt: null, subtext: null };
    if (nearest.kind === 'archway_gate' && !this.progress.boltCuttersFound) {
      return { prompt: 'Chained Archway Gate', subtext: 'Find Bolt Cutters inside Mang Kiko’s Sari-Sari Store' };
    }
    if (nearest.kind === 'well_winch' && this.wellAnimTimer > 0) {
      return { prompt: 'Well Bucket Moving...', subtext: 'Wait for the rusted bucket to surface' };
    }
    if (nearest.kind === 'well_winch' && this.progress.wellCompleted) {
      return { prompt: 'Dry Well', subtext: 'The bucket has already been raised' };
    }
    if (nearest.kind === 'well_winch') {
      return { prompt: 'Hold [E] to Lower Well Bucket', subtext: 'Pull up whatever lies at the bottom of the shaft' };
    }
    if (nearest.kind === 'crank_fuse' && !this.progress.chapelKeyFound) {
      return { prompt: 'Locked Tool Shed', subtext: 'Requires Chapel Key (light all 3 Chapel candles)' };
    }
    if (nearest.kind === 'generator' && (!this.progress.fuelCanFound || !this.progress.crankFuseFound || this.progress.extraPartsFound.length < this.progress.requiredParts)) {
      return {
        prompt: 'Gate Generator Unpowered',
        subtext:
          this.progress.requiredParts > 0
            ? `Requires Fuel Can, Crank/Fuse & ${this.progress.requiredParts - this.progress.extraPartsFound.length} more Relay Fuse(s)`
            : 'Find Fuel Can (Dry Well) & Crank/Fuse (Tool Shed)',
      };
    }
    if (nearest.kind === 'stair_gate' && (!this.progress.brassCrestFound || (this.progress.totalPlayers >= 2 && !this.progress.stairSealsUnlocked))) {
      return {
        prompt: 'Grand Staircase Locked',
        subtext: !this.progress.stairSealsUnlocked && this.progress.totalPlayers >= 2
          ? `Activate ${this.progress.requiredSeals} brass floor seals together first`
          : 'Requires Brass Crest from Servant’s Pantry',
      };
    }
    if (nearest.kind === 'altar' && (!this.progress.basementGrateCranked || this.progress.amuletsCollected.length < 3)) {
      return {
        prompt: !this.progress.basementGrateCranked
          ? 'Cellar Iron Grate Sealed'
          : `Oracion Altar (${this.progress.amuletsCollected.length}/3 Brass Amulets)`,
        subtext: !this.progress.basementGrateCranked
          ? 'Hold [E] on the Basement Grate Crank first'
          : 'Gather Sun, Crescent Moon & Crossed Key amulets',
      };
    }
    if (nearest.kind === 'balete_altar' && this.progress.incenseCollected.length < this.progress.requiredIncense) {
      return {
        prompt: `Cleansing Brazier (${this.progress.incenseCollected.length}/${this.progress.requiredIncense} Incense)`,
        subtext: `Collect all ${this.progress.requiredIncense} Blessed Incense Sticks inside the Bamboo Maze`,
      };
    }
    if (nearest.kind === 'elena_grave' && this.progress.sampaguitaCollected.length < 3) {
      return { prompt: `Elena’s Grave (${this.progress.sampaguitaCollected.length}/3 Sampaguita)`, subtext: 'Chapel pew, Kitchen sill, Master Bedroom window' };
    }
    return { prompt: nearest.label, subtext: nearest.subtext };
  }

  private triggerJumpscare(entity: EntityType): void {
    this.jumpscareEntity = entity;
    this.jumpscareTimer = 1.1;
    this.cameraShake = 0.55;
    this.crimsonFlash = 0.72;
    // Fair first-hit damage: 37% sanity loss + 8s retreat cooldown (no instant death!)
    this.sanity = Math.max(0, this.sanity - 37);
    this.grabsRemaining = Math.max(0, this.grabsRemaining - 1);
    this.audio.playJumpscare(entity);
    // Brief 3s possession hijack scare in Chapters 4–8 when caught isolated at low sanity!
    if (
      entity === 'kaperosa' &&
      this.progress &&
      this.progress.chapter >= 4 &&
      this.isIsolated &&
      this.sanity < 45 &&
      !this.downed
    ) {
      this.isPossessed = true;
      this.possessionTimer = 3.0;
    }
    if (this.sanity <= 0 || this.grabsRemaining <= 0) {
      this.downed = true;
      this.downedTimeLeft = 45;
      this.callbacks.onStatDelta?.({ timesDowned: 1 });
      this.callbacks.onLocalDowned();
    }
  }

  private collidesAtForEntity(x: number, z: number, y: number): boolean {
    const floor: FloorLevel =
      Math.abs(x) < 13 && z > -14 && z < 14
        ? y > 2.8
          ? 'upper'
          : 'ground'
        : 'exterior';
    const r = 0.45;
    for (const c of this.colliders) {
      if (!c.enabled) continue;
      if (c.floor !== floor) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
    }
    return false;
  }

  private collidesAt(x: number, z: number, radius: number): boolean {
    for (const c of this.colliders) {
      if (!c.enabled) continue;
      if (c.floor !== this.currentFloor && !(c.floor === 'exterior' && this.currentFloor === 'exterior')) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) return true;
    }
    return false;
  }

  private getZoneName(): string {
    const z = this.playerPos.z;
    if (z >= 42.5) return 'Ch. 1 · Bridge & Waiting Shed';
    if (z >= 14.5) return 'Ch. 2 · Barrio Dead Plaza';
    if (z > -14) return this.playerPos.y > 2.8 ? 'Ch. 4 · Bahay na Bato (2nd Floor)' : 'Ch. 3 · Bahay na Bato (Ground Floor)';
    if (z > -32) return 'Ch. 6 · Rear Courtyard';
    if (z > -59) return 'Ch. 7 · Red-Ribbon Bamboo Maze';
    return 'Ch. 8 · Giant Balete Clearing';
  }

  private computeScreenMarkers(): ScreenMarker[] {
    const markers: ScreenMarker[] = [];
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const projectWorld = (wx: number, wy: number, wz: number) => {
      _projVec.set(wx, wy, wz).project(this.camera);
      const visible = _projVec.z < 1 && _projVec.x > -1.05 && _projVec.x < 1.05 && _projVec.y > -1.05 && _projVec.y < 1.05;
      return { x: ((_projVec.x + 1) / 2) * w, y: (-(_projVec.y - 1) / 2) * h, visible };
    };

    this.remoteAvatars.forEach((av) => {
      if (av.state.isHiding) return;
      const dist = Math.hypot(av.group.position.x - this.playerPos.x, av.group.position.z - this.playerPos.z);
      const p = projectWorld(av.group.position.x, av.group.position.y + (av.state.alive ? 2.02 : 1.25), av.group.position.z);
      if (p.visible) {
        markers.push({
          id: av.state.id,
          label: av.state.alive ? av.state.name : `${av.state.name} (Downed)`,
          sublabel: av.state.alive ? `${Math.round(dist)}m` : 'Hold E to Revive',
          x: p.x,
          y: p.y,
          distance: dist,
          kind: 'teammate',
          color: av.state.alive ? av.state.color : '#f87171',
        });
      }
    });

    this.pingPool.forEach((pv) => {
      if (!pv.active || !pv.ping) return;
      const dist = Math.hypot(pv.ping.x - this.playerPos.x, pv.ping.z - this.playerPos.z);
      const p = projectWorld(pv.ping.x, pv.ping.y + 0.9, pv.ping.z);
      if (p.visible) markers.push({ id: pv.ping.id, label: pv.ping.label, sublabel: `${pv.ping.playerName} · ${Math.round(dist)}m`, x: p.x, y: p.y, distance: dist, kind: 'ping' });
    });
    return markers;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.releasePointerLock();
    disposeTextures(this.textures);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) this.container.removeChild(this.renderer.domElement);
  }
}
