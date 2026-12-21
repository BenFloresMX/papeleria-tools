import { useMemo, useState } from "react";
import { ClipboardPanel } from "./components/ClipboardPanel";
import { ClipboardProvider } from "./context/ClipboardContext";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { dataUrlToLoadedImage, type ClipboardItem } from "./lib/clipboard";
import { useWorkspace } from "./context/workspace";
import { CredentialTool } from "./features/credential/CredentialTool";
import { JoinTool } from "./features/join/JoinTool";
import { ResizeTool } from "./features/resize/ResizeTool";
import { SplitTool } from "./features/split/SplitTool";
import { TouchEditTool } from "./features/touch/TouchEditTool";

type Lang = "es" | "en";
type ToolId = "join" | "split" | "resize" | "credential" | "touch";

const toolMeta: Record<ToolId, { es: string; en: string; status: "ready" | "soon" }> = {
  join: { es: "Unir imágenes", en: "Join images", status: "ready" },
  split: { es: "Recortar / separar", en: "Crop / split", status: "ready" },
  resize: { es: "Ajustar tamaño", en: "Resize on sheet", status: "ready" },
  credential: { es: "Credencial", en: "ID card", status: "ready" },
  touch: { es: "Edición táctil", en: "Touch edit", status: "ready" },
};

const copy = {
  es: {
    language: "Idioma",
    badge: "Privado: se procesa en tu dispositivo",
    title: "Herramientas de impresión",
    subtitle: "Elige una herramienta para preparar tu archivo para imprimir.",
    soon: "Próximamente",
    useAsImage: "Usar en imágenes",
    useAsFront: "Usar como frente",
    useAsBack: "Usar como reverso",
  },
  en: {
    language: "Language",
    badge: "Private: processed on your device",
    title: "Print tools",
    subtitle: "Choose a tool to prepare your file for printing.",
    soon: "Coming soon",
    useAsImage: "Use in images",
    useAsFront: "Use as front",
    useAsBack: "Use as back",
  },
} as const;

function AppShell() {
  const [lang, setLang] = useState<Lang>("es");
  const [activeTool, setActiveTool] = useState<ToolId>("join");
  const { setImages, setFront, setBack } = useWorkspace();
  const t = copy[lang];

  const tools = useMemo(
    () => (Object.keys(toolMeta) as ToolId[]).map((id) => ({ id, ...toolMeta[id] })),
    [],
  );

  async function useClipboardAsImage(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setImages((prev) => [...prev, loaded]);
  }
  async function useClipboardAsFront(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setFront([loaded]);
  }
  async function useClipboardAsBack(item: ClipboardItem) {
    const loaded = await dataUrlToLoadedImage(item);
    setBack([loaded]);
  }

  return (
    <div className="min-h-screen bg-violet-50/40 text-slate-900">
      <header className="border-b border-violet-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2 sm:px-6 sm:py-3">
          <button type="button" onClick={() => setActiveTool("join")} className="flex min-w-0 items-center gap-2 text-left">
            <img src="/favicon.svg" alt="Papelería Tools" className="h-8 w-8 shrink-0 rounded-lg sm:h-10 sm:w-10 sm:rounded-xl" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-slate-900">Papelería Tools</p>
              <p className="hidden text-xs text-slate-500 sm:block">{t.badge}</p>
            </div>
          </button>

          <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600 sm:text-sm">
            <span className="hidden sm:inline">{t.language}</span>
            <select
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 sm:px-3 sm:py-2 sm:text-sm"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
            >
              <option value="es">ES</option>
              <option value="en">EN</option>
            </select>
          </label>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        <div className="mb-4 sm:mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{t.title}</h1>
          <p className="mt-1 text-sm text-slate-600 sm:mt-2 sm:text-base">{t.subtitle}</p>
        </div>

        <div className="mb-4 flex flex-wrap gap-2 sm:mb-6">
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors active:scale-[0.98] sm:px-4 sm:py-2 ${
                activeTool === tool.id
                  ? "border-violet-600 bg-violet-600 text-white shadow-sm"
                  : "border-violet-200 bg-white text-slate-700 hover:border-violet-400 hover:bg-violet-50 active:bg-violet-100"
              }`}
            >
              {lang === "es" ? tool.es : tool.en}
              {tool.status === "soon" ? <span className="ml-2 text-xs opacity-75">({t.soon})</span> : null}
            </button>
          ))}
        </div>

        {activeTool === "join" ? (
          <JoinTool lang={lang} />
        ) : activeTool === "split" ? (
          <SplitTool lang={lang} />
        ) : activeTool === "resize" ? (
          <ResizeTool lang={lang} />
        ) : activeTool === "credential" ? (
          <CredentialTool lang={lang} />
        ) : activeTool === "touch" ? (
          <TouchEditTool lang={lang} />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
            <p className="text-lg font-medium text-slate-900">{t.soon}</p>
          </div>
        )}

        <div className="mt-8 border-t border-violet-100 pt-6">
          {activeTool === "credential" ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">{lang === "es" ? "Portapapeles: importa a imágenes o al frente/reverso de la credencial." : "Clipboard: import to images or to credential front/back."}</p>
              <div className="grid gap-3 md:grid-cols-3">
                <ClipboardPanel lang={lang} onUse={useClipboardAsImage} useLabel={t.useAsImage} defaultOpen />
                <ClipboardPanel lang={lang} onUse={useClipboardAsFront} useLabel={t.useAsFront} defaultOpen />
                <ClipboardPanel lang={lang} onUse={useClipboardAsBack} useLabel={t.useAsBack} defaultOpen />
              </div>
            </div>
          ) : (
            <ClipboardPanel lang={lang} onUse={useClipboardAsImage} useLabel={t.useAsImage} defaultOpen />
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ClipboardProvider>
      <WorkspaceProvider>
        <AppShell />
      </WorkspaceProvider>
    </ClipboardProvider>
  );
}
