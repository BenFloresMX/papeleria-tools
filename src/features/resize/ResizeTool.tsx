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

type AlignH = "left" | "center" | "right";
type AlignV = "top" | "middle" | "bottom";

export function ResizeTool({ lang }: Props) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("imagen-ajustada");
  const [scalePct, setScalePct] = useState(100);
  const [offsetX, setOffsetX] = useState(0); // px in preview space, relative to centered position
  const [offsetY, setOffsetY] = useState(0);
  const [marginMm, setMarginMm] = useState(5);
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
      fill: "Llenar área",
      hint: "Arrastra la imagen sobre la hoja para moverla. La imagen se mantiene dentro de los márgenes.",
      empty: "Sube una imagen para ver la vista previa.",
      margin: "Márgenes de hoja",
      align: "Alineación",
      left: "Izquierda",
      hCenter: "Centro",
      right: "Derecha",
      top: "Arriba",
      middle: "Medio",
      bottom: "Abajo",
      centerHelp: "Centrar: mantiene el tamaño actual y coloca la imagen al centro del área de márgenes.",
    },
    en: {
      title: "Resize on sheet",
      upload: "Upload an image",
      size: "Image size",
      percent: "Percentage",
      center: "Center",
      fit: "Fit to sheet",
      fill: "Fill area",
      hint: "Drag the image on the sheet to move it. The image stays inside the margins.",
      empty: "Upload an image to see the preview.",
      margin: "Sheet margins",
      align: "Alignment",
      left: "Left",
      hCenter: "Center",
      right: "Right",
      top: "Top",
      middle: "Middle",
      bottom: "Bottom",
      centerHelp: "Center: keeps the current size and places the image in the center of the margin area.",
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

  const getLayout = useCallback(
    (sheetW: number, sheetH: number, forExport = false) => {
      if (!image) return null;
      const previewW = Math.round(mmToPx(widthMm, 96));
      const ratio = forExport ? sheetW / previewW : 1;
      const marginPx = mmToPx(marginMm, 96) * ratio;
      const areaW = Math.max(1, sheetW - marginPx * 2);
      const areaH = Math.max(1, sheetH - marginPx * 2);
      const baseScale = Math.min(areaW / image.width, areaH / image.height);
      const scale = baseScale * (scalePct / 100);
      const drawW = image.width * scale;
      const drawH = image.height * scale;
      const centeredX = marginPx + (areaW - drawW) / 2;
      const centeredY = marginPx + (areaH - drawH) / 2;
      return { marginPx, areaW, areaH, drawW, drawH, centeredX, centeredY, ratio };
    },
    [image, widthMm, marginMm, scalePct],
  );

  const clampOffsets = useCallback(
    (nextX: number, nextY: number, sheetW: number, sheetH: number, forExport = false) => {
      const layout = getLayout(sheetW, sheetH, forExport);
      if (!layout) return { x: nextX, y: nextY };
      const { marginPx, areaW, areaH, drawW, drawH, ratio } = layout;
      const ox = nextX * ratio;
      const oy = nextY * ratio;
      let finalX = marginPx + (areaW - drawW) / 2 + ox;
      let finalY = marginPx + (areaH - drawH) / 2 + oy;

      if (drawW <= areaW) {
        finalX = clamp(finalX, marginPx, marginPx + areaW - drawW);
      } else {
        finalX = clamp(finalX, marginPx + areaW - drawW, marginPx);
      }
      if (drawH <= areaH) {
        finalY = clamp(finalY, marginPx, marginPx + areaH - drawH);
      } else {
        finalY = clamp(finalY, marginPx + areaH - drawH, marginPx);
      }

      const clampedOx = (finalX - (marginPx + (areaW - drawW) / 2)) / ratio;
      const clampedOy = (finalY - (marginPx + (areaH - drawH) / 2)) / ratio;
      return { x: clampedOx, y: clampedOy };
    },
    [getLayout],
  );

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

      const layout = getLayout(width, height, forExport);
      if (!layout) return;
      const { marginPx, areaW, areaH, drawW, drawH } = layout;
      const clamped = clampOffsets(offsetX, offsetY, width, height, forExport);
      const previewW = Math.round(mmToPx(widthMm, 96));
      const ratio = forExport ? width / previewW : 1;
      const x = marginPx + (areaW - drawW) / 2 + clamped.x * ratio;
      const y = marginPx + (areaH - drawH) / 2 + clamped.y * ratio;

      // margin guide (preview only)
      if (!forExport) {
        ctx.save();
        ctx.strokeStyle = "#d8ccff";
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(marginPx, marginPx, areaW, areaH);
        ctx.restore();
      }

      ctx.drawImage(img, x, y, drawW, drawH);
    },
    [image, getLayout, clampOffsets, offsetX, offsetY, widthMm],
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

  // keep offsets clamped when margin/scale/paper changes
  useEffect(() => {
    const width = Math.round(mmToPx(widthMm, 96));
    const height = Math.round(mmToPx(heightMm, 96));
    const clamped = clampOffsets(offsetX, offsetY, width, height, false);
    if (Math.abs(clamped.x - offsetX) > 0.5 || Math.abs(clamped.y - offsetY) > 0.5) {
      setOffsetX(clamped.x);
      setOffsetY(clamped.y);
    }
  }, [widthMm, heightMm, marginMm, scalePct, image?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!image) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = dragRef.current;
    if (!d) return;
    const width = Math.round(mmToPx(widthMm, 96));
    const height = Math.round(mmToPx(heightMm, 96));
    const next = clampOffsets(d.ox + (e.clientX - d.x), d.oy + (e.clientY - d.y), width, height, false);
    setOffsetX(next.x);
    setOffsetY(next.y);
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

  function fillArea() {
    if (!image) return;
    const sheetW = mmToPx(widthMm, 96);
    const sheetH = mmToPx(heightMm, 96);
    const marginPx = mmToPx(marginMm, 96);
    const areaW = Math.max(1, sheetW - marginPx * 2);
    const areaH = Math.max(1, sheetH - marginPx * 2);
    const baseScale = Math.min(areaW / image.width, areaH / image.height);
    const fillScale = Math.max(areaW / image.width, areaH / image.height);
    setScalePct(Math.round((fillScale / baseScale) * 100));
    setOffsetX(0);
    setOffsetY(0);
  }

  function align(h: AlignH, v: AlignV) {
    const width = Math.round(mmToPx(widthMm, 96));
    const height = Math.round(mmToPx(heightMm, 96));
    const layout = getLayout(width, height, false);
    if (!layout) return;
    const { marginPx, areaW, areaH, drawW, drawH } = layout;

    let targetX = marginPx + (areaW - drawW) / 2;
    let targetY = marginPx + (areaH - drawH) / 2;

    if (h === "left") targetX = marginPx;
    if (h === "right") targetX = marginPx + areaW - drawW;
    if (v === "top") targetY = marginPx;
    if (v === "bottom") targetY = marginPx + areaH - drawH;

    const centeredX = marginPx + (areaW - drawW) / 2;
    const centeredY = marginPx + (areaH - drawH) / 2;
    const next = clampOffsets(targetX - centeredX, targetY - centeredY, width, height, false);
    setOffsetX(next.x);
    setOffsetY(next.y);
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
              <input type="range" min={10} max={200} step={1} value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} className="mt-2 w-full accent-violet-600" />
            </label>
            <label className="block text-sm text-slate-700">
              {t.percent}
              <input type="number" min={10} max={300} value={scalePct} onChange={(e) => setScalePct(clamp(Number(e.target.value) || 100, 10, 300))} className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>

          <label className="mt-4 block text-sm text-slate-700">
            <div className="flex items-center justify-between gap-2">
              <span>{t.margin}</span>
              <span className="text-xs text-slate-500">{marginMm} mm</span>
            </div>
            <input type="range" min={0} max={25} step={1} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} className="mt-2 w-full accent-violet-600" />
          </label>

          <div className="mt-4">
            <p className="text-sm font-medium text-slate-800">{t.align}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => align("left", "middle")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.left}</button>
              <button type="button" onClick={() => align("center", "middle")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.hCenter}</button>
              <button type="button" onClick={() => align("right", "middle")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.right}</button>
              <span className="mx-1 hidden h-9 w-px bg-slate-200 sm:inline-block" />
              <button type="button" onClick={() => align("center", "top")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.top}</button>
              <button type="button" onClick={() => align("center", "middle")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.middle}</button>
              <button type="button" onClick={() => align("center", "bottom")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.bottom}</button>
            </div>
            <p className="mt-2 text-xs text-slate-500">{t.centerHelp}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={fitToSheet} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">{t.fit}</button>
            <button type="button" onClick={fillArea} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.fill}</button>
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
