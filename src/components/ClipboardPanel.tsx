import { useState } from "react";
import { useClipboard } from "../context/clipboard";
import type { ClipboardItem, ClipboardSource } from "../lib/clipboard";

type Props = {
  lang: "es" | "en";
  onUse?: (item: ClipboardItem) => void | Promise<void>;
  useLabel?: string;
  defaultOpen?: boolean;
};

const sourceLabels: Record<ClipboardSource, { es: string; en: string }> = {
  crop: { es: "Recorte", en: "Crop" },
  resize: { es: "Ajuste", en: "Resize" },
  credential: { es: "Credencial", en: "ID card" },
  join: { es: "Unión", en: "Join" },
  upload: { es: "Subida", en: "Upload" },
};

const copy = {
  es: {
    title: "Portapapeles",
    empty: "Aún no hay imágenes en el portapapeles. Guarda recortes o resultados desde las otras herramientas.",
    use: "Usar",
    remove: "Quitar",
    clear: "Vaciar portapapeles",
    error: "No se pudo agregar la imagen del portapapeles.",
  },
  en: {
    title: "Clipboard",
    empty: "No images in the clipboard yet. Save crops or results from the other tools.",
    use: "Use",
    remove: "Remove",
    clear: "Clear clipboard",
    error: "Could not add the clipboard image.",
  },
};

export function ClipboardPanel({ lang, onUse, useLabel, defaultOpen = false }: Props) {
  const { items, remove, clear } = useClipboard();
  const [open, setOpen] = useState(defaultOpen);
  const t = copy[lang];

  async function handleUse(item: ClipboardItem) {
    if (!onUse) return;
    try {
      await onUse(item);
    } catch {
      window.alert(t.error);
    }
  }

  return (
    <div className="min-w-0 rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left text-sm font-medium text-violet-900"
      >
        <span>
          📋 {t.title} <span className="text-violet-600">({items.length})</span>
        </span>
        <span className="text-xs text-violet-600">{open ? "▲" : "▼"}</span>
      </button>

      {open ? (
        <div className="mt-3">
          {items.length === 0 ? (
            <p className="text-xs leading-5 text-slate-600">{t.empty}</p>
          ) : (
            <>
              <div className="grid min-w-0 grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:grid-cols-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="min-w-0 rounded-lg border border-violet-100 bg-white p-1.5"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.name}
                      className="h-16 w-full min-w-0 max-w-full rounded bg-slate-100 object-contain"
                    />
                    <p className="mt-1 truncate text-[11px] font-medium text-slate-700">
                      {item.name}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {lang === "es"
                        ? sourceLabels[item.source].es
                        : sourceLabels[item.source].en}{" "}
                      · {item.width}×{item.height}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {onUse ? (
                        <button
                          type="button"
                          onClick={() => void handleUse(item)}
                          className="rounded bg-violet-600 px-2 py-1 text-[10px] font-medium text-white"
                        >
                          {useLabel ?? t.use}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        className="rounded px-2 py-1 text-[10px] font-medium text-rose-600 hover:bg-rose-50"
                      >
                        {t.remove}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={clear}
                className="mt-3 text-xs font-medium text-rose-600"
              >
                {t.clear}
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
