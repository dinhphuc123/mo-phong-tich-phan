import * as THREE from 'three';

/**
 * Generates a razor-sharp spatial coordinate ruler texture for x in [-30, +30].
 */
export function createSpatialRulerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep anodized slate plate background
    ctx.fillStyle = '#0d1422';
    ctx.fillRect(0, 0, width, height);

    // Subtle longitudinal hairline channels
    ctx.fillStyle = '#131d31';
    ctx.fillRect(0, 0, width, 18);
    ctx.fillRect(0, height - 18, width, 18);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.5);
    ctx.lineTo(width, height * 0.5);
    ctx.stroke();

    const xMin = -30;
    const xMax = 30;
    const totalUnits = xMax - xMin;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 22px "IBM Plex Mono", monospace';

    for (let u = xMin; u <= xMax; u += 1) {
      const t = (u - xMin) / totalUnits;
      const px = t * width;
      const isMajor = u % 5 === 0;
      const isZero = u === 0;

      ctx.strokeStyle = isZero
        ? 'rgba(56, 189, 248, 0.9)'
        : isMajor
          ? 'rgba(203, 213, 225, 0.65)'
          : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = isZero ? 4 : isMajor ? 2.5 : 1.5;

      const tickLen = isZero ? 56 : isMajor ? 40 : 20;

      // Top ticks
      ctx.beginPath();
      ctx.moveTo(px, 18);
      ctx.lineTo(px, 18 + tickLen);
      ctx.stroke();

      // Bottom ticks
      ctx.beginPath();
      ctx.moveTo(px, height - 18);
      ctx.lineTo(px, height - 18 - tickLen);
      ctx.stroke();

      if (isMajor && Math.abs(u) < 30) {
        ctx.fillStyle = isZero ? '#38bdf8' : '#94a3b8';
        const label = u > 0 ? `+${u}` : `${u}`;
        ctx.fillText(label, px, height - 82);
      }
    }

    // Center axis label
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText('x (đơn vị tự nhiên · ħ = 1, m = 1)', width * 0.5, 42);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a procedural linear roughness map for brushed anodized metal.
 */
export function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = 'rgb(120, 120, 120)';
    ctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random brushed streaks
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let y = 0; y < size; y++) {
      const val = Math.floor(95 + rand() * 55);
      ctx.fillStyle = `rgb(${val}, ${val}, ${val})`;
      ctx.fillRect(0, y, size, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  // Linear data map -> leave in NoColorSpace
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 2);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft radial gradient contact shadow texture for grounding the bench.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.1,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(2, 4, 10, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 4, 10, 0.35)');
    grad.addColorStop(1, 'rgba(2, 4, 10, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
