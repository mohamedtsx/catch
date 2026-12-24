# 02 · State-aware annotation

Base `a4f0355`. Product [P7–9](../../../../product/README.md) supersedes the
earlier screenshot deferral **only for explicit Browse commands**. In a Chromium
fixture the 1.0.0 plane ended hover and editor focus removed a menu item, leaving
a pin over empty space. The same fixture should retain the visual state through
composition and explain it in Review after reload. Browser evidence validates
mechanics, not user preference. Try shortcuts and contextual Browse actions
instead of adding a permanent mode button. Test on synthetic pages only.

- `feat/frozen-targets` owns `src/capture/frozen.ts`, tests and supporting
  changes in `src/capture/index.ts`. Synchronously `snapshot(): FrozenTargets`
  before focus moves. Export `type FrozenTargets = {at(x:number,y:number): Target[];
  area(rect:Rect):Target}`. `at` uses viewport coordinates, returns a captured
  target trail starting at the hit (empty if unreliable). Rects in targets and
  `area` input are document CSS pixels. Do not retarget to future DOM. Export
  `visibleTarget(target:Target):Element|null` from `capture/index.ts` for
  live placement, checking identity, hidden state and removal. Reuse Finder.
- `feat/moment-review` owns `src/records` and `docs/engineering/records.md`.
  Extend `draft` with optional `moment: {method:"quick"|"freeze"; capturedAt:string;
  steps?:string; preview?:string}`. ISO timestamp; 1,000 UTF-16 units for steps;
  JPEG data URL ≤ 160,000 characters, local only. Derive types via `model.ts`.
  Review gets a required `available:(note:Note)=>boolean` from lead. Explain
  hidden or captured-only targets, surface steps and an expandable local
  preview, allow removal. Preserve older notes and exclude pixels from exports.
- Lead owns all other paths: worker capture, session and privacy controls, frozen
  rendering, mode transitions, pin placement, editor, integration and verification.
  Review developer handoffs before integration. Keep tests focused and opt-in.
