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
      for (const image of images) revokeLoadedImage(image);
      onChange(multiple ? [...images, ...loaded] : [loaded[0]]);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Error al cargar imágenes.");
    }
    e.target.value = "";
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
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {images.map((image, index) => (
            <img
              key={`${image.name}-${index}`}
              src={image.url}
              alt={image.name}
              className="h-20 w-full rounded-lg border border-slate-200 object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}
