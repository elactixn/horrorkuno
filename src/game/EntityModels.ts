import * as THREE from 'three';
import type { EntityBehavior } from './types';

export interface ArticulatedEntityRig {
  group: THREE.Group;
  updateAnimation: (params: {
    dt: number;
    elapsed: number;
    speed: number;
    behavior: EntityBehavior;
    attacking?: boolean;
    turnRate?: number;
    playerDistance?: number;
    onHoofStep?: () => void;
  }) => void;
}

export interface ArticulatedAvatarRig {
  group: THREE.Group;
  flashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  beamMesh: THREE.Mesh;
  updateAnimation: (params: {
    dt: number;
    elapsed: number;
    horizontalSpeed: number;
    isCrouching: boolean;
    flashlightOn: boolean;
    yaw: number;
    pitch: number;
  }) => void;
}

/**
 * Deterministic pseudo-noise helper for organic frayed hems & jagged cloth silhouettes.
 */
function hashNoise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Displaces lower vertices of a skirt/cloth geometry so hems look wet, jagged, and torn.
 */
function frayCylinderHem(
  geo: THREE.CylinderGeometry,
  minY: number,
  maxY: number,
  radialAmp: number,
  verticalAmp: number,
  seedOffset: number
): Float32Array {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i];
    const y = arr[i + 1];
    const z = arr[i + 2];
    const t = 1 - THREE.MathUtils.clamp((y - minY) / Math.max(0.001, maxY - minY), 0, 1);
    const angle = Math.atan2(z, x);
    const n1 = Math.sin(angle * 7 + seedOffset) * 0.5 + Math.cos(angle * 13 - seedOffset * 1.7) * 0.5;
    const n2 = hashNoise(angle * 19.3 + y * 5.1 + seedOffset) - 0.5;
    const radialScale = 1 + (n1 * 0.14 + n2 * 0.18) * t * radialAmp;
    arr[i] = x * radialScale;
    arr[i + 2] = z * radialScale;
    if (t > 0.72) {
      // Deep jagged tears along the bottom hem
      const tear = (Math.sin(angle * 9 + seedOffset) * 0.5 + n2 * 1.1) * verticalAmp * t;
      arr[i + 1] = y + tear;
    }
  }
  geo.computeVertexNormals();
  return new Float32Array(arr);
}

/**
 * Generates a damp, mud-stained linen dress texture with procedural alpha-cutout ragged lace hem.
 * Gradient creeps upward from wet dark mud (#2e2924) at hem to worn linen (#6b655a).
 */
function createRaggedLaceDressTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#6b655a');
  grad.addColorStop(0.45, '#595349');
  grad.addColorStop(0.75, '#403932');
  grad.addColorStop(1.0, '#2e2924');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical cloth folds & damp stains
  for (let x = 0; x < w; x += 6) {
    const shade = (Math.sin(x * 0.19) * 0.5 + 0.5) * 28;
    ctx.fillStyle = `rgba(22, 18, 15, ${(shade / 255) * 0.55})`;
    ctx.fillRect(x, 0, 4, h);
  }
  for (let i = 0; i < 45; i++) {
    const sx = (i * 53) % w;
    const sy = 100 + ((i * 37) % 156);
    ctx.fillStyle = 'rgba(30, 22, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 8 + (i % 14), 18 + (i % 24), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved ragged lace cutouts along lower third (alphaTest: 0.42)
  ctx.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < w; x += 2) {
    const tearDepth =
      22 +
      Math.sin(x * 0.14) * 14 +
      Math.cos(x * 0.37) * 10 +
      Math.sin(x * 0.91) * 7 +
      hashNoise(x * 2.13) * 16;
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.fillRect(x, h - tearDepth, 2, tearDepth + 2);
  }
  // Lace eyelet holes near the bottom hem
  for (let i = 0; i < 60; i++) {
    const lx = (i * 29) % w;
    const ly = h - 42 - (hashNoise(i * 7.3) * 48);
    ctx.beginPath();
    ctx.ellipse(lx, ly, 2.2 + (i % 3), 3.6 + (i % 4), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. THE WHITE LADY — ELENA SANTOS (KAPEROSA)
 * - Sculpted multi-part dress: tattered inner slip + uneven outer lace skirt (alpha-cutout ragged hem,
 *   damp mud gradient #2e2924 -> #6b655a worn linen)
 * - Hunched narrow shoulders, elongated pale neck, permanent 32° (0.5585 rad) broken-neck tilt
 * - Long bent elbows with thin splayed fingers hanging forward
 * - 26 curved dark hair strands draping over shoulders leaving ONE sunken glossy eye catching moonlight
 * - Irregular breathing twitch, gliding float bob, sudden jerky snap-turns when spotting a player
 */
export function buildKaperosaModel(): ArticulatedEntityRig {
  const group = new THREE.Group();
  const laceTex = createRaggedLaceDressTexture();

  const wetLinenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: laceTex,
    alphaTest: 0.42,
    roughness: 0.93,
    metalness: 0.04,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const stainedHemMat = new THREE.MeshStandardMaterial({
    color: 0x453e36,
    roughness: 0.95,
    metalness: 0.04,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const driedBloodTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2e0c0c,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const gauntSkinMat = new THREE.MeshStandardMaterial({
    color: 0x8f887a,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const crookedFingerMat = new THREE.MeshStandardMaterial({
    color: 0x282320,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const mattedHairMat = new THREE.MeshStandardMaterial({
    color: 0x0e0c0c,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const hollowSocketMat = new THREE.MeshStandardMaterial({
    color: 0x070606,
    roughness: 0.96,
    metalness: 0.02,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const eyePinpointMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4cc,
    emissive: 0xaabac4,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.05,
  });

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Layer 1: Inner soiled shift skirt with vertex-noise torn hem
  const innerSkirtGeo = new THREE.CylinderGeometry(0.15, 0.42, 1.38, 18, 9, true);
  innerSkirtGeo.translate(0, 0.72, 0);
  const baseInnerSkirt = frayCylinderHem(innerSkirtGeo, 0.03, 1.41, 1.15, 0.24, 1.3);
  const innerSkirt = new THREE.Mesh(innerSkirtGeo, stainedHemMat);
  innerSkirt.castShadow = true;
  bodyRoot.add(innerSkirt);

  // Layer 2: Outer frayed bridal gown shell with deeper irregular tears
  const outerSkirtGeo = new THREE.CylinderGeometry(0.18, 0.5, 1.24, 20, 9, true);
  outerSkirtGeo.translate(0, 0.84, 0);
  const baseOuterSkirt = frayCylinderHem(outerSkirtGeo, 0.22, 1.46, 1.35, 0.28, 4.7);
  const outerSkirt = new THREE.Mesh(outerSkirtGeo, wetLinenMat);
  outerSkirt.castShadow = true;
  bodyRoot.add(outerSkirt);

  // Layer 3: 10 uneven hanging wet cloth tatters clinging around her hips & hem
  const tatterStrips: { mesh: THREE.Mesh; phase: number; baseRotX: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + (hashNoise(i * 3.1) - 0.5) * 0.2;
    const stripH = 0.78 + hashNoise(i * 7.4) * 0.52;
    const stripW = 0.13 + hashNoise(i * 2.9) * 0.09;
    const stripGeo = new THREE.PlaneGeometry(stripW, stripH, 2, 5);
    stripGeo.translate(0, -stripH * 0.5, 0);
    // Taper and fray bottom of each cloth strip
    const sPos = stripGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < sPos.count; v++) {
      const sy = sPos.getY(v);
      const frac = Math.min(1, Math.abs(sy) / stripH);
      const sx = sPos.getX(v);
      sPos.setX(v, sx * (1 - frac * 0.42) + Math.sin(frac * 9 + i) * 0.025 * frac);
      sPos.setZ(v, Math.cos(frac * 6 + i * 2) * 0.03 * frac);
    }
    stripGeo.computeVertexNormals();

    const stripMat = i % 4 === 0 ? driedBloodTrimMat : i % 2 === 0 ? wetLinenMat : stainedHemMat;
    const strip = new THREE.Mesh(stripGeo, stripMat);
    const rad = 0.2 + (i % 2) * 0.03;
    strip.position.set(Math.cos(ang) * rad, 1.32 - (i % 3) * 0.05, Math.sin(ang) * rad);
    strip.rotation.y = -ang + Math.PI / 2;
    const baseRotX = 0.12 + hashNoise(i * 5.2) * 0.14;
    strip.rotation.x = baseRotX;
    bodyRoot.add(strip);
    tatterStrips.push({ mesh: strip, phase: i * 0.85, baseRotX });
  }

  // Slender, hunched antique bodice
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.34, 0);
  bodyRoot.add(torsoPivot);

  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.42, 10), wetLinenMat);
  bodice.position.y = 0.18;
  bodice.scale.set(1.05, 1, 0.78);
  const shawlWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 10, 1, true), stainedHemMat);
  shawlWrap.position.y = 0.34;
  shawlWrap.scale.set(1.08, 1, 0.82);
  torsoPivot.add(bodice, shawlWrap);

  // Articulated Neck + Recessed Gaunt Pale Face + 18 Uneven Dark Hair Strips
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.42, 0.04);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, 0.22, 8), gauntSkinMat);
  neck.position.y = 0.065;
  neck.rotation.z = 0.16;

  // Slightly recessed gaunt oval head with sunken cheekbones
  const headGeo = new THREE.IcosahedronGeometry(0.145, 2);
  const hPos = headGeo.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < hPos.count; v++) {
    let x = hPos.getX(v);
    let y = hPos.getY(v);
    let z = hPos.getZ(v);
    x *= 0.8;
    y *= 1.18;
    z *= 0.84;
    if (z > 0.04 && y < 0.04) {
      x *= 0.86;
      z -= 0.015;
    }
    hPos.setXYZ(v, x, y, z);
  }
  headGeo.computeVertexNormals();
  const faceMesh = new THREE.Mesh(headGeo, gauntSkinMat);
  faceMesh.position.set(0, 0.21, -0.01);

  // Hollow dark sockets; ONLY one sunken glossy eye peeks out catching moonlight!
  [-0.042, 0.042].forEach((ex, idx) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), hollowSocketMat);
    socket.scale.set(1.05, 0.78, 0.55);
    socket.position.set(ex, 0.225, 0.095);
    headPivot.add(socket);

    if (idx === 1) {
      // Exposed glossy eye catching moonlight
      const glossyEye = new THREE.Mesh(
        new THREE.SphereGeometry(0.017, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xd0dbe3,
          emissive: 0x9ab0bd,
          emissiveIntensity: 1.45,
          roughness: 0.08,
          metalness: 0.25,
        })
      );
      glossyEye.position.set(ex, 0.225, 0.112);
      headPivot.add(glossyEye);
    } else {
      // Left eye remains shrouded deep inside socket
      const dimGlint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), eyePinpointMat);
      dimGlint.position.set(ex, 0.225, 0.105);
      headPivot.add(dimGlint);
    }
  });

  // Recessed hollow dark mouth
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.022, 7, 7), hollowSocketMat);
  mouth.scale.set(0.8, 1.35, 0.45);
  mouth.position.set(0, 0.132, 0.092);

  // Dark matted scalp crown
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.64),
    mattedHairMat
  );
  hairCrown.scale.set(0.93, 1.15, 0.96);
  hairCrown.position.set(0, 0.23, -0.01);

  headPivot.add(neck, faceMesh, mouth, hairCrown);

  // 26 curved dark hair strands draping over shoulders & obscuring face leaving only one eye peeking
  const hairStrips: { mesh: THREE.Mesh; baseRotX: number; phase: number }[] = [];
  const hairCount = 26;
  for (let i = 0; i < hairCount; i++) {
    const ang = (i / hairCount) * Math.PI * 2;
    const isRightEyeGap = Math.sin(ang) > 0.16 && Math.sin(ang) < 0.44 && Math.cos(ang) > 0.78;
    const isFrontLeftCover = Math.sin(ang) <= 0.16 && Math.sin(ang) > -0.45 && Math.cos(ang) > 0.72;
    const strandLen = isRightEyeGap
      ? 0.18 + hashNoise(i * 4.1) * 0.08
      : isFrontLeftCover
        ? 0.56 + hashNoise(i * 5.2) * 0.22
        : 0.72 + hashNoise(i * 6.3) * 0.5;
    const strandWidth = isRightEyeGap ? 0.026 : 0.062 + hashNoise(i * 2.1) * 0.032;

    const hGeo = new THREE.PlaneGeometry(strandWidth, strandLen, 1, 6);
    hGeo.translate(0, -strandLen * 0.5, 0);
    const hp = hGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < hp.count; v++) {
      const frac = Math.min(1, Math.abs(hp.getY(v)) / strandLen);
      hp.setX(v, hp.getX(v) * (1 - frac * 0.65) + Math.sin(frac * 5 + i) * 0.016 * frac);
      hp.setZ(v, Math.sin(frac * 3.6 + i * 0.9) * 0.04 * frac);
    }
    hGeo.computeVertexNormals();

    const strand = new THREE.Mesh(hGeo, mattedHairMat);
    const rad = isRightEyeGap ? 0.128 : 0.139;
    strand.position.set(Math.sin(ang) * rad, 0.28, Math.cos(ang) * rad - 0.005);
    strand.rotation.y = ang;
    const baseRotX = isRightEyeGap ? 0.02 : 0.08 + hashNoise(i * 3.7) * 0.1;
    strand.rotation.x = baseRotX;
    headPivot.add(strand);
    hairStrips.push({ mesh: strand, baseRotX, phase: i * 0.42 });
  }

  // Torn, yellowed-grey bridal veil trailing behind her neck
  const veilGeo = new THREE.PlaneGeometry(0.46, 0.95, 3, 5);
  veilGeo.translate(0, -0.47, 0);
  const veil = new THREE.Mesh(veilGeo, stainedHemMat);
  veil.position.set(0, 0.26, -0.14);
  veil.rotation.x = 0.24;
  headPivot.add(veil);

  // Long drooping forearms with crooked dark fingers hanging limp past her waist
  const buildDroopingArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 0.34, 0.01);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.078, 0.42, 7), wetLinenMat);
    sleeve.position.set(side * 0.03, -0.2, 0.02);
    sleeve.rotation.z = side * 0.12;
    shoulder.add(sleeve);

    // Drooping rag cuff
    const cuff = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.32), stainedHemMat);
    cuff.position.set(side * 0.05, -0.42, 0.02);
    cuff.rotation.y = Math.PI / 2;
    shoulder.add(cuff);

    // Unnaturally elongated drooping forearm hanging below waist
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.05, -0.4, 0.04);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.48, 7), gauntSkinMat);
    forearm.position.set(0, -0.23, 0.06);
    forearm.rotation.x = -0.22;
    elbow.add(forearm);

    // Palm + 4 crooked elongated dark fingers
    const hand = new THREE.Group();
    hand.position.set(0, -0.46, 0.11);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.028), crookedFingerMat);
    hand.add(palm);

    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.016;
      const fLen = 0.11 + (f === 1 || f === 2 ? 0.035 : 0);
      const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, fLen, 5), crookedFingerMat);
      finger.position.set(fx, -0.075 - fLen * 0.22, 0.012);
      finger.rotation.x = -0.35 - (f % 2) * 0.18;
      finger.rotation.z = (f - 1.5) * 0.12;
      hand.add(finger);
    }

    elbow.add(hand);
    shoulder.add(elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = buildDroopingArm(-1);
  const rightArm = buildDroopingArm(1);

  // Permanent 32° (0.5585 rad) broken-neck head tilt; twitches sharply on chase/breathing
  let currentHeadTilt = 0.5585;
  let twitchTimer = 0;
  let snapYawOffset = 0;

  return {
    group,
    updateAnimation: ({ dt, elapsed, speed, behavior, attacking }) => {
      const isChase = behavior === 'chase';
      const speedNorm = Math.min(1.5, speed / 3.0);
      const swayRate = isChase ? 2.15 : 0.9 + speedNorm * 0.65;

      // Irregular breathing twitch & subtle unnatural hovering bob
      const breathIrreg = Math.sin(elapsed * 2.1) * 0.03 + Math.sin(elapsed * 5.7) * 0.012;
      bodyRoot.position.y = 0.14 + Math.sin(elapsed * (1.55 + speedNorm * 0.45)) * (0.06 + speedNorm * 0.03) + breathIrreg * 0.35;

      // Occasional sudden jerky snap-turn when hunting/alerted
      twitchTimer -= dt;
      if (twitchTimer <= 0) {
        twitchTimer = isChase ? 0.45 + Math.random() * 0.85 : 1.6 + Math.random() * 2.4;
        snapYawOffset = Math.random() < (isChase ? 0.65 : 0.25) ? (Math.random() - 0.5) * 0.44 : 0;
      }

      // Hunched narrow shoulders heave irregularly
      torsoPivot.scale.y = 1 + breathIrreg * 0.7;
      torsoPivot.rotation.z = Math.sin(elapsed * 1.15) * (0.04 + speedNorm * 0.03);
      const targetLean = isChase ? 0.24 : 0.08 + speedNorm * 0.12 + Math.sin(elapsed * 0.85) * 0.025;
      torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, targetLean, 5.5, dt);

      // Permanent 32° broken-neck tilt with subtle jerky tremor
      const targetTilt = attacking
        ? 0.42 + Math.sin(elapsed * 22) * 0.08
        : 0.5585 + (isChase ? Math.sin(elapsed * 14) * 0.055 : Math.sin(elapsed * 1.8) * 0.025);
      currentHeadTilt = THREE.MathUtils.damp(currentHeadTilt, targetTilt, 16, dt);
      headPivot.rotation.z = currentHeadTilt;
      headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, snapYawOffset, 22, dt);
      headPivot.rotation.x = attacking ? -0.18 : isChase ? -0.06 : 0.05;

      // Trailing hem drift driven by speed
      const animateSkirt = (geo: THREE.CylinderGeometry, base: Float32Array, phaseOff: number) => {
        const posAttr = geo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const amp = 0.04 + speedNorm * 0.035;
        for (let i = 0; i < arr.length; i += 3) {
          const bx = base[i];
          const by = base[i + 1];
          const bz = base[i + 2];
          const hemWeight = Math.max(0, 1 - by / 1.42);
          const wave = Math.sin(elapsed * 1.9 * swayRate + bx * 4.5 + phaseOff) * amp * hemWeight;
          const drift = Math.cos(elapsed * 1.5 * swayRate + bz * 4.0 + phaseOff) * amp * 0.9 * hemWeight;
          arr[i] = bx + wave;
          arr[i + 2] = bz + drift - speedNorm * 0.14 * hemWeight;
        }
        posAttr.needsUpdate = true;
      };
      animateSkirt(innerSkirtGeo, baseInnerSkirt, 0);
      animateSkirt(outerSkirtGeo, baseOuterSkirt, 1.4);

      tatterStrips.forEach((s) => {
        s.mesh.rotation.x = s.baseRotX + speedNorm * 0.16 + Math.sin(elapsed * 2.1 * swayRate + s.phase) * 0.09;
      });
      // Trailing hair sway lags slightly behind movement speed
      hairStrips.forEach((h) => {
        h.mesh.rotation.x = h.baseRotX + speedNorm * 0.24 + Math.sin(elapsed * 2.3 * swayRate + h.phase) * 0.075;
      });
      veil.rotation.x = 0.24 + speedNorm * 0.18 + Math.sin(elapsed * 1.9) * 0.08;

      // Faint limb drift; arms extend when accelerating into chase/attack
      const armReach = attacking ? -1.1 : isChase ? -0.52 : -0.04 - speedNorm * 0.1;
      leftArm.shoulder.rotation.x = THREE.MathUtils.damp(
        leftArm.shoulder.rotation.x,
        armReach + Math.sin(elapsed * 1.45) * 0.075,
        5,
        dt
      );
      rightArm.shoulder.rotation.x = THREE.MathUtils.damp(
        rightArm.shoulder.rotation.x,
        armReach + Math.cos(elapsed * 1.45) * 0.075,
        5,
        dt
      );
      leftArm.elbow.rotation.x = Math.sin(elapsed * 1.9 + 0.7) * 0.09;
      rightArm.elbow.rotation.x = Math.cos(elapsed * 1.9 + 0.7) * 0.09;
    },
  };
}

/**
 * 2. THE TIKBALANG — STALKER OF THE BAMBOO GROVE (~2.9m tall)
 * - Towering gaunt humanoid silhouette with elongated reverse-jointed legs
 * - Broad hunched shoulders, exposed weathered ribs, lanky clawed arms
 * - Angled horse-skull head (#6e6659) with small ember-red pinpoint eyes (#cc2200, radius 0.02m)
 * - Heavy procedural stride cycle emitting hoof-plant events for spatial stereo audio
 */
export function buildTikbalangModel(): ArticulatedEntityRig {
  const group = new THREE.Group();

  const charcoalHideMat = new THREE.MeshStandardMaterial({
    color: 0x121010,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const sinewMat = new THREE.MeshStandardMaterial({
    color: 0x2e0c0c,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const skullMat = new THREE.MeshStandardMaterial({
    color: 0x6e6659,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x9c9484,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const emberPinpointMat = new THREE.MeshStandardMaterial({
    color: 0xcc2200,
    emissive: 0xcc2200,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.05,
  });

  interface ReverseLeg {
    hip: THREE.Group;
    hock: THREE.Group;
    wasDown: boolean;
  }

  // Elongated reverse-jointed legs raising pelvis to ~1.58m
  const buildReverseLeg = (side: number): ReverseLeg => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.3, 1.58, 0);

    // Upper thigh angling forward
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.72, 7), charcoalHideMat);
    femur.position.set(0, -0.34, 0.14);
    femur.rotation.x = -0.36;
    hip.add(femur);

    // Backward-angled hock joint
    const hock = new THREE.Group();
    hock.position.set(0, -0.66, 0.25);

    const hockJoint = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 7), sinewMat);
    hock.add(hockJoint);

    // Lower shin angling sharply back
    const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.58, 7), charcoalHideMat);
    tibia.position.set(0, -0.26, -0.15);
    tibia.rotation.x = 0.54;

    // Gaunt cannon bone descending to heavy cloven hoof
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.42, 7), sinewMat);
    cannon.position.set(0, -0.68, -0.24);
    cannon.rotation.x = -0.14;

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.11, 0.16, 7), skullMat);
    hoof.position.set(0, -0.88, -0.2);

    hock.add(tibia, cannon, hoof);
    hip.add(hock);
    group.add(hip);

    return { hip, hock, wasDown: false };
  };

  const leftLeg = buildReverseLeg(-1);
  const rightLeg = buildReverseLeg(1);

  // Gaunt upper body & broad hunched shoulders (~1.58m to ~2.55m)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.58, 0);
  group.add(torsoGroup);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.17, 0.26, 8), charcoalHideMat);
  pelvis.position.y = 0.1;

  const gauntWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.58, 8), charcoalHideMat);
  gauntWaist.position.set(0, 0.46, 0.06);
  gauntWaist.rotation.x = 0.24;

  // Broad hunched upper shoulders
  const shoulders = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), charcoalHideMat);
  shoulders.scale.set(1.38, 0.92, 0.88);
  shoulders.position.set(0, 0.88, 0.18);

  const hump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), charcoalHideMat);
  hump.scale.set(1.05, 0.85, 1.15);
  hump.position.set(0, 1.04, 0.02);

  // Weathered protruding ribs + visible gaunt clavicles across chest
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.2 - i * 0.015, 0.018, 6, 10, Math.PI * 1.45),
      boneMat
    );
    rib.position.set(0, 0.42 + i * 0.13, 0.14);
    rib.rotation.x = Math.PI / 2 + 0.24;
    rib.rotation.z = -0.7;
    torsoGroup.add(rib);
  }
  [-1, 1].forEach((side) => {
    const clavicle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 6), boneMat);
    clavicle.position.set(side * 0.22, 0.96, 0.34);
    clavicle.rotation.z = side * 1.38;
    clavicle.rotation.y = side * -0.25;
    torsoGroup.add(clavicle);
  });
  torsoGroup.add(pelvis, gauntWaist, shoulders, hump);

  // Towering angled horse-skull head (~2.88m peak height)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, 0.36);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.34, 7), charcoalHideMat);
  neck.position.set(0, -0.1, -0.1);
  neck.rotation.x = 0.48;

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.28, 0.36), skullMat);
  cranium.rotation.x = 0.18;

  const snoutBridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.52), skullMat);
  snoutBridge.position.set(0, -0.13, 0.36);
  snoutBridge.rotation.x = 0.38;

  const nostrilCavity = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.1), charcoalHideMat);
  nostrilCavity.position.set(0, -0.22, 0.6);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.42), skullMat);
  jaw.position.set(0, -0.27, 0.3);
  jaw.rotation.x = 0.48;

  // Hollow eye orbits + small ember-red pinpoint eyes (radius 0.02m, emissiveIntensity 1.5)
  [-0.125, 0.125].forEach((side) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), charcoalHideMat);
    socket.position.set(side, 0.02, 0.15);

    const emberEye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 7, 7), emberPinpointMat);
    emberEye.position.set(side, 0.02, 0.192);

    // Swept gaunt equine ears / crooked antlers
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.44, 5), charcoalHideMat);
    ear.position.set(side * 0.95, 0.3, -0.06);
    ear.rotation.z = -side * 1.4;
    ear.rotation.x = -0.35;

    headGroup.add(socket, emberEye, ear);
  });

  // Coarse ragged black horse mane tufts down the hunched neck (9 dense locks)
  for (let m = 0; m < 9; m++) {
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.052 + (m % 2) * 0.014, 0.32 + (m % 3) * 0.06, 5), charcoalHideMat);
    mane.position.set(((m % 2) - 0.5) * 0.04, 0.24 - m * 0.085, -0.17 - m * 0.032);
    mane.rotation.x = -1.12 - (m % 3) * 0.08;
    mane.rotation.z = ((m % 2) - 0.5) * 0.24;
    headGroup.add(mane);
  }
  headGroup.add(neck, cranium, snoutBridge, nostrilCavity, jaw);

  // Lanky gaunt arms hanging past knees
  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.5, 0.94, 0.18);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.78, 7), charcoalHideMat);
    upper.position.set(0, -0.38, 0.06);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.82, 7), sinewMat);
    lower.position.set(0, -1.08, 0.18);
    lower.rotation.x = -0.22;
    const claws = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.26, 5), skullMat);
    claws.position.set(0, -1.52, 0.28);
    claws.rotation.x = Math.PI;
    arm.add(upper, lower, claws);
    torsoGroup.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Subtle dark mud/dust kick-up on hoof impact
  const dustCount = 20;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustVelocities = new Float32Array(dustCount * 3);
  const dustAges = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustAges[i] = 10;
    dustPositions[i * 3 + 1] = -5;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x3b352d,
    size: 0.24,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  group.add(dustPoints);

  let dustCursor = 0;
  const spawnHoofDust = (side: number) => {
    for (let k = 0; k < 5; k++) {
      const idx = dustCursor % dustCount;
      dustCursor += 1;
      dustPositions[idx * 3] = side * 0.3 + (Math.random() - 0.5) * 0.24;
      dustPositions[idx * 3 + 1] = 0.08;
      dustPositions[idx * 3 + 2] = (Math.random() - 0.5) * 0.24;
      dustVelocities[idx * 3] = (Math.random() - 0.5) * 0.9;
      dustVelocities[idx * 3 + 1] = 0.55 + Math.random() * 0.7;
      dustVelocities[idx * 3 + 2] = (Math.random() - 0.5) * 0.9 - 0.4;
      dustAges[idx] = 0;
    }
  };

  let stridePhase = 0;

  return {
    group,
    updateAnimation: ({ dt, elapsed, speed, behavior, onHoofStep }) => {
      const isChase = behavior === 'chase';
      const isInvestigate = behavior === 'investigate';
      const moving = speed > 0.25;
      const moveFactor = moving ? Math.min(1.85, Math.max(0.2, speed / 2.4)) : 0;
      if (moving) {
        stridePhase += dt * (isChase ? 9.0 : 5.0) * Math.min(1.45, moveFactor);
      }

      const sL = moving ? Math.sin(stridePhase) : 0;
      const sR = moving ? Math.sin(stridePhase + Math.PI) : 0;
      const amp = isChase ? 0.66 : moving ? 0.42 : 0.03;

      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, sL * amp, 10, dt);
      leftLeg.hock.rotation.x = THREE.MathUtils.damp(leftLeg.hock.rotation.x, -Math.max(0, sL) * 0.68, 10, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, sR * amp, 10, dt);
      rightLeg.hock.rotation.x = THREE.MathUtils.damp(rightLeg.hock.rotation.x, -Math.max(0, sR) * 0.68, 10, dt);

      const leftDown = moving && sL < -0.76;
      if (leftDown && !leftLeg.wasDown && speed > 0.35) {
        spawnHoofDust(-1);
        onHoofStep?.();
      }
      leftLeg.wasDown = leftDown;

      const rightDown = moving && sR < -0.76;
      if (rightDown && !rightLeg.wasDown && speed > 0.35) {
        spawnHoofDust(1);
        onHoofStep?.();
      }
      rightLeg.wasDown = rightDown;

      const pAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        if (dustAges[i] < 0.7) {
          dustAges[i] += dt;
          dustPositions[i * 3] += dustVelocities[i * 3] * dt;
          dustPositions[i * 3 + 1] += dustVelocities[i * 3 + 1] * dt;
          dustPositions[i * 3 + 2] += dustVelocities[i * 3 + 2] * dt;
          dustVelocities[i * 3 + 1] -= 1.35 * dt;
          if (dustPositions[i * 3 + 1] < 0.02) dustPositions[i * 3 + 1] = 0.02;
        } else {
          dustPositions[i * 3 + 1] = -5;
        }
      }
      pAttr.needsUpdate = true;

      // Subtle shoulder hunch & heavy breathing when stalking/paused
      const breathe = Math.sin(elapsed * 2.1) * 0.025;
      torsoGroup.position.y =
        1.58 + (moving ? Math.abs(Math.cos(stridePhase)) * (isChase ? 0.14 : 0.07) : breathe);
      torsoGroup.rotation.x = THREE.MathUtils.damp(
        torsoGroup.rotation.x,
        isChase ? 0.34 : isInvestigate ? 0.22 : 0.14 + breathe,
        6,
        dt
      );
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -sL * amp * 0.85, 9, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -sR * amp * 0.85, 9, dt);

      // Slow scanning head turns during INVESTIGATE pauses
      const targetHeadYaw = isInvestigate && !moving ? Math.sin(elapsed * 1.35) * 0.62 : Math.sin(elapsed * 0.9) * 0.08;
      headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadYaw, 4.5, dt);
      headGroup.rotation.x = Math.sin(elapsed * 3.8) * 0.06;
      jaw.rotation.x = 0.42 + (isChase ? 0.24 + Math.sin(elapsed * 16) * 0.09 : 0.03);
    },
  };
}

/**
 * 3. THE MANANANGGAL (Severed Flying Upper Torso — Imposing ~3.4m Wingspan)
 * - Articulated, curved, ribbed dark leathery bat wings (#1c1212) over thin bone struts (#6e6659)
 * - Heavy asymmetrical flap cycle (slow powerful downstroke, taut upward recovery)
 * - Gaunt hunched female torso, whipping matted dark hair (#0e0c0c)
 * - Trailing dark shadowed tendrils/entrails swaying beneath severed waist emitting dark ash/mist particles
 */
export function buildManananggalModel(): ArticulatedEntityRig {
  const group = new THREE.Group();

  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0x8f887a,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const tatteredClothMat = new THREE.MeshStandardMaterial({
    color: 0x3b3630,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const bruisedFleshMat = new THREE.MeshStandardMaterial({
    color: 0x2e0c0c,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const mattedHairMat = new THREE.MeshStandardMaterial({
    color: 0x0e0c0c,
    roughness: 0.92,
    metalness: 0.05,
    emissive: 0x000000,
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const leatherWingMat = new THREE.MeshStandardMaterial({
    color: 0x241414,
    roughness: 0.88,
    metalness: 0.04,
    emissive: 0x0a0404,
    emissiveIntensity: 0.1,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const wingBoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b6052,
    roughness: 0.88,
    metalness: 0.06,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const eyePinpointMat = new THREE.MeshStandardMaterial({
    color: 0xc2ab6c,
    emissive: 0xc2ab6c,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.05,
  });

  const hoverRoot = new THREE.Group();
  hoverRoot.position.y = 2.8;
  group.add(hoverRoot);

  // Gaunt hunched female upper torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.72, 10), tatteredClothMat);
  torso.position.y = 0.26;
  torso.scale.set(1.05, 1, 0.78);

  const upperChest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), paleSkinMat);
  upperChest.scale.set(1.05, 0.85, 0.75);
  upperChest.position.set(0, 0.52, 0.04);

  const severedStump = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.26, 9), bruisedFleshMat);
  severedStump.position.y = -0.18;
  hoverRoot.add(torso, upperChest, severedStump);

  // Gaunt head + pinpoint eyes + long tangled hair whipping backward
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.76, 0.1);
  hoverRoot.add(headGroup);

  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2), paleSkinMat);
  skull.scale.set(0.84, 1.15, 0.88);
  headGroup.add(skull);

  [-0.045, 0.045].forEach((ex) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 7), mattedHairMat);
    socket.position.set(ex, 0.02, 0.105);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyePinpointMat);
    eye.position.set(ex, 0.02, 0.125);
    headGroup.add(socket, eye);
  });

  // 10 whipping matted hair strips streaming back in the wind
  const hairStrands: { mesh: THREE.Mesh; phase: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const len = 0.75 + hashNoise(i * 4.9) * 0.45;
    const hGeo = new THREE.PlaneGeometry(0.085, len, 1, 4);
    hGeo.translate(0, -len * 0.5, 0);
    const strand = new THREE.Mesh(hGeo, mattedHairMat);
    const spread = ((i / 9) - 0.5) * 0.3;
    strand.position.set(spread, 0.08, -0.09);
    strand.rotation.x = 0.85 + hashNoise(i * 2.3) * 0.25;
    strand.rotation.z = spread * 0.8;
    headGroup.add(strand);
    hairStrands.push({ mesh: strand, phase: i * 0.7 });
  }

  // Clawed hunched arms reaching down beneath her flight path
  const buildArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.23, 0.54, 0.06);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.44, 7), paleSkinMat);
    upper.rotation.x = 0.65;
    upper.position.set(0, -0.16, 0.14);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.46, 7), paleSkinMat);
    fore.rotation.x = 1.15;
    fore.position.set(0, -0.34, 0.42);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 5), mattedHairMat);
    claw.rotation.x = Math.PI / 2;
    claw.position.set(0, -0.44, 0.68);
    pivot.add(upper, fore, claw);
    hoverRoot.add(pivot);
    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Imposing ~3.4m Wingspan Articulated Curved Ribbed Bat Wings (each wing spans ~1.7m!)
  const buildCurvedBatWing = (side: number) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.18, 0.5, -0.12);

    // Helper to build a slightly cambered (curved) membrane panel between 4 points
    const buildCamberedPanel = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      p3: THREE.Vector3,
      camberZ: number
    ) => {
      const geo = new THREE.PlaneGeometry(1, 1, 4, 4);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5; // 0..1 along span
        const v = 0.5 - pos.getY(i); // 0..1 top to trailing scallop
        const topX = THREE.MathUtils.lerp(p0.x, p1.x, u);
        const topY = THREE.MathUtils.lerp(p0.y, p1.y, u);
        const topZ = THREE.MathUtils.lerp(p0.z, p1.z, u);

        const botX = THREE.MathUtils.lerp(p3.x, p2.x, u);
        const botY = THREE.MathUtils.lerp(p3.y, p2.y, u);
        const botZ = THREE.MathUtils.lerp(p3.z, p2.z, u);

        // Scalloped bat trailing edge curve
        const scallop = Math.sin(u * Math.PI) * 0.18 * v;
        const archZ = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * camberZ;

        pos.setXYZ(
          i,
          THREE.MathUtils.lerp(topX, botX, v),
          THREE.MathUtils.lerp(topY, botY, v) + scallop,
          THREE.MathUtils.lerp(topZ, botZ, v) + archZ
        );
      }
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, leatherWingMat);
    };

    const addBoneStrut = (parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, rTop: number, rBot: number) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 6), wingBoneMat);
      strut.position.copy(a).add(b).multiplyScalar(0.5);
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(strut);
      // Jointed phalanges knuckle bulb
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.45, 6, 6), wingBoneMat);
      knuckle.position.copy(b);
      parent.add(knuckle);
    };

    // Inner Wing Segment (0 -> 0.84m span)
    const iA = new THREE.Vector3(0, 0.08, 0);
    const iB = new THREE.Vector3(side * 0.84, 0.36, -0.08);
    const iC = new THREE.Vector3(side * 0.76, -0.8, -0.18);
    const iD = new THREE.Vector3(0, -0.62, -0.05);

    shoulderPivot.add(buildCamberedPanel(iA, iB, iC, iD, -0.14));
    addBoneStrut(shoulderPivot, iA, iB, 0.024, 0.032);
    addBoneStrut(shoulderPivot, iB, iC, 0.015, 0.02);

    // Thumb claw spur at wrist joint
    const wristSpur = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, 5), wingBoneMat);
    wristSpur.position.set(side * 0.84, 0.44, -0.05);
    wristSpur.rotation.z = -side * 0.35;
    shoulderPivot.add(wristSpur);

    // Outer Articulated Wing Segment (0.84m -> 1.8m per side = 3.6m total wingspan!)
    const wristPivot = new THREE.Group();
    wristPivot.position.copy(iB);

    const o0 = new THREE.Vector3(0, 0, 0);
    const oTip = new THREE.Vector3(side * 0.98, 0.2, -0.16);
    const oMid = new THREE.Vector3(side * 0.68, -0.64, -0.22);
    const oInner = new THREE.Vector3(side * 0.26, -0.98, -0.18);
    const oBase = new THREE.Vector3(-side * 0.08, -1.14, -0.1);

    // Ribbed translucent membrane panels
    wristPivot.add(buildCamberedPanel(o0, oTip, oMid, oInner, -0.12));
    wristPivot.add(buildCamberedPanel(o0, oInner, oBase, new THREE.Vector3(-side * 0.08, -0.6, -0.05), -0.1));

    // Jointed phalanges bone struts fanning out from wrist
    addBoneStrut(wristPivot, o0, oTip, 0.015, 0.024);
    addBoneStrut(wristPivot, o0, oMid, 0.011, 0.017);
    addBoneStrut(wristPivot, o0, oInner, 0.011, 0.016);
    addBoneStrut(wristPivot, o0, oBase, 0.01, 0.015);

    shoulderPivot.add(wristPivot);
    hoverRoot.add(shoulderPivot);
    return { shoulderPivot, wristPivot };
  };

  const leftWing = buildCurvedBatWing(-1);
  const rightWing = buildCurvedBatWing(1);

  // Trailing dark shadowed tendrils / entrails swaying beneath her severed waist
  const tendrils: { mesh: THREE.Mesh; phase: number; baseRotX: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const tLen = 0.95 + hashNoise(i * 5.7) * 0.85;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((hashNoise(i * 1.9) - 0.5) * 0.14, -tLen * 0.35, -0.06),
      new THREE.Vector3((hashNoise(i * 3.3) - 0.5) * 0.18, -tLen * 0.72, -0.16),
      new THREE.Vector3((hashNoise(i * 7.1) - 0.5) * 0.14, -tLen, -0.26),
    ]);
    const tGeo = new THREE.TubeGeometry(curve, 8, 0.018 + (i % 3) * 0.009, 5, false);
    const tendril = new THREE.Mesh(tGeo, i % 2 === 0 ? bruisedFleshMat : mattedHairMat);
    const ang = (i / 9) * Math.PI * 2;
    tendril.position.set(Math.cos(ang) * 0.1, -0.24, Math.sin(ang) * 0.1);
    hoverRoot.add(tendril);
    tendrils.push({ mesh: tendril, phase: i * 0.95, baseRotX: 0.18 + (i % 3) * 0.08 });
  }

  // Faint dark ash / mist particles drifting from her severed waist
  const ashCount = 30;
  const ashPos = new Float32Array(ashCount * 3);
  for (let i = 0; i < ashCount; i++) {
    ashPos[i * 3] = (Math.random() - 0.5) * 0.65;
    ashPos[i * 3 + 1] = -0.25 - Math.random() * 1.8;
    ashPos[i * 3 + 2] = (Math.random() - 0.5) * 0.65;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  const ashPoints = new THREE.Points(
    ashGeo,
    new THREE.PointsMaterial({
      color: 0x1a1616,
      size: 0.28,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  ashPoints.frustumCulled = false;
  hoverRoot.add(ashPoints);

  return {
    group,
    updateAnimation: ({ dt, elapsed, speed, behavior, turnRate = 0 }) => {
      const isChase = behavior === 'chase';
      const cycleRate = isChase ? 3.85 : 2.25 + Math.min(0.6, speed * 0.12);

      // Heavy asymmetrical bat flap with secondary outer-wing droop on upstroke
      const phase = (elapsed * cycleRate) % (Math.PI * 2);
      const asym = Math.sin(phase) + 0.36 * Math.sin(phase * 2 - 0.42);
      const upstrokeDroop = Math.max(0, Math.cos(phase)) * 0.26;
      const outerLag = Math.sin(phase - 0.78) + 0.3 * Math.sin((phase - 0.78) * 2) - upstrokeDroop;

      // Sweeping sine-wave altitude dips during courtyard dives
      const diveDip = isChase ? Math.sin(elapsed * 1.45) * 0.55 : Math.sin(elapsed * 0.9) * 0.28;
      const targetAlt = (isChase ? 2.15 : 3.25) + diveDip;
      hoverRoot.position.y =
        THREE.MathUtils.damp(hoverRoot.position.y, targetAlt, 3.2, dt) - asym * 0.16;

      // Bank/roll organically into turns + forward dive pitch
      const targetRoll = THREE.MathUtils.clamp(-turnRate * 0.32, -0.45, 0.45);
      hoverRoot.rotation.z = THREE.MathUtils.damp(hoverRoot.rotation.z, targetRoll, 5.5, dt);
      hoverRoot.rotation.x = THREE.MathUtils.damp(
        hoverRoot.rotation.x,
        isChase ? 0.42 + diveDip * 0.18 : 0.18,
        5,
        dt
      );

      leftWing.shoulderPivot.rotation.y = 0.22 + asym * 0.5;
      leftWing.shoulderPivot.rotation.z = asym * 0.36;
      leftWing.wristPivot.rotation.y = outerLag * 0.56;
      leftWing.wristPivot.rotation.z = outerLag * 0.22 + upstrokeDroop * 0.4;

      rightWing.shoulderPivot.rotation.y = -0.22 - asym * 0.5;
      rightWing.shoulderPivot.rotation.z = -asym * 0.36;
      rightWing.wristPivot.rotation.y = -outerLag * 0.56;
      rightWing.wristPivot.rotation.z = -outerLag * 0.22 - upstrokeDroop * 0.4;

      leftArm.rotation.x = Math.sin(elapsed * 2.8) * 0.16;
      rightArm.rotation.x = Math.cos(elapsed * 2.8) * 0.16;

      hairStrands.forEach((h) => {
        h.mesh.rotation.x = 0.92 + Math.sin(elapsed * 6.5 + h.phase) * 0.2;
      });
      tendrils.forEach((t) => {
        t.mesh.rotation.x = t.baseRotX + Math.sin(elapsed * 3.1 + t.phase) * 0.26 + speed * 0.04;
        t.mesh.rotation.z = Math.cos(elapsed * 2.4 + t.phase) * 0.16 - targetRoll * 0.4;
      });

      const attr = ashGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < ashCount; i++) {
        ashPos[i * 3 + 1] -= 0.72 * dt;
        ashPos[i * 3 + 2] -= 0.52 * dt;
        if (ashPos[i * 3 + 1] < -2.1) {
          ashPos[i * 3] = (Math.random() - 0.5) * 0.35;
          ashPos[i * 3 + 1] = -0.2;
          ashPos[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
        }
      }
      attr.needsUpdate = true;
    },
  };
}

/**
 * 4. STYLIZED CO-OP TEAMMATE AVATAR (1–8 Players)
 * - Articulated legs with walking stride + head-bob
 * - Smooth crouch height transition
 * - Visible held flashlight arm + real volumetric cone & spotlight tracking vertical look pitch
 */
export function buildTeammateAvatarModel(colorHex: string): ArticulatedAvatarRig {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex || '#8c867a'),
    roughness: 0.78,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c1f,
    roughness: 0.9,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b60,
    roughness: 0.82,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x26282b,
    roughness: 0.42,
    metalness: 0.75,
  });

  const buildLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.78, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 8), pantsMat);
    leg.position.y = -0.36;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.2), metalMat);
    boot.position.set(0, -0.73, -0.04);
    pivot.add(leg, boot);
    group.add(pivot);
    return pivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.78;
  group.add(upperBody);

  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.64, 10), coatMat);
  jacket.position.y = 0.32;
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.16), pantsMat);
  backpack.position.set(0, 0.34, 0.18);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 10), coatMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.64;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 10), skinMat);
  head.position.y = 0.06;
  const rainHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    coatMat
  );
  rainHood.position.set(0, 0.08, 0.02);
  rainHood.rotation.x = -0.3;
  headPivot.add(head, rainHood);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 0.54, 0);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 7), coatMat);
  lSleeve.position.y = -0.22;
  leftArm.add(lSleeve);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 0.54, 0);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.44, 7), coatMat);
  rSleeve.rotation.x = Math.PI / 2;
  rSleeve.position.set(0, -0.02, -0.2);

  const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.24, 8), metalMat);
  torchBody.rotation.x = Math.PI / 2;
  torchBody.position.set(0, -0.02, -0.44);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.03, 8),
    new THREE.MeshBasicMaterial({ color: 0xffecc2 })
  );
  lens.rotation.y = Math.PI;
  lens.position.set(0, -0.02, -0.565);

  const beamGeo = new THREE.ConeGeometry(1.35, 7.2, 14, 1, true);
  beamGeo.translate(0, -3.6, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMesh = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe8be,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  beamMesh.position.set(0, -0.02, -0.57);

  const flashlight = new THREE.SpotLight(0xffe6bd, 4.8, 18, Math.PI / 5.2, 0.55, 1.7);
  flashlight.position.set(0, -0.02, -0.55);
  const flashlightTarget = new THREE.Object3D();
  flashlight.target = flashlightTarget;

  rightArm.add(rSleeve, torchBody, lens, beamMesh, flashlight);
  upperBody.add(jacket, backpack, collar, headPivot, leftArm, rightArm);

  let walkPhase = 0;
  let crouchBlend = 0;
  const _beamForward = new THREE.Vector3();

  return {
    group,
    flashlight,
    flashlightTarget,
    beamMesh,
    updateAnimation: ({ dt, horizontalSpeed, isCrouching, flashlightOn, pitch }) => {
      crouchBlend = THREE.MathUtils.damp(crouchBlend, isCrouching ? 1 : 0, 10, dt);

      const moving = horizontalSpeed > 0.15;
      if (moving) {
        walkPhase += dt * Math.min(13, 5.5 + horizontalSpeed * 1.4);
      }

      const stride = moving ? Math.sin(walkPhase) * (isCrouching ? 0.3 : 0.55) : 0;
      const headBob = moving ? Math.abs(Math.sin(walkPhase)) * (isCrouching ? 0.03 : 0.065) : 0;

      leftLeg.rotation.x = stride - crouchBlend * 0.45;
      rightLeg.rotation.x = -stride - crouchBlend * 0.45;
      leftLeg.position.y = 0.78 - crouchBlend * 0.28;
      rightLeg.position.y = 0.78 - crouchBlend * 0.28;

      upperBody.position.y = 0.78 - crouchBlend * 0.32 + headBob;
      upperBody.rotation.x = crouchBlend * 0.24;
      leftArm.rotation.x = -stride * 0.75;

      headPivot.rotation.x = THREE.MathUtils.clamp(pitch * 0.65, -0.5, 0.5);
      rightArm.rotation.x = THREE.MathUtils.clamp(pitch, -0.85, 0.85) - crouchBlend * 0.2;

      flashlight.intensity = flashlightOn ? 4.8 : 0;
      beamMesh.visible = flashlightOn;
      lens.visible = flashlightOn;

      if (flashlightOn) {
        rightArm.updateWorldMatrix(true, false);
        _beamForward.set(0, -0.02, -10).applyMatrix4(rightArm.matrixWorld);
        flashlightTarget.position.copy(_beamForward);
      }
    },
  };
}
