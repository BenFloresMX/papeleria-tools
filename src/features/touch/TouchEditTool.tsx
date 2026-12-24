import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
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

type Props = { lang: "es" | "en" };

type SheetItem = {
  id: string;
  src: string;
  name: string;
  natW: number;
  natH: number;
  // normalized to sheet [0..1]
  x: number;
  y: number;
  w: number;
  h: number;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = src;
  });
}

export function TouchEditTool({ lang }: Props) {
  const { images, setImages } = useWorkspace();
  const { add: addToClipboard } = useClipboard();
  const [paperSize, setPaperSize] = useState<PaperSizeId>("letter");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [dpi, setDpi] = useState(300);
  const [filename, setFilename] = useState("edicion-tactil");
  const [items, setItems] = useState<SheetItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<
    | { mode: "move"; id: string; startX: number; startY: number; start: SheetItem }
    | { mode: "resize"; id: string; corner: "nw" | "ne" | "sw" | "se"; startX: number; startY: number; start: SheetItem }
    | null
  >(null);

  const t = {
    es: {
      title: "Edición táctil",
      hint: "Sube imágenes, agrégalas a la hoja, arrástralas y cambia su tamaño con el control. También puedes organizarlas en automático.",
      upload: "Sube imágenes",
      tray: "Imágenes disponibles",
      addToSheet: "Agregar a hoja",
      auto: "Auto acomodar",
      clearSheet: "Limpiar hoja",
      removeSelected: "Quitar seleccionada",
      bringFront: "Traer al frente",
      emptySheet: "Agrega imágenes a la hoja para empezar.",
      print: "Imprimir",
      selected: "Seleccionada",
      none: "Ninguna",
      tip: "Tip: arrastra una imagen sobre la hoja. Usa el círculo para cambiar su tamaño.",
    },
    en: {
      title: "Touch edit",
      hint: "Upload images, add them to the sheet, drag them, and resize with the handle. You can also auto-arrange them.",
      upload: "Upload images",
      tray: "Available images",
      addToSheet: "Add to sheet",
      auto: "Auto arrange",
      clearSheet: "Clear sheet",
      removeSelected: "Remove selected",
      bringFront: "Bring to front",
      emptySheet: "Add images to the sheet to get started.",
      print: "Print",
      selected: "Selected",
      none: "None",
      tip: "Tip: drag an image on the sheet. Use the circle to resize it.",
    },
  }[lang];

  const paper = getPaperSize(paperSize);
  const widthMm = orientation === "portrait" ? paper.widthMm : paper.heightMm;
  const heightMm = orientation === "portrait" ? paper.heightMm : paper.widthMm;

  function addImageToSheet(src: string, name: string, natW: number, natH: number) {
    const sheetRatio = widthMm / heightMm;
    const imgRatio = natW / natH;
    // default size: ~35% of sheet width
    let w = 0.35;
    let h = (w * sheetRatio) / imgRatio;
    if (h > 0.4) {
      h = 0.4;
      w = (h * imgRatio) / sheetRatio;
    }
    const item: SheetItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      src,
      name,
      natW,
      natH,
      x: clamp(0.08 + items.length * 0.03, 0.02, 0.95 - w),
      y: clamp(0.08 + items.length * 0.03, 0.02, 0.95 - h),
      w,
      h,
    };
    setItems((prev) => [...prev, item]);
    setSelectedId(item.id);
  }

  function autoArrange() {
    setItems((prev) => {
      if (prev.length === 0) return prev;
      const count = prev.length;
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      const margin = 0.04;
      const gap = 0.02;
      const cellW = (1 - margin * 2 - gap * (cols - 1)) / cols;
      const cellH = (1 - margin * 2 - gap * (rows - 1)) / rows;
      return prev.map((item, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cellX = margin + col * (cellW + gap);
        const cellY = margin + row * (cellH + gap);
        const sheetRatio = widthMm / heightMm;
        const imgRatio = item.natW / item.natH;
        // fit in cell
        let w = cellW;
        let h = (w * sheetRatio) / imgRatio;
        if (h > cellH) {
          h = cellH;
          w = (h * imgRatio) / sheetRatio;
        }
        return {
          ...item,
          w,
          h,
          x: cellX + (cellW - w) / 2,
          y: cellY + (cellH - h) / 2,
        };
      });
    });
  }

  function removeSelected() {
    if (!selectedId) return;
    setItems((prev) => prev.filter((it) => it.id !== selectedId));
    setSelectedId(null);
  }

  function bringFront() {
    if (!selectedId) return;
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.id === selectedId);
      if (idx < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.push(item);
      return next;
    });
  }

  const render = useCallback(
    async (ctx: CanvasRenderingContext2D, width: number, height: number, forExport: boolean) => {
      // Mantener los tiradores de un tamaño cómodo en pantalla aunque la hoja se escale en móvil.
      const rect = previewRef.current?.getBoundingClientRect();
      const uiScale = !forExport && rect && rect.width > 0 ? width / rect.width : 1;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      for (const item of items) {
        const img = await loadImg(item.src);
        const x = item.x * width;
        const y = item.y * height;
        const w = item.w * width;
        const h = item.h * height;
        ctx.drawImage(img, x, y, w, h);
        if (!forExport && item.id === selectedId) {
          ctx.save();
          ctx.strokeStyle = "#7c3aed";
          ctx.lineWidth = 2 * uiScale;
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#7c3aed";
          const corners = [
            [x, y],
            [x + w, y],
            [x, y + h],
            [x + w, y + h],
          ];
          for (const [cx, cy] of corners) {
            ctx.beginPath();
            ctx.arc(cx, cy, 8 * uiScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    },
    [items, selectedId],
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

  function pointToNorm(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = previewRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }

  function hitTest(nx: number, ny: number): SheetItem | null {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (nx >= it.x && nx <= it.x + it.w && ny >= it.y && ny <= it.y + it.h) return it;
    }
    return null;
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    const p = pointToNorm(e);
    // resize handle check (4 corners)
    if (selectedId) {
      const sel = items.find((it) => it.id === selectedId);
      if (sel) {
        const corners: Array<{ corner: "nw" | "ne" | "sw" | "se"; x: number; y: number }> = [
          { corner: "nw", x: sel.x, y: sel.y },
          { corner: "ne", x: sel.x + sel.w, y: sel.y },
          { corner: "sw", x: sel.x, y: sel.y + sel.h },
          { corner: "se", x: sel.x + sel.w, y: sel.y + sel.h },
        ];
        const r = e.currentTarget.getBoundingClientRect();
        for (const c of corners) {
          const distPx = Math.hypot((p.x - c.x) * r.width, (p.y - c.y) * r.height);
          if (distPx < 18) {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { mode: "resize", id: sel.id, corner: c.corner, startX: p.x, startY: p.y, start: { ...sel } };
            return;
          }
        }
      }
    }
    const hit = hitTest(p.x, p.y);
    if (hit) {
      setSelectedId(hit.id);
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { mode: "move", id: hit.id, startX: p.x, startY: p.y, start: { ...hit } };
    } else {
      setSelectedId(null);
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const p = pointToNorm(e);
    const dx = p.x - drag.startX;
    const dy = p.y - drag.startY;
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== drag.id) return it;
        if (drag.mode === "move") {
          return { ...it, x: clamp(drag.start.x + dx, -0.2, 1 - 0.05), y: clamp(drag.start.y + dy, -0.2, 1 - 0.05) };
        }
        // resize keeping aspect ratio from any corner
        const sheetRatio = widthMm / heightMm;
        const imgRatio = it.natW / it.natH;
        const corner = drag.corner;
        const dw = corner === "se" || corner === "ne" ? dx : -dx;
        let nw = clamp(drag.start.w + dw, 0.05, 1.2);
        let nh = (nw * sheetRatio) / imgRatio;
        if (nh < 0.05) {
          nh = 0.05;
          nw = (nh * imgRatio) / sheetRatio;
        }
        let nx = drag.start.x;
        let ny = drag.start.y;
        if (corner === "sw" || corner === "nw") nx = drag.start.x + drag.start.w - nw;
        if (corner === "ne" || corner === "nw") ny = drag.start.y + drag.start.h - nh;
        return { ...it, x: nx, y: ny, w: nw, h: nh };
      }),
    );
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  async function handleExport() {
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(mmToPx(widthMm, dpi));
      canvas.height = Math.round(mmToPx(heightMm, dpi));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No canvas");
      await render(ctx, canvas.width, canvas.height, true);
      await exportCanvas(canvas, format, filename || "edicion-tactil", widthMm, heightMm);
    } finally {
      setIsExporting(false);
    }
  }

  async function handlePrint() {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(mmToPx(widthMm, dpi));
    canvas.height = Math.round(mmToPx(heightMm, dpi));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    await render(ctx, canvas.width, canvas.height, true);
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${filename || "Imprimir"}</title>
      <style>@page{margin:0;size:${widthMm}mm ${heightMm}mm;}html,body{margin:0;padding:0;background:#fff;}img{width:100%;height:auto;display:block;}</style>
      </head><body><img id="p" src="${dataUrl}" />
      <script>const img=document.getElementById('p'); img.onload=()=>{setTimeout(()=>{window.focus();window.print();}, 200);};</script>
      </body></html>`);
    win.document.close();
  }

  function sendToClipboard() {
    const canvas = previewRef.current;
    if (!canvas) return;
    addToClipboard({
      name: `${filename || "edicion-tactil"}.png`,
      dataUrl: canvas.toDataURL("image/png"),
      width: canvas.width,
      height: canvas.height,
      source: "upload",
    });
  }

  async function useClipboardImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setImages((prev) => [...prev, loaded]);
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-5">
        <h2 className="text-2xl font-semibold text-slate-900">{t.title}</h2>
        <p className="text-sm text-slate-600">{t.hint}</p>

        <ImageUploader images={images} onChange={setImages} multiple label={t.upload} />

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-sm font-medium text-slate-800">{t.tray} ({images.length})</p>
          {images.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">{lang === "es" ? "Sube imágenes para usarlas en la hoja." : "Upload images to use them on the sheet."}</p>
          ) : (
            <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:grid-cols-4">
              {images.map((img, i) => (
                <div key={`${img.name}-${i}`} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <img src={img.url} alt={img.name} className="h-20 w-full min-w-0 max-w-full rounded bg-white object-contain" />
                  <button
                    type="button"
                    onClick={() => addImageToSheet(img.url, img.name, img.width, img.height)}
                    className="mt-2 w-full rounded bg-violet-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-violet-700 active:bg-violet-800"
                  >
                    {t.addToSheet}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={autoArrange} disabled={items.length === 0} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800 disabled:opacity-50">{t.auto}</button>
          <button type="button" onClick={bringFront} disabled={!selectedId} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50">{t.bringFront}</button>
          <button type="button" onClick={removeSelected} disabled={!selectedId} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 disabled:opacity-50">{t.removeSelected}</button>
          <button type="button" onClick={() => { setItems([]); setSelectedId(null); }} disabled={items.length === 0} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 disabled:opacity-50">{t.clearSheet}</button>
          <button type="button" onClick={sendToClipboard} disabled={items.length === 0} className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800 disabled:opacity-50">{lang === "es" ? "Enviar al portapapeles" : "Send to clipboard"}</button>
        </div>

        <p className="text-xs text-slate-500">{t.tip} {t.selected}: {selectedId ? "✓" : t.none}.</p>

        <SheetStage
          lang={lang}
          widthMm={widthMm}
          heightMm={heightMm}
          empty={items.length === 0 ? t.emptySheet : undefined}
          onRotate={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
        >
          <canvas
            ref={previewRef}
            className="block touch-none cursor-crosshair"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
          />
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
        <button
          type="button"
          onClick={() => void handlePrint()}
          disabled={items.length === 0}
          className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50"
        >
          🖨 {t.print}
        </button>
        <p className="text-xs text-slate-500">
          {lang === "es"
            ? "Imprimir abre el diálogo de impresión del navegador/sistema con la hoja lista (sin descargar)."
            : "Print opens the browser/system print dialog with the ready sheet (no download needed)."}
        </p>
        <ClipboardPanel
          lang={lang}
          onUse={useClipboardImage}
          useLabel={lang === "es" ? "Agregar al trabajo" : "Add to work"}
        />
      </div>
    </div>
  );
}
