import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { ClipboardPanel } from "../../components/ClipboardPanel";
import { ExportPanel, type ExportFormat } from "../../components/ExportPanel";
import { SheetStage } from "../../components/SheetStage";
import { ImageUploader } from "../../components/ImageUploader";
import { useClipboard } from "../../context/clipboard";
import { useWorkspace } from "../../context/workspace";
import { dataUrlToLoadedImage, extractCrop, type ClipboardItem } from "../../lib/clipboard";
import { detectRegion } from "../../lib/detect";
import { exportCanvas } from "../../lib/export";
import type { LoadedImage } from "../../lib/files";
import { getPaperSize, type PaperSizeId } from "../../lib/sheets";
import { mmToPx } from "../../lib/units";

type Props = { lang: "es" | "en" };
type Rect = { x: number; y: number; w: number; h: number };
function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }

// Tamaño real de la credencial del INE (ISO/IEC 7810 ID-1), en milímetros.
const INE_CARD_WIDTH_MM = 85.6;
const INE_CARD_HEIGHT_MM = 54;
const ID_RATIO = INE_CARD_WIDTH_MM / INE_CARD_HEIGHT_MM; // width / height

function CropBox({ image, rect, setRect }: { image: LoadedImage; rect: Rect; setRect: (r: Rect) => void }) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ mode: "move" | "nw" | "ne" | "sw" | "se"; startX: number; startY: number; startRect: Rect } | null>(null);

  function onPointerDown(mode: "move" | "nw" | "ne" | "sw" | "se", e: ReactPointerEvent) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startRect: rect };
  }
  function onPointerMove(e: ReactPointerEvent) {
    const drag = dragRef.current; const el = imgRef.current; if (!drag || !el) return;
    const b = el.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / b.width;
    const dy = (e.clientY - drag.startY) / b.height;
    const r = { ...drag.startRect };
    const minW = 0.12;
    const imgRatio = el.naturalWidth / el.naturalHeight;
    const applySize = (nw: number, anchor: "nw" | "ne" | "sw" | "se") => {
      const clampedW = clamp(nw, minW, 1);
      const nh = (clampedW * imgRatio) / ID_RATIO;
      const clampedH = clamp(nh, 0.08, 1);
      const finalW = clamp((clampedH * ID_RATIO) / imgRatio, minW, 1);
      const finalH = (finalW * imgRatio) / ID_RATIO;
      let nx = r.x;
      let ny = r.y;
      if (anchor === "se") { nx = r.x; ny = r.y; }
      if (anchor === "sw") { nx = r.x + r.w - finalW; ny = r.y; }
      if (anchor === "ne") { nx = r.x; ny = r.y + r.h - finalH; }
      if (anchor === "nw") { nx = r.x + r.w - finalW; ny = r.y + r.h - finalH; }
      r.x = clamp(nx, 0, 1 - finalW);
      r.y = clamp(ny, 0, 1 - finalH);
      r.w = finalW;
      r.h = finalH;
    };

    if (drag.mode === "move") {
      r.x = clamp(r.x + dx, 0, 1 - r.w);
      r.y = clamp(r.y + dy, 0, 1 - r.h);
      setRect(r);
      return;
    }
    if (drag.mode === "se") applySize(r.w + dx, "se");
    else if (drag.mode === "sw") applySize(r.w - dx, "sw");
    else if (drag.mode === "ne") applySize(r.w + dx, "ne");
    else if (drag.mode === "nw") applySize(r.w - dx, "nw");
    setRect(r);
  }
  function onPointerUp() { dragRef.current = null; }

  return (
    <div className="relative mx-auto w-fit max-w-full touch-none">
      <img ref={imgRef} src={image.url} alt={image.name} className="block max-h-[45vh] max-w-full select-none rounded-lg" draggable={false} />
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
            style={{ left: corner.includes("w") ? "0%" : "100%", top: corner.includes("n") ? "0%" : "100%", touchAction: "none" }}
            onPointerDown={(e) => { e.stopPropagation(); onPointerDown(corner, e); }}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            aria-label={corner}
          />
        ))}
      </div>
    </div>
  );
}

export function CredentialTool({ lang }: Props) {
  const { front, setFront, back, setBack } = useWorkspace();
  const [frontRect, setFrontRect] = useState<Rect>({ x: 0.1, y: 0.2, w: 0.8, h: 0.5 });
  const [backRect, setBackRect] = useState<Rect>({ x: 0.1, y: 0.2, w: 0.8, h: 0.5 });
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("credencial");
  const [layout, setLayout] = useState<"vertical" | "horizontal">("vertical");
  const [isExporting, setIsExporting] = useState(false);
  const [detectingSide, setDetectingSide] = useState<"front" | "back" | null>(null);
  const { add: addToClipboard } = useClipboard();
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const t = {
    es: {
      title: "Credencial frente y reverso",
      front: "Sube la foto del frente",
      back: "Sube la foto del reverso",
      hint: "Ajusta el recuadro sobre el área de la credencial en cada foto. Luego se colocarán ambas en una sola hoja lista para imprimir.",
      layout: "Acomodo en hoja",
      vertical: "Arriba / abajo",
      horizontal: "Lado a lado",
      privacy: "Privacidad: tus imágenes se procesan en tu dispositivo y no se suben a ningún servidor.",
      empty: "Sube frente y reverso para ver la vista previa.",
      autoDetect: "Auto-detectar",
      detecting: "Detectando...",
      toClipboard: "Enviar al portapapeles",
      importTo: "Importar desde el portapapeles a:",
      frontShort: "Frente",
      backShort: "Reverso",
      clipboardUse: "Usar",
      detectError: "No se pudo detectar la credencial automáticamente.",
    },
    en: {
      title: "ID front and back",
      front: "Upload front photo",
      back: "Upload back photo",
      hint: "Adjust the box over the ID area in each photo. Both sides will be placed on one print-ready sheet.",
      layout: "Sheet layout",
      vertical: "Top / bottom",
      horizontal: "Side by side",
      privacy: "Privacy: your images are processed on your device and are not uploaded to any server.",
      empty: "Upload front and back to see the preview.",
      autoDetect: "Auto-detect",
      detecting: "Detecting...",
      toClipboard: "Send to clipboard",
      importTo: "Import from clipboard to:",
      frontShort: "Front",
      backShort: "Back",
      clipboardUse: "Use",
      detectError: "Could not auto-detect the ID card.",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;
  const frontImg = front[0] ?? null;
  const backImg = back[0] ?? null;

  // initialize rect when image loads
  useEffect(() => { setFrontRect({ x: 0.1, y: 0.2, w: 0.8, h: 0.5 }); }, [frontImg?.url]);
  useEffect(() => { setBackRect({ x: 0.1, y: 0.2, w: 0.8, h: 0.5 }); }, [backImg?.url]);

  async function autoDetect(side: "front" | "back") {
    const source = side === "front" ? frontImg : backImg;
    if (!source) return;
    setDetectingSide(side);
    try {
      const detected = await detectRegion(source.url, { targetRatio: ID_RATIO });
      if (side === "front") setFrontRect(detected);
      else setBackRect(detected);
    } catch {
      window.alert(t.detectError);
    } finally {
      setDetectingSide(null);
    }
  }

  async function sendToClipboard(side: "front" | "back") {
    const source = side === "front" ? frontImg : backImg;
    const rect = side === "front" ? frontRect : backRect;
    if (!source) return;
    const { dataUrl, width, height } = await extractCrop(source.url, rect);
    addToClipboard({
      name: `credencial-${side}.png`,
      dataUrl,
      width,
      height,
      source: "credential",
    });
  }

  async function useClipboardImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    if (!frontImg) {
      setFront([loaded]);
    } else {
      setBack([loaded]);
    }
  }


  async function drawId(ctx: CanvasRenderingContext2D, imgData: LoadedImage, rect: Rect, x: number, y: number, cardW: number, cardH: number) {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = imgData.url; });
    const sx = rect.x * img.naturalWidth;
    const sy = rect.y * img.naturalHeight;
    const sw = rect.w * img.naturalWidth;
    const sh = rect.h * img.naturalHeight;
    // Dibujar recorte al tamaño real de credencial (sin escalar a caja grande).
    ctx.drawImage(img, sx, sy, sw, sh, x, y, cardW, cardH);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = Math.max(1, cardW * 0.01);
    ctx.strokeRect(x, y, cardW, cardH);
  }

  useEffect(() => {
    const canvas = previewRef.current; if (!canvas) return;
    const width = Math.round(mmToPx(widthMm, 96));
    const height = Math.round(mmToPx(heightMm, 96));
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    (async () => {
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, width, height);
      const margin = mmToPx(10, 96);
      const gap = mmToPx(6, 96);
      // Tamaño real de credencial del INE
      const cardW = mmToPx(INE_CARD_WIDTH_MM, 96);
      const cardH = mmToPx(INE_CARD_HEIGHT_MM, 96);
      const items: Array<{ img: LoadedImage; rect: Rect }> = [];
      if (frontImg) items.push({ img: frontImg, rect: frontRect });
      if (backImg) items.push({ img: backImg, rect: backRect });
      for (let i = 0; i < items.length; i++) {
        let x = margin;
        let y = margin;
        if (layout === "vertical") {
          // Arriba/abajo: primera arriba a la izquierda, segunda al centro izquierda.
          x = margin;
          y = i === 0 ? margin : (height - cardH) / 2;
        } else {
          const totalW = items.length * cardW + (items.length - 1) * gap;
          x = (width - totalW) / 2 + i * (cardW + gap);
          y = margin;
        }
        await drawId(ctx, items[i].img, items[i].rect, x, y, cardW, cardH);
      }
    })();
  }, [frontImg, backImg, frontRect, backRect, widthMm, heightMm, layout]);

  async function handleExport() {
    if (!frontImg || !backImg) return;
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, dpi));
      canvas.height = Math.round(mmToPx(heightMm, dpi));
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("No canvas");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const margin = mmToPx(10, dpi);
      const gap = mmToPx(6, dpi);
      const cardW = mmToPx(INE_CARD_WIDTH_MM, dpi);
      const cardH = mmToPx(INE_CARD_HEIGHT_MM, dpi);
      const items = [{ img: frontImg, rect: frontRect }, { img: backImg, rect: backRect }];
      for (let i = 0; i < items.length; i++) {
        let x = margin;
        let y = margin;
        if (layout === "vertical") {
          // Arriba/abajo: primera arriba a la izquierda, segunda al centro izquierda.
          x = margin;
          y = i === 0 ? margin : (canvas.height - cardH) / 2;
        } else {
          const totalW = items.length * cardW + (items.length - 1) * gap;
          x = (canvas.width - totalW) / 2 + i * (cardW + gap);
          y = margin;
        }
        await drawId(ctx, items[i].img, items[i].rect, x, y, cardW, cardH);
      }
      await exportCanvas(canvas, format, filename || "credencial", widthMm, heightMm);
    } finally { setIsExporting(false); }
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <p className="text-sm text-slate-600">{t.hint}</p>

        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <ImageUploader images={front} onChange={setFront} label={t.front} />
            {frontImg ? (
              <div className="min-w-0 space-y-2">
                <div className="min-w-0 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3"><CropBox image={frontImg} rect={frontRect} setRect={setFrontRect} /></div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void autoDetect("front")} disabled={detectingSide === "front"} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800 disabled:opacity-50">
                    {detectingSide === "front" ? t.detecting : t.autoDetect}
                  </button>
                  <button type="button" onClick={() => void sendToClipboard("front")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">
                    {t.toClipboard}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <div className="min-w-0 space-y-3">
            <ImageUploader images={back} onChange={setBack} label={t.back} />
            {backImg ? (
              <div className="min-w-0 space-y-2">
                <div className="min-w-0 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3"><CropBox image={backImg} rect={backRect} setRect={setBackRect} /></div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void autoDetect("back")} disabled={detectingSide === "back"} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800 disabled:opacity-50">
                    {detectingSide === "back" ? t.detecting : t.autoDetect}
                  </button>
                  <button type="button" onClick={() => void sendToClipboard("back")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">
                    {t.toClipboard}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>


        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-sm font-medium text-slate-800">{t.layout}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {([["vertical", t.vertical], ["horizontal", t.horizontal]] as const).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setLayout(v)} className={`rounded-lg border px-3 py-2 text-sm ${layout === v ? "border-violet-600 bg-violet-50 text-violet-800" : "border-slate-300 text-slate-600"}`}>{label}</button>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500">{t.privacy}</p>
        </div>

        <SheetStage
          lang={lang}
          widthMm={widthMm}
          heightMm={heightMm}
          empty={frontImg || backImg ? undefined : t.empty}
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
