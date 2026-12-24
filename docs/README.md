# Engineering contracts

Adapted from Gamila `0d2db50e`: map → affected requirement → slice contract →
implementation → risk-based checks → dated evidence. No runtime dependency on Gamila.
Each slice exports behavior from `apps/extension/src/<slice>/index.ts` and
owns its UI and focused tests. `overlay` composes their public entry points.
`model.ts` derives shared types from the Valibot schema; feature internals
stay private. [Caravan handoff](../apps/extension/caravan/progress.md).

P7–9: [state-aware slice and interfaces](../apps/extension/caravan/slices/02-state-aware.md),
[frame lifecycle](engineering/frames.md), [target matching](engineering/capture.md)
and [records](engineering/records.md).
P10: [human-readable target details and retargeting](engineering/feedback-targets.md).

- **capture** (P2): `candidate(element: Element): Element`, `hierarchy(element: Element): Element[]`
  (starts at element), `describeElement(element: Element): Target`, `describeArea(rect: Rect): Target`,
  `locate(target: Target): Element | null`, `bounds(element: Element): Rect`.
  All rectangles document-relative. Ignore host `[data-pinpoint-root]`.
- **records** (P3–4): `siteFor(href: string): string`, `pageFor(href: string): string`
  (absolute URL), `watchNotes(listener: (notes: Note[]) => void, error: (message: string) => void): () => void`
  (current site initial + live), `mutate(change: Change): Promise<void>` (current
  site, reject Error with user message), `markdown(notes: Note[]): string`,
  `json(notes: Note[]): string`. Worker entry `records/worker.ts` exports
  `registerRecords(): void`. Serialize mutations in worker, validate incoming data
  including sender tab and note revision. File pages share one site. No automatic injection.
- **voice** (P5): `startVoice(callbacks: {onText(text: string): void; onStatus(message: string): void; onEnd(): void}): () => void`
  returns stop. `voice/worker.ts` exports `registerVoice(): void`. Use dedicated
  extension-origin window and scoped messaging. UI entry `voice/window.ts` bundled
  as `voice.js` loaded by `voice.html` (agent owns `apps/extension/public/voice.html`
  and optional `voice.css` there). No extra manifest permissions. Lead owns settings.
- **lead**: toolbar, editor, review, settings, alerts and interaction lifecycle,
  clipboard/download, manifest + build + CI. `background.ts` registers the records,
  voice and frame handlers.
  Shadow DOM, React and local bundled styles. Permissions: activeTab, scripting, storage.
