# Pinpoint product contract

Source: [Simple Website Feedback for AI 0.2.15](https://chromewebstore.google.com/detail/simple-website-feedback-f/cgeajecccmagkoodakhlibgnghpdcjeo).
Reimplement observed workflows with independent branding and assets.

- **P1 Activate.** A toolbar click toggles one isolated overlay in the active tab.
  Support HTTP(S) and allowed local files; indicate restricted pages. Select (V),
  Area (A), Browse (B), Review (F), settings, Copy AI and close. Escape dismisses.
- **P2 Capture.** Hover outlines an element. Click or draw to annotate. Navigate
  ancestors and back with arrows, Alt+arrows in the editor or hierarchy controls.
  Save trimmed nonempty text on Enter; Shift+Enter inserts a newline. Capture
  viewport, document CSS bounds, DOM context and approximate area anchors.
  Avoid editable values. Show numbered pins on the matching page.
- **P3 Review.** Locally persist notes by site, excluding query, fragment and URL
  credentials. Review across paths grouped by path and viewport width. Edit,
  resolve, reopen, delete, inspect technical details and confirm site-wide clear.
  Retain unsaved text on failure. Never silently overwrite concurrent edits.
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
