import type { ChangeEvent } from "react";
import type { LoadedImage } from "../lib/files";
import { loadImageFile, revokeLoadedImage, rotateLoadedImage } from "../lib/files";

type Props = {
  images: LoadedImage[];
  onChange: (images: LoadedImage[]) => void;
  multiple?: boolean;
  label: string;
  removeLabel?: string;
  clearLabel?: string;
  moveLeftLabel?: string;
  moveRightLabel?: string;
  rotateLabel?: string;
};

export function ImageUploader({
  images,
  onChange,
  multiple = false,
  label,
  removeLabel = "Quitar",
  clearLabel = "Quitar todas",
  moveLeftLabel = "Mover izquierda",
  moveRightLabel = "Mover derecha",
  rotateLabel = "Rotar",
}: Props) {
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

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  async function rotate(index: number) {
    const rotated = await rotateLoadedImage(images[index], 90);
    const next = [...images];
    next[index] = rotated;
    onChange(next);
  }

  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5">
      <label className="block cursor-pointer">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        <input
          className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600 file:hover:bg-violet-700 file:px-4 file:py-2 file:text-white"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          onChange={handleFiles}
        />
      </label>
      {images.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{images.length} file(s)</p>
            <button type="button" onClick={clearAll} className="text-xs font-medium text-rose-600">
              {clearLabel}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {images.map((image, index) => (
              <div key={`${image.name}-${index}`} className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                <img
                  src={image.url}
                  alt={image.name}
                  className="h-20 w-full rounded-md object-cover"
                />
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    className="rounded px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                    aria-label={moveLeftLabel}
                    title={moveLeftLabel}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    onClick={() => void rotate(index)}
                    className="rounded px-1.5 py-1 text-[10px] font-medium text-violet-700 hover:bg-violet-100 active:bg-violet-200"
                    aria-label={rotateLabel}
                    title={rotateLabel}
                  >
                    ↻
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="rounded px-1.5 py-1 text-[10px] font-medium text-rose-600 hover:bg-rose-50 active:bg-rose-100"
                    aria-label={removeLabel}
                    title={removeLabel}
                  >
                    {removeLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === images.length - 1}
                    className="rounded px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                    aria-label={moveRightLabel}
                    title={moveRightLabel}
                  >
                    ▶
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

