import { createContext, useContext } from "react";
import type { LoadedImage } from "../lib/files";

export type WorkspaceContextValue = {
  images: LoadedImage[];
  setImages: (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => void;
  front: LoadedImage[];
  setFront: (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => void;
  back: LoadedImage[];
  setBack: (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => void;
};

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace debe usarse dentro de WorkspaceProvider");
  return ctx;
}
