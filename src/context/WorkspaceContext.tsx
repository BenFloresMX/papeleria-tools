import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { LoadedImage } from "../lib/files";
import { WorkspaceContext } from "./workspace";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [images, setImagesState] = useState<LoadedImage[]>([]);
  const [front, setFrontState] = useState<LoadedImage[]>([]);
  const [back, setBackState] = useState<LoadedImage[]>([]);

  const setImages = useCallback(
    (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => {
      setImagesState((prev) => (typeof next === "function" ? next(prev) : next));
    },
    [],
  );
  const setFront = useCallback(
    (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => {
      setFrontState((prev) => (typeof next === "function" ? next(prev) : next));
    },
    [],
  );
  const setBack = useCallback(
    (next: LoadedImage[] | ((prev: LoadedImage[]) => LoadedImage[])) => {
      setBackState((prev) => (typeof next === "function" ? next(prev) : next));
    },
    [],
  );

  const value = useMemo(
    () => ({ images, setImages, front, setFront, back, setBack }),
    [images, setImages, front, setFront, back, setBack],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
