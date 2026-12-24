import type { ReactNode } from "react";
import { mmToPx } from "../lib/units";

type Props = {
  lang: "es" | "en";
  widthMm: number;
  heightMm: number;
  onRotate?: () => void;
  showRulers?: boolean;
  empty?: string;
  children: ReactNode;
};

function TopRuler({ widthMm }: { widthMm: number }) {
  return (
    <div className="relative h-[22px] w-full border-b border-violet-500/30 bg-[#171426]">
      {Array.from({ length: Math.floor(widthMm / 5) + 1 }, (_, i) => i * 5).map((mm) => {
        const major = mm % 10 === 0;
        return (
          <div key={mm} className="pointer-events-none absolute bottom-0" style={{ left: `${(mm / widthMm) * 100}%` }}>
            <div className={`w-px bg-violet-400/70 ${major ? "h-2.5" : "h-1.5"}`} />
            {mm % 20 === 0 ? (
              <span className="absolute bottom-3 left-0.5 text-[9px] leading-none text-violet-300/80">{mm / 10}</span>
            ) : null}
          </div>
        );
      })}
      <span className="pointer-events-none absolute right-1 top-0.5 text-[9px] leading-none text-violet-300/60">cm</span>
    </div>
  );
}

function LeftRuler({ heightMm }: { heightMm: number }) {
  return (
    <div className="relative w-[26px] border-r border-violet-500/30 bg-[#171426]">
      {Array.from({ length: Math.floor(heightMm / 5) + 1 }, (_, i) => i * 5).map((mm) => {
        const major = mm % 10 === 0;
        return (
          <div key={mm} className="pointer-events-none absolute right-0" style={{ top: `${(mm / heightMm) * 100}%` }}>
            <div className={`h-px bg-violet-400/70 ${major ? "w-2.5" : "w-1.5"}`} />
            {mm % 20 === 0 ? (
              <span className="absolute right-3.5 -top-1 text-[9px] leading-none text-violet-300/80">{mm / 10}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function SheetStage({ lang, widthMm, heightMm, onRotate, showRulers = false, empty, children }: Props) {
  const landscape = widthMm > heightMm;
  // Escalar la hoja al ancho disponible (sin desbordamiento horizontal en móvil),
  // sin ampliarla por encima de su tamaño natural a 96 DPI en pantallas grandes.
  const maxWidthPx = Math.round(mmToPx(widthMm, 96)) + (showRulers ? 26 : 0);
  const sheet = (
    <div className="min-w-0 border-2 border-violet-400/80 bg-white shadow-[0_12px_36px_rgba(0,0,0,0.45)] [&>canvas]:block [&>canvas]:h-auto [&>canvas]:w-full">
      {children}
    </div>
  );

  return (
    <div className="min-w-0 rounded-2xl border-2 border-violet-500/40 bg-[#12101c] p-3 shadow-inner sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 text-xs font-medium text-violet-200/80">
          {lang === "es" ? "Hoja" : "Sheet"}: {Math.round(widthMm)} × {Math.round(heightMm)} mm ·{" "}
          {landscape ? (lang === "es" ? "Horizontal" : "Landscape") : (lang === "es" ? "Vertical" : "Portrait")}
        </span>
        {onRotate ? (
          <button
            type="button"
            onClick={onRotate}
            className="rounded-lg border border-violet-500/50 bg-violet-600/20 px-2.5 py-1 text-xs font-medium text-violet-100 hover:bg-violet-600/40 active:scale-[0.97] active:bg-violet-600/60"
            title={lang === "es" ? "Rotar hoja (vertical/horizontal)" : "Rotate sheet (portrait/landscape)"}
          >
            ↻ {lang === "es" ? "Rotar hoja" : "Rotate sheet"}
          </button>
        ) : null}
      </div>

      {empty ? (
        <div className="flex min-h-64 items-center justify-center rounded-xl bg-[#171426] text-center text-sm text-slate-400">
          {empty}
        </div>
      ) : (
        <div className="mx-auto w-full" style={{ maxWidth: maxWidthPx }}>
          {showRulers ? (
            <div className="grid w-full" style={{ gridTemplateColumns: "26px minmax(0, 1fr)", gridTemplateRows: "22px auto" }}>
              <div className="border-b border-r border-violet-500/30 bg-[#171426]" />
              <TopRuler widthMm={widthMm} />
              <LeftRuler heightMm={heightMm} />
              {sheet}
            </div>
          ) : (
            sheet
          )}
        </div>
      )}
    </div>
  );
}
