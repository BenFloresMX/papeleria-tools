import { createContext, useContext } from "react";
import type { ClipboardItem, ClipboardSource } from "../lib/clipboard";

export type AddInput = {
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  source: ClipboardSource;
};

export type ClipboardContextValue = {
  items: ClipboardItem[];
  add: (input: AddInput) => void;
  remove: (id: string) => void;
  clear: () => void;
};

export const ClipboardContext = createContext<ClipboardContextValue | null>(null);

export function useClipboard() {
  const ctx = useContext(ClipboardContext);
  if (!ctx) {
    throw new Error("useClipboard debe usarse dentro de ClipboardProvider");
  }
  return ctx;
}
