import * as THREE from 'three';

export interface FilipinoAvatarPreset {
  index: number;
  label: string;
  outfitName: string;
  skinHex: string;
  hairHex: string;
  hairStyle: 'bob' | 'wavy' | 'fade' | 'ponytail' | 'fringe';
  topHex: string;
  topAccentHex: string;
  topStyle: 'denim' | 'barong' | 'varsity' | 'flannel' | 'polo' | 'tee';
  pantsHex: string;
  shoeHex: string;
  shoeStyle: 'sneakers' | 'tsinelas';
  hasBackpack: boolean;
  hasBandana: boolean;
  hasGlasses: boolean;
  swatchHex: string;
}

/**
 * Eight distinct 1980s provincial Filipino survivor presets (auto-assigned by slot 1–8,
 * customizable inside the co-op lobby). Stylized blocky Roblox-inspired proportions.
 */
export const AVATAR_PRESETS: FilipinoAvatarPreset[] = [
  {
    index: 0,
    label: 'Lito',
    outfitName: 'Faded Denim Jacket',
    skinHex: '#c68b59',
    hairHex: '#181412',
    hairStyle: 'fade',
    topHex: '#3c5a7a',
    topAccentHex: '#d9d2c3',
    topStyle: 'denim',
    pantsHex: '#2b2d34',
    shoeHex: '#d8d4cb',
    shoeStyle: 'sneakers',
    hasBackpack: true,
    hasBandana: false,
    hasGlasses: false,
    swatchHex: '#3c5a7a',
  },
  {
    index: 1,
    label: 'Marites',
    outfitName: 'Striped Barong Polo',
    skinHex: '#d4a071',
    hairHex: '#1f1814',
    hairStyle: 'bob',
    topHex: '#e3d9c3',
    topAccentHex: '#7d6e55',
    topStyle: 'barong',
    pantsHex: '#3c3228',
    shoeHex: '#5c4028',
    shoeStyle: 'tsinelas',
    hasBackpack: false,
    hasBandana: false,
    hasGlasses: true,
    swatchHex: '#d9c8a9',
  },
  {
    index: 2,
    label: 'Jun-Jun',
    outfitName: 'College Varsity Tee',
    skinHex: '#b37544',
    hairHex: '#141110',
    hairStyle: 'fringe',
    topHex: '#8c2323',
    topAccentHex: '#e7dec9',
    topStyle: 'varsity',
    pantsHex: '#253142',
    shoeHex: '#e6e1d5',
    shoeStyle: 'sneakers',
    hasBackpack: true,
    hasBandana: false,
    hasGlasses: false,
    swatchHex: '#a32c2c',
  },
  {
    index: 3,
    label: 'Nena',
    outfitName: 'Red Flannel & Bandana',
    skinHex: '#c99364',
    hairHex: '#1a1411',
    hairStyle: 'ponytail',
    topHex: '#6b2824',
    topAccentHex: '#291a19',
    topStyle: 'flannel',
    pantsHex: '#2f3a4a',
    shoeHex: '#22211f',
    shoeStyle: 'sneakers',
    hasBackpack: true,
    hasBandana: true,
    hasGlasses: false,
    swatchHex: '#8a322d',
  },
  {
    index: 4,
    label: 'Dodong',
    outfitName: 'Provincial Flannel',
    skinHex: '#a96b3e',
    hairHex: '#161210',
    hairStyle: 'wavy',
    topHex: '#2d4d3a',
    topAccentHex: '#17281e',
    topStyle: 'flannel',
    pantsHex: '#3f352a',
    shoeHex: '#3b4a61',
    shoeStyle: 'tsinelas',
    hasBackpack: false,
    hasBandana: true,
    hasGlasses: false,
    swatchHex: '#345c44',
  },
  {
    index: 5,
    label: 'Sabel',
    outfitName: 'Mustard Knit Polo',
    skinHex: '#d9aa7d',
    hairHex: '#1e1714',
    hairStyle: 'wavy',
    topHex: '#b38632',
    topAccentHex: '#ede3ce',
    topStyle: 'polo',
    pantsHex: '#2c303a',
    shoeHex: '#4f3a28',
    shoeStyle: 'tsinelas',
    hasBackpack: true,
    hasBandana: false,
    hasGlasses: true,
    swatchHex: '#c29238',
  },
  {
    index: 6,
    label: 'Ramon',
    outfitName: 'Indigo Work Jacket',
    skinHex: '#9e6238',
    hairHex: '#120f0e',
    hairStyle: 'fade',
    topHex: '#2f3f54',
    topAccentHex: '#9ca3af',
    topStyle: 'denim',
    pantsHex: '#22252b',
    shoeHex: '#403329',
    shoeStyle: 'sneakers',
    hasBackpack: true,
    hasBandana: false,
    hasGlasses: true,
    swatchHex: '#3e5370',
  },
  {
    index: 7,
    label: 'Tala',
    outfitName: 'Amber Barong & Bandana',
    skinHex: '#c28857',
    hairHex: '#171210',
    hairStyle: 'ponytail',
    topHex: '#a8602c',
    topAccentHex: '#f0e5d0',
    topStyle: 'barong',
    pantsHex: '#28262b',
    shoeHex: '#c9a66b',
    shoeStyle: 'tsinelas',
    hasBackpack: false,
    hasBandana: true,
    hasGlasses: false,
    swatchHex: '#b86d37',
  },
];

export function getAvatarPreset(index: number | undefined): FilipinoAvatarPreset {
  const safe = ((index ?? 0) % AVATAR_PRESETS.length + AVATAR_PRESETS.length) % AVATAR_PRESETS.length;
  return AVATAR_PRESETS[safe];
}

export interface RobloxAvatarRig {
  group: THREE.Group;
  flashlightLight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  updateAnimation: (params: {
    dt: number;
    elapsed: number;
    horizontalSpeed: number;
    isCrouching: boolean;
    flashlightOn: boolean;
    alive: boolean;
    yaw: number;
    pitch: number;
  }) => void;
}

/**
 * Stylized blocky / Roblox-inspired Filipino teammate avatar with distinct 1980s provincial
 * outfits, hairstyles, accessories, articulated limb swing, crouch bend, downed kneel, and
 * a held 3D flashlight emitting a visible volumetric beam cone.
 */
export function buildRobloxFilipinoAvatar(presetIndex: number): RobloxAvatarRig {
  const p = getAvatarPreset(presetIndex);
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skinHex, roughness: 0.72, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hairHex, roughness: 0.85, metalness: 0.05 });
  // Subtle cool-moon rim emissive lift so teammates stay crisp & readable in fog
  const topMat = new THREE.MeshStandardMaterial({ color: p.topHex, roughness: 0.78, metalness: 0.06, emissive: 0x0f1a26, emissiveIntensity: 0.22 });
  const accentMat = new THREE.MeshStandardMaterial({ color: p.topAccentHex, roughness: 0.74, metalness: 0.06, emissive: 0x101822, emissiveIntensity: 0.16 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: p.pantsHex, roughness: 0.84, metalness: 0.05, emissive: 0x0c1118, emissiveIntensity: 0.12 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: p.shoeHex, roughness: 0.75, metalness: 0.05 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x161210 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.35, metalness: 0.7 });

  const bodyRoot = new THREE.Group();
  // Inner features face local +Z; rotating PI aligns avatar forward with Three.js camera forward (-Z)
  bodyRoot.rotation.y = Math.PI;
  group.add(bodyRoot);

  // ---- Blocky Legs (Roblox R6-inspired proportions, anchored at hips y = 0.74) ----
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, 0.74, 0);

    const legUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.33, 0.25), pantsMat);
    legUpper.position.y = -0.165;
    legUpper.castShadow = true;
    hip.add(legUpper);

    const knee = new THREE.Group();
    knee.position.set(0, -0.33, 0);
    const legLower = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.29, 0.235), pantsMat);
    legLower.position.y = -0.145;
    legLower.castShadow = true;
    knee.add(legLower);

    if (p.shoeStyle === 'sneakers') {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.32), shoeMat);
      shoe.position.set(0, -0.33, 0.04);
      knee.add(shoe);
    } else {
      // Tsinelas / flip-flops showing warm bare ankle & strap
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.095, 0.26), skinMat);
      foot.position.set(0, -0.31, 0.03);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.31), shoeMat);
      sole.position.set(0, -0.38, 0.04);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.032, 0.075), accentMat);
      strap.position.set(0, -0.28, 0.07);
      knee.add(foot, sole, strap);
    }

    hip.add(knee);
    bodyRoot.add(hip);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ---- Blocky Torso (y = 0.74 .. 1.38) ----
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.74;
  bodyRoot.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.64, 0.3), topMat);
  torso.position.y = 0.32;
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Outfit-specific 1980s accents
  if (p.topStyle === 'denim') {
    const teeInner = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.61, 0.315), accentMat);
    teeInner.position.set(0, 0.31, 0.004);
    const pocketL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.03), accentMat);
    pocketL.position.set(-0.16, 0.45, 0.16);
    torsoPivot.add(teeInner, pocketL);
  } else if (p.topStyle === 'barong') {
    [-0.12, 0, 0.12].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.56, 0.318), accentMat);
      stripe.position.set(sx, 0.31, 0);
      torsoPivot.add(stripe);
    });
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.33), accentMat);
    collar.position.set(0, 0.62, 0);
    torsoPivot.add(collar);
  } else if (p.topStyle === 'varsity') {
    const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.555, 0.15, 0.316), accentMat);
    chestBand.position.set(0, 0.41, 0);
    torsoPivot.add(chestBand);
  } else if (p.topStyle === 'flannel') {
    [-0.14, 0.14].forEach((sy) => {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.555, 0.06, 0.316), accentMat);
      hBar.position.set(0, 0.32 + sy, 0);
      torsoPivot.add(hBar);
    });
    [-0.15, 0.15].forEach((sx) => {
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.316), accentMat);
      vBar.position.set(sx, 0.32, 0);
      torsoPivot.add(vBar);
    });
  } else if (p.topStyle === 'polo') {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.32), accentMat);
    collar.position.set(0, 0.61, 0);
    torsoPivot.add(collar);
  }

  // Soft rounded neck collar ring layered over shoulders
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.042, 8, 14), accentMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.scale.set(1.18, 0.92, 1);
  collarRing.position.set(0, 0.635, 0);
  torsoPivot.add(collarRing);

  // Canvas backpack accessory with twin shoulder straps & brass buckle
  if (p.hasBackpack) {
    const packMat = new THREE.MeshStandardMaterial({ color: 0x52493b, roughness: 0.9, emissive: 0x0b0e12, emissiveIntensity: 0.12 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x363026, roughness: 0.92 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xb49553, roughness: 0.42, metalness: 0.72 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.19), packMat);
    pack.position.set(0, 0.33, -0.23);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.2), accentMat);
    flap.position.set(0, 0.48, -0.23);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), buckleMat);
    buckle.position.set(0, 0.41, -0.335);
    torsoPivot.add(pack, flap, buckle);
    [-0.17, 0.17].forEach((sx) => {
      const fStrap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.56, 0.035), strapMat);
      fStrap.position.set(sx, 0.34, 0.16);
      const tStrap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.34), strapMat);
      tStrap.position.set(sx, 0.64, -0.01);
      torsoPivot.add(fStrap, tStrap);
    });
  }

  // ---- Blocky Head + Hairstyles + Accessories ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.64, 0);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.38), skinMat);
  head.position.y = 0.21;
  head.castShadow = true;
  headPivot.add(head);

  // Expressive minimalist eyes & gentle brow
  [-0.085, 0.085].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.058, 0.02), eyeMat);
    eye.position.set(ex, 0.22, 0.194);
    headPivot.add(eye);
  });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.02), eyeMat);
  mouth.position.set(0, 0.11, 0.193);
  headPivot.add(mouth);

  // Eyeglasses
  if (p.hasGlasses) {
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.025), glassMat);
    rimL.position.set(-0.088, 0.225, 0.2);
    const rimR = rimL.clone();
    rimR.position.x = 0.088;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.025), glassMat);
    bridge.position.set(0, 0.23, 0.2);
    headPivot.add(rimL, rimR, bridge);
  }

  // Hairstyles
  const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.13, 0.42), hairMat);
  hairCap.position.set(0, 0.39, -0.01);
  headPivot.add(hairCap);

  if (p.hairStyle === 'bob') {
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.34), hairMat);
    sideL.position.set(-0.2, 0.2, -0.03);
    const sideR = sideL.clone();
    sideR.position.x = 0.2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.12), hairMat);
    back.position.set(0, 0.2, -0.19);
    headPivot.add(sideL, sideR, back);
  } else if (p.hairStyle === 'wavy') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.14), hairMat);
    back.position.set(0, 0.18, -0.19);
    const tuftL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.25, 0.18), hairMat);
    tuftL.position.set(-0.21, 0.26, 0.04);
    const tuftR = tuftL.clone();
    tuftR.position.x = 0.21;
    headPivot.add(back, tuftL, tuftR);
  } else if (p.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.14), hairMat);
    tail.position.set(0, 0.14, -0.26);
    tail.rotation.x = 0.25;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.1), hairMat);
    back.position.set(0, 0.28, -0.19);
    headPivot.add(tail, back);
  } else if (p.hairStyle === 'fringe') {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.11, 0.1), hairMat);
    fringe.position.set(0, 0.31, 0.17);
    fringe.rotation.z = -0.1;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.1), hairMat);
    back.position.set(0, 0.27, -0.19);
    headPivot.add(fringe, back);
  } else {
    // short fade
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.22, 0.1), hairMat);
    back.position.set(0, 0.29, -0.18);
    headPivot.add(back);
  }

  // Red bandana accessory
  if (p.hasBandana) {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.435, 0.07, 0.415), bandMat);
    band.position.set(0, 0.34, 0);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.1), bandMat);
    knot.position.set(0, 0.32, -0.24);
    headPivot.add(band, knot);
  }

  // ---- Rounded Shoulder/Sleeve Layered Arms ----
  const sleeveMat = p.topStyle === 'varsity' ? accentMat : topMat;

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 0.54, 0);
  const lCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 8, 8), sleeveMat);
  lCap.position.y = 0.02;
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.31, 0.22), sleeveMat);
  lSleeve.position.y = -0.12;
  const lElbow = new THREE.Group();
  lElbow.position.set(0, -0.28, 0);
  const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.31, 0.195), skinMat);
  lForearm.position.y = -0.14;
  lElbow.add(lForearm);
  leftArm.add(lCap, lSleeve, lElbow);
  torsoPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 0.54, 0);
  const rCap = new THREE.Mesh(new THREE.SphereGeometry(0.118, 8, 8), sleeveMat);
  rCap.position.y = 0.02;
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), sleeveMat);
  rSleeve.position.y = -0.12;
  const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.2), skinMat);
  rForearm.position.y = -0.4;
  rightArm.add(rCap, rSleeve, rForearm);

  // Held 3D Flashlight + Volumetric Cone aligned straight along arm (-Y) axis
  // When rightArm.rotation.x = -Math.PI/2 - pitch, local -Y points forward along local +Z (= world -Z)
  // and tilts UP when pitch > 0, DOWN when pitch < 0.
  const flashBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.036, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: 0x201e1c, roughness: 0.45, metalness: 0.8 })
  );
  flashBody.position.set(0, -0.58, 0);

  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.036, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff1cf, side: THREE.DoubleSide })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.715, 0);

  // ConeGeometry apex sits at +h/2 (y=0 after translate) and wide base extends straight down -Y
  const coneGeo = new THREE.ConeGeometry(1.15, 5.4, 16, 1, true);
  coneGeo.translate(0, -2.7, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffebc2,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.set(0, -0.72, 0);

  rightArm.add(flashBody, lens, coneMesh);
  torsoPivot.add(rightArm);

  // Subtle teammate SpotLight (kept permanent — intensity modulated to avoid shader stalls!)
  const flashlightLight = new THREE.SpotLight(0xffecc9, 0, 14, Math.PI / 6.0, 0.65, 1.7);
  const flashlightTarget = new THREE.Object3D();
  flashlightLight.target = flashlightTarget;
  rightArm.add(flashlightLight);
  flashlightLight.position.set(0, -0.72, 0);

  let stridePhase = 0;
  const _wPos = new THREE.Vector3();
  const _wQuat = new THREE.Quaternion();
  const _wFwd = new THREE.Vector3();

  return {
    group,
    flashlightLight,
    flashlightTarget,
    updateAnimation: ({ dt, elapsed, horizontalSpeed, isCrouching, flashlightOn, alive, pitch }) => {
      if (!alive) {
        // Kneeling/fallen posture so teammates clearly spot a downed friend to revive!
        bodyRoot.position.y = THREE.MathUtils.damp(bodyRoot.position.y, -0.35, 8, dt);
        torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, 1.05, 8, dt);
        leftLeg.hip.rotation.x = -0.8;
        leftLeg.knee.rotation.x = 0.6;
        rightLeg.hip.rotation.x = -0.6;
        rightLeg.knee.rotation.x = 0.5;
        leftArm.rotation.x = -0.5;
        lElbow.rotation.x = -0.4;
        rightArm.rotation.x = -0.25;
        coneMesh.visible = false;
        lens.visible = false;
        flashlightLight.intensity = 0;
        return;
      }

      const moving = horizontalSpeed > 0.25;
      if (moving) stridePhase += dt * Math.min(11, 3.8 + horizontalSpeed * 1.45);
      const swing = moving ? Math.sin(stridePhase) * Math.min(0.66, horizontalSpeed * 0.14) : 0;

      leftLeg.hip.rotation.x = swing;
      leftLeg.knee.rotation.x = moving ? Math.max(0, -Math.cos(stridePhase)) * 0.48 : 0;
      rightLeg.hip.rotation.x = -swing;
      rightLeg.knee.rotation.x = moving ? Math.max(0, Math.cos(stridePhase)) * 0.48 : 0;
      leftArm.rotation.x = -swing * 0.85;
      lElbow.rotation.x = moving ? -0.18 - Math.max(0, -swing) * 0.35 : -0.12 + Math.sin(elapsed * 1.7) * 0.04;

      // Subtle idle breathing & weight-shift; crouch smoothly drops height + lean
      const breathe = Math.sin(elapsed * 2.15);
      const targetRootY = isCrouching
        ? -0.26 + (moving ? Math.abs(Math.cos(stridePhase)) * 0.03 : 0)
        : moving
          ? Math.abs(Math.cos(stridePhase)) * 0.05
          : breathe * 0.018;
      bodyRoot.position.y = THREE.MathUtils.damp(bodyRoot.position.y, targetRootY, 10, dt);
      torsoPivot.rotation.z = THREE.MathUtils.damp(
        torsoPivot.rotation.z,
        moving ? Math.sin(stridePhase) * 0.025 : Math.sin(elapsed * 0.85) * 0.022,
        6,
        dt
      );
      torsoPivot.rotation.x = THREE.MathUtils.damp(
        torsoPivot.rotation.x,
        isCrouching ? 0.28 : moving ? 0.07 : breathe * 0.012,
        10,
        dt
      );

      // Clamp pitch smoothly to match remote camera look range
      const clampedPitch = THREE.MathUtils.clamp(pitch, -1.1, 1.1);

      // Head tracks vertical look pitch (positive pitch tilts local +Z face UP)
      headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, -clampedPitch * 0.75, 10, dt);

      // Flashlight arm aims straight forward along camera yaw & pitch:
      // Rx(-Math.PI/2 - pitch) maps (0, -1, 0) -> (0, sin(pitch), cos(pitch)) in bodyRoot (= world -Z forward!)
      const aimX = THREE.MathUtils.clamp(-Math.PI / 2 - clampedPitch, -Math.PI + 0.35, -0.35);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, aimX, 12, dt);

      coneMesh.visible = flashlightOn;
      lens.visible = flashlightOn;
      flashlightLight.intensity = flashlightOn ? 2.2 : 0;

      if (flashlightOn) {
        coneMesh.getWorldPosition(_wPos);
        coneMesh.getWorldQuaternion(_wQuat);
        _wFwd.set(0, -1, 0).applyQuaternion(_wQuat);
        flashlightTarget.position.copy(_wPos).addScaledVector(_wFwd, 6.0);
      }
    },
  };
}
