import * as THREE from 'three';

export type WrapPattern = 'stripes' | 'dots' | 'stars' | 'plaid' | 'diamonds' | 'snowflakes';

/** Soft radial glow sprite for bloomy bokeh, halos, and ambient light sprites */
export function createGlowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 252, 235, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 240, 200, 0.28)');
  grad.addColorStop(0.75, 'rgba(255, 230, 180, 0.06)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Crisp 4-point + diagonal star sparkle texture for tree glints and topper rays */
export function createStarFlareTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  // Soft core halo
  const halo = ctx.createRadialGradient(c, c, 0, c, c, c * 0.85);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.14, 'rgba(255, 248, 214, 0.85)');
  halo.addColorStop(0.4, 'rgba(255, 224, 130, 0.22)');
  halo.addColorStop(1.0, 'rgba(255, 224, 130, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Sharp star rays
  const drawRay = (angle: number, length: number, width: number, alpha: number) => {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.42, `rgba(255,250,230,${alpha * 0.45})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.58, `rgba(255,250,230,${alpha * 0.45})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, c * 0.96, c * 0.032, 0.95);
  drawRay(Math.PI / 2, c * 0.96, c * 0.032, 0.95);
  drawRay(Math.PI / 4, c * 0.56, c * 0.022, 0.6);
  drawRay(-Math.PI / 4, c * 0.56, c * 0.022, 0.6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Soft snowflake crystal texture */
export function createSnowflakeTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 0, c, c, c * 0.92);
  grad.addColorStop(0, 'rgba(255,255,255,0.96)');
  grad.addColorStop(0.35, 'rgba(235,247,255,0.72)');
  grad.addColorStop(0.7, 'rgba(205,232,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle 6-spoke crystal structure
  ctx.save();
  ctx.translate(c, c);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1.5, size * 0.022);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -c * 0.58);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -c * 0.34);
    ctx.lineTo(c * 0.14, -c * 0.46);
    ctx.moveTo(0, -c * 0.34);
    ctx.lineTo(-c * 0.14, -c * 0.46);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural festive gift-wrapping paper textures */
export function createWrapTexture(
  baseColor: string,
  accentColor: string,
  pattern: WrapPattern,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Subtle paper sheen gradient
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(0,0,0,0.04)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = accentColor;
  ctx.strokeStyle = accentColor;

  if (pattern === 'stripes') {
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 14;
    for (let i = -size; i < size * 2; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    for (let i = -size + 18; i < size * 2; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.restore();
  } else if (pattern === 'dots') {
    ctx.save();
    ctx.globalAlpha = 0.78;
    const step = 32;
    for (let y = 0; y < size + step; y += step) {
      for (let x = 0; x < size + step; x += step) {
        const offsetX = (Math.floor(y / step) % 2) * (step / 2);
        ctx.beginPath();
        ctx.arc(x + offsetX, y, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  } else if (pattern === 'stars') {
    ctx.save();
    ctx.globalAlpha = 0.85;
    const drawMiniStar = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + Math.cos(angle) * rad;
        const py = cy + Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    const step = 44;
    for (let y = 16; y < size; y += step) {
      for (let x = 16; x < size; x += step) {
        const shift = (Math.floor(y / step) % 2) * 22;
        drawMiniStar((x + shift) % size, y, 8.5);
      }
    }
    ctx.restore();
  } else if (pattern === 'plaid') {
    ctx.save();
    ctx.globalAlpha = 0.34;
    for (let i = 0; i < size; i += 48) {
      ctx.fillRect(i, 0, 16, size);
      ctx.fillRect(0, i, size, 16);
    }
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#ffe599';
    for (let i = 24; i < size; i += 48) {
      ctx.fillRect(i, 0, 3, size);
      ctx.fillRect(0, i, size, 3);
    }
    ctx.restore();
  } else if (pattern === 'diamonds') {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.4;
    const step = 36;
    for (let y = 0; y < size + step; y += step) {
      for (let x = 0; x < size + step; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x + 14, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 14, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (pattern === 'snowflakes') {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2;
    const drawFlake = (cx: number, cy: number, r: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.stroke();
      }
      ctx.restore();
    };
    const step = 48;
    for (let y = 20; y < size; y += step) {
      for (let x = 20; x < size; x += step) {
        const shift = (Math.floor(y / step) % 2) * 24;
        drawFlake((x + shift) % size, y, 10);
      }
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Plush crimson velvet tree skirt with golden embroidered rim & snowflake motifs */
export function createTreeSkirtTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, c * 0.1, c, c, c);
  grad.addColorStop(0.0, '#68111c');
  grad.addColorStop(0.55, '#8c1727');
  grad.addColorStop(0.84, '#701220');
  grad.addColorStop(0.88, '#e3b34c');
  grad.addColorStop(0.92, '#f9e19b');
  grad.addColorStop(0.96, '#f4f7fb');
  grad.addColorStop(1.0, '#e3ebf5');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  // Golden stitched inner decorative circle
  ctx.strokeStyle = 'rgba(255, 224, 138, 0.72)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(c, c, c * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Delicate golden stars around skirt
  ctx.fillStyle = 'rgba(255, 228, 148, 0.52)';
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const rx = c + Math.cos(a) * c * 0.62;
    const ry = c + Math.sin(a) * c * 0.62;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? 11 : 4.5;
      const ka = (k * Math.PI) / 4;
      const px = rx + Math.cos(ka) * r;
      const py = ry + Math.sin(ka) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
