import * as THREE from 'three';

export const SATSUMA_TEMPLATE_URL = '/assets/aistudio/template_80b49b6a.png';
export const SATSUMA_SKIN_STORAGE_KEY = 'kesajarvi_satsuma_skin_v1';

export interface SatsumaSkinTextures {
  leftSide: THREE.CanvasTexture;
  rightSide: THREE.CanvasTexture;
  hood: THREE.CanvasTexture;
  roof: THREE.CanvasTexture;
  front: THREE.CanvasTexture;
  rear: THREE.CanvasTexture;
}

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
  rotateDeg?: 0 | 90 | -90 | 180;
  flipX?: boolean;
  flipY?: boolean;
  outW: number;
  outH: number;
}

/**
 * Flood-fills pure black background pixels connected to the crop borders
 * with soft off-white so no dark UV-gutter seams bleed onto the car body,
 * while preserving interior panel seams, handles, keyholes, and AO shading.
 */
function cleanTemplateBorders(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBg = (idx: number): boolean => {
    const p = idx * 4;
    return data[p + 3] < 24 || (data[p] < 20 && data[p + 1] < 20 && data[p + 2] < 20);
  };

  const push = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    if (!isBg(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    data[p] = 242;
    data[p + 1] = 242;
    data[p + 2] = 242;
    data[p + 3] = 255;

    const x = idx % w;
    const y = (idx - x) / w;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  ctx.putImageData(imgData, 0, 0);
}

function slicePanel(img: HTMLImageElement, rect: CropRect): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = rect.outW;
  canvas.height = rect.outH;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, rect.outW, rect.outH);

  const sx = Math.floor(rect.x * img.naturalWidth);
  const sy = Math.floor(rect.y * img.naturalHeight);
  const sw = Math.max(1, Math.floor(rect.w * img.naturalWidth));
  const sh = Math.max(1, Math.floor(rect.h * img.naturalHeight));

  ctx.save();
  ctx.translate(rect.outW / 2, rect.outH / 2);
  if (rect.rotateDeg) {
    ctx.rotate((rect.rotateDeg * Math.PI) / 180);
  }
  ctx.scale(rect.flipX ? -1 : 1, rect.flipY ? -1 : 1);

  const rot90 = rect.rotateDeg === 90 || rect.rotateDeg === -90;
  const dw = rot90 ? rect.outH : rect.outW;
  const dh = rot90 ? rect.outW : rect.outH;
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  cleanTemplateBorders(ctx, rect.outW, rect.outH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function loadSavedSatsumaSkin(): { dataUrl: string | null; fileName: string | null } {
  try {
    const raw = localStorage.getItem(SATSUMA_SKIN_STORAGE_KEY);
    if (!raw) return { dataUrl: null, fileName: null };
    const parsed = JSON.parse(raw) as { dataUrl?: string; fileName?: string };
    return {
      dataUrl: typeof parsed.dataUrl === 'string' ? parsed.dataUrl : null,
      fileName: typeof parsed.fileName === 'string' ? parsed.fileName : null,
    };
  } catch {
    return { dataUrl: null, fileName: null };
  }
}

export function saveSatsumaSkin(dataUrl: string | null, fileName: string | null): void {
  try {
    if (!dataUrl) {
      localStorage.removeItem(SATSUMA_SKIN_STORAGE_KEY);
    } else {
      localStorage.setItem(SATSUMA_SKIN_STORAGE_KEY, JSON.stringify({ dataUrl, fileName }));
    }
  } catch {
    // Ignore localStorage quota errors for very large custom PNG files
  }
}

/**
 * Slices a standard 2048x2048 Satsuma UV body template PNG into per-panel
 * Three.js CanvasTextures aligned cleanly to the car's BoxGeometry faces.
 */
export function loadSatsumaSkinTextures(
  url: string,
  onReady: (textures: SatsumaSkinTextures) => void
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const textures: SatsumaSkinTextures = {
        // +X face (left side facing +Z): front fender is at left (u=0), rear quarter at right (u=1)
        leftSide: slicePanel(img, {
          x: 0.10,
          y: 0.432,
          w: 0.77,
          h: 0.122,
          outW: 1024,
          outH: 256,
        }),
        // -X face (right side facing +Z): flipped from the inverted top panel so front aligns with +Z
        rightSide: slicePanel(img, {
          x: 0.10,
          y: 0.012,
          w: 0.77,
          h: 0.122,
          flipX: true,
          flipY: true,
          outW: 1024,
          outH: 256,
        }),
        // Hood panel rotated so front nose points forward (+Z) and cowl vents face windshield (-Z)
        hood: slicePanel(img, {
          x: 0.088,
          y: 0.156,
          w: 0.242,
          h: 0.258,
          rotateDeg: -90,
          outW: 512,
          outH: 512,
        }),
        // Roof panel rotated to align front edge to windshield (+Z)
        roof: slicePanel(img, {
          x: 0.422,
          y: 0.220,
          w: 0.295,
          h: 0.128,
          rotateDeg: -90,
          outW: 512,
          outH: 512,
        }),
        // Front fascia strip
        front: slicePanel(img, {
          x: 0.010,
          y: 0.158,
          w: 0.068,
          h: 0.254,
          rotateDeg: -90,
          outW: 512,
          outH: 256,
        }),
        // Rear tail/trunk panel with taillight recesses
        rear: slicePanel(img, {
          x: 0.880,
          y: 0.180,
          w: 0.108,
          h: 0.224,
          rotateDeg: 90,
          outW: 512,
          outH: 256,
        }),
      };
      onReady(textures);
    } catch {
      // Safely ignore canvas taint/decode failures
    }
  };
  img.src = url;
}
