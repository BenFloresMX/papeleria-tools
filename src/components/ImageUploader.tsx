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
  hideMoveButtons?: boolean;
  selectedIndex?: number | null;
  onSelect?: (index: number) => void;
  selectLabel?: string;
  selectedLabel?: string;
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
  hideMoveButtons = false,
  selectedIndex = null,
  onSelect,
  selectLabel = "Editar",
  selectedLabel = "Editando",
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
    <div className="min-w-0 max-w-full rounded-2xl border border-dashed border-slate-300 bg-white p-4 sm:p-5">
      <label className="block min-w-0 cursor-pointer">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        <input
          className="mt-3 block w-full min-w-0 max-w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-violet-600 file:px-3 file:py-2 file:text-xs file:text-white sm:text-sm sm:file:mr-3 sm:file:px-4 sm:file:text-sm"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple={multiple}
          onChange={handleFiles}
        />
      </label>
      {images.length > 0 && (
        <div className="mt-4 min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{images.length} file(s)</p>
            <button type="button" onClick={clearAll} className="text-xs font-medium text-rose-600">
              {clearLabel}
            </button>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:grid-cols-4">
            {images.map((image, index) => (
              <div
                key={`${image.name}-${index}`}
                className={`min-w-0 rounded-lg border bg-slate-50 p-1.5 ${
                  selectedIndex === index ? "border-violet-500 ring-2 ring-violet-400/60" : "border-slate-200"
                }`}
              >
                <img
                  src={image.url}
                  alt={image.name}
                  className="h-20 w-full min-w-0 rounded-md object-cover"
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1">
                  {!hideMoveButtons && (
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
                  )}
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(index)}
                      className={`min-w-0 truncate rounded px-2 py-1 text-[10px] font-medium ${
                        selectedIndex === index
                          ? "bg-violet-600 text-white"
                          : "border border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100 active:bg-violet-200"
                      }`}
                    >
                      {selectedIndex === index ? `✓ ${selectedLabel}` : selectLabel}
                    </button>
                  ) : null}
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
                  {!hideMoveButtons && (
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
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

