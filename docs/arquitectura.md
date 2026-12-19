# Architecture

## Goal
Keep image/document editing local to the browser for privacy, low cost, and simple deployment.

## Structure
- `src/App.tsx` - app shell, language switch, tool navigation, header clipboard.
- `src/components/` - shared UI components (uploader, export panel, sheet preview, clipboard panel).
- `src/context/ClipboardContext.tsx` - shared in-memory clipboard across all tools.
- `src/features/` - one module per tool (`join`, `split`, `resize`, `credential`).
- `src/lib/` - canvas, PDF, units, file, geometry, clipboard and detection utilities.
- `docs/` - user and technical documentation.

## Key decisions
- Client-side processing by default (no image uploads).
- Bilingual UI (Spanish/English).
- Print-oriented exports (PDF/image) with real sheet sizes.
- Resize has two mutually exclusive modes (metric with cm/in inputs, free with slider) and preserves preview size/position and alignment when switching or resizing.
- Phase 6 added manual front/back ID cropping with a fixed ID aspect ratio and sheet layouts.
- Phase 7 added a shared clipboard: items are stored as PNG data URLs in a React context so they survive tool switches. Tools can send crops/results to it and import them as working images.
- Phase 7 auto-detection is a local background-subtraction heuristic in `src/lib/detect.ts` (no server, no ML model). Credential constrains the detected box to the ID ratio; crop/split use the plain subject box. Detection is always adjustable manually afterward.

## Auto-detection notes
- The image is downscaled to 480 px max, the background color is estimated from the border, and a foreground mask is built by color distance.
- Row/column foreground density gives a bounding box; Credential then expands it to the ID ratio (85.6 / 53.98) around the same center.
- Works best on a uniformly contrasting background (e.g. an ID card on a plain surface). Manual crop remains available.
