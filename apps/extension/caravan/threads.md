# Decisions

- Owner direction: Gamila first, minimal code, prefer existing packages, opt-in
  verification. Defer extra interaction engines, screenshot capture and backend.
- Coordinator: use TanStack Hotkeys for shortcuts, Floating UI for anchoring,
  Tailwind utilities with local Shadow DOM CSS, React for composition, native
  dialog/select for keyboard and focus. Avoid a global CSS reset in other sites.
  Vite produces three standalone MV3 entries. No persistent host access.
- Keep a thin browser-specific transport where the sender tab must authorize
  data access. Only the worker commits mutations. User-triggered voice can use
  a separate Chrome window; no continuous meter or custom audio processing.
- Full reloads require a new action click. That is the tradeoff for `activeTab`.
  An existing note is protected from accidental erasure: empty edits fail,
  Escape cancels, explicit Delete confirms.
- Evaluated [Store](https://tanstack.com/store/latest/docs/overview) and
  [Redact](https://tanstack.com/redact/latest/docs/overview). React state and
  Chrome change events cover this single overlay. A different rendering runtime
  would need new compatibility checks. Keep Gamila's React runtime.
- P7–9 supersede the original screenshot deferral for explicit commands in
  Browse, extended to Select and Area in TASK-014. Use Chrome's visible-tab
  capture with the existing `activeTab` grant.
  Reconstructing the page with a DOM-to-image library introduces differences
  for embedded resources, canvas and current styles. A screenshot plus a
  bounded hit map preserves visual evidence after the page changes.
- No automated interaction replay, inferred trigger or permanent Freeze mode.
  A guessed interaction could trigger an unintended site action. Keep user
  instructions in reproduction steps and show unavailable targets in Review.
  [Capture and privacy boundaries](../../../docs/engineering/frames.md).
