import * as THREE from 'three';

/**
 * Generates a realistic warm oak/walnut wood-grain texture inspired by the user's desk photo.
 */
export function createWoodTexture(darkMode = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkMode ? '#4a3525' : '#9c714d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine horizontal grain streaks
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * canvas.height;
    const h = 1 + Math.random() * 4;
    const alpha = 0.04 + Math.random() * 0.09;
    const shade = Math.random() > 0.5 ? (darkMode ? '#2f1f14' : '#7a5233') : (darkMode ? '#634832' : '#b78962');
    ctx.fillStyle = shade;
    ctx.globalAlpha = alpha;
    ctx.fillRect(0, y, canvas.width, h);
  }

  // Subtle wavy cathedral grain lines
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = darkMode ? '#23160d' : '#6d472b';
  for (let i = 0; i < 45; i++) {
    ctx.lineWidth = 0.8 + Math.random() * 1.6;
    const baseY = (i / 45) * canvas.height;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    const amp = 4 + Math.random() * 8;
    const freq = 0.004 + Math.random() * 0.005;
    for (let x = 0; x <= canvas.width; x += 24) {
      ctx.lineTo(x, baseY + Math.sin(x * freq + i) * amp);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates red brick wall texture inspired by the Christmas office reference photo.
 */
export function createBrickTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Mortar base
  ctx.fillStyle = '#d6d3d1';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 6;
  const brickH = 512 / rows;
  const brickW = 512 / cols;
  const gap = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * brickW + offset + gap * 0.5;
      const y = r * brickH + gap * 0.5;
      const w = brickW - gap;
      const h = brickH - gap;

      const red = 148 + Math.floor(Math.random() * 34);
      const green = 34 + Math.floor(Math.random() * 18);
      const blue = 32 + Math.floor(Math.random() * 16);
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fillRect(x, y, w, h);

      // Subtle brick speckle
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let s = 0; s < 10; s++) {
        ctx.fillRect(x + Math.random() * w, y + Math.random() * h, 3, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.2, 1.8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates plain crisp white office paper texture with subtle fiber grain.
 */
export function createPaperTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#faf9f5';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(210, 205, 195, 0.25)' : 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 1);
  }

  // Faint border shadow for crisp paper edge definition
  ctx.strokeStyle = 'rgba(180, 175, 165, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates granite/mineral stone texture + bump map.
 */
export function createStoneTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#7c8188';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    const v = 70 + Math.floor(Math.random() * 130);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.45)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.random() > 0.5 ? 200 : 40;
    bCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.35)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { map, bumpMap };
}
