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
