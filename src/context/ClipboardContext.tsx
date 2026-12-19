import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { ClipboardItem } from "../lib/clipboard";
import { ClipboardContext, type AddInput } from "./clipboard";

export function ClipboardProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ClipboardItem[]>([]);

  const add = useCallback((input: AddInput) => {
    setItems((prev) => [
      ...prev,
      {
        ...input,
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        createdAt: Date.now(),
      },
    ]);
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, add, remove, clear }),
    [items, add, remove, clear],
  );

  return (
    <ClipboardContext.Provider value={value}>
      {children}
    </ClipboardContext.Provider>
  );
}
