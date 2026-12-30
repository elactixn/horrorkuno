import * as THREE from 'three';

export interface GameTextureSet {
  adobeStone: THREE.CanvasTexture;
  adobeStoneBump: THREE.CanvasTexture;
  narraWood: THREE.CanvasTexture;
  narraWoodBump: THREE.CanvasTexture;
  capizRed: THREE.CanvasTexture;
  barrioMud: THREE.CanvasTexture;
  wetAsphalt: THREE.CanvasTexture;
  wetAsphaltRough: THREE.CanvasTexture;
  baleteBark: THREE.CanvasTexture;
  bambooStalk: THREE.CanvasTexture;
  rustedIron: THREE.CanvasTexture;
  rustedIronRough: THREE.CanvasTexture;
  floorPlanks: THREE.CanvasTexture;
  floorPlanksBump: THREE.CanvasTexture;
  cogonThatch: THREE.CanvasTexture;
  cogonThatchBump: THREE.CanvasTexture;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isLinearData = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isLinearData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): GameTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Weathered Piedra China / Adobe Stone for Bahay na Bato lower walls
  const [stoneCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#2d2a26';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const x = c * 64 + offset;
      const y = r * rowH;
      const v = 36 + Math.floor(Math.random() * 24);
      sCtx.fillStyle = `rgb(${v + 4}, ${v + 1}, ${v - 4})`;
      sCtx.fillRect(x + 2, y + 2, 60, rowH - 4);
      // Mossy rain streaks
      if (Math.random() < 0.35) {
        sCtx.fillStyle = 'rgba(26, 44, 28, 0.35)';
        sCtx.fillRect(x + 6, y + 2, 18 + Math.random() * 24, rowH - 4);
      }
    }
  }
  for (let i = 0; i < 650; i++) {
    sCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(180,170,150,0.06)';
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const adobeStone = finalizeTexture(stoneCanvas, 3, 2, aniso);

  // 2. Dark Antique Narra Hardwood Planks (walls, aparadors, upper house)
  const [woodCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#261710';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const x = p * 32;
    const tone = 24 + Math.floor(Math.random() * 18);
    wCtx.fillStyle = `rgb(${tone + 18}, ${tone + 5}, ${tone - 3})`;
    wCtx.fillRect(x + 1, 0, 30, 256);
    // Grain lines
    for (let g = 0; g < 18; g++) {
      wCtx.fillStyle = 'rgba(12, 6, 3, 0.28)';
      wCtx.fillRect(x + 2 + Math.random() * 26, 0, 1.5, 256);
    }
    wCtx.fillStyle = '#0e0805';
    wCtx.fillRect(x, 0, 2, 256);
  }
  const narraWood = finalizeTexture(woodCanvas, 2, 2, aniso);

  // 3. Interior Narra Floorboards (horizontal seams with aged sheen variation)
  const [floorCanvas, fCtx] = makeCanvas(256, 256);
  fCtx.fillStyle = '#1f140e';
  fCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 10; p++) {
    const y = p * 25.6;
    const shade = 26 + Math.floor(Math.random() * 16);
    fCtx.fillStyle = `rgb(${shade + 16}, ${shade + 6}, ${shade - 2})`;
    fCtx.fillRect(0, y + 1, 256, 24);
    for (let s = 0; s < 14; s++) {
      fCtx.fillStyle = 'rgba(0,0,0,0.22)';
      fCtx.fillRect(0, y + 2 + Math.random() * 20, 256, 1.2);
    }
    fCtx.fillStyle = '#0a0604';
    fCtx.fillRect(0, y, 256, 2);
  }
  const floorPlanks = finalizeTexture(floorCanvas, 6, 6, aniso);

  // 4. Translucent Crimson-Lit Capiz Shell Lattice Window
  const [capizCanvas, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#201210';
  cCtx.fillRect(0, 0, 256, 256);
  const grid = 6;
  const cell = 256 / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const grad = cCtx.createRadialGradient(
        gx * cell + cell * 0.5,
        gy * cell + cell * 0.5,
        2,
        gx * cell + cell * 0.5,
        gy * cell + cell * 0.5,
        cell * 0.6
      );
      grad.addColorStop(0, '#c83e2b');
      grad.addColorStop(0.65, '#7a1914');
      grad.addColorStop(1, '#320b09');
      cCtx.fillStyle = grad;
      cCtx.fillRect(gx * cell + 3, gy * cell + 3, cell - 6, cell - 6);
    }
  }
  const capizRed = finalizeTexture(capizCanvas, 1, 1, aniso);

  // 5. Wet Muddy Barrio Cobblestone & Rain-soaked Soil
  const [mudCanvas, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#171915';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 2 + Math.random() * 9;
    const tone = 18 + Math.floor(Math.random() * 24);
    mCtx.fillStyle =
      Math.random() > 0.72
        ? `rgba(${tone + 6}, ${tone + 14}, ${tone + 4}, 0.45)`
        : `rgba(${tone + 8}, ${tone + 6}, ${tone + 3}, 0.5)`;
    mCtx.beginPath();
    mCtx.arc(x, y, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  // Wet puddle streaks
  for (let i = 0; i < 12; i++) {
    mCtx.fillStyle = 'rgba(10, 14, 18, 0.4)';
    mCtx.beginPath();
    mCtx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      18 + Math.random() * 25,
      8 + Math.random() * 14,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    mCtx.fill();
  }
  const barrioMud = finalizeTexture(mudCanvas, 18, 18, aniso);

  // 6. Gnarled Balete Bark
  const [barkCanvas, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#1b1815';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 75; i++) {
    const x = Math.random() * 256;
    bCtx.strokeStyle = Math.random() > 0.4 ? '#2b251f' : '#0e0c0a';
    bCtx.lineWidth = 2 + Math.random() * 5;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(
      x + (Math.random() - 0.5) * 32,
      85,
      x + (Math.random() - 0.5) * 32,
      170,
      x + (Math.random() - 0.5) * 18,
      256
    );
    bCtx.stroke();
  }
  const baleteBark = finalizeTexture(barkCanvas, 2, 3, aniso);

  // 7. Segmented Bamboo Stalk
  const [bamCanvas, bamCtx] = makeCanvas(128, 256);
  const bGrad = bamCtx.createLinearGradient(0, 0, 128, 0);
  bGrad.addColorStop(0, '#1e2c18');
  bGrad.addColorStop(0.5, '#3b4e29');
  bGrad.addColorStop(1, '#1a2614');
  bamCtx.fillStyle = bGrad;
  bamCtx.fillRect(0, 0, 128, 256);
  for (let y = 32; y < 256; y += 64) {
    bamCtx.fillStyle = '#141c0f';
    bamCtx.fillRect(0, y - 3, 128, 6);
    bamCtx.fillStyle = '#53683b';
    bamCtx.fillRect(0, y + 3, 128, 2);
  }
  const bambooStalk = finalizeTexture(bamCanvas, 1, 3, aniso);

  // 8. Rusted 1980s Corrugated Galvanized Iron (Yero)
  const [ironCanvas, iCtx] = makeCanvas(256, 256);
  iCtx.fillStyle = '#2c2c2c';
  iCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    iCtx.fillStyle = 'rgba(255,255,255,0.08)';
    iCtx.fillRect(x, 0, 6, 256);
    iCtx.fillStyle = 'rgba(0,0,0,0.28)';
    iCtx.fillRect(x + 8, 0, 6, 256);
  }
  for (let i = 0; i < 160; i++) {
    iCtx.fillStyle = `rgba(${90 + Math.random() * 55}, ${38 + Math.random() * 25}, 18, 0.35)`;
    iCtx.fillRect(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 28, 8 + Math.random() * 20);
  }
  const rustedIron = finalizeTexture(ironCanvas, 2, 2, aniso);

  // 9. Linear Bump/Roughness Data Maps (NoColorSpace for physically crisp relief!)
  const [stoneBumpC, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#303030';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const shade = 140 + Math.floor(Math.random() * 65);
      sbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      sbCtx.fillRect(c * 64 + off + 3, r * rowH + 3, 58, rowH - 6);
    }
  }
  const adobeStoneBump = finalizeTexture(stoneBumpC, 3, 2, aniso, true);

  const [woodBumpC, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#202020';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    wbCtx.fillStyle = '#c8c8c8';
    wbCtx.fillRect(p * 32 + 2, 0, 28, 256);
    for (let g = 0; g < 16; g++) {
      wbCtx.fillStyle = 'rgba(40,40,40,0.45)';
      wbCtx.fillRect(p * 32 + 2 + Math.random() * 25, 0, 1.5, 256);
    }
  }
  const narraWoodBump = finalizeTexture(woodBumpC, 2, 2, aniso, true);

  const [floorBumpC, fbCtx] = makeCanvas(256, 256);
  fbCtx.fillStyle = '#181818';
  fbCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 10; p++) {
    const y = p * 25.6;
    const tone = 165 + Math.floor(Math.random() * 55);
    fbCtx.fillStyle = `rgb(${tone},${tone},${tone})`;
    fbCtx.fillRect(0, y + 2, 256, 22);
  }
  const floorPlanksBump = finalizeTexture(floorBumpC, 6, 6, aniso, true);

  // 10. Weathered Wet Asphalt with reflective rainwater puddle masks
  const [asphaltC, aCtx] = makeCanvas(256, 256);
  const [asphaltRC, arCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#1f2226';
  aCtx.fillRect(0, 0, 256, 256);
  arCtx.fillStyle = '#dcdcdc'; // high roughness by default
  arCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 24 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgb(${g},${g + 2},${g + 4})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Smooth glossy rainwater patches (low roughness = specular streetlight reflections!)
  for (let i = 0; i < 10; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const rx = 20 + Math.random() * 34;
    const ry = 12 + Math.random() * 22;
    aCtx.fillStyle = 'rgba(18, 26, 36, 0.55)';
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();
    arCtx.fillStyle = 'rgba(26, 26, 26, 0.85)';
    arCtx.beginPath();
    arCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    arCtx.fill();
  }
  const wetAsphalt = finalizeTexture(asphaltC, 2, 12, aniso);
  const wetAsphaltRough = finalizeTexture(asphaltRC, 2, 12, aniso, true);

  // 11. Rusted Tin Roughness Map (rust is matte, damp iron streaks are glossier)
  const [ironRC, irCtx] = makeCanvas(256, 256);
  irCtx.fillStyle = '#707070';
  irCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    irCtx.fillStyle = 'rgba(230,230,230,0.65)';
    irCtx.fillRect(Math.random() * 256, Math.random() * 256, 14 + Math.random() * 26, 8 + Math.random() * 18);
  }
  const rustedIronRough = finalizeTexture(ironRC, 2, 2, aniso, true);

  // 12. Woven Cogon Thatch Roof (albedo + bump)
  const [thatchC, tCtx] = makeCanvas(256, 256);
  const [thatchBC, tbCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#382b18';
  tCtx.fillRect(0, 0, 256, 256);
  tbCtx.fillStyle = '#282828';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 20) {
    for (let x = 0; x < 256; x += 6) {
      const v = 42 + Math.floor(Math.random() * 34);
      tCtx.fillStyle = `rgb(${v + 18}, ${v + 8}, ${Math.max(8, v - 16)})`;
      tCtx.fillRect(x, y + (Math.random() * 3 - 1), 4, 22);
      const b = 120 + Math.floor(Math.random() * 110);
      tbCtx.fillStyle = `rgb(${b},${b},${b})`;
      tbCtx.fillRect(x, y, 4, 19);
    }
    tCtx.fillStyle = 'rgba(10, 6, 3, 0.55)';
    tCtx.fillRect(0, y + 18, 256, 3);
  }
  const cogonThatch = finalizeTexture(thatchC, 3, 2, aniso);
  const cogonThatchBump = finalizeTexture(thatchBC, 3, 2, aniso, true);

  return {
    adobeStone,
    adobeStoneBump,
    narraWood,
    narraWoodBump,
    capizRed,
    barrioMud,
    wetAsphalt,
    wetAsphaltRough,
    baleteBark,
    bambooStalk,
    rustedIron,
    rustedIronRough,
    floorPlanks,
    floorPlanksBump,
    cogonThatch,
    cogonThatchBump,
  };
}

export function disposeTextures(set: GameTextureSet): void {
  Object.values(set).forEach((t) => t.dispose());
}
