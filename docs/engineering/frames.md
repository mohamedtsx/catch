# Quick capture and Freeze · P7–9

`capture/frame.tsx` listens in Select, Area and Browse while Catch is active,
outside panels, drafts and existing captures. Require a trusted command. In
Select and Area the pointer hits the selection plane; resolve the site at
those coordinates on command. For Freeze, disable Catch pointer handling
only during the synchronous hit tests. Hide the whole overlay, including
outlines, for two animation frames before requesting pixels. Start frozen
selection in Select. Reject changes to URL, scroll or viewport during capture.
`capture/worker.ts` uses the [same sender checks as records](records.md)
and the current tab URL, including after in-app navigation.
`captureVisibleTab` takes a window ID. Check the active tab and URL on both
sides of the call and discard the image on any activation in that window.
Missing permission, tab switches and Chrome rate limits leave the live mode usable.

The in-memory PNG is painted in the original CSS viewport on a modal canvas.
The page can continue to run. DOM inspection and Chrome's screenshot are
separate operations; a fast transition can change pixels between them. The
outline and crop show what will be saved. Use Area for a questionable match.
Fresh notes in Freeze share a timestamp. Only pins from that frame are shown
until Resume. Saving or canceling Quick capture exits the frame immediately.

The editor maps document coordinates to the bitmap, including scale and scroll,
adds 64px horizontal and 56px vertical context on each side (extending to
nearby edges within 24px to avoid clipping narrow labels), marks the
target and bounds the JPEG to 560 × 320. Keeping this exact crop is opt-in per
note; changing the target resets consent. [Records](records.md) owns validation,
storage and omission from reports. The data can include sensitive pixels. No
analytics, automatic redaction, uploads, debugger permission or background capture.

## Verification

TASK-022 · 2026-12-19: Chromium exercised Freeze and Quick Capture after
`replaceState` in Select. Unit tests reject mismatched sites, local file
paths, active tab IDs and URLs, and a switch away and back during capture.

TASK-016 · 2026-12-19: Chromium showed both Browse shortcuts on one line at
320, 360, 381, 390 and 1160 CSS px. The Freeze icon measures 12px inside a
30px-high button. Freeze and Resume worked at 320px. Screenshot details
remain in Feedback options and the privacy notice.

Use `pnpm test` for sender isolation, capture, storage and export checks. Build
before `pnpm test:e2e`. Use synthetic pages for saved screenshots. Check native
focus return, hidden/replaced controls, hover loss, menu removal and multiple
notes on one frame. For manual tests exercise OS shortcut conflicts, keyboard
layouts, zoom, speech windows, browser top-layer UI and screen reader behavior.
