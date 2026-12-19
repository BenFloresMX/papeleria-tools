import { useCallback, useEffect, useRef, useState } from "react";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { exportCanvas } from "../../lib/export";
import type { LoadedImage } from "../../lib/files";
import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { cmToPx, mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };

export function SizeTool({ lang }: Props) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("tamano-cm");
  const [widthCm, setWidthCm] = useState(5);
  const [heightCm, setHeightCm] = useState(5);
  const [lockAspect, setLockAspect] = useState(true);
  const [activeSide, setActiveSide] = useState<"width" | "height">("width");
  const [marginMm, setMarginMm] = useState(10);
  const [isExporting, setIsExporting] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const image = images[0] ?? null;

  const t = {
    es: {
      title: "Tamaño específico en cm",
      upload: "Sube una imagen",
      width: "Ancho (cm)",
      height: "Alto (cm)",
      keep: "Mantener proporción",
      margin: "Margen de hoja",
      hint: "Define el tamaño físico de la imagen en centímetros. La vista previa muestra cómo quedará en la hoja.",
      empty: "Sube una imagen para ver la vista previa.",
      info: "El PDF se exporta con tamaño físico real. Para PNG/JPG se usa el DPI seleccionado.",
      lowRes: "Aviso: con este tamaño y DPI, la imagen puede verse pixelada al imprimir.",
    },
    en: {
      title: "Specific size in cm",
      upload: "Upload an image",
      width: "Width (cm)",
      height: "Height (cm)",
      keep: "Keep aspect ratio",
      margin: "Sheet margin",
      hint: "Set the physical image size in centimeters. The preview shows how it will look on the sheet.",
      empty: "Upload an image to see the preview.",
      info: "PDF exports at real physical size. PNG/JPG uses the selected DPI.",
      lowRes: "Warning: at this size and DPI, the image may look pixelated when printed.",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  useEffect(() => {
    if (!image) return;
    const ratio = image.width / image.height;
    if (activeSide === "width") {
      setHeightCm(Number((widthCm / ratio).toFixed(2)));
    } else {
      setWidthCm(Number((heightCm * ratio).toFixed(2)));
    }
  }, [image?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  function updateWidth(value: number) {
    const w = Math.max(0.1, value);
    setWidthCm(w);
    setActiveSide("width");
    if (lockAspect && image) setHeightCm(Number((w / (image.width / image.height)).toFixed(2)));
  }
  function updateHeight(value: number) {
    const h = Math.max(0.1, value);
    setHeightCm(h);
    setActiveSide("height");
    if (lockAspect && image) setWidthCm(Number((h * (image.width / image.height)).toFixed(2)));
  }

  const render = useCallback(
    async (ctx: CanvasRenderingContext2D, width: number, height: number, renderDpi: number) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      // margin guide
      const marginPx = mmToPx(marginMm, renderDpi);
      ctx.save();
      ctx.strokeStyle = "#d8ccff";
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(marginPx, marginPx, width - marginPx * 2, height - marginPx * 2);
      ctx.restore();
      if (!image) return;
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = image.url;
      });
      const drawW = cmToPx(widthCm, renderDpi);
      const drawH = cmToPx(heightCm, renderDpi);
      const x = marginPx + Math.max(0, (width - marginPx * 2 - drawW) / 2);
      const y = marginPx + Math.max(0, (height - marginPx * 2 - drawH) / 2);
      ctx.drawImage(img, x, y, drawW, drawH);
    },
    [image, widthCm, heightCm, marginMm],
  );

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const previewDpi = 96;
    const width = Math.round(mmToPx(widthMm, previewDpi));
    const height = Math.round(mmToPx(heightMm, previewDpi));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    void render(ctx, width, height, previewDpi);
  }, [widthMm, heightMm, render]);

  async function handleExport() {
    if (!image) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, dpi));
      canvas.height = Math.round(mmToPx(heightMm, dpi));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No canvas");
      await render(ctx, canvas.width, canvas.height, dpi);
      await exportCanvas(canvas, format, filename || "tamano-cm", widthMm, heightMm);
    } finally {
      setIsExporting(false);
    }
  }

  const requiredPxW = cmToPx(widthCm, dpi);
  const requiredPxH = cmToPx(heightCm, dpi);
  const lowRes = !!image && (image.width < requiredPxW * 0.7 || image.height < requiredPxH * 0.7);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} label={t.upload} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">{t.hint}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-700">
              {t.width}
              <input type="number" min={0.1} step={0.1} value={widthCm} onChange={(e) => updateWidth(Number(e.target.value) || 0.1)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block text-sm text-slate-700">
              {t.height}
              <input type="number" min={0.1} step={0.1} value={heightCm} onChange={(e) => updateHeight(Number(e.target.value) || 0.1)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>

          <label className="mt-4 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} className="accent-violet-600" />
            {t.keep}
          </label>

          <label className="mt-4 block text-sm text-slate-700">
            <div className="flex items-center justify-between gap-2"><span>{t.margin}</span><span className="text-xs text-slate-500">{marginMm} mm</span></div>
            <input type="range" min={0} max={30} step={1} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} className="mt-2 w-full accent-violet-600" />
          </label>

          <p className="mt-4 text-xs text-slate-500">{t.info}</p>
          {lowRes ? <p className="mt-2 text-xs font-medium text-amber-700">{t.lowRes}</p> : null}
        </div>

        <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4">
          {image ? (
            <div className="mx-auto w-fit bg-white shadow-md">
              <canvas ref={previewRef} className="block max-w-full" />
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
