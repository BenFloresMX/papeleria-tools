import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { useClipboard } from "../../context/clipboard";
import { useWorkspace } from "../../context/workspace";

import { exportCanvas } from "../../lib/export";

import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };
function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }
type AlignH = "left" | "center" | "right";
type AlignV = "top" | "middle" | "bottom";
type SizeMode = "metric" | "free";
type Unit = "cm" | "in";
const unitToMm = (value: number, unit: Unit) => (unit === "cm" ? value * 10 : value * 25.4);
const mmToUnit = (mm: number, unit: Unit) => (unit === "cm" ? mm / 10 : mm / 25.4);

export function ResizeTool({ lang }: Props) {
  const { images, setImages } = useWorkspace();
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("imagen-ajustada");
  const [sizeMode, setSizeMode] = useState<SizeMode>("metric");
  const [scalePct, setScalePct] = useState(100);
  const [metricW, setMetricW] = useState(10);
  const [metricH, setMetricH] = useState(10);
  const [metricWDraft, setMetricWDraft] = useState("10");
  const [metricHDraft, setMetricHDraft] = useState("10");
  const [metricUnit, setMetricUnit] = useState<Unit>("cm");
  const [lockAspect, setLockAspect] = useState(true);
  const [offsetX, setOffsetX] = useState(0); // offset from aligned base (preview px)
  const [offsetY, setOffsetY] = useState(0);
  const [alignH, setAlignH] = useState<AlignH>("center");
  const [alignV, setAlignV] = useState<AlignV>("middle");
  const [marginMm, setMarginMm] = useState(5);
  const [isExporting, setIsExporting] = useState(false);
  const { add: addToClipboard } = useClipboard();
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const image = images[0] ?? null;

  const t = {
    es: {
      title: "Ajustar tamaño en hoja", upload: "Sube una imagen", mode: "Modo de ajuste", metric: "Ajuste métrico", free: "Ajuste libre",
      width: "Ancho", height: "Alto", unit: "Unidad", cm: "Centímetros (cm)", inch: "Pulgadas (in)", keep: "Mantener proporción",
      size: "Tamaño de la imagen", percent: "Porcentaje", fit: "Ajustar a hoja", fill: "Llenar área",
      hint: "Arrastra la imagen sobre la hoja para moverla. La imagen se mantiene dentro de los márgenes.",
      empty: "Sube una imagen para ver la vista previa.", margin: "Márgenes de hoja", align: "Alineación",
      center: "Centrar", marginAlign: "Al margen", alignHelp: "Centrar: coloca la imagen al centro. Al margen: alinea la imagen al margen del área de impresión.",
      clipboardUse: "Usar como imagen", toClipboard: "Enviar resultado al portapapeles",
    },
    en: {
      title: "Resize on sheet", upload: "Upload an image", mode: "Sizing mode", metric: "Metric sizing", free: "Free sizing",
      width: "Width", height: "Height", unit: "Unit", cm: "Centimeters (cm)", inch: "Inches (in)", keep: "Keep aspect ratio",
      size: "Image size", percent: "Percentage", fit: "Fit to sheet", fill: "Fill area",
      hint: "Drag the image on the sheet to move it. The image stays inside the margins.",
      empty: "Upload an image to see the preview.", margin: "Sheet margins", align: "Alignment",
      center: "Center", marginAlign: "To margin", alignHelp: "Center: places the image in the center. To margin: aligns the image to the printable margin edge.",
      clipboardUse: "Use as image", toClipboard: "Send result to clipboard",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const sheetWmm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const sheetHmm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  useEffect(() => { setMetricWDraft(String(metricW)); }, [metricW]);
  useEffect(() => { setMetricHDraft(String(metricH)); }, [metricH]);

  useEffect(() => {
    if (!image) return;
    setOffsetX(0); setOffsetY(0); setAlignH("center"); setAlignV("middle"); setScalePct(100);
    const marginPx = mmToPx(marginMm, 96);
    const areaW = Math.max(1, mmToPx(sheetWmm, 96) - marginPx * 2);
    const areaH = Math.max(1, mmToPx(sheetHmm, 96) - marginPx * 2);
    const baseScale = Math.min(areaW / image.width, areaH / image.height);
    const wMm = (image.width * baseScale / 96) * 25.4;
    const hMm = (image.height * baseScale / 96) * 25.4;
    setMetricUnit("cm");
    setMetricW(Number(mmToUnit(wMm, "cm").toFixed(2)));
    setMetricH(Number(mmToUnit(hMm, "cm").toFixed(2)));
    setSizeMode("metric");
  }, [image?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  const getDrawSize = useCallback((sheetWpx: number) => {
    if (!image) return { drawW: 0, drawH: 0, areaW: 0, areaH: 0, marginPx: 0 };
    const previewW = Math.round(mmToPx(sheetWmm, 96));
    const ratio = sheetWpx / previewW;
    const marginPx = mmToPx(marginMm, 96) * ratio;
    const sheetHpx = (sheetHmm / sheetWmm) * sheetWpx;
    const areaW = Math.max(1, sheetWpx - marginPx * 2);
    const areaH = Math.max(1, sheetHpx - marginPx * 2);
    const baseScale = Math.min(areaW / image.width, areaH / image.height);
    let drawW = image.width * baseScale * (scalePct / 100);
    let drawH = image.height * baseScale * (scalePct / 100);
    if (sizeMode === "metric") {
      const pxPerMm = sheetWpx / sheetWmm;
      drawW = unitToMm(metricW, metricUnit) * pxPerMm;
      drawH = unitToMm(metricH, metricUnit) * pxPerMm;
    }
    return { drawW, drawH, areaW, areaH, marginPx };
  }, [image, sheetWmm, sheetHmm, marginMm, scalePct, sizeMode, metricW, metricH, metricUnit]);

  const getBasePos = useCallback((layout: { marginPx: number; areaW: number; areaH: number; drawW: number; drawH: number }) => {
    const { marginPx, areaW, areaH, drawW, drawH } = layout;
    let x = marginPx + (areaW - drawW) / 2;
    let y = marginPx + (areaH - drawH) / 2;
    if (alignH === "left") x = marginPx;
    if (alignH === "right") x = marginPx + areaW - drawW;
    if (alignV === "top") y = marginPx;
    if (alignV === "bottom") y = marginPx + areaH - drawH;
    return { x, y };
  }, [alignH, alignV]);

  const clampToArea = useCallback((x: number, y: number, layout: { marginPx: number; areaW: number; areaH: number; drawW: number; drawH: number }) => {
    const { marginPx, areaW, areaH, drawW, drawH } = layout;
    let nx = x;
    let ny = y;
    if (drawW <= areaW) nx = clamp(nx, marginPx, marginPx + areaW - drawW);
    else nx = clamp(nx, marginPx + areaW - drawW, marginPx);
    if (drawH <= areaH) ny = clamp(ny, marginPx, marginPx + areaH - drawH);
    else ny = clamp(ny, marginPx + areaH - drawH, marginPx);
    return { x: nx, y: ny };
  }, []);

  const render = useCallback(async (ctx: CanvasRenderingContext2D, width: number, height: number, forExport = false) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = image.url;
    });
    const layout = getDrawSize(width);
    const base = getBasePos(layout);
    const previewW = Math.round(mmToPx(sheetWmm, 96));
    const ratio = forExport ? width / previewW : 1;
    const pos = clampToArea(base.x + offsetX * ratio, base.y + offsetY * ratio, layout);

    if (!forExport) {
      ctx.save(); ctx.strokeStyle = "#d8ccff"; ctx.setLineDash([6, 4]); ctx.lineWidth = 1;
      ctx.strokeRect(layout.marginPx, layout.marginPx, layout.areaW, layout.areaH); ctx.restore();
    }
    ctx.drawImage(img, pos.x, pos.y, layout.drawW, layout.drawH);
  }, [image, getDrawSize, getBasePos, clampToArea, offsetX, offsetY, sheetWmm]);

  useEffect(() => {
    const canvas = previewRef.current; if (!canvas) return;
    const width = Math.round(mmToPx(sheetWmm, 96));
    const height = Math.round(mmToPx(sheetHmm, 96));
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    void render(ctx, width, height, false);
  }, [sheetWmm, sheetHmm, render]);

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!image) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = dragRef.current; if (!d) return;
    const sheetWpx = Math.round(mmToPx(sheetWmm, 96));
    const layout = getDrawSize(sheetWpx);
    const base = getBasePos(layout);
    const rawX = base.x + (d.ox + (e.clientX - d.x));
    const rawY = base.y + (d.oy + (e.clientY - d.y));
    const clamped = clampToArea(rawX, rawY, layout);
    setOffsetX(clamped.x - base.x);
    setOffsetY(clamped.y - base.y);
  }
  function onPointerUp() { dragRef.current = null; }


  function syncFreeFromCurrent() {
    if (!image) return;
    const sheetWpx = Math.round(mmToPx(sheetWmm, 96));
    const layout = getDrawSize(sheetWpx);
    // compute base scale size for % reference
    const baseScale = Math.min(layout.areaW / image.width, layout.areaH / image.height);
    const baseW = image.width * baseScale;
    const pct = baseW > 0 ? (layout.drawW / baseW) * 100 : 100;
    setScalePct(Math.round(clamp(pct, 10, 300)));
  }

  function changeMode(next: SizeMode) {
    if (next === sizeMode) return;
    if (next === "metric") {
      // capture current visual size into metric
      const sheetWpx = Math.round(mmToPx(sheetWmm, 96));
      const layout = getDrawSize(sheetWpx);
      const wMm = (layout.drawW / sheetWpx) * sheetWmm;
      const hMm = (layout.drawH / sheetWpx) * sheetWmm;
      setMetricW(Number(mmToUnit(wMm, metricUnit).toFixed(2)));
      setMetricH(Number(mmToUnit(hMm, metricUnit).toFixed(2)));
    } else {
      syncFreeFromCurrent();
    }
    setSizeMode(next);
  }

  function updateMetricWidth(value: number) {
    const v = Math.max(0.1, value);
    setMetricW(v);
    if (lockAspect && image) {
      const wMm = unitToMm(v, metricUnit);
      const ratio = image.width / image.height;
      setMetricH(Number(mmToUnit(wMm / ratio, metricUnit).toFixed(2)));
    }
  }
  function updateMetricHeight(value: number) {
    const v = Math.max(0.1, value);
    setMetricH(v);
    if (lockAspect && image) {
      const hMm = unitToMm(v, metricUnit);
      const ratio = image.width / image.height;
      setMetricW(Number(mmToUnit(hMm * ratio, metricUnit).toFixed(2)));
    }
  }
  function updateUnit(next: Unit) {
    if (next === metricUnit) return;
    setMetricW(Number(mmToUnit(unitToMm(metricW, metricUnit), next).toFixed(2)));
    setMetricH(Number(mmToUnit(unitToMm(metricH, metricUnit), next).toFixed(2)));
    setMetricUnit(next);
  }

  function fitToSheet() { setScalePct(100); setSizeMode("free"); setOffsetX(0); setOffsetY(0); setAlignH("center"); setAlignV("middle"); }
  function fillArea() {
    if (!image) return;
    const sheetWpx = Math.round(mmToPx(sheetWmm, 96));
    const layout = getDrawSize(sheetWpx);
    // base is fit (min), fill is max
    // current layout in metric may differ; switch to free
    const baseScale = Math.min(layout.areaW / image.width, layout.areaH / image.height);
    const fillScale = Math.max(layout.areaW / image.width, layout.areaH / image.height);
    setSizeMode("free");
    setScalePct(Math.round((fillScale / baseScale) * 100));
    setOffsetX(0); setOffsetY(0); setAlignH("center"); setAlignV("middle");
  }

  function align(h: AlignH, v: AlignV) { setAlignH(h); setAlignV(v); setOffsetX(0); setOffsetY(0); }

  async function sendResultToClipboard() {
    if (!image) return;
    // Exportar solo la imagen redimensionada (no la hoja completa).
    const sheetWpx = Math.round(mmToPx(sheetWmm, 96));
    const layout = getDrawSize(sheetWpx);
    const outW = Math.max(1, Math.round(layout.drawW));
    const outH = Math.max(1, Math.round(layout.drawH));
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = image.url;
    });
    ctx.drawImage(img, 0, 0, outW, outH);
    addToClipboard({
      name: `${filename || "imagen-ajustada"}.png`,
      dataUrl: canvas.toDataURL("image/png"),
      width: outW,
      height: outH,
      source: "resize",
    });
  }

  async function handleExport() {
    if (!image) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(sheetWmm, dpi));
      canvas.height = Math.round(mmToPx(sheetHmm, dpi));
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No canvas");
      await render(ctx, canvas.width, canvas.height, true);
      await exportCanvas(canvas, format, filename || "imagen-ajustada", sheetWmm, sheetHmm);
    } finally { setIsExporting(false); }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} multiple label={t.upload} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">{t.hint}</p>

          <div className="mt-4">
            <p className="text-sm font-medium text-slate-800">{t.mode}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => changeMode("metric")} className={`rounded-lg border px-3 py-2 text-sm ${sizeMode === "metric" ? "border-violet-600 bg-violet-50 text-violet-800" : "border-slate-300 text-slate-700"}`}>{t.metric}</button>
              <button type="button" onClick={() => changeMode("free")} className={`rounded-lg border px-3 py-2 text-sm ${sizeMode === "free" ? "border-violet-600 bg-violet-50 text-violet-800" : "border-slate-300 text-slate-700"}`}>{t.free}</button>
            </div>
          </div>

          {sizeMode === "metric" ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
                <label className="block text-sm text-slate-700">{t.width}
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={metricWDraft}
                    onChange={(e) => setMetricWDraft(e.target.value)}
                    onBlur={() => { const v = parseFloat(metricWDraft); if (Number.isFinite(v) && v > 0) updateMetricWidth(v); else setMetricWDraft(String(metricW)); }}
                    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm text-slate-700">{t.height}
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={metricHDraft}
                    onChange={(e) => setMetricHDraft(e.target.value)}
                    onBlur={() => { const v = parseFloat(metricHDraft); if (Number.isFinite(v) && v > 0) updateMetricHeight(v); else setMetricHDraft(String(metricH)); }}
                    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm text-slate-700">{t.unit}
                  <select value={metricUnit} onChange={(e) => updateUnit(e.target.value as Unit)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="cm">{t.cm}</option>
                    <option value="in">{t.inch}</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} className="accent-violet-600" />
                {t.keep}
              </label>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="block text-sm text-slate-700">
                <div className="flex items-center justify-between gap-2"><span>{t.size}</span><span className="text-xs text-slate-500">{scalePct}%</span></div>
                <input type="range" min={10} max={200} step={1} value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} className="mt-2 w-full accent-violet-600" />
              </label>
              <label className="block text-sm text-slate-700">{t.percent}
                <input type="number" min={10} max={300} value={scalePct} onChange={(e) => setScalePct(clamp(Number(e.target.value) || 100, 10, 300))} className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
            </div>
          )}

          <label className="mt-4 block text-sm text-slate-700">
            <div className="flex items-center justify-between gap-2"><span>{t.margin}</span><span className="text-xs text-slate-500">{marginMm} mm</span></div>
            <input type="range" min={0} max={25} step={1} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} className="mt-2 w-full accent-violet-600" />
          </label>

          <div className="mt-4">
            <p className="text-sm font-medium text-slate-800">{t.align}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => align("center", "middle")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.center}</button>
              <button type="button" onClick={() => align("left", "top")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{t.marginAlign}</button>
            </div>
            <p className="mt-2 text-xs text-slate-500">{t.alignHelp}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={fitToSheet} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">{t.fit}</button>
            <button type="button" onClick={fillArea} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.fill}</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={sendResultToClipboard} disabled={!image} className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800 disabled:opacity-50">{t.toClipboard}</button>
        </div>


        <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4">
          {image ? (
            <div className="mx-auto w-fit bg-white shadow-md">
              <canvas ref={previewRef} className="block max-w-full cursor-grab touch-none active:cursor-grabbing" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp} />
            </div>
          ) : (
            <div className="flex min-h-64 items-center justify-center text-center text-sm text-slate-500">{t.empty}</div>
          )}
        </div>
      </div>

      <ExportPanel paperSize={paperSize} onPaperSizeChange={setPaperSize} orientation={orientation} onOrientationChange={setOrientation} format={format} onFormatChange={setFormat} dpi={dpi} onDpiChange={setDpi} filename={filename} onFilenameChange={setFilename} onExport={handleExport} isExporting={isExporting} />
    </div>
  );
}
