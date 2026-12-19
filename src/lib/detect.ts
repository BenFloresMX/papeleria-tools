import { clamp, type Rect } from "./geometry";

type Options = {
  /** Ancho / alto deseado del área detectada (en píxeles reales). */
  targetRatio?: number;
};

type SmallImage = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
};

async function toSmallImage(url: string, maxDim = 480): Promise<SmallImage> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = url;
  });
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No canvas disponible");
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, ctx, width, height };
}

function estimateBackground(data: Uint8ClampedArray, width: number, height: number) {
  const samples: Array<[number, number, number]> = [];
  const band = Math.max(2, Math.floor(Math.min(width, height) * 0.04));
  const push = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  };
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 40))) {
    for (let y = 0; y < band; y++) {
      push(x, y);
      push(x, height - 1 - y);
    }
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 40))) {
    for (let x = 0; x < band; x++) {
      push(x, y);
      push(width - 1 - x, y);
    }
  }
  const median = (channel: number) => {
    const values = samples.map((s) => s[channel]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)] ?? 0;
  };
  return { r: median(0), g: median(1), b: median(2) };
}

function findForegroundBox(data: Uint8ClampedArray, width: number, height: number) {
  const bg = estimateBackground(data, width, height);
  const rowCounts = new Float32Array(height);
  const colCounts = new Float32Array(width);
  const threshold = 45;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const dr = data[i] - bg.r;
      const dg = data[i + 1] - bg.g;
      const db = data[i + 2] - bg.b;
      if (Math.sqrt(dr * dr + dg * dg + db * db) > threshold) {
        rowCounts[y] += 1;
        colCounts[x] += 1;
      }
    }
  }

  const rowCut = Math.max(2, width * 0.12);
  const colCut = Math.max(2, height * 0.12);

  let top = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    if (rowCounts[y] >= rowCut) {
      if (top === -1) top = y;
      bottom = y;
    }
  }
  let left = -1;
  let right = -1;
  for (let x = 0; x < width; x++) {
    if (colCounts[x] >= colCut) {
      if (left === -1) left = x;
      right = x;
    }
  }

  if (top === -1 || left === -1 || bottom - top < 4 || right - left < 4) {
    return { x0: width * 0.05, y0: height * 0.05, x1: width * 0.95, y1: height * 0.95 };
  }

  // Pequeño relleno para no cortar los bordes del objeto.
  const padX = Math.round(width * 0.015);
  const padY = Math.round(height * 0.015);
  return {
    x0: clamp(left - padX, 0, width),
    y0: clamp(top - padY, 0, height),
    x1: clamp(right + padX, 0, width),
    y1: clamp(bottom + padY, 0, height),
  };
}

export async function detectRegion(url: string, options: Options = {}): Promise<Rect> {
  const { ctx, width, height } = await toSmallImage(url);
  const data = ctx.getImageData(0, 0, width, height).data;
  const box = findForegroundBox(data, width, height);

  let cx = (box.x0 + box.x1) / 2;
  let cy = (box.y0 + box.y1) / 2;
  let bw = Math.max(4, box.x1 - box.x0);
  let bh = Math.max(4, box.y1 - box.y0);

  if (options.targetRatio && options.targetRatio > 0) {
    const ratio = options.targetRatio;
    if (bw / bh < ratio) bw = bh * ratio;
    else bh = bw / ratio;

    const maxW = 2 * Math.min(cx, width - cx);
    const maxH = 2 * Math.min(cy, height - cy);
    const scale = Math.min(1, maxW / bw, maxH / bh);
    bw *= scale;
    bh *= scale;
  }

  const x = clamp((cx - bw / 2) / width, 0, 1);
  const y = clamp((cy - bh / 2) / height, 0, 1);
  const w = clamp(bw / width, 0, 1 - x);
  const h = clamp(bh / height, 0, 1 - y);
  return { x, y, w, h };
}
