import { clamp, FUNNEL_CROP } from './emberleaf-data';

export function applyWhiteKeyPixels(data: Uint8ClampedArray): void {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const m = Math.max(255 - r, 255 - g, 255 - b);
    const alpha = clamp((m - 14) / 46, 0, 1);

    if (alpha <= 0) {
      data[i + 3] = 0;
    } else if (alpha < 1) {
      data[i] = clamp(Math.round(255 - (255 - r) / alpha), 0, 255);
      data[i + 1] = clamp(Math.round(255 - (255 - g) / alpha), 0, 255);
      data[i + 2] = clamp(Math.round(255 - (255 - b) / alpha), 0, 255);
      data[i + 3] = Math.round(alpha * 255);
    } else {
      data[i + 3] = 255;
    }
  }
}

export function applyBorderShadowKeyPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): void {
  const total = width * height;
  if (total === 0) return;

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isShadowOrClear = (idx: number): boolean => {
    const p = idx * 4;
    const a = data[p + 3];
    if (a < 255) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    return minC >= 188 && maxC - minC <= 24;
  };

  const pushIfShadow = (idx: number) => {
    if (visited[idx]) return;
    if (isShadowOrClear(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfShadow(x);
    pushIfShadow((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    pushIfShadow(y * width);
    pushIfShadow(y * width + (width - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    const chroma = maxC - minC;

    if (minC >= 205 && chroma <= 22) {
      data[p + 3] = 0;
    } else if (data[p + 3] > 0 && minC >= 188 && chroma <= 24) {
      const t = clamp((205 - minC) / 17, 0, 1);
      data[p + 3] = Math.round(data[p + 3] * t * 0.45);
    }

    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) pushIfShadow(idx - 1);
    if (x + 1 < width) pushIfShadow(idx + 1);
    if (y > 0) pushIfShadow(idx - width);
    if (y + 1 < height) pushIfShadow(idx + width);
  }
}

export function sampleAveragePatch(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  patchX: number,
  patchY: number,
  patchSize: number,
): [number, number, number] {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  const maxX = Math.min(width, patchX + patchSize);
  const maxY = Math.min(height, patchY + patchSize);

  for (let y = patchY; y < maxY; y++) {
    for (let x = patchX; x < maxX; x++) {
      const idx = (y * width + x) * 4;
      sumR += data[idx];
      sumG += data[idx + 1];
      sumB += data[idx + 2];
      count++;
    }
  }
  if (count === 0) return [233, 161, 124];
  return [sumR / count, sumG / count, sumB / count];
}

export function applyBackdropKeyPixels(
  data: Uint8ClampedArray,
  bgColor: [number, number, number],
): void {
  const [br, bg, bb] = bgColor;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const dist = Math.hypot(r - br, g - bg, b - bb);
    let a = clamp((dist - 5) / 70, 0, 1);

    if (a <= 0) {
      data[i + 3] = 0;
    } else {
      a = Math.min(1, a * 1.05 + 0.04);
      data[i] = clamp(Math.round(br + (r - br) / a), 0, 255);
      data[i + 1] = clamp(Math.round(bg + (g - bg) / a), 0, 255);
      data[i + 2] = clamp(Math.round(bb + (b - bb) / a), 0, 255);
      data[i + 3] = Math.round(a * 255);
    }
  }
}

export function loadImage(url: string, withCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (withCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

export function renderWhiteKeyedCutout(
  img: HTMLImageElement,
  targetCanvas: HTMLCanvasElement,
  maxDim = 640,
): void {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  targetCanvas.width = w;
  targetCanvas.height = h;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, 0, 0, w, h);
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    applyWhiteKeyPixels(imgData.data);
    applyBorderShadowKeyPixels(imgData.data, w, h);
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Cross-origin image without CORS headers: keep the unkeyed image on canvas.
  }
}

export function renderKeyedFunnel(img: HTMLImageElement, targetCanvas: HTMLCanvasElement): void {
  const fullW = img.naturalWidth;
  const fullH = img.naturalHeight;
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 32;
  sampleCanvas.height = 32;
  const sampleCtx = sampleCanvas.getContext('2d');
  let bgColor: [number, number, number] = [233, 161, 124];
  if (sampleCtx) {
    sampleCtx.drawImage(img, 0, 0, 32, 32, 0, 0, 32, 32);
    const patch = sampleCtx.getImageData(4, 4, 24, 24);
    bgColor = sampleAveragePatch(patch.data, 24, 24, 0, 0, 24);
  }

  const scale = fullW / FUNNEL_CROP.baseSize;
  const sx = Math.round(FUNNEL_CROP.x * scale);
  const sy = Math.round(FUNNEL_CROP.y * scale);
  const sw = Math.min(fullW - sx, Math.round(FUNNEL_CROP.w * scale));
  const sh = Math.min(fullH - sy, Math.round(FUNNEL_CROP.h * scale));

  targetCanvas.width = sw;
  targetCanvas.height = sh;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imgData = ctx.getImageData(0, 0, sw, sh);
  applyBackdropKeyPixels(imgData.data, bgColor);
  ctx.putImageData(imgData, 0, 0);
}
