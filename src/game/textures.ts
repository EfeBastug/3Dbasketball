import * as THREE from 'three';
import type { BallSkinId, CourtThemeId } from '../types';
import { COURT } from './constants';

let cachedToonRamp: THREE.DataTexture | null = null;
const courtTexCache = new Map<CourtThemeId, THREE.CanvasTexture>();
const ballTexCache = new Map<BallSkinId, THREE.CanvasTexture>();
const skyTexCache = new Map<CourtThemeId, THREE.CanvasTexture>();

export function getToonGradient(): THREE.DataTexture {
  if (cachedToonRamp) return cachedToonRamp;
  const colors = new Uint8Array([
    115, 115, 130, 255,
    172, 172, 185, 255,
    225, 225, 232, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp = tex;
  return tex;
}

/** Procedural 48x52 stylized basketball court texture for each of the 4 randomized arenas */
export function createCourtTexture(theme: CourtThemeId = 'rooftop'): THREE.CanvasTexture {
  const existing = courtTexCache.get(theme);
  if (existing) return existing;

  const W = 1024;
  const H = 1110;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const mx = (wx: number) => ((wx - COURT.minX) / COURT.width) * W;
  const mz = (wz: number) => ((wz - COURT.minZ) / COURT.length) * H;
  const sx = W / COURT.width;

  const palettes: Record<
    CourtThemeId,
    {
      outerA: string;
      outerB: string;
      innerA: string;
      innerMid: string;
      innerB: string;
      paintA: string;
      paintB: string;
      line: string;
      arcGlow: string;
      plankLine: string;
      label: string;
    }
  > = {
    rooftop: {
      outerA: '#1e8a93',
      outerB: '#166e7b',
      innerA: '#eeb975',
      innerMid: '#f7cf92',
      innerB: '#e1a562',
      paintA: '#ff7345',
      paintB: '#e8513c',
      line: '#fff9eb',
      arcGlow: '#ffcf56',
      plankLine: 'rgba(132,78,34,0.22)',
      label: 'SUNSET ROOFTOP  •  36M +2 PTS',
    },
    island: {
      outerA: '#18b5bd',
      outerB: '#0f94a8',
      innerA: '#f5d496',
      innerMid: '#ffe3ab',
      innerB: '#e8bf7c',
      paintA: '#ff9638',
      paintB: '#ff6d3d',
      line: '#ffffff',
      arcGlow: '#ffe966',
      plankLine: 'rgba(145,95,40,0.20)',
      label: 'TROPICAL PIER  •  36M +2 PTS',
    },
    cyber: {
      outerA: '#151238',
      outerB: '#0d0a26',
      innerA: '#1d1c4a',
      innerMid: '#25235c',
      innerB: '#17153d',
      paintA: '#ff2f92',
      paintB: '#b91ed6',
      line: '#59f6ff',
      arcGlow: '#ff4be0',
      plankLine: 'rgba(92,240,255,0.16)',
      label: 'NEON CYBER DOME  •  36M +2 PTS',
    },
    moon: {
      outerA: '#3d4659',
      outerB: '#2b3242',
      innerA: '#7a8396',
      innerMid: '#919bb0',
      innerB: '#6c758a',
      paintA: '#ffaa24',
      paintB: '#e87917',
      line: '#f5f8ff',
      arcGlow: '#ffe052',
      plankLine: 'rgba(30,38,54,0.22)',
      label: 'LUNAR CRATER BASE  •  36M +2 PTS',
    },
  };

  const p = palettes[theme];

  // Outer 36m long-range background
  const outerGrad = ctx.createLinearGradient(0, 0, 0, H);
  outerGrad.addColorStop(0, p.outerA);
  outerGrad.addColorStop(1, p.outerB);
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, W, H);

  // Diagonal stripes in outer zone
  ctx.save();
  ctx.globalAlpha = theme === 'cyber' ? 0.14 : 0.08;
  ctx.fillStyle = theme === 'cyber' ? '#4ef4ff' : '#ffffff';
  for (let i = -H; i < W + H; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 18, 0);
    ctx.lineTo(i - H + 18, H);
    ctx.lineTo(i - H, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Inner court surface inside 36m arc
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx(COURT.hoop.x), mz(COURT.hoop.z), COURT.arcRadius * sx, 0, Math.PI * 2);
  ctx.clip();

  const innerGrad = ctx.createLinearGradient(0, 0, W, H);
  innerGrad.addColorStop(0, p.innerA);
  innerGrad.addColorStop(0.5, p.innerMid);
  innerGrad.addColorStop(1, p.innerB);
  ctx.fillStyle = innerGrad;
  ctx.fillRect(0, 0, W, H);

  if (theme === 'cyber') {
    // Glowing synthwave tile grid!
    ctx.strokeStyle = p.plankLine;
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (theme === 'moon') {
    // Lunar metal plating & subtle craters!
    ctx.strokeStyle = p.plankLine;
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40, 48, 66, 0.18)';
    for (const [cx, cy, cr] of [
      [220, 320, 44],
      [790, 420, 56],
      [330, 690, 36],
      [680, 240, 32],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Maple / boardwalk wood planks
    const plankW = W / 34;
    const plankTones = [
      'rgba(255,244,214,0.18)',
      'rgba(130,68,20,0.08)',
      'rgba(255,220,150,0.16)',
      'rgba(155,90,30,0.06)',
    ];
    for (let i = 0; i < 34; i++) {
      const px = i * plankW;
      ctx.fillStyle = plankTones[i % plankTones.length];
      ctx.fillRect(px, 0, plankW, H);
      ctx.strokeStyle = p.plankLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, H);
      ctx.stroke();
      for (let py = (i % 4) * 32; py < H; py += 128) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + plankW, py);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Key / Paint box
  const paintGrad = ctx.createLinearGradient(mx(-5), mz(0), mx(5), mz(12));
  paintGrad.addColorStop(0, p.paintA);
  paintGrad.addColorStop(1, p.paintB);
  ctx.fillStyle = paintGrad;
  ctx.fillRect(mx(-COURT.paintHalfW), mz(0), COURT.paintHalfW * 2 * sx, COURT.paintLength * sx);

  // Midcourt badge circle
  ctx.fillStyle = theme === 'cyber' ? 'rgba(255, 47, 146, 0.22)' : 'rgba(255, 255, 255, 0.15)';
  ctx.beginPath();
  ctx.arc(mx(0), mz(COURT.midZ), 5 * sx, 0, Math.PI * 2);
  ctx.fill();

  // Court lines
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeRect(mx(-COURT.paintHalfW), mz(0), COURT.paintHalfW * 2 * sx, COURT.paintLength * sx);
  ctx.beginPath();
  ctx.arc(mx(0), mz(COURT.paintLength), 5 * sx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(10, mz(COURT.midZ));
  ctx.lineTo(W - 10, mz(COURT.midZ));
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(mx(0), mz(COURT.midZ), 5 * sx, 0, Math.PI * 2);
  ctx.stroke();

  // Prominent 36m 3-point arc
  ctx.lineWidth = 14;
  ctx.strokeStyle = p.arcGlow;
  ctx.beginPath();
  ctx.arc(mx(COURT.hoop.x), mz(COURT.hoop.z), COURT.arcRadius * sx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.strokeStyle = p.line;
  ctx.beginPath();
  ctx.arc(mx(COURT.hoop.x), mz(COURT.hoop.z), COURT.arcRadius * sx, 0, Math.PI * 2);
  ctx.stroke();

  // Arena title lettering in shoot zone
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(p.label, W / 2, mz(46.2));
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  courtTexCache.set(theme, tex);
  return tex;
}

/** Procedural stylized basketball textures for all 6 unlockable/selectable Ball Skins */
export function createBasketballTexture(skin: BallSkinId = 'classic'): THREE.CanvasTexture {
  const existing = ballTexCache.get(skin);
  if (existing) return existing;

  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const drawStandardSeams = (seamColor: string, width = 14) => {
    ctx.strokeStyle = seamColor;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, S / 2);
    ctx.lineTo(S, S / 2);
    ctx.moveTo(S * 0.25, 0);
    ctx.lineTo(S * 0.25, S);
    ctx.moveTo(S * 0.75, 0);
    ctx.lineTo(S * 0.75, S);
    ctx.stroke();

    ctx.lineWidth = width - 2;
    ctx.beginPath();
    ctx.moveTo(0, S * 0.16);
    ctx.bezierCurveTo(S * 0.18, S * 0.32, S * 0.32, S * 0.32, S * 0.5, S * 0.16);
    ctx.bezierCurveTo(S * 0.68, S * 0.32, S * 0.82, S * 0.32, S, S * 0.16);
    ctx.moveTo(0, S * 0.84);
    ctx.bezierCurveTo(S * 0.18, S * 0.68, S * 0.32, S * 0.68, S * 0.5, S * 0.84);
    ctx.bezierCurveTo(S * 0.68, S * 0.68, S * 0.82, S * 0.68, S, S * 0.84);
    ctx.stroke();
  };

  if (skin === 'classic') {
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0, '#ff9c38');
    grad.addColorStop(0.5, '#f26a1b');
    grad.addColorStop(1, '#cf4c0e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(92, 26, 4, 0.16)';
    for (let y = 0; y < S; y += 10) {
      for (let x = 0; x < S; x += 10) {
        ctx.beginPath();
        ctx.arc(x + ((y / 10) % 2) * 5, y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawStandardSeams('#241612', 14);
  } else if (skin === 'neon') {
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#131d3b');
    grad.addColorStop(0.5, '#22154a');
    grad.addColorStop(1, '#102944');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    // Neon outer glow seams + bright core
    drawStandardSeams('#ff3bd4', 24);
    drawStandardSeams('#5bf7ff', 10);
  } else if (skin === 'galaxy') {
    const grad = ctx.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#1a1147');
    grad.addColorStop(0.35, '#4c269e');
    grad.addColorStop(0.7, '#2158b8');
    grad.addColorStop(1, '#190f3d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    // Sparkling stars!
    for (let i = 0; i < 120; i++) {
      const sx = ((i * 197) % S);
      const sy = ((i * 313) % S);
      const sr = (i % 4) * 1.1 + 1.2;
      ctx.fillStyle = i % 3 === 0 ? '#ffe98c' : i % 3 === 1 ? '#a8f0ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    drawStandardSeams('#d8c7ff', 12);
  } else if (skin === 'gold') {
    const grad = ctx.createLinearGradient(0, 0, 0, S);
    grad.addColorStop(0, '#fff4b0');
    grad.addColorStop(0.35, '#ffd038');
    grad.addColorStop(0.7, '#e39812');
    grad.addColorStop(1, '#a86407');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, S, S);
    drawStandardSeams('#3b2307', 14);
  } else if (skin === 'melon') {
    ctx.fillStyle = '#4ad167';
    ctx.fillRect(0, 0, S, S);
    // Wavy dark green watermelon stripes!
    ctx.strokeStyle = '#145c2a';
    ctx.lineWidth = 22;
    for (let i = 0; i < 8; i++) {
      const baseX = (i + 0.5) * (S / 8);
      ctx.beginPath();
      for (let y = 0; y <= S; y += 16) {
        const wx = baseX + Math.sin(y * 0.08 + i) * 10;
        if (y === 0) ctx.moveTo(wx, y);
        else ctx.lineTo(wx, y);
      }
      ctx.stroke();
    }
  } else {
    // Retro colorful beach ball!
    const stripes = ['#ff4d6d', '#ffffff', '#38c8ff', '#ffffff', '#ffd43b', '#ffffff'];
    const sw = S / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, sw + 1, S);
    });
    // White pole caps
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, S, 42);
    ctx.fillRect(0, S - 42, S, 42);
    ctx.strokeStyle = '#222b3d';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 42, S, S - 84);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  ballTexCache.set(skin, tex);
  return tex;
}

export function createJerseyNumberTexture(num: string, trimColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#141d2e';
  ctx.strokeText(num, 64, 66);
  ctx.fillStyle = trimColor;
  ctx.fillText(num, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyTexture(theme: CourtThemeId = 'rooftop'): THREE.CanvasTexture {
  const existing = skyTexCache.get(theme);
  if (existing) return existing;

  const W = theme === 'moon' ? 512 : 64;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, H);

  if (theme === 'rooftop') {
    grad.addColorStop(0.0, '#1e5fd6');
    grad.addColorStop(0.32, '#4ba8f5');
    grad.addColorStop(0.55, '#9ce2ff');
    grad.addColorStop(0.68, '#ffe2ad');
    grad.addColorStop(0.78, '#ff9c6e');
    grad.addColorStop(1.0, '#1a2d4c');
  } else if (theme === 'island') {
    grad.addColorStop(0.0, '#007ce8');
    grad.addColorStop(0.35, '#2dc5ff');
    grad.addColorStop(0.62, '#a8f2ff');
    grad.addColorStop(0.74, '#e3fffa');
    grad.addColorStop(1.0, '#0c7c9e');
  } else if (theme === 'cyber') {
    grad.addColorStop(0.0, '#09061f');
    grad.addColorStop(0.4, '#1b114d');
    grad.addColorStop(0.62, '#6d1d8f');
    grad.addColorStop(0.75, '#ff359b');
    grad.addColorStop(1.0, '#120b2e');
  } else {
    grad.addColorStop(0.0, '#040612');
    grad.addColorStop(0.55, '#0b122b');
    grad.addColorStop(0.8, '#172245');
    grad.addColorStop(1.0, '#0a0e1c');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (theme === 'moon') {
    for (let i = 0; i < 240; i++) {
      const sx = (i * 173 + 37) % W;
      const sy = (i * 97 + 19) % Math.floor(H * 0.72);
      const r = (i % 3) * 0.65 + 0.8;
      ctx.fillStyle = i % 5 === 0 ? '#a8ddff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  skyTexCache.set(theme, tex);
  return tex;
}
