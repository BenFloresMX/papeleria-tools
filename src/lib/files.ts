export type LoadedImage = {
  name: string;
  url: string;
  width: number;
  height: number;
  file: File;
};

export function loadImageFile(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ name: file.name, url, width: img.naturalWidth, height: img.naturalHeight, file });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo cargar la imagen."));
    };
    img.src = url;
  });
}

export function revokeLoadedImage(image: LoadedImage) {
  URL.revokeObjectURL(image.url);
}

export async function rotateLoadedImage(image: LoadedImage, degrees: 90 | 180 | 270): Promise<LoadedImage> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = image.url;
  });
  const swap = degrees === 90 || degrees === 270;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? img.naturalHeight : img.naturalWidth;
  canvas.height = swap ? img.naturalWidth : img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas disponible");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo rotar"))), "image/png");
  });
  const file = new File([blob], image.name, { type: "image/png" });
  const url = URL.createObjectURL(file);
  // revoke old
  URL.revokeObjectURL(image.url);
  return { name: image.name, url, width: canvas.width, height: canvas.height, file };
}
