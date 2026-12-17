import { useMemo, useState } from "react";

type Lang = "es" | "en";

const copy = {
  es: {
    badge: "Herramientas para papelería",
    title: "Prepara fotos y documentos para imprimir",
    subtitle:
      "Herramientas rápidas, gratuitas y privadas. Tus imágenes se procesan en tu dispositivo y no se suben a ningún servidor.",
    language: "Idioma",
    comingSoon: "Próximamente",
    privacyTitle: "Privacidad primero",
    privacyBody:
      "Ideal para documentos como credenciales: el procesamiento ocurre en tu navegador.",
    footer: "Hecho para uso real en papelería y como proyecto de portafolio.",
    tools: [
      {
        name: "Unir imágenes en una hoja",
        description: "Coloca 2 o más fotos en una sola hoja lista para imprimir.",
      },
      {
        name: "Recortar o separar imágenes",
        description: "Extrae partes de una imagen o escaneo en archivos separados.",
      },
      {
        name: "Ajustar tamaño en hoja",
        description: "Haz una imagen más grande o más chica con vista previa de impresión.",
      },
      {
        name: "Tamaño específico en cm",
        description: "Define el tamaño físico exacto manteniendo la proporción.",
      },
      {
        name: "Credencial frente y reverso",
        description: "Recorta y coloca ambas caras de una credencial en una sola hoja.",
      },
    ],
  },
  en: {
    badge: "Stationery tools",
    title: "Prepare photos and documents for printing",
    subtitle:
      "Fast, free, and private tools. Your images are processed on your device and are never uploaded to a server.",
    language: "Language",
    comingSoon: "Coming soon",
    privacyTitle: "Privacy first",
    privacyBody:
      "Ideal for documents like IDs: processing happens locally in your browser.",
    footer: "Built for real stationery use and as a portfolio project.",
    tools: [
      {
        name: "Join images on one sheet",
        description: "Place 2 or more photos on a single print-ready sheet.",
      },
      {
        name: "Crop or split images",
        description: "Extract parts of an image or scan into separate files.",
      },
      {
        name: "Resize on sheet",
        description: "Make an image larger or smaller with a print preview.",
      },
      {
        name: "Specific size in cm",
        description: "Set an exact physical size while keeping proportions.",
      },
      {
        name: "ID front and back",
        description: "Crop and place both sides of an ID on one sheet.",
      },
    ],
  },
} as const;

function App() {
  const [lang, setLang] = useState<Lang>("es");
  const t = useMemo(() => copy[lang], [lang]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-sm font-bold text-white">
              PT
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">Papelería Tools</p>
              <p className="text-xs text-slate-500">Print-ready image tools</p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <span>{t.language}</span>
            <select
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              aria-label={t.language}
            >
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <section className="max-w-3xl">
          <p className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700 ring-1 ring-teal-200">
            {t.badge}
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            {t.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-600">{t.subtitle}</p>
        </section>

        <section className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {t.tools.map((tool) => (
            <article
              key={tool.name}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="h-10 w-10 rounded-xl bg-slate-100" aria-hidden="true" />
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                  {t.comingSoon}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-slate-900">{tool.name}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{tool.description}</p>
            </article>
          ))}
        </section>

        <section className="mt-10 rounded-2xl border border-teal-200 bg-teal-50 p-6">
          <h2 className="text-lg font-semibold text-teal-950">{t.privacyTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-teal-900">{t.privacyBody}</p>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 text-sm text-slate-500 sm:px-6">
          {t.footer}
        </div>
      </footer>
    </div>
  );
}

export default App;
