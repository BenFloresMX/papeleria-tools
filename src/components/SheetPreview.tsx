import { useEffect, useRef } from "react";
import { mmToPx } from "../lib/units";

type Props = {
  widthMm: number;
  heightMm: number;
  dpi: number;
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
};

export function SheetPreview({ widthMm, heightMm, dpi, draw }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const displayDpi = 96;
    const width = Math.round(mmToPx(widthMm, displayDpi));
    const height = Math.round(mmToPx(heightMm, displayDpi));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
    draw(ctx, width, height);
  }, [widthMm, heightMm, dpi, draw]);

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-4">
      <div className="mx-auto w-fit bg-white shadow-md">
        <canvas ref={canvasRef} className="block max-w-full" />
      </div>
    </div>
  );
}
