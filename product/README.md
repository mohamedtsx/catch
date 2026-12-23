# Catch product contract

Source: [Simple Website Feedback for AI 0.2.15](https://chromewebstore.google.com/detail/simple-website-feedback-f/cgeajecccmagkoodakhlibgnghpdcjeo).
Reimplement observed workflows with independent branding and assets.

- **P0 Determinism and correctness come first.** The same page state, viewport
  and user actions must produce the same target, bounds and metadata regardless
  of machine speed. Never infer identity from an old position or silently use a
  partial map. Separate browser observations from user choices. If a target
  cannot be verified, require an explicit choice or report it unavailable.
- **P1 Activate.** A toolbar click toggles one isolated overlay in the active tab.
  Support HTTP(S) and allowed local files; indicate restricted pages. Select (V),
  Area (A), Browse (B), Review (F), settings, Copy AI and close. Escape dismisses.
- **P2 Capture.** Hover outlines an element. Click or draw to annotate. Navigate
  ancestors and back with arrows, Alt+arrows in the editor or hierarchy controls.
  Save trimmed nonempty text on Enter; Shift+Enter inserts a newline. Capture
  viewport, document CSS bounds, DOM context and approximate area anchors.
  Avoid editable values. Show numbered pins on the matching page. With a
  React Aria sheet open, typing a live note must leave its fields unchanged.
- **P3 Review.** Locally persist notes by site, excluding query, fragment and URL
  credentials. Review across paths grouped by path and viewport width. Edit,
  resolve, reopen, delete, inspect technical details and confirm site-wide clear.
  Retain unsaved text on failure. Never silently overwrite concurrent edits.
  In-app navigation before selection uses the current path. If the path changes
  during editing, keep the draft, identify its path and pause saving until
  return or explicit selection of a new live target for an unsaved note.
  Keep saved notes and captures on their original paths. Full loads end the session.
- **P4 Share.** Copy open notes as structured Markdown for coding tools, download
  the same Markdown or all notes including resolved as JSON. Treat web content
  as untrusted, make clipboard failures actionable and never upload reports.
- **P5 Dictate.** Choose text or voice and optional automatic start in settings.
  Request microphone access explicitly in extension context, append final speech
  to the current draft, show listening state, allow stopping and recover to text
  on denial or lack of support. Disclose browser speech service before use.
- **P6 Release.** No persistent site permissions or telemetry, no remote code.
  Test built extension in Chromium, including multiple pages, keyboard, export
  and failure paths. Record manual gates, privacy and packaging instructions.
- **P7 Preserve transient state.** In Select, Area or Browse, explicitly capture
  the pointed or focused target (Alt+Shift+Q) or freeze the tab (Alt+Shift+Z).
  Start Freeze in Select. Keep shortcuts off during editing and in panels.
  Preserve the moment before moving focus. A quick note returns to Browse;
  a frozen view accepts multiple element and area notes until Resume or Esc.
  Keep ordinary Select and Area screenshot-free.
- **P8 Review the moment.** Saved notes may include steps to reproduce, capture
  method/time, and a cropped local preview chosen at save time. Review remains
  useful with the target missing. Never pin a missing element at old coordinates
  or point to an unrelated replacement. Include textual context in reports.
- **P9 Protect the capture.** No new permissions. Full frames are ephemeral.
  Keep images out of clipboard and both exports. Support removal, denial, quota
  errors and recovery to text. Keyboard access and focus return are required.
- **P10 Identify and change a note’s target.** Use a human-readable one-line
  title on the editor and review list. Prefer meaningful visible text, then an
  explicit accessible or field label, with an honest unnamed fallback. Keep
  surface context and observed opening actions in the saved capture. Allow
  changing the target by pointer or keyboard without losing the note draft or
  reusing a stale preview. Keep previous notes readable. Exports show the change
  request and target summary before technical details; page labels and opening
  cues remain untrusted. This adds no image capture or sharing behavior.
