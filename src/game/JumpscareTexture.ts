import type { EntityType } from './types';

const cache: Partial<Record<EntityType, string>> = {};

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a dedicated 512x512 uncanny pale horror portrait texture on an offscreen canvas:
 * asymmetrical sunken shadowed eye sockets, tiny dilated pinpoint pupils, faint bluish-gray veins,
 * damp grime smudges, dark cracked lips parted in a silent shriek, and stringy black hair strands.
 */
export function getJumpscarePortraitDataUrl(entity: EntityType): string {
  const existing = cache[entity];
  if (existing) return existing;

  if (typeof document === 'undefined') return '';
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const rng = seededRandom(
    entity === 'kaperosa' ? 1924 : entity === 'manananggal' ? 1984 : 6661
  );

  // Dark wet void backdrop
  ctx.fillStyle = '#050404';
  ctx.fillRect(0, 0, size, size);

  // Outer hair mass / wings / ears silhouette
  if (entity === 'manananggal') {
    ctx.fillStyle = '#180d0d';
    ctx.beginPath();
    ctx.moveTo(185, 250);
    ctx.lineTo(8, 88);
    ctx.lineTo(42, 345);
    ctx.lineTo(130, 290);
    ctx.lineTo(185, 390);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(327, 250);
    ctx.lineTo(504, 88);
    ctx.lineTo(470, 345);
    ctx.lineTo(382, 290);
    ctx.lineTo(327, 390);
    ctx.closePath();
    ctx.fill();
  } else if (entity === 'tikbalang') {
    ctx.fillStyle = '#120e0d';
    ctx.beginPath();
    ctx.moveTo(155, 160);
    ctx.lineTo(75, 12);
    ctx.lineTo(205, 118);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(357, 160);
    ctx.lineTo(437, 12);
    ctx.lineTo(307, 118);
    ctx.closePath();
    ctx.fill();
  }

  // Heavy matted black hair aura behind face
  const hairGrad = ctx.createRadialGradient(256, 230, 80, 256, 260, 250);
  hairGrad.addColorStop(0, '#0f0d0c');
  hairGrad.addColorStop(1, '#040303');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.ellipse(256, 275, 210, 260, 0, 0, Math.PI * 2);
  ctx.fill();

  // Slightly tilted uncanny pale face base
  ctx.save();
  ctx.translate(256, 258);
  ctx.rotate(entity === 'kaperosa' ? -0.09 : entity === 'manananggal' ? 0.06 : 0.03);

  const faceW = entity === 'tikbalang' ? 124 : 138;
  const faceH = entity === 'tikbalang' ? 210 : 186;

  const skinGrad = ctx.createRadialGradient(0, -18, 12, 0, 12, faceH);
  if (entity === 'tikbalang') {
    skinGrad.addColorStop(0, '#787166');
    skinGrad.addColorStop(0.55, '#4c453c');
    skinGrad.addColorStop(1, '#120f0d');
  } else if (entity === 'manananggal') {
    skinGrad.addColorStop(0, '#a6a094');
    skinGrad.addColorStop(0.58, '#665d53');
    skinGrad.addColorStop(1, '#161110');
  } else {
    // Pale damp corpse-like skin for Elena
    skinGrad.addColorStop(0, '#c8c3b8');
    skinGrad.addColorStop(0.5, '#8c887d');
    skinGrad.addColorStop(0.85, '#3b3732');
    skinGrad.addColorStop(1, '#0c0b0a');
  }

  ctx.fillStyle = skinGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, faceW, faceH, 0, 0, Math.PI * 2);
  ctx.fill();

  // Faint sunken cheek hollow shadows
  ctx.fillStyle = 'rgba(20, 22, 28, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-74, 34, 42, 68, 0.18, 0, Math.PI * 2);
  ctx.ellipse(78, 28, 38, 64, -0.22, 0, Math.PI * 2);
  ctx.fill();

  // Damp grime smudges & pale forehead mottling
  for (let i = 0; i < 42; i++) {
    const gx = (rng() - 0.5) * faceW * 1.65;
    const gy = (rng() - 0.5) * faceH * 1.65;
    const gr = 8 + rng() * 34;
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
    const dark = rng() > 0.25;
    g.addColorStop(0, dark ? 'rgba(28, 24, 20, 0.22)' : 'rgba(210, 214, 210, 0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint bluish-gray subsurface veins along temples, cheeks, and chin
  ctx.strokeStyle =
    entity === 'tikbalang' ? 'rgba(72, 28, 24, 0.38)' : 'rgba(64, 78, 96, 0.42)';
  ctx.lineCap = 'round';
  const drawVein = (x0: number, y0: number, angle: number, len: number, width: number) => {
    let cx = x0;
    let cy = y0;
    let a = angle;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      a += (rng() - 0.5) * 0.9;
      cx += Math.cos(a) * (len / 5);
      cy += Math.sin(a) * (len / 5);
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  };
  for (let v = 0; v < 16; v++) {
    const side = v % 2 === 0 ? -1 : 1;
    drawVein(
      side * (42 + rng() * 68),
      -120 + rng() * 230,
      side > 0 ? Math.PI + (rng() - 0.5) * 1.1 : (rng() - 0.5) * 1.1,
      36 + rng() * 54,
      0.8 + rng() * 1.2
    );
  }

  // Asymmetrical sunken shadowed eye sockets
  const drawSocket = (
    ex: number,
    ey: number,
    rx: number,
    ry: number,
    rot: number,
    pupilOffX: number,
    pupilOffY: number
  ) => {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rot);

    const outer = ctx.createRadialGradient(0, 4, rx * 0.25, 0, 2, rx * 1.75);
    outer.addColorStop(0, '#040303');
    outer.addColorStop(0.55, 'rgba(12, 10, 12, 0.92)');
    outer.addColorStop(0.82, 'rgba(42, 34, 38, 0.48)');
    outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.ellipse(0, 2, rx * 1.85, ry * 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep hollow socket core
    ctx.fillStyle = '#030203';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Faint bloodshot scleral rim glint
    ctx.fillStyle = 'rgba(145, 138, 130, 0.16)';
    ctx.beginPath();
    ctx.ellipse(pupilOffX * 0.4, pupilOffY * 0.3, rx * 0.62, ry * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny dilated uncanny pinpoint pupil
    const pupilColor =
      entity === 'tikbalang' ? '#ff3314' : entity === 'manananggal' ? '#e0bc66' : '#dce6ec';
    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(pupilOffX, pupilOffY, entity === 'tikbalang' ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Vertical dark tear/ichor streaks under socket
    ctx.strokeStyle = 'rgba(10, 6, 8, 0.72)';
    ctx.lineWidth = 2.4;
    for (let t = 0; t < 3; t++) {
      ctx.beginPath();
      const tx = -rx * 0.38 + t * (rx * 0.36);
      ctx.moveTo(tx, ry * 0.78);
      ctx.lineTo(tx + (rng() - 0.5) * 6, ry * 0.78 + 26 + rng() * 44);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Deliberately asymmetrical eyes (left slightly lower/wider than right)
  drawSocket(-52, -30, 31, 25, 0.14, 3, -2);
  drawSocket(50, -40, 27, 21, -0.18, -2, 3);

  // Thin gaunt sunken nose bridge & dark nostrils
  ctx.fillStyle = 'rgba(22, 18, 16, 0.45)';
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(8, -12);
  ctx.lineTo(14, 36);
  ctx.lineTo(-12, 36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#070505';
  ctx.beginPath();
  ctx.ellipse(-9, 36, 7, 10, 0.32, 0, Math.PI * 2);
  ctx.ellipse(10, 34, 6, 9, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Dark cracked lips parted in an unnaturally wide silent shriek
  const mouthY = entity === 'tikbalang' ? 116 : 104;
  const mouthW = entity === 'manananggal' ? 62 : 52;
  const mouthH = entity === 'tikbalang' ? 68 : 64;

  const lipGrad = ctx.createRadialGradient(0, mouthY, mouthW * 0.4, 0, mouthY, mouthH * 1.4);
  lipGrad.addColorStop(0, '#090202');
  lipGrad.addColorStop(0.68, 'rgba(38, 12, 14, 0.9)');
  lipGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.ellipse(0, mouthY, mouthW * 1.35, mouthH * 1.25, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#040102';
  ctx.beginPath();
  ctx.moveTo(-mouthW, mouthY - 10);
  ctx.quadraticCurveTo(-8, mouthY - mouthH * 0.92, mouthW * 0.96, mouthY - 14);
  ctx.quadraticCurveTo(mouthW * 1.05, mouthY + mouthH * 0.65, 2, mouthY + mouthH);
  ctx.quadraticCurveTo(-mouthW * 0.95, mouthY + mouthH * 0.68, -mouthW, mouthY - 10);
  ctx.closePath();
  ctx.fill();

  // Cracked upper teeth & faint fangs
  ctx.fillStyle = '#9c9382';
  for (let i = -4; i <= 4; i++) {
    const tx = i * 9.5;
    const isFang = (entity === 'manananggal' || entity === 'tikbalang') && Math.abs(i) === 3;
    const th = isFang ? 24 : 11 + rng() * 5;
    ctx.beginPath();
    ctx.moveTo(tx - 4, mouthY - mouthH * 0.44 + Math.abs(i) * 2.2);
    ctx.lineTo(tx + 4, mouthY - mouthH * 0.44 + Math.abs(i) * 2.2);
    ctx.lineTo(tx + (rng() - 0.5) * 3, mouthY - mouthH * 0.44 + Math.abs(i) * 2.2 + th);
    ctx.closePath();
    ctx.fill();
  }

  // Cracked vertical lines across dried lips & jaw stretch
  ctx.strokeStyle = 'rgba(20, 8, 8, 0.72)';
  ctx.lineWidth = 1.4;
  for (let c = 0; c < 18; c++) {
    const a = (c / 18) * Math.PI * 2;
    const rx = Math.cos(a) * (mouthW * 0.85);
    const ry = mouthY + Math.sin(a) * (mouthH * 0.78);
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.cos(a) * (8 + rng() * 14), ry + Math.sin(a) * (8 + rng() * 14));
    ctx.stroke();
  }

  ctx.restore();

  // Stringy wet black hair strands draped across forehead and cheeks
  ctx.lineCap = 'round';
  for (let h = 0; h < 68; h++) {
    const startX = 72 + rng() * 368;
    const startY = -10 + rng() * 90;
    const overFace = startX > 150 && startX < 362;
    const endY = overFace ? 180 + rng() * 330 : 480 + rng() * 40;
    const drift = (rng() - 0.5) * 90;
    ctx.strokeStyle =
      rng() > 0.25 ? `rgba(6, 5, 5, ${overFace ? 0.82 : 0.96})` : 'rgba(28, 24, 22, 0.65)';
    ctx.lineWidth = overFace ? 1.5 + rng() * 3.8 : 4 + rng() * 8;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(
      startX + drift * 0.35,
      startY + (endY - startY) * 0.35,
      startX - drift * 0.35,
      startY + (endY - startY) * 0.68,
      startX + drift * 0.45,
      endY
    );
    ctx.stroke();
  }

  // Harsh crimson/cold-desat vignette framing
  const vig = ctx.createRadialGradient(256, 256, 130, 256, 256, 285);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.75, 'rgba(22, 4, 4, 0.45)');
  vig.addColorStop(1, 'rgba(3, 1, 1, 0.96)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  const url = canvas.toDataURL('image/png');
  cache[entity] = url;
  return url;
}
