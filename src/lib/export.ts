import { mmToPoints } from "./units";

export type ExportFormat = "pdf" | "png" | "jpg";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function canvasToBlob(canvas: HTMLCanvasElement, format: "png" | "jpg"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No se pudo exportar el lienzo."))),
      format === "png" ? "image/png" : "image/jpeg",
      0.92,
    );
  });
}

export async function canvasToPdfBlob(
  canvas: HTMLCanvasElement,
  widthMm: number,
  heightMm: number,
): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([mmToPoints(widthMm), mmToPoints(heightMm)]);
  const pngBytes = await pdf.embedPng(canvas.toDataURL("image/png"));
  page.drawImage(pngBytes, {
    x: 0,
    y: 0,
    width: mmToPoints(widthMm),
    height: mmToPoints(heightMm),
  });
  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export async function exportCanvas(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  filename: string,
  widthMm: number,
  heightMm: number,
) {
  if (format === "pdf") {
    downloadBlob(await canvasToPdfBlob(canvas, widthMm, heightMm), `${filename}.pdf`);
    return;
  }
  downloadBlob(await canvasToBlob(canvas, format), `${filename}.${format}`);
}
