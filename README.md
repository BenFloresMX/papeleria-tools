# Papelería Tools

Simple, privacy-first web tools for preparing photos and documents for printing at a stationery shop (papelería).

Built for real day-to-day use and as a portfolio project.

## Problem

Customers often need quick edits before printing (joining photos on one sheet, cropping an ID, resizing an image, or setting a physical size in centimeters) but do not need or want to pay for a full editing service.

## MVP Tools

- **Join images on one sheet**: place 2+ photos on a single print-ready page.
- **Crop / split images**: extract areas from a scan/photo into separate outputs.
- **Resize on sheet**: scale an image with a slider/percentage and print preview.
- **Specific size in cm**: set a real physical size while keeping aspect ratio.
- **ID front and back**: crop and place both sides of an ID on one printable sheet.

## Key Principles

- **Privacy first**: images are processed locally in the browser.
- **Mobile friendly**: designed for phones used by customers.
- **Bilingual UI**: Spanish and English.
- **Print-oriented**: outputs as PDF or image.

## Tech Stack

- Vite + React + TypeScript
- Tailwind CSS
- Canvas API / browser image processing
- `pdf-lib` (planned) for print-accurate PDF export
- Vercel (recommended deployment)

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

Phase 0 in progress: project foundation, documentation, and initial deployment setup.

## License

MIT. See [LICENSE](./LICENSE).
