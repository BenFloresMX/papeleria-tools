# Architecture (Phase 0)

## Goal
Keep image/document editing local to the browser for privacy, low cost, and simple deployment.

## Planned structure
- `src/app/` - app shell/navigation
- `src/components/` - shared UI components
- `src/features/` - one module per tool
- `src/lib/` - canvas, PDF, units, file utilities
- `docs/` - user and technical documentation

## Key decisions
- Client-side processing by default (no image uploads).
- Bilingual UI (Spanish/English).
- Print-oriented exports (PDF/image) with real sheet sizes.
- Manual ID crop first; optional auto-detection later.
