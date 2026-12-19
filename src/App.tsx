import { useMemo, useState } from "react";
import { ClipboardPanel } from "./components/ClipboardPanel";
import { ClipboardProvider } from "./context/ClipboardContext";
import { useClipboard } from "./context/clipboard";
import { CredentialTool } from "./features/credential/CredentialTool";
import { JoinTool } from "./features/join/JoinTool";
import { ResizeTool } from "./features/resize/ResizeTool";
import { SplitTool } from "./features/split/SplitTool";

type Lang = "es" | "en";
type ToolId = "join" | "split" | "resize" | "credential";

const toolMeta: Record<ToolId, { es: string; en: string; status: "ready" | "soon" }> = {
  join: { es: "Unir imágenes", en: "Join images", status: "ready" },
  split: { es: "Recortar / separar", en: "Crop / split", status: "ready" },
  resize: { es: "Ajustar tamaño", en: "Resize on sheet", status: "ready" },
  credential: { es: "Credencial", en: "ID card", status: "ready" },
};

const copy = {
  es: {
    language: "Idioma",
    badge: "Privado: se procesa en tu dispositivo",
    title: "Herramientas de impresión",
    subtitle: "Elige una herramienta para preparar tu archivo para imprimir.",
    soon: "Próximamente",
    back: "Inicio",
    clipboard: "Portapapeles",
    close: "Cerrar",
  },
  en: {
    language: "Language",
    badge: "Private: processed on your device",
    title: "Print tools",
    subtitle: "Choose a tool to prepare your file for printing.",
    soon: "Coming soon",
    back: "Home",
    clipboard: "Clipboard",
    close: "Close",
  },
} as const;

function AppShell() {
  const [lang, setLang] = useState<Lang>("es");
  const [activeTool, setActiveTool] = useState<ToolId>("join");
  const [clipboardOpen, setClipboardOpen] = useState(false);
  const { items } = useClipboard();
  const t = copy[lang];

  const tools = useMemo(
    () => (Object.keys(toolMeta) as ToolId[]).map((id) => ({ id, ...toolMeta[id] })),
    [],
  );

  return (
    <div className="min-h-screen bg-violet-50/40 text-slate-900">
      <header className="relative border-b border-violet-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <button type="button" onClick={() => setActiveTool("join")} className="flex items-center gap-3 text-left">
            <img src="/favicon.svg" alt="Papelería Tools" className="h-11 w-11 rounded-xl" />
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900">Papelería Tools</p>
              <p className="text-xs text-slate-500">{t.badge}</p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setClipboardOpen((v) => !v)}
              className="rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm text-slate-700 hover:border-violet-400"
              title={t.clipboard}
            >
              📋 {t.clipboard} <span className="text-violet-700">({items.length})</span>
            </button>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              <span>{t.language}</span>
              <select
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>
        </div>

        {clipboardOpen ? (
          <div className="absolute right-4 top-full z-50 w-[min(22rem,calc(100vw-2rem))] sm:right-6">
            <div className="rounded-2xl border border-violet-200 bg-white p-2 shadow-xl">
              <ClipboardPanel lang={lang} defaultOpen />
              <button
                type="button"
                onClick={() => setClipboardOpen(false)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700"
              >
                {t.close}
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{t.title}</h1>
          <p className="mt-2 text-slate-600">{t.subtitle}</p>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => setActiveTool(tool.id)}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                activeTool === tool.id
                  ? "border-violet-600 bg-violet-600 text-white shadow-sm"
                  : "border-violet-200 bg-white text-slate-700 hover:border-violet-400 hover:bg-violet-50"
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
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
            <p className="text-lg font-medium text-slate-900">{t.soon}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ClipboardProvider>
      <AppShell />
    </ClipboardProvider>
  );
}
