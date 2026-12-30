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
  paperNote: THREE.CanvasTexture;
  barrioSign: THREE.CanvasTexture;
  shedSign: THREE.CanvasTexture;
  wetAsphaltBump: THREE.CanvasTexture;
  capizAmber: THREE.CanvasTexture;
  capizBump: THREE.CanvasTexture;
  machucaTile: THREE.CanvasTexture;
  machucaTileBump: THREE.CanvasTexture;
  sawaliWeave: THREE.CanvasTexture;
  sawaliWeaveBump: THREE.CanvasTexture;
  solihiyaWeave: THREE.CanvasTexture;
  chbPlaster: THREE.CanvasTexture;
  chbPlasterBump: THREE.CanvasTexture;
  outpostPlaster: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  sariSign: THREE.CanvasTexture;
  outpostSign: THREE.CanvasTexture;
  newspaperPage: THREE.CanvasTexture;
  porcelainTile: THREE.CanvasTexture;
  whiteClapboard: THREE.CanvasTexture;
  whiteClapboardBump: THREE.CanvasTexture;
  checkerMarble: THREE.CanvasTexture;
  checkerMarbleBump: THREE.CanvasTexture;
  wainscotingWood: THREE.CanvasTexture;
  wainscotingWoodBump: THREE.CanvasTexture;
  persianRug: THREE.CanvasTexture;
  victorianBooks: THREE.CanvasTexture;
  shutteredWindowDark: THREE.CanvasTexture;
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

  // 4b. Warm Golden 1924 Capiz Shell Window (for Memory Shift & welcoming heritage facade)
  const [capizACanvas, caCtx] = makeCanvas(256, 256);
  caCtx.fillStyle = '#241a12';
  caCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const grad = caCtx.createRadialGradient(
        gx * cell + cell * 0.5,
        gy * cell + cell * 0.5,
        2,
        gx * cell + cell * 0.5,
        gy * cell + cell * 0.5,
        cell * 0.62
      );
      grad.addColorStop(0, '#f2c179');
      grad.addColorStop(0.62, '#a86b2d');
      grad.addColorStop(1, '#3d220e');
      caCtx.fillStyle = grad;
      caCtx.fillRect(gx * cell + 3, gy * cell + 3, cell - 6, cell - 6);
    }
  }
  const capizAmber = finalizeTexture(capizACanvas, 1, 1, aniso);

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

  // 10. High-Contrast Cracked Wet Asphalt Road (wheel ruts, faded yellow dashes, reflective puddles)
  const [asphaltC, aCtx] = makeCanvas(512, 512);
  const [asphaltRC, arCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#181a1f';
  aCtx.fillRect(0, 0, 512, 512);
  arCtx.fillStyle = '#e0e0e0';
  arCtx.fillRect(0, 0, 512, 512);
  // Subtle aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 18 + Math.floor(Math.random() * 26);
    aCtx.fillStyle = `rgb(${g},${g + 2},${g + 5})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Darker damp longitudinal wheel ruts
  [145, 367].forEach((rx) => {
    const g = aCtx.createLinearGradient(rx - 44, 0, rx + 44, 0);
    g.addColorStop(0, 'rgba(8,10,14,0)');
    g.addColorStop(0.5, 'rgba(8,10,14,0.42)');
    g.addColorStop(1, 'rgba(8,10,14,0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(rx - 44, 0, 88, 512);
    arCtx.fillStyle = 'rgba(70,70,70,0.45)';
    arCtx.fillRect(rx - 30, 0, 60, 512);
  });
  // Faded 1980s yellow center dashes
  aCtx.fillStyle = 'rgba(182, 146, 56, 0.42)';
  aCtx.fillRect(249, 28, 14, 130);
  aCtx.fillRect(249, 284, 14, 130);
  // Cracks across worn asphalt
  aCtx.strokeStyle = 'rgba(6, 8, 12, 0.85)';
  aCtx.lineWidth = 2;
  for (let c = 0; c < 14; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    aCtx.beginPath();
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 46;
      cy += Math.random() * 34;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }
  // Soft specular rainwater puddles
  for (let i = 0; i < 10; i++) {
    const px = 40 + Math.random() * 432;
    const py = 40 + Math.random() * 432;
    const rx = 28 + Math.random() * 52;
    const ry = 18 + Math.random() * 36;
    const pg = aCtx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    pg.addColorStop(0, 'rgba(14, 22, 34, 0.62)');
    pg.addColorStop(1, 'rgba(14, 22, 34, 0)');
    aCtx.fillStyle = pg;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    const rg = arCtx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    rg.addColorStop(0, 'rgba(18, 18, 18, 0.92)');
    rg.addColorStop(1, 'rgba(220, 220, 220, 0)');
    arCtx.fillStyle = rg;
    arCtx.beginPath();
    arCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    arCtx.fill();
  }
  const wetAsphalt = finalizeTexture(asphaltC, 1, 5, aniso);
  const wetAsphaltRough = finalizeTexture(asphaltRC, 1, 5, aniso, true);

  // 10b. Cracked Asphalt Bump Map (micro-aggregate + etched crack relief)
  const [asphaltBC, abCtx] = makeCanvas(512, 512);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4800; i++) {
    const shade = 92 + Math.floor(Math.random() * 72);
    abCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    abCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  abCtx.strokeStyle = '#181818';
  abCtx.lineWidth = 2.5;
  for (let c = 0; c < 14; c++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    abCtx.beginPath();
    abCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 44;
      cy += Math.random() * 34;
      abCtx.lineTo(cx, cy);
    }
    abCtx.stroke();
  }
  const wetAsphaltBump = finalizeTexture(asphaltBC, 1, 5, aniso, true);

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

  // 13. Aged Sepia Paper Note / Telegram Sheet with Ink Lines
  const [noteC, nCtx] = makeCanvas(256, 256);
  nCtx.fillStyle = '#d8c7a3';
  nCtx.fillRect(0, 0, 256, 256);
  const nGrad = nCtx.createRadialGradient(128, 128, 20, 128, 128, 170);
  nGrad.addColorStop(0, 'rgba(248, 238, 214, 0.35)');
  nGrad.addColorStop(1, 'rgba(110, 82, 46, 0.52)');
  nCtx.fillStyle = nGrad;
  nCtx.fillRect(0, 0, 256, 256);
  // Subtle header stamp & dark ink text rows
  nCtx.fillStyle = 'rgba(120, 34, 24, 0.55)';
  nCtx.fillRect(28, 28, 108, 10);
  nCtx.fillStyle = 'rgba(38, 26, 18, 0.62)';
  for (let row = 0; row < 10; row++) {
    const w = row % 4 === 3 ? 115 : 178 + Math.random() * 20;
    nCtx.fillRect(28, 56 + row * 17, w, 4);
  }
  const paperNote = finalizeTexture(noteC, 1, 1, aniso);
  paperNote.wrapS = THREE.ClampToEdgeWrapping;
  paperNote.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Faded "BARRIO SAN ISIDRO" Wooden Archway Signboard
  const [bSignC, bsCtx] = makeCanvas(512, 128);
  bsCtx.fillStyle = '#241b14';
  bsCtx.fillRect(0, 0, 512, 128);
  bsCtx.strokeStyle = '#6c5838';
  bsCtx.lineWidth = 8;
  bsCtx.strokeRect(8, 8, 496, 112);
  bsCtx.fillStyle = 'rgba(220, 204, 170, 0.78)';
  bsCtx.font = 'bold 40px Georgia, serif';
  bsCtx.textAlign = 'center';
  bsCtx.textBaseline = 'middle';
  bsCtx.fillText('BARRIO SAN ISIDRO', 256, 56);
  bsCtx.fillStyle = 'rgba(182, 134, 72, 0.65)';
  bsCtx.font = '18px monospace';
  bsCtx.fillText('EST. 1924', 256, 94);
  for (let i = 0; i < 160; i++) {
    bsCtx.fillStyle = 'rgba(18,14,10,0.28)';
    bsCtx.fillRect(Math.random() * 512, Math.random() * 128, 6 + Math.random() * 14, 2 + Math.random() * 8);
  }
  const barrioSign = finalizeTexture(bSignC, 1, 1, aniso);
  barrioSign.wrapS = THREE.ClampToEdgeWrapping;
  barrioSign.wrapT = THREE.ClampToEdgeWrapping;

  // 15. Weathered 1980s Green/Yellow Painted Metal Waiting Shed Sign
  const [sSignC, ssCtx] = makeCanvas(256, 96);
  ssCtx.fillStyle = '#1f3a28';
  ssCtx.fillRect(0, 0, 256, 96);
  ssCtx.strokeStyle = '#c8a434';
  ssCtx.lineWidth = 6;
  ssCtx.strokeRect(6, 6, 244, 84);
  ssCtx.fillStyle = '#e5cf7e';
  ssCtx.font = 'bold 24px sans-serif';
  ssCtx.textAlign = 'center';
  ssCtx.textBaseline = 'middle';
  ssCtx.fillText('STOP · BRGY. 4', 128, 38);
  ssCtx.font = '14px monospace';
  ssCtx.fillText('WAITING SHED', 128, 66);
  for (let i = 0; i < 65; i++) {
    ssCtx.fillStyle = 'rgba(92, 42, 18, 0.35)';
    ssCtx.fillRect(Math.random() * 256, Math.random() * 96, 8 + Math.random() * 16, 4 + Math.random() * 10);
  }
  const shedSign = finalizeTexture(sSignC, 1, 1, aniso);
  shedSign.wrapS = THREE.ClampToEdgeWrapping;
  shedSign.wrapT = THREE.ClampToEdgeWrapping;

  // 16. Capiz Shell Window Linear Bump Map (recessed panes + raised wooden mullions)
  const [capizBC, cbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#e8e8e8';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      cbCtx.fillStyle = '#555555';
      cbCtx.fillRect(gx * cell + 3, gy * cell + 3, cell - 6, cell - 6);
      cbCtx.strokeStyle = '#909090';
      cbCtx.lineWidth = 1;
      cbCtx.strokeRect(gx * cell + 6, gy * cell + 6, cell - 12, cell - 12);
    }
  }
  const capizBump = finalizeTexture(capizBC, 1, 1, aniso, true);

  // 17. Spanish-Colonial Machuca Geometric Heritage Floor Tiles (albedo + bump)
  const [machC, mcCtx] = makeCanvas(256, 256);
  const [machBC, mcbCtx] = makeCanvas(256, 256);
  mcCtx.fillStyle = '#c8bfa6';
  mcCtx.fillRect(0, 0, 256, 256);
  mcbCtx.fillStyle = '#d0d0d0';
  mcbCtx.fillRect(0, 0, 256, 256);
  const tSize = 64;
  for (let tx = 0; tx < 4; tx++) {
    for (let ty = 0; ty < 4; ty++) {
      const ox = tx * tSize;
      const oy = ty * tSize;
      const alt = (tx + ty) % 2 === 0;
      mcCtx.fillStyle = alt ? '#6f6552' : '#4a4337';
      mcCtx.fillRect(ox + 2, oy + 2, tSize - 4, tSize - 4);
      // Corner heritage diamonds
      mcCtx.fillStyle = alt ? '#8f7e5f' : '#73604a';
      mcCtx.beginPath();
      mcCtx.moveTo(ox + tSize / 2, oy + 8);
      mcCtx.lineTo(ox + tSize - 8, oy + tSize / 2);
      mcCtx.lineTo(ox + tSize / 2, oy + tSize - 8);
      mcCtx.lineTo(ox + 8, oy + tSize / 2);
      mcCtx.closePath();
      mcCtx.fill();
      // Inner muted terracotta/olive rosette
      mcCtx.fillStyle = alt ? '#5e2c26' : '#314233';
      mcCtx.beginPath();
      mcCtx.arc(ox + tSize / 2, oy + tSize / 2, 11, 0, Math.PI * 2);
      mcCtx.fill();
      mcCtx.fillStyle = '#a8966e';
      mcCtx.beginPath();
      mcCtx.arc(ox + tSize / 2, oy + tSize / 2, 4.5, 0, Math.PI * 2);
      mcCtx.fill();
      // Grout seams
      mcCtx.strokeStyle = '#1b1814';
      mcCtx.lineWidth = 2;
      mcCtx.strokeRect(ox, oy, tSize, tSize);
      mcbCtx.strokeStyle = '#252525';
      mcbCtx.lineWidth = 4;
      mcbCtx.strokeRect(ox, oy, tSize, tSize);
    }
  }
  for (let i = 0; i < 420; i++) {
    mcCtx.fillStyle = Math.random() > 0.5 ? 'rgba(12,10,8,0.16)' : 'rgba(200,190,165,0.08)';
    mcCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const machucaTile = finalizeTexture(machC, 4, 4, aniso);
  const machucaTileBump = finalizeTexture(machBC, 4, 4, aniso, true);

  // 18. Woven Sawali / Bamboo Matting (albedo + bump)
  const [sawC, swCtx] = makeCanvas(256, 256);
  const [sawBC, swbCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#3a2d1b';
  swCtx.fillRect(0, 0, 256, 256);
  swbCtx.fillStyle = '#303030';
  swbCtx.fillRect(0, 0, 256, 256);
  const strip = 16;
  for (let y = 0; y < 256; y += strip) {
    for (let x = 0; x < 256; x += strip) {
      const over = ((x / strip) + (y / strip)) % 2 === 0;
      const v = 56 + Math.floor(Math.random() * 26);
      swCtx.fillStyle = over
        ? `rgb(${v + 28}, ${v + 12}, ${v - 16})`
        : `rgb(${v + 10}, ${v}, ${v - 22})`;
      swCtx.fillRect(x + 1, y + 1, strip - 2, strip - 2);
      swbCtx.fillStyle = over ? '#d8d8d8' : '#787878';
      swbCtx.fillRect(x + 1, y + 1, strip - 2, strip - 2);
    }
  }
  const sawaliWeave = finalizeTexture(sawC, 2, 2, aniso);
  const sawaliWeaveBump = finalizeTexture(sawBC, 2, 2, aniso, true);

  // 19. Solihiya Rattan Cane Lattice (for antique Filipino sala chairs & sofa backs)
  const [solC, slCtx] = makeCanvas(128, 128);
  slCtx.fillStyle = '#1b140d';
  slCtx.fillRect(0, 0, 128, 128);
  slCtx.strokeStyle = '#a27b47';
  slCtx.lineWidth = 3;
  for (let i = -128; i < 256; i += 16) {
    slCtx.beginPath();
    slCtx.moveTo(i, 0);
    slCtx.lineTo(i + 128, 128);
    slCtx.stroke();
    slCtx.beginPath();
    slCtx.moveTo(i + 128, 0);
    slCtx.lineTo(i, 128);
    slCtx.stroke();
  }
  slCtx.lineWidth = 2;
  slCtx.strokeStyle = '#b99259';
  for (let y = 0; y <= 128; y += 16) {
    slCtx.beginPath();
    slCtx.moveTo(0, y);
    slCtx.lineTo(128, y);
    slCtx.stroke();
  }
  for (let x = 0; x <= 128; x += 16) {
    slCtx.beginPath();
    slCtx.moveTo(x, 0);
    slCtx.lineTo(x, 128);
    slCtx.stroke();
  }
  const solihiyaWeave = finalizeTexture(solC, 2, 1, aniso);

  // 20. Weathered Cream/Grey Hollow-Block Plaster (CHB) with flaking paint & moss streaks
  const [chbC, chCtx] = makeCanvas(256, 256);
  const [chbBC, chbCtx] = makeCanvas(256, 256);
  chCtx.fillStyle = '#6c685c';
  chCtx.fillRect(0, 0, 256, 256);
  chbCtx.fillStyle = '#707070';
  chbCtx.fillRect(0, 0, 256, 256);
  // Subtle hollow block outline showing through aged plaster
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      chCtx.strokeStyle = 'rgba(42, 40, 35, 0.25)';
      chCtx.lineWidth = 2;
      chCtx.strokeRect(c * 64 + off, r * 32, 64, 32);
      chbCtx.strokeStyle = '#3c3c3c';
      chbCtx.lineWidth = 2;
      chbCtx.strokeRect(c * 64 + off, r * 32, 64, 32);
    }
  }
  // Peeling patches & vertical rain/moss streaks
  for (let i = 0; i < 42; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    chCtx.fillStyle = i % 3 === 0 ? 'rgba(32, 46, 30, 0.32)' : 'rgba(54, 52, 48, 0.38)';
    chCtx.fillRect(px, py, 10 + Math.random() * 28, 28 + Math.random() * 68);
  }
  for (let i = 0; i < 700; i++) {
    const s = 55 + Math.floor(Math.random() * 48);
    chCtx.fillStyle = `rgba(${s},${s - 2},${s - 6},0.22)`;
    chCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    const b = 90 + Math.floor(Math.random() * 90);
    chbCtx.fillStyle = `rgb(${b},${b},${b})`;
    chbCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const chbPlaster = finalizeTexture(chbC, 2, 2, aniso);
  const chbPlasterBump = finalizeTexture(chbBC, 2, 2, aniso, true);

  // 21. Faded Mint/Cream Painted Hollow-Block Plaster for Barangay Tanod Outpost
  const [opC, opCtx] = makeCanvas(256, 256);
  opCtx.fillStyle = '#53685d';
  opCtx.fillRect(0, 0, 256, 256);
  opCtx.fillStyle = '#7b786a';
  opCtx.fillRect(0, 0, 256, 138);
  // Subtle cream dado stripe between mint lower wall & cream upper wall
  opCtx.fillStyle = '#2d3f35';
  opCtx.fillRect(0, 136, 256, 8);
  for (let i = 0; i < 48; i++) {
    opCtx.fillStyle = i % 2 === 0 ? 'rgba(28, 34, 28, 0.25)' : 'rgba(92, 68, 44, 0.16)';
    opCtx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 26, 24 + Math.random() * 52);
  }
  const outpostPlaster = finalizeTexture(opC, 2, 1, aniso);

  // 22. Faded Yellow/Black Concrete Bridge Parapet Hazard Stripes
  const [hzC, hzCtx] = makeCanvas(256, 64);
  hzCtx.fillStyle = '#9c8330';
  hzCtx.fillRect(0, 0, 256, 64);
  hzCtx.fillStyle = '#1b1a18';
  for (let x = -64; x < 320; x += 48) {
    hzCtx.beginPath();
    hzCtx.moveTo(x, 0);
    hzCtx.lineTo(x + 24, 0);
    hzCtx.lineTo(x + 48, 64);
    hzCtx.lineTo(x + 24, 64);
    hzCtx.closePath();
    hzCtx.fill();
  }
  for (let i = 0; i < 160; i++) {
    hzCtx.fillStyle = 'rgba(42,38,34,0.38)';
    hzCtx.fillRect(Math.random() * 256, Math.random() * 64, 6 + Math.random() * 14, 3 + Math.random() * 8);
  }
  const hazardStripe = finalizeTexture(hzC, 3, 1, aniso);

  // 23. Painted Wooden "MANG KIKO'S SARI-SARI STORE" Signboard
  const [ssC, sarCtx] = makeCanvas(512, 96);
  sarCtx.fillStyle = '#5c1f19';
  sarCtx.fillRect(0, 0, 512, 96);
  sarCtx.strokeStyle = '#d4a644';
  sarCtx.lineWidth = 6;
  sarCtx.strokeRect(6, 6, 500, 84);
  sarCtx.fillStyle = '#f2dfa6';
  sarCtx.font = 'bold 30px Georgia, serif';
  sarCtx.textAlign = 'center';
  sarCtx.textBaseline = 'middle';
  sarCtx.fillText("MANG KIKO'S SARI-SARI", 256, 40);
  sarCtx.fillStyle = '#dfb860';
  sarCtx.font = '15px monospace';
  sarCtx.fillText('TINDAHAN · COLD DRINKS · YELO', 256, 70);
  for (let i = 0; i < 90; i++) {
    sarCtx.fillStyle = 'rgba(20,12,8,0.28)';
    sarCtx.fillRect(Math.random() * 512, Math.random() * 96, 8 + Math.random() * 16, 3 + Math.random() * 9);
  }
  const sariSign = finalizeTexture(ssC, 1, 1, aniso);
  sariSign.wrapS = THREE.ClampToEdgeWrapping;
  sariSign.wrapT = THREE.ClampToEdgeWrapping;

  // 24. Painted Wooden "BARANGAY TANOD OUTPOST" Signboard
  const [osC, osCtx] = makeCanvas(512, 96);
  osCtx.fillStyle = '#1b3146';
  osCtx.fillRect(0, 0, 512, 96);
  osCtx.strokeStyle = '#d4b468';
  osCtx.lineWidth = 6;
  osCtx.strokeRect(6, 6, 500, 84);
  osCtx.fillStyle = '#ebe4d0';
  osCtx.font = 'bold 28px sans-serif';
  osCtx.textAlign = 'center';
  osCtx.textBaseline = 'middle';
  osCtx.fillText('BARANGAY TANOD OUTPOST', 256, 39);
  osCtx.fillStyle = '#d6bd72';
  osCtx.font = '15px monospace';
  osCtx.fillText('BARRIO SAN ISIDRO · PUROK 4', 256, 69);
  for (let i = 0; i < 85; i++) {
    osCtx.fillStyle = 'rgba(12,16,20,0.32)';
    osCtx.fillRect(Math.random() * 512, Math.random() * 96, 8 + Math.random() * 18, 3 + Math.random() * 10);
  }
  const outpostSign = finalizeTexture(osC, 1, 1, aniso);
  outpostSign.wrapS = THREE.ClampToEdgeWrapping;
  outpostSign.wrapT = THREE.ClampToEdgeWrapping;

  // 25. Discarded Wet 1984 Newspaper Sheet
  const [npC, npCtx] = makeCanvas(256, 256);
  npCtx.fillStyle = '#9a927d';
  npCtx.fillRect(0, 0, 256, 256);
  npCtx.fillStyle = '#1c1a16';
  npCtx.fillRect(16, 18, 224, 24);
  npCtx.fillStyle = '#b9b098';
  npCtx.font = 'bold 14px serif';
  npCtx.textAlign = 'center';
  npCtx.fillText('THE MANILA CHRONICLE', 128, 34);
  npCtx.fillStyle = '#2d2922';
  for (let col = 0; col < 3; col++) {
    for (let r = 0; r < 11; r++) {
      npCtx.fillRect(18 + col * 76, 56 + r * 15, 62 - (r % 3) * 8, 4);
    }
  }
  for (let i = 0; i < 20; i++) {
    npCtx.fillStyle = 'rgba(30,28,22,0.28)';
    npCtx.beginPath();
    npCtx.arc(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 18, 0, Math.PI * 2);
    npCtx.fill();
  }
  const newspaperPage = finalizeTexture(npC, 1, 1, aniso);
  newspaperPage.wrapS = THREE.ClampToEdgeWrapping;
  newspaperPage.wrapT = THREE.ClampToEdgeWrapping;

  // 26. Checkerboard Aged Chapel Stone Floor Tile
  const [ptC, ptCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      const dark = (x + y) % 2 === 0;
      ptCtx.fillStyle = dark ? '#2d2a25' : '#524b3f';
      ptCtx.fillRect(x * 64 + 1, y * 64 + 1, 62, 62);
      ptCtx.strokeStyle = '#151311';
      ptCtx.lineWidth = 2;
      ptCtx.strokeRect(x * 64, y * 64, 64, 64);
    }
  }
  for (let i = 0; i < 320; i++) {
    ptCtx.fillStyle = 'rgba(20, 28, 18, 0.22)';
    ptCtx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  const porcelainTile = finalizeTexture(ptC, 4, 4, aniso);

  // 27. Laperal White House Weathered Horizontal Clapboard Siding (albedo + bump)
  const [clapC, clpCtx] = makeCanvas(512, 512);
  const [clapBC, clpbCtx] = makeCanvas(512, 512);
  clpCtx.fillStyle = '#c8c4ba';
  clpCtx.fillRect(0, 0, 512, 512);
  clpbCtx.fillStyle = '#909090';
  clpbCtx.fillRect(0, 0, 512, 512);
  const boardH = 32;
  for (let row = 0; row < 16; row++) {
    const y = row * boardH;
    const dampFade = row / 15;
    const g = clpCtx.createLinearGradient(0, y, 0, y + boardH);
    const rTop = Math.round(200 - dampFade * 36 + (Math.random() - 0.5) * 14);
    const gTop = Math.round(196 - dampFade * 38 + (Math.random() - 0.5) * 14);
    const bTop = Math.round(186 - dampFade * 42 + (Math.random() - 0.5) * 14);
    g.addColorStop(0, `rgb(${rTop},${gTop},${bTop})`);
    g.addColorStop(0.75, `rgb(${rTop - 22},${gTop - 24},${bTop - 28})`);
    g.addColorStop(1, '#4e4a41');
    clpCtx.fillStyle = g;
    clpCtx.fillRect(0, y, 512, boardH);
    // Peeling damp paint & horizontal seam shadow
    clpCtx.fillStyle = '#2d2a24';
    clpCtx.fillRect(0, y + boardH - 3, 512, 3);
    // Vertical butt joint
    const jx = ((row * 173 + 90) % 440) + 32;
    clpCtx.fillStyle = 'rgba(42,38,32,0.55)';
    clpCtx.fillRect(jx, y, 2, boardH);
    // Bump gradient for overlapping clapboard bevel
    const bg = clpbCtx.createLinearGradient(0, y, 0, y + boardH);
    bg.addColorStop(0, '#5a5a5a');
    bg.addColorStop(0.88, '#e8e8e8');
    bg.addColorStop(1, '#202020');
    clpbCtx.fillStyle = bg;
    clpbCtx.fillRect(0, y, 512, boardH);
  }
  // Vertical rain & moss mildew streaks
  for (let i = 0; i < 65; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 340;
    const sg = clpCtx.createLinearGradient(sx, sy, sx, sy + 140 + Math.random() * 140);
    sg.addColorStop(0, i % 3 === 0 ? 'rgba(54, 62, 46, 0.24)' : 'rgba(78, 72, 62, 0.28)');
    sg.addColorStop(1, 'rgba(78, 72, 62, 0)');
    clpCtx.fillStyle = sg;
    clpCtx.fillRect(sx, sy, 6 + Math.random() * 22, 180 + Math.random() * 140);
  }
  for (let i = 0; i < 950; i++) {
    clpCtx.fillStyle = Math.random() > 0.5 ? 'rgba(40,38,34,0.12)' : 'rgba(235,230,220,0.09)';
    clpCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
  }
  const whiteClapboard = finalizeTexture(clapC, 3, 2, aniso);
  const whiteClapboardBump = finalizeTexture(clapBC, 3, 2, aniso, true);

  // 28. Aged Checkered Black-and-Ivory Grand Foyer Marble Floor (albedo + bump)
  const [mrbC, mrbCtx] = makeCanvas(512, 512);
  const [mrbBC, mrbbCtx] = makeCanvas(512, 512);
  const sq = 128;
  for (let tx = 0; tx < 4; tx++) {
    for (let ty = 0; ty < 4; ty++) {
      const dark = (tx + ty) % 2 === 0;
      const ox = tx * sq;
      const oy = ty * sq;
      mrbCtx.fillStyle = dark ? '#1a1b1d' : '#c6bca6';
      mrbCtx.fillRect(ox + 2, oy + 2, sq - 4, sq - 4);
      // Subtle marble veining
      for (let v = 0; v < 5; v++) {
        mrbCtx.strokeStyle = dark ? 'rgba(140,136,126,0.16)' : 'rgba(84,78,68,0.18)';
        mrbCtx.lineWidth = 1.5 + Math.random() * 2;
        mrbCtx.beginPath();
        let vx = ox + Math.random() * sq;
        let vy = oy + Math.random() * sq;
        mrbCtx.moveTo(vx, vy);
        for (let s = 0; s < 3; s++) {
          vx += (Math.random() - 0.5) * 44;
          vy += (Math.random() - 0.5) * 44;
          mrbCtx.lineTo(Math.max(ox + 3, Math.min(ox + sq - 3, vx)), Math.max(oy + 3, Math.min(oy + sq - 3, vy)));
        }
        mrbCtx.stroke();
      }
      // Scuffs & grout seams
      mrbCtx.strokeStyle = '#0c0c0b';
      mrbCtx.lineWidth = 4;
      mrbCtx.strokeRect(ox, oy, sq, sq);
      mrbbCtx.fillStyle = '#d8d8d8';
      mrbbCtx.fillRect(ox + 3, oy + 3, sq - 6, sq - 6);
      mrbbCtx.strokeStyle = '#202020';
      mrbbCtx.lineWidth = 6;
      mrbbCtx.strokeRect(ox, oy, sq, sq);
    }
  }
  const checkerMarble = finalizeTexture(mrbC, 4, 4, aniso);
  const checkerMarbleBump = finalizeTexture(mrbBC, 4, 4, aniso, true);

  // 29. Fluted Dark Narra Wainscoting Wall Paneling (albedo + bump)
  const [wsC, wsCtx] = makeCanvas(256, 256);
  const [wsBC, wsbCtx] = makeCanvas(256, 256);
  wsCtx.fillStyle = '#281810';
  wsCtx.fillRect(0, 0, 256, 256);
  wsbCtx.fillStyle = '#606060';
  wsbCtx.fillRect(0, 0, 256, 256);
  // Top chair rail & bottom baseboard
  wsCtx.fillStyle = '#170d08';
  wsCtx.fillRect(0, 0, 256, 22);
  wsCtx.fillRect(0, 224, 256, 32);
  wsbCtx.fillStyle = '#e0e0e0';
  wsbCtx.fillRect(0, 0, 256, 20);
  wsbCtx.fillRect(0, 226, 256, 30);
  for (let p = 0; p < 4; p++) {
    const px = p * 64;
    wsCtx.fillStyle = '#331f14';
    wsCtx.fillRect(px + 8, 36, 48, 174);
    wsCtx.strokeStyle = '#120905';
    wsCtx.lineWidth = 4;
    wsCtx.strokeRect(px + 8, 36, 48, 174);
    wsCtx.strokeStyle = '#4a3122';
    wsCtx.lineWidth = 2;
    wsCtx.strokeRect(px + 14, 42, 36, 162);
    wsbCtx.fillStyle = '#b4b4b4';
    wsbCtx.fillRect(px + 12, 40, 40, 166);
    wsbCtx.strokeStyle = '#242424';
    wsbCtx.lineWidth = 5;
    wsbCtx.strokeRect(px + 8, 36, 48, 174);
  }
  const wainscotingWood = finalizeTexture(wsC, 3, 1, aniso);
  const wainscotingWoodBump = finalizeTexture(wsBC, 3, 1, aniso, true);

  // 30. Faded Victorian-Crimson Persian Area Rug
  const [rugC, rgCtx] = makeCanvas(512, 384);
  rgCtx.fillStyle = '#4c1816';
  rgCtx.fillRect(0, 0, 512, 384);
  rgCtx.strokeStyle = '#9a7740';
  rgCtx.lineWidth = 14;
  rgCtx.strokeRect(18, 18, 476, 348);
  rgCtx.strokeStyle = '#2a1612';
  rgCtx.lineWidth = 6;
  rgCtx.strokeRect(36, 36, 440, 312);
  rgCtx.strokeStyle = '#7e5a34';
  rgCtx.lineWidth = 4;
  rgCtx.strokeRect(52, 52, 408, 280);
  // Central faded medallion
  rgCtx.fillStyle = '#23202a';
  rgCtx.beginPath();
  rgCtx.moveTo(256, 98);
  rgCtx.lineTo(366, 192);
  rgCtx.lineTo(256, 286);
  rgCtx.lineTo(146, 192);
  rgCtx.closePath();
  rgCtx.fill();
  rgCtx.strokeStyle = '#b08b4f';
  rgCtx.lineWidth = 4;
  rgCtx.stroke();
  rgCtx.fillStyle = '#6c261f';
  rgCtx.beginPath();
  rgCtx.arc(256, 192, 40, 0, Math.PI * 2);
  rgCtx.fill();
  for (let i = 0; i < 900; i++) {
    rgCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.2)' : 'rgba(200,180,140,0.06)';
    rgCtx.fillRect(Math.random() * 512, Math.random() * 384, 3, 2);
  }
  const persianRug = finalizeTexture(rugC, 1, 1, aniso);
  persianRug.wrapS = THREE.ClampToEdgeWrapping;
  persianRug.wrapT = THREE.ClampToEdgeWrapping;

  // 31. Floor-to-Ceiling Victorian Leather Bookshelf Spines
  const [bkC, bkCtx] = makeCanvas(256, 512);
  bkCtx.fillStyle = '#18100a';
  bkCtx.fillRect(0, 0, 256, 512);
  const spineColors = ['#4a1b18', '#1e2c38', '#2a3420', '#4f3a1c', '#3c222a', '#2b2420', '#5a2e1a'];
  for (let shelf = 0; shelf < 6; shelf++) {
    const sy = shelf * 84;
    bkCtx.fillStyle = '#2d1c12';
    bkCtx.fillRect(0, sy + 72, 256, 12);
    let bx = 6;
    while (bx < 242) {
      const bw = 9 + Math.floor(Math.random() * 14);
      const bh = 46 + Math.floor(Math.random() * 22);
      const col = spineColors[Math.floor(Math.random() * spineColors.length)];
      bkCtx.save();
      const tilt = Math.random() < 0.16 ? (Math.random() - 0.5) * 0.16 : 0;
      bkCtx.translate(bx + bw / 2, sy + 72);
      bkCtx.rotate(tilt);
      bkCtx.fillStyle = col;
      bkCtx.fillRect(-bw / 2, -bh, bw - 1, bh);
      // Gilt title bands
      bkCtx.fillStyle = 'rgba(205, 168, 92, 0.45)';
      bkCtx.fillRect(-bw / 2 + 1, -bh + 8, bw - 3, 2);
      bkCtx.fillRect(-bw / 2 + 1, -14, bw - 3, 2);
      bkCtx.restore();
      bx += bw + (Math.random() < 0.12 ? 8 : 1);
    }
  }
  const victorianBooks = finalizeTexture(bkC, 1, 1, aniso);

  // 32. Pitch-Black Reflective Multi-Pane Victorian Casement Window
  const [swC, swWinCtx] = makeCanvas(256, 384);
  const wGrad = swWinCtx.createLinearGradient(0, 0, 256, 384);
  wGrad.addColorStop(0, '#10161e');
  wGrad.addColorStop(0.55, '#07090d');
  wGrad.addColorStop(1, '#121820');
  swWinCtx.fillStyle = wGrad;
  swWinCtx.fillRect(0, 0, 256, 384);
  // Subtle diagonal glass reflection sheen
  swWinCtx.fillStyle = 'rgba(130, 155, 180, 0.11)';
  swWinCtx.beginPath();
  swWinCtx.moveTo(20, 0);
  swWinCtx.lineTo(100, 0);
  swWinCtx.lineTo(25, 384);
  swWinCtx.lineTo(0, 384);
  swWinCtx.closePath();
  swWinCtx.fill();
  // Dark wood muntins (2x4 grid)
  swWinCtx.strokeStyle = '#1b1410';
  swWinCtx.lineWidth = 10;
  swWinCtx.strokeRect(4, 4, 248, 376);
  swWinCtx.beginPath();
  swWinCtx.moveTo(128, 0);
  swWinCtx.lineTo(128, 384);
  for (let r = 1; r < 4; r++) {
    swWinCtx.moveTo(0, r * 96);
    swWinCtx.lineTo(256, r * 96);
  }
  swWinCtx.stroke();
  const shutteredWindowDark = finalizeTexture(swC, 1, 1, aniso);
  shutteredWindowDark.wrapS = THREE.ClampToEdgeWrapping;
  shutteredWindowDark.wrapT = THREE.ClampToEdgeWrapping;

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
    paperNote,
    barrioSign,
    shedSign,
    wetAsphaltBump,
    capizAmber,
    capizBump,
    machucaTile,
    machucaTileBump,
    sawaliWeave,
    sawaliWeaveBump,
    solihiyaWeave,
    chbPlaster,
    chbPlasterBump,
    outpostPlaster,
    hazardStripe,
    sariSign,
    outpostSign,
    newspaperPage,
    porcelainTile,
    whiteClapboard,
    whiteClapboardBump,
    checkerMarble,
    checkerMarbleBump,
    wainscotingWood,
    wainscotingWoodBump,
    persianRug,
    victorianBooks,
    shutteredWindowDark,
  };
}

export function disposeTextures(set: GameTextureSet): void {
  Object.values(set).forEach((t) => t.dispose());
}
