import { useCallback, useEffect, useRef, useState } from "react";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { exportCanvas } from "../../lib/export";
import type { LoadedImage } from "../../lib/files";
import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPx } from "../../lib/units";

type Layout = "auto" | "1col" | "2col" | "3col" | "1row";

type Props = { lang: "es" | "en" };

function getGrid(count: number, layout: Layout): { cols: number; rows: number } {
  if (count <= 0) return { cols: 1, rows: 1 };
  switch (layout) {
    case "1col":
      return { cols: 1, rows: count };
    case "1row":
      return { cols: count, rows: 1 };
    case "2col":
      return { cols: 2, rows: Math.ceil(count / 2) };
    case "3col":
      return { cols: 3, rows: Math.ceil(count / 3) };
    case "auto":
    default: {
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      return { cols, rows };
    }
  }
}

export function JoinTool({ lang }: Props) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("fotos-unidas");
  const [layout, setLayout] = useState<Layout>("auto");
  const [isExporting, setIsExporting] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const t = {
    es: {
      upload: "Sube 2 o más imágenes (JPG, PNG, WebP)",
      layout: "Distribución",
      auto: "Auto (cuadrícula)",
      col1: "1 columna",
      col2: "2 columnas",
      col3: "3 columnas",
      row1: "1 fila",
      empty: "Sube imágenes para ver la vista previa en la hoja.",
      title: "Unir imágenes en una hoja",
      hint: "Consejo: para 3+ fotos, usa Auto o 2/3 columnas para aprovechar mejor la hoja.",
    },
    en: {
      upload: "Upload 2 or more images (JPG, PNG, WebP)",
      layout: "Layout",
      auto: "Auto (grid)",
      col1: "1 column",
      col2: "2 columns",
      col3: "3 columns",
      row1: "1 row",
      empty: "Upload images to see the sheet preview.",
      title: "Join images on one sheet",
      hint: "Tip: for 3+ photos, use Auto or 2/3 columns to use the sheet space better.",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  const render = useCallback(
    async (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      if (images.length === 0) return;

      const loaded = await Promise.all(
        images.map(
          (image) =>
            new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = reject;
              img.src = image.url;
            }),
        ),
      );

      const margin = width * 0.04;
      const gap = width * 0.02;
      const innerW = width - margin * 2;
      const innerH = height - margin * 2;
      const { cols, rows } = getGrid(loaded.length, layout);
      const boxW = (innerW - gap * (cols - 1)) / cols;
      const boxH = (innerH - gap * (rows - 1)) / rows;

      loaded.forEach((img, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = margin + col * (boxW + gap);
        const y = margin + row * (boxH + gap);
        const scale = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        ctx.drawImage(img, x + (boxW - drawW) / 2, y + (boxH - drawH) / 2, drawW, drawH);
      });
    },
    [images, layout],
  );

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const width = Math.round(mmToPx(widthMm, 96));
    const height = Math.round(mmToPx(heightMm, 96));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    void render(ctx, width, height);
  }, [widthMm, heightMm, render]);

  async function handleExport() {
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, dpi));
      canvas.height = Math.round(mmToPx(heightMm, dpi));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas no disponible");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await render(ctx, canvas.width, canvas.height);
      await exportCanvas(canvas, format, filename || "resultado", widthMm, heightMm);
    } finally {
      setIsExporting(false);
    }
  }

  const layoutOptions: Array<{ value: Layout; label: string }> = [
    { value: "auto", label: t.auto },
    { value: "2col", label: t.col2 },
    { value: "3col", label: t.col3 },
    { value: "1col", label: t.col1 },
    { value: "1row", label: t.row1 },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} multiple label={t.upload} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-800">{t.layout}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {layoutOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setLayout(option.value)}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  layout === option.value
                    ? "border-teal-600 bg-teal-50 text-teal-800"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">{t.hint}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-4">
          {images.length === 0 ? (
            <div className="flex min-h-64 items-center justify-center text-center text-sm text-slate-500">
              {t.empty}
            </div>
          ) : (
            <div className="mx-auto w-fit bg-white shadow-md">
              <canvas ref={previewRef} className="block max-w-full" />
            </div>
          )}
        </div>
      </div>

      <ExportPanel
        paperSize={paperSize}
        onPaperSizeChange={setPaperSize}
        orientation={orientation}
        onOrientationChange={setOrientation}
        format={format}
        onFormatChange={setFormat}
        dpi={dpi}
        onDpiChange={setDpi}
        filename={filename}
        onFilenameChange={setFilename}
        onExport={handleExport}
        isExporting={isExporting}
      />
    </div>
  );
}
