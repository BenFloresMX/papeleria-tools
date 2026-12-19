import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { exportCanvas } from "../../lib/export";
import type { LoadedImage } from "../../lib/files";
import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function ResizeTool({ lang }: Props) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("imagen-ajustada");
  const [scalePct, setScalePct] = useState(100);
  const [offsetX, setOffsetX] = useState(0); // px in preview space
  const [offsetY, setOffsetY] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const image = images[0] ?? null;

  const t = {
    es: {
      title: "Ajustar tamaño en hoja",
      upload: "Sube una imagen",
      size: "Tamaño de la imagen",
      percent: "Porcentaje",
      center: "Centrar",
      fit: "Ajustar a hoja",
      fill: "Llenar hoja",
      hint: "Arrastra la imagen sobre la hoja para moverla. Usa el control para hacerla más grande o más chica.",
      empty: "Sube una imagen para ver la vista previa.",
    },
    en: {
      title: "Resize on sheet",
      upload: "Upload an image",
      size: "Image size",
      percent: "Percentage",
      center: "Center",
      fit: "Fit to sheet",
      fill: "Fill sheet",
      hint: "Drag the image on the sheet to move it. Use the control to make it larger or smaller.",
      empty: "Upload an image to see the preview.",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  useEffect(() => {
    setOffsetX(0);
    setOffsetY(0);
    setScalePct(100);
  }, [image?.url]);

  const render = useCallback(
    async (ctx: CanvasRenderingContext2D, width: number, height: number, forExport = false) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      if (!image) return;
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = image.url;
      });

      const baseScale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const scale = baseScale * (scalePct / 100);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      // offsets are stored in preview pixels; scale them for export
      const previewW = Math.round(mmToPx(widthMm, 96));
      const ratio = forExport ? width / previewW : 1;
      const x = (width - drawW) / 2 + offsetX * ratio;
      const y = (height - drawH) / 2 + offsetY * ratio;

      ctx.drawImage(img, x, y, drawW, drawH);
    },
    [image, scalePct, offsetX, offsetY, widthMm],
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
    void render(ctx, width, height, false);
  }, [widthMm, heightMm, render]);

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!image) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = dragRef.current;
    if (!d) return;
    setOffsetX(d.ox + (e.clientX - d.x));
    setOffsetY(d.oy + (e.clientY - d.y));
  }
  function onPointerUp() {
    dragRef.current = null;
  }

  async function handleExport() {
    if (!image) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, dpi));
      canvas.height = Math.round(mmToPx(heightMm, dpi));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No canvas");
      await render(ctx, canvas.width, canvas.height, true);
      await exportCanvas(canvas, format, filename || "imagen-ajustada", widthMm, heightMm);
    } finally {
      setIsExporting(false);
    }
  }

  function fitToSheet() {
    setScalePct(100);
    setOffsetX(0);
    setOffsetY(0);
  }

  function fillSheet() {
    if (!image) return;
    const sheetW = mmToPx(widthMm, 96);
    const sheetH = mmToPx(heightMm, 96);
    const baseScale = Math.min(sheetW / image.width, sheetH / image.height);
    const fillScale = Math.max(sheetW / image.width, sheetH / image.height);
    setScalePct(Math.round((fillScale / baseScale) * 100));
    setOffsetX(0);
    setOffsetY(0);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} label={t.upload} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">{t.hint}</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block text-sm text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span>{t.size}</span>
                <span className="text-xs text-slate-500">{scalePct}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={200}
                step={1}
                value={scalePct}
                onChange={(e) => setScalePct(Number(e.target.value))}
                className="mt-2 w-full accent-violet-600"
              />
            </label>
            <label className="block text-sm text-slate-700">
              {t.percent}
              <input
                type="number"
                min={10}
                max={300}
                value={scalePct}
                onChange={(e) => setScalePct(clamp(Number(e.target.value) || 100, 10, 300))}
                className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => { setOffsetX(0); setOffsetY(0); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.center}</button>
            <button type="button" onClick={fitToSheet} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.fit}</button>
            <button type="button" onClick={fillSheet} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.fill}</button>
          </div>
        </div>

        <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4">
          {image ? (
            <div className="mx-auto w-fit bg-white shadow-md">
              <canvas
                ref={previewRef}
                className="block max-w-full cursor-grab touch-none active:cursor-grabbing"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerUp}
              />
            </div>
          ) : (
            <div className="flex min-h-64 items-center justify-center text-center text-sm text-slate-500">{t.empty}</div>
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
