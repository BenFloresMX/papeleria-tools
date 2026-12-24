import { useCallback, useEffect, useRef, useState } from "react";

import { ClipboardPanel } from "../../components/ClipboardPanel";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { SheetStage } from "../../components/SheetStage";
import { ImageUploader } from "../../components/ImageUploader";
import { useClipboard } from "../../context/clipboard";
import { useWorkspace } from "../../context/workspace";
import { dataUrlToLoadedImage, type ClipboardItem } from "../../lib/clipboard";

import { exportCanvas } from "../../lib/export";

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
  const { images, setImages } = useWorkspace();
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("fotos-unidas");
  const [layout, setLayout] = useState<Layout>("auto");
  const [marginPct, setMarginPct] = useState(4);
  const [gapPct, setGapPct] = useState(2);
  const [isExporting, setIsExporting] = useState(false);
  const { add: addToClipboard } = useClipboard();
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
      margin: "Margen de hoja",
      spacing: "Espacio entre imágenes",
      remove: "Quitar",
      clear: "Quitar todas",
      moveLeft: "Mover a la izquierda",
      moveRight: "Mover a la derecha",
      clipboardUse: "Agregar al trabajo",
      toClipboard: "Enviar resultado al portapapeles",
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
      margin: "Page margin",
      spacing: "Space between images",
      remove: "Remove",
      clear: "Clear all",
      moveLeft: "Move left",
      moveRight: "Move right",
      clipboardUse: "Add to work",
      toClipboard: "Send result to clipboard",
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

      const margin = width * (marginPct / 100);
      const gap = width * (gapPct / 100);
      const innerW = Math.max(1, width - margin * 2);
      const innerH = Math.max(1, height - margin * 2);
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
    [images, layout, marginPct, gapPct],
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

  function sendResultToClipboard() {
    const canvas = previewRef.current;
    if (!canvas) return;
    addToClipboard({
      name: `${filename || "union"}.png`,
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      source: "join",
    });
  }

  async function useClipboardImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setImages((prev) => [...prev, loaded]);
  }

  const layoutOptions: Array<{ value: Layout; label: string }> = [
    { value: "auto", label: t.auto },
    { value: "2col", label: t.col2 },
    { value: "3col", label: t.col3 },
    { value: "1col", label: t.col1 },
    { value: "1row", label: t.row1 },
  ];

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader
          images={images}
          onChange={setImages}
          multiple
          label={t.upload}
          removeLabel={t.remove}
          clearLabel={t.clear}
          moveLeftLabel={t.moveLeft}
          moveRightLabel={t.moveRight}
        />

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-sm font-medium text-slate-800">{t.layout}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {layoutOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setLayout(option.value)}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  layout === option.value
                    ? "border-violet-600 bg-violet-50 text-violet-800"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">{t.hint}</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span>{t.margin}</span>
                <span className="text-xs text-slate-500">{marginPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={marginPct}
                onChange={(e) => setMarginPct(Number(e.target.value))}
                className="mt-2 w-full accent-violet-600"
              />
            </label>

            <label className="block text-sm text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span>{t.spacing}</span>
                <span className="text-xs text-slate-500">{gapPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={gapPct}
                onChange={(e) => setGapPct(Number(e.target.value))}
                className="mt-2 w-full accent-violet-600"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={sendResultToClipboard}
            disabled={images.length === 0}
            className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800 disabled:opacity-50"
          >
            {t.toClipboard}
          </button>
        </div>


        <SheetStage
          lang={lang}
          widthMm={widthMm}
          heightMm={heightMm}
          empty={images.length === 0 ? t.empty : undefined}
          onRotate={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
        >
          <canvas ref={previewRef} className="block" />
        </SheetStage>
      </div>

      <div className="min-w-0 space-y-4">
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
        <ClipboardPanel
          lang={lang}
          onUse={useClipboardImage}
          useLabel={t.clipboardUse}
        />
      </div>
    </div>
  );
}

