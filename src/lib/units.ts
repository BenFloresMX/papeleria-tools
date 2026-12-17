export const MM_PER_INCH = 25.4;

export function mmToPx(mm: number, dpi: number): number {
  return (mm / MM_PER_INCH) * dpi;
}

export function cmToPx(cm: number, dpi: number): number {
  return mmToPx(cm * 10, dpi);
}

export function mmToPoints(mm: number): number {
  return (mm / MM_PER_INCH) * 72;
}
