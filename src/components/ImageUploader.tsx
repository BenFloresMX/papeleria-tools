import type { ChangeEvent } from "react";
import type { LoadedImage } from "../lib/files";
import { loadImageFile, revokeLoadedImage } from "../lib/files";

type Props = {
  images: LoadedImage[];
  onChange: (images: LoadedImage[]) => void;
  multiple?: boolean;
  label: string;
};

export function ImageUploader({ images, onChange, multiple = false, label }: Props) {
  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    try {
      const loaded = await Promise.all(files.map(loadImageFile));
      if (multiple) {
        onChange([...images, ...loaded]);
      } else {
        for (const image of images) revokeLoadedImage(image);
        onChange([loaded[0]]);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Error al cargar imágenes.");
    }
    e.target.value = "";
  }

  function removeImage(index: number) {
    const next = images.filter((_, i) => i !== index);
    revokeLoadedImage(images[index]);
    onChange(next);
  }

  function clearAll() {
    for (const image of images) revokeLoadedImage(image);
    onChange([]);
  }

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5">
      <label className="block cursor-pointer">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        <input
          className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-600 file:px-4 file:py-2 file:text-white"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          onChange={handleFiles}
        />
      </label>
      {images.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{images.length} imagen(es)</p>
            <button type="button" onClick={clearAll} className="text-xs font-medium text-rose-600">
              Quitar todas
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((image, index) => (
              <div key={`${image.name}-${index}`} className="relative">
                <img
                  src={image.url}
                  alt={image.name}
                  className="h-20 w-full rounded-lg border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute right-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white"
                  aria-label="Quitar imagen"
                >
                  X
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
