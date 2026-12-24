import { PAPER_SIZES, type PaperSizeId } from "../lib/sheets";

export type ExportFormat = "pdf" | "png" | "jpg";

type Props = {
  paperSize: PaperSizeId;
  onPaperSizeChange: (value: PaperSizeId) => void;
  orientation: "portrait" | "landscape";
  onOrientationChange: (value: "portrait" | "landscape") => void;
  format: ExportFormat;
  onFormatChange: (value: ExportFormat) => void;
  dpi: number;
  onDpiChange: (value: number) => void;
  filename: string;
  onFilenameChange: (value: string) => void;
  onExport: () => void;
  isExporting?: boolean;
};

export function ExportPanel({
  paperSize,
  onPaperSizeChange,
  orientation,
  onOrientationChange,
  format,
  onFormatChange,
  dpi,
  onDpiChange,
  filename,
  onFilenameChange,
  onExport,
  isExporting = false,
}: Props) {
  const inputClass = "mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

  return (
    <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">Opciones de salida</h2>

      <div className="mt-4 space-y-4">
        <label className="block text-sm text-slate-700">
          Tamaño de hoja
          <select className={inputClass} value={paperSize} onChange={(e) => onPaperSizeChange(e.target.value as PaperSizeId)}>
            {PAPER_SIZES.map((size) => (
              <option key={size.id} value={size.id}>
                {size.label}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="text-sm text-slate-700">Orientación</span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(["portrait", "landscape"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => onOrientationChange(value)}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  orientation === value
                    ? "border-violet-600 bg-violet-50 text-violet-800"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                {value === "portrait" ? "Vertical" : "Horizontal"}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm text-slate-700">
          Formato
          <select className={inputClass} value={format} onChange={(e) => onFormatChange(e.target.value as ExportFormat)}>
            <option value="pdf">PDF</option>
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>
        </label>

        <label className="block text-sm text-slate-700">
          Resolución (DPI)
          <input
            className={inputClass}
            type="number"
            min={72}
            max={600}
            step={1}
            value={dpi}
            onChange={(e) => onDpiChange(Math.min(600, Math.max(72, Number(e.target.value) || 300)))}
          />
        </label>

        <label className="block text-sm text-slate-700">
          Nombre del archivo
          <input
            className={inputClass}
            value={filename}
            onChange={(e) => onFilenameChange(e.target.value)}
            placeholder="resultado"
          />
        </label>

        <button
          type="button"
          onClick={onExport}
          disabled={isExporting}
          className="w-full rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
        >
          {isExporting ? "Preparando..." : "Descargar"}
        </button>
      </div>
    </aside>
  );
}

