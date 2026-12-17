export type PaperSizeId = "letter" | "a4" | "legal";

export type PaperSize = {
  id: PaperSizeId;
  label: string;
  widthMm: number;
  heightMm: number;
};

export const PAPER_SIZES: PaperSize[] = [
  { id: "letter", label: "Carta (Letter)", widthMm: 215.9, heightMm: 279.4 },
  { id: "a4", label: "A4", widthMm: 210, heightMm: 297 },
  { id: "legal", label: "Oficio (Legal)", widthMm: 216, heightMm: 356 },
];

export function getPaperSize(id: PaperSizeId): PaperSize {
  return PAPER_SIZES.find((s) => s.id === id) ?? PAPER_SIZES[0];
}
