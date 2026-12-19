# Pinpoint 1.1.0 · state-aware annotation

## Finding

On 1.0.0, a disposable Chromium page showed a hover menu in Browse. Pressing
V and moving one pixel hid it. In a second fixture, opening the editor blurred
the trigger and removed its option. The option count fell to zero; saving still
left a numbered pin at its old coordinates. Both failures reproduced before
implementation. These observations support capturing before focus changes.
They do not measure how often users experience the problem or which shortcuts
they prefer.

## Local verification

Tested source `2dc81f2`, Linux, Node 24.22.0, Playwright 1.64.0 and Chromium
156.0.8078.4. Used disposable profiles, synthetic sites and real Chrome action
and visible-tab capture APIs. No extra extension permissions or dependencies.

- `pnpm check`, `pnpm test` (19 tests) and `pnpm package` passed. `pnpm audit`
  reported no known vulnerabilities. Unit checks include stale senders, a tab
  switch during capture, permission denial, quota recovery, JPEG validation,
  report exclusions and hidden or changed targets.
- Extracted `release/pinpoint-1.1.0.zip` and ran
  `PINPOINT_BUILD=<extracted-directory> pnpm test:e2e --repeat-each=3`.
  All three scenarios passed three times (9/9).
  1. Existing activation, live annotation, cross-page review, resolution and
     open-only Markdown download.
  2. Nested Account → Settings → Log out hover menu. Verified a blue pixel
     under the annotation after hover loss and DOM removal. Quick capture kept
     an opted-in preview and steps. Freeze allowed keyboard selection and
     cancellation, then pointer selection and area notes on the same frame.
     After resume and reload, Review explained hidden targets, showed the crop
     and exported textual context without images. Removing the only retained
     crop left no previews. The pin returned when the item reappeared, then
     disappeared on a same-tag text change.
  3. At 390px width, Quick capture from a focused text input preserved its
     suggestion visually while blur removed the live suggestion. Escape
     restored focus and the live suggestion. Inspected the editor, crop,
     Browse controls and desktop Review screenshots.
- Additional local smoke check on `dist/`: restricted-tab indication and
  simulated Web Speech with fake media passed.
- ZIP: 120,686 bytes, 11 entries. CRC, SHA-256 and comparison against each
  built file passed. SHA-256:
  `a98b37303cd5c59a1ce899a32035dd54685fe1fff9f748cc2f53b3bea34e0213`.

## Limits and follow-up

The screenshot preserves pixels while the site continues running. Navigation
ends the frame. DOM and pixel capture can differ during fast changes. Large
documents, overlapping elements and identical replacements can be ambiguous;
use Area and record steps. [Matching limits](../engineering/capture.md).
Test shortcut discovery and privacy comprehension with users. Real screen
readers, OS shortcuts, Chrome version coverage, live speech and publication
remain [manual gates](../operations/release.md).
