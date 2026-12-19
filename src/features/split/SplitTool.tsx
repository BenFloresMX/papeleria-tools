import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ClipboardPanel } from "../../components/ClipboardPanel";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { ImageUploader } from "../../components/ImageUploader";
import { useClipboard } from "../../context/clipboard";
import {
  dataUrlToLoadedImage,
  extractCrop,
  type ClipboardItem,
} from "../../lib/clipboard";
import { detectRegion } from "../../lib/detect";
import { canvasToBlob, downloadBlob } from "../../lib/export";
import { revokeLoadedImage, type LoadedImage } from "../../lib/files";
import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPoints, mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };
type Rect = { x: number; y: number; w: number; h: number };
type Crop = { id: string; rect: Rect };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function CropThumb({ imageUrl, rect }: { imageUrl: string; rect: Rect }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const sx = Math.round(rect.x * img.naturalWidth);
      const sy = Math.round(rect.y * img.naturalHeight);
      const sw = Math.max(1, Math.round(rect.w * img.naturalWidth));
      const sh = Math.max(1, Math.round(rect.h * img.naturalHeight));
      const maxW = 240;
      const maxH = 180;
      const scale = Math.min(maxW / sw, maxH / sh, 1);
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    };
    img.src = imageUrl;
  }, [imageUrl, rect]);

  return <canvas ref={ref} className="h-28 w-full rounded-md bg-slate-100 object-contain" />;
}

export function SplitTool({ lang }: Props) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [rect, setRect] = useState<Rect>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }); // normalized
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("png");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("recorte");
  const [fitToSheet, setFitToSheet] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const { add: addToClipboard } = useClipboard();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ mode: "move" | "nw" | "ne" | "sw" | "se"; startX: number; startY: number; startRect: Rect } | null>(null);

  const image = images[0] ?? null;
  const t = {
    es: {
      upload: "Sube una imagen o escaneo",
      title: "Recortar / separar imágenes",
      hint: "Arrastra el recuadro para seleccionar el área. Luego guarda el recorte. Puedes guardar varios recortes de la misma imagen.",
      addCrop: "Guardar recorte",
      clearCrops: "Borrar recortes",
      crops: "Recortes guardados",
      none: "Aún no hay recortes guardados.",
      fit: "Poner cada recorte en una hoja completa",
      fitHelp: "Activado: cada recorte se coloca centrado en una hoja (Carta/A4/Oficio). Desactivado: se exporta solo el área recortada.",
      exportAll: "Exportar recortes",
      noImage: "Sube una imagen para comenzar.",
      noCrops: "Guarda al menos un recorte antes de exportar.",
      remove: "Quitar",
      autoDetect: "Auto-detectar área",
      detecting: "Detectando...",
      toClipboard: "Enviar al portapapeles",
      toClipboardAll: "Enviar todos al portapapeles",
      clipboardUse: "Usar como imagen",
      detectError: "No se pudo detectar el área automáticamente.",
    },
    en: {
      upload: "Upload an image or scan",
      title: "Crop / split images",
      hint: "Drag the box to select an area. Then save the crop. You can save multiple crops from the same image.",
      addCrop: "Save crop",
      clearCrops: "Clear crops",
      crops: "Saved crops",
      none: "No crops saved yet.",
      fit: "Place each crop on a full sheet",
      fitHelp: "On: each crop is centered on a sheet (Letter/A4/Legal). Off: exports only the cropped area.",
      exportAll: "Export crops",
      noImage: "Upload an image to get started.",
      noCrops: "Save at least one crop before exporting.",
      remove: "Remove",
      autoDetect: "Auto-detect area",
      detecting: "Detecting...",
      toClipboard: "Send to clipboard",
      toClipboardAll: "Send all to clipboard",
      clipboardUse: "Use as image",
      detectError: "Could not auto-detect the area.",
    },
  }[lang];

  useEffect(() => {
    setCrops([]);
    setRect({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  }, [image?.url]);

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  function onPointerDown(mode: "move" | "nw" | "ne" | "sw" | "se", e: ReactPointerEvent) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startRect: rect };
  }

  function onPointerMove(e: ReactPointerEvent) {
    const drag = dragRef.current;
    const el = imgRef.current;
    if (!drag || !el) return;
    const bounds = el.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / bounds.width;
    const dy = (e.clientY - drag.startY) / bounds.height;
    const r = { ...drag.startRect };
    const min = 0.05;
    if (drag.mode === "move") {
      r.x = clamp(r.x + dx, 0, 1 - r.w);
      r.y = clamp(r.y + dy, 0, 1 - r.h);
    } else if (drag.mode === "se") {
      r.w = clamp(r.w + dx, min, 1 - r.x);
      r.h = clamp(r.h + dy, min, 1 - r.y);
    } else if (drag.mode === "sw") {
      const nx = clamp(r.x + dx, 0, r.x + r.w - min);
      r.w = r.x + r.w - nx;
      r.x = nx;
      r.h = clamp(r.h + dy, min, 1 - r.y);
    } else if (drag.mode === "ne") {
      r.w = clamp(r.w + dx, min, 1 - r.x);
      const ny = clamp(r.y + dy, 0, r.y + r.h - min);
      r.h = r.y + r.h - ny;
      r.y = ny;
    } else if (drag.mode === "nw") {
      const nx = clamp(r.x + dx, 0, r.x + r.w - min);
      const ny = clamp(r.y + dy, 0, r.y + r.h - min);
      r.w = r.x + r.w - nx;
      r.h = r.y + r.h - ny;
      r.x = nx;
      r.y = ny;
    }
    setRect(r);
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  function addCrop() {
    if (!image) return;
    setCrops((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, rect }]);
  }

  function removeCrop(id: string) {
    setCrops((prev) => prev.filter((c) => c.id !== id));
  }

  async function autoDetect() {
    if (!image) return;
    setDetecting(true);
    try {
      const detected = await detectRegion(image.url);
      setRect(detected);
    } catch {
      window.alert(t.detectError);
    } finally {
      setDetecting(false);
    }
  }

  async function sendCropToClipboard(crop: Crop, index: number) {
    if (!image) return;
    setSending(crop.id);
    try {
      const { dataUrl, width, height } = await extractCrop(image.url, crop.rect);
      addToClipboard({
        name: `${filename || "recorte"}-${index + 1}.png`,
        dataUrl,
        width,
        height,
        source: "crop",
      });
    } finally {
      setSending(null);
    }
  }

  async function sendAllToClipboard() {
    for (let i = 0; i < crops.length; i++) {
      await sendCropToClipboard(crops[i], i);
    }
  }

  async function useClipboardImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    if (images[0]) revokeLoadedImage(images[0]);
    setImages([loaded]);
  }

  async function renderCropToCanvas(crop: Crop, targetDpi: number) {
    if (!image) throw new Error("No image");
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = image.url;
    });
    const sx = Math.round(crop.rect.x * img.naturalWidth);
    const sy = Math.round(crop.rect.y * img.naturalHeight);
    const sw = Math.max(1, Math.round(crop.rect.w * img.naturalWidth));
    const sh = Math.max(1, Math.round(crop.rect.h * img.naturalHeight));

    if (fitToSheet) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, targetDpi));
      canvas.height = Math.round(mmToPx(heightMm, targetDpi));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No canvas");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / sw, canvas.height / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(img, sx, sy, sw, sh, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      return { canvas, outWidthMm: widthMm, outHeightMm: heightMm };
    }

    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas");
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const outWidthMm = (sw / targetDpi) * 25.4;
    const outHeightMm = (sh / targetDpi) * 25.4;
    return { canvas, outWidthMm, outHeightMm };
  }

  async function handleExport() {
    if (!image) {
      window.alert(t.noImage);
      return;
    }
    if (crops.length === 0) {
      window.alert(t.noCrops);
      return;
    }
    setIsExporting(true);
    try {
      if (format === "pdf") {
        const { PDFDocument } = await import("pdf-lib");
        const pdf = await PDFDocument.create();
        for (const crop of crops) {
          const { canvas, outWidthMm, outHeightMm } = await renderCropToCanvas(crop, dpi);
          const page = pdf.addPage([mmToPoints(outWidthMm), mmToPoints(outHeightMm)]);
          const png = await pdf.embedPng(canvas.toDataURL("image/png"));
          page.drawImage(png, { x: 0, y: 0, width: mmToPoints(outWidthMm), height: mmToPoints(outHeightMm) });
        }
        const bytes = await pdf.save();
        downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${filename || "recortes"}.pdf`);
      } else {
        for (let i = 0; i < crops.length; i++) {
          const { canvas } = await renderCropToCanvas(crops[i], dpi);
          const blob = await canvasToBlob(canvas, format);
          downloadBlob(blob, `${filename || "recorte"}-${i + 1}.${format}`);
        }
      }
    } finally {
      setIsExporting(false);
    }
  }

  const cropPreviews = useMemo(() => crops, [crops]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <ImageUploader images={images} onChange={setImages} label={t.upload} />

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">{t.hint}</p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void autoDetect()}
              disabled={!image || detecting}
              className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800 disabled:opacity-50"
            >
              {detecting ? t.detecting : t.autoDetect}
            </button>
          </div>

          <div className="mt-4 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3">
            {image ? (
              <div className="relative mx-auto w-fit max-w-full touch-none">
                <img ref={imgRef} src={image.url} alt={image.name} className="block max-h-[60vh] max-w-full select-none" draggable={false} />
                <div
                  className="absolute border-2 border-violet-500 bg-violet-400/10"
                  style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%`, touchAction: "none" }}
                  onPointerDown={(e) => onPointerDown("move", e)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                >
                  {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                    <button
                      key={corner}
                      type="button"
                      className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-600 bg-white shadow"
                      style={{
                        left: corner.includes("w") ? "0%" : "100%",
                        top: corner.includes("n") ? "0%" : "100%",
                        touchAction: "none",
                      }}
                      onPointerDown={(e) => { e.stopPropagation(); onPointerDown(corner, e); }}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      aria-label={corner}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex min-h-56 items-center justify-center text-sm text-slate-500">{t.noImage}</div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={addCrop} disabled={!image} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
              {t.addCrop}
            </button>
            <button type="button" onClick={() => setCrops([])} disabled={crops.length === 0} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 disabled:opacity-50">
              {t.clearCrops}
            </button>
            <button type="button" onClick={() => void sendAllToClipboard()} disabled={crops.length === 0 || sending !== null} className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm text-violet-800 disabled:opacity-50">
              {t.toClipboardAll}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-800">{t.crops} ({crops.length})</p>
          {crops.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">{t.none}</p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cropPreviews.map((crop, index) => (
                <div key={crop.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <p className="mb-2 text-xs font-medium text-slate-700">#{index + 1}</p>
                  {image ? <CropThumb imageUrl={image.url} rect={crop.rect} /> : null}
                  <p className="mt-2 text-[11px] text-slate-500">
                    {Math.round(crop.rect.w * 100)}% × {Math.round(crop.rect.h * 100)}%
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void sendCropToClipboard(crop, index)} disabled={sending === crop.id} className="text-xs font-medium text-violet-700 disabled:opacity-50">
                      {t.toClipboard}
                    </button>
                    <button type="button" onClick={() => removeCrop(crop.id)} className="text-xs font-medium text-rose-600">
                      {t.remove}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label className="flex items-start gap-3 text-sm text-slate-800">
              <input type="checkbox" checked={fitToSheet} onChange={(e) => setFitToSheet(e.target.checked)} className="mt-0.5 accent-violet-600" />
              <span>
                <span className="font-medium">{t.fit}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">{t.fitHelp}</span>
              </span>
            </label>
          </div>
        </div>

        <ClipboardPanel
          lang={lang}
          onUse={useClipboardImage}
          useLabel={t.clipboardUse}
        />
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
