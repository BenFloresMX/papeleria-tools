import { useCallback, useEffect, useRef, useState } from "react";

import { ClipboardPanel } from "../../components/ClipboardPanel";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { SheetStage } from "../../components/SheetStage";
import { useClipboard } from "../../context/clipboard";
import { useWorkspace } from "../../context/workspace";
import { dataUrlToLoadedImage, type ClipboardItem } from "../../lib/clipboard";

import { exportCanvas } from "../../lib/export";

import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };
function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }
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
  const [marginMm, setMarginMm] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const { add: addToClipboard } = useClipboard();
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const image = images[0] ?? null;

  const t = {
    es: {
      title: "Ajustar tamaño en hoja", upload: "Sube una imagen", mode: "Modo de ajuste", metric: "Ajuste métrico", free: "Ajuste libre",
      width: "Ancho", height: "Alto", unit: "Unidad", cm: "Centímetros (cm)", inch: "Pulgadas (in)", keep: "Mantener proporción",
      size: "Tamaño de la imagen", percent: "Porcentaje", fit: "Ajustar a hoja", fill: "Llenar área",
      hint: "Ajusta el tamaño de la imagen. La hoja y las reglas son una referencia: la imagen queda fija en la esquina superior izquierda.",
      empty: "Sube una imagen para ver la vista previa.", margin: "Margen de referencia",
      clipboardUse: "Usar como imagen", toClipboard: "Enviar resultado al portapapeles",
    },
    en: {
      title: "Resize on sheet", upload: "Upload an image", mode: "Sizing mode", metric: "Metric sizing", free: "Free sizing",
      width: "Width", height: "Height", unit: "Unit", cm: "Centimeters (cm)", inch: "Inches (in)", keep: "Keep aspect ratio",
      size: "Image size", percent: "Percentage", fit: "Fit to sheet", fill: "Fill area",
      hint: "Adjust the image size. The sheet and rulers are a reference: the image stays fixed at the top-left corner.",
      empty: "Upload an image to see the preview.", margin: "Reference margin",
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
    setScalePct(100);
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

  const render = useCallback(async (ctx: CanvasRenderingContext2D, width: number, height: number, forExport = false) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = image.url;
    });
    const layout = getDrawSize(width);
    const x = layout.marginPx;
    const y = layout.marginPx;

    if (!forExport && layout.marginPx >= 1) {
      ctx.save(); ctx.strokeStyle = "#a78bfa"; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
      ctx.strokeRect(layout.marginPx, layout.marginPx, layout.areaW, layout.areaH); ctx.restore();
    }
    ctx.drawImage(img, x, y, layout.drawW, layout.drawH);
  }, [image, getDrawSize]);

  useEffect(() => {
    const canvas = previewRef.current; if (!canvas) return;
    const width = Math.round(mmToPx(sheetWmm, 96));
    const height = Math.round(mmToPx(sheetHmm, 96));
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    void render(ctx, width, height, false);
  }, [sheetWmm, sheetHmm, render]);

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

  function fitToSheet() { setScalePct(100); setSizeMode("free"); }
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
  }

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

  async function useClipboardImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setImages((prev) => [...prev, loaded]);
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
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} multiple label={t.upload} />

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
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

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={fitToSheet} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">{t.fit}</button>
            <button type="button" onClick={fillArea} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">{t.fill}</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={sendResultToClipboard} disabled={!image} className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800 disabled:opacity-50">{t.toClipboard}</button>
        </div>


        <SheetStage
          lang={lang}
          widthMm={sheetWmm}
          heightMm={sheetHmm}
          showRulers
          empty={image ? undefined : t.empty}
          onRotate={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
        >
          <canvas ref={previewRef} className="block" />
        </SheetStage>
      </div>

      <div className="min-w-0 space-y-4">
        <ExportPanel paperSize={paperSize} onPaperSizeChange={setPaperSize} orientation={orientation} onOrientationChange={setOrientation} format={format} onFormatChange={setFormat} dpi={dpi} onDpiChange={setDpi} filename={filename} onFilenameChange={setFilename} onExport={handleExport} isExporting={isExporting} />
        <ClipboardPanel
          lang={lang}
          onUse={useClipboardImage}
          useLabel={t.clipboardUse}
        />
      </div>
    </div>
  );
}
