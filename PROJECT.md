# Pinpoint — project map

Pinpoint is an independent, local Chrome extension for reporting website changes
to developers and coding assistants. [Requirements](product/README.md) own behavior;
[engineering](docs/README.md) owns boundaries; [TASKS](TASKS.md) owns progress.
Use Node 24, pnpm, React 19, strict TypeScript, Vite, Valibot, Vitest and Playwright.
No server, account or external AI API is required. The user chooses where to paste.

`apps/extension/src/` contains the isolated page UI, service worker, shared model
and domain slices. `tests/` exercises the built extension. Only `dist/` ships.

Start at [Caravan](apps/extension/caravan/progress.md) for team ownership.
The overlay composes capture, review and dictation. Valibot owns the persisted
schema and TypeScript derives the shared model. Tailwind 4 utilities and local
styles live inside the closed shadow root. TanStack Hotkeys, Floating UI and
Finder own shortcut matching, popover positioning and selector generation.
Build and release procedures live in the [README](README.md).
