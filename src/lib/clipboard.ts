import type { LoadedImage } from "./files";
import type { Rect } from "./geometry";

export type ClipboardSource = "crop" | "resize" | "credential" | "join" | "upload";

export type ClipboardItem = {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  source: ClipboardSource;
  createdAt: number;
};

function loadDomImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = url;
  });
}

export async function extractCrop(
  url: string,
  rect: Rect,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadDomImage(url);
  const sx = Math.round(rect.x * img.naturalWidth);
  const sy = Math.round(rect.y * img.naturalHeight);
  const sw = Math.max(1, Math.round(rect.w * img.naturalWidth));
  const sh = Math.max(1, Math.round(rect.h * img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas disponible");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return { dataUrl: canvas.toDataURL("image/png"), width: sw, height: sh };
}

export async function dataUrlToLoadedImage(item: ClipboardItem): Promise<LoadedImage> {
  const blob = await (await fetch(item.dataUrl)).blob();
  const file = new File([blob], item.name, { type: blob.type || "image/png" });
  const url = URL.createObjectURL(file);
  return { name: item.name, url, width: item.width, height: item.height, file };
}

export function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png");
}
