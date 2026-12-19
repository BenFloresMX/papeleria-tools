# Papelería Tools

Privacy-first web tools for preparing photos and documents for printing at a stationery shop (papelería).

Built for real day-to-day use and as a portfolio project. Live at **https://papeleria-tools.vercel.app**.

## Problem

Customers often need quick edits before printing (joining photos on one sheet, cropping an ID, resizing an image, or setting a physical size) but do not need or want to pay for a full editing service. Everything happens in their own browser.

## MVP Tools

- **Join images on one sheet**: place 2+ photos on a single print-ready page with grid layouts, margins, spacing, reordering, and removal.
- **Crop / split images**: extract areas from a scan/photo, save multiple crops, preview them, and export each on a full sheet or as its own image. Includes auto-detection of the main subject.
- **Resize on sheet**: two sizing modes — **Metric sizing** (width/height in cm or inches) and **Free sizing** (slider/percentage). Keeps alignment when resizing, supports dragging on the sheet, and exports at real physical size.
- **ID front and back**: crop both sides of an ID with auto-detection (constrained to the ID card ratio) and place them on one printable sheet.
- **Shared clipboard**: a clipboard available across all tools. Send crops/resized results to it, then reuse them in other tools (for example, crop → resize → join on one sheet).

## Key Principles

- **Privacy first**: images are processed locally in the browser and are never uploaded to a server.
- **Mobile friendly**: designed for phones used by customers.
- **Bilingual UI**: Spanish and English.
- **Print-oriented**: outputs as PDF, PNG, or JPG.

## Tech Stack

- Vite + React + TypeScript
- Tailwind CSS
- Canvas API for local image processing
- `pdf-lib` for print-accurate PDF export
- Vercel for deployment

## Local Development

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev` - start development server
- `npm run build` - type-check and build for production
- `npm run preview` - preview production build
- `npm run lint` - run OXC lint
- `npm run format` - format with Prettier

## Project Status

- Phase 0–5: foundation, shared shell, join, crop/split, resize with metric/free modes.
- Phase 6: credential front/back tool with manual crop.
- Phase 7: shared cross-tool clipboard and local auto-detection (credential first, then crop/split).
- Final design/mockup polish pending.

## License

MIT. See [LICENSE](./LICENSE).
