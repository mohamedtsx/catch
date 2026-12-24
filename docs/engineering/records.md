# Records (P3–4, P8–9)

One `chrome.storage.local` entry per HTTP(S) origin; files share `file://`.
The worker serializes validated writes from top-level tabs. Adds and edits must
match the page; status and deletion work across paths. Each write advances the
site revision. Clear checks the observed revision and retains the counters so
stale tabs cannot target new notes. Keep the original revision while editing.

Chrome can retain the document's initial `sender.url` after History API
navigation. `senderTab` verifies the extension, top-level frame, tab ID and
matching site, then uses `sender.tab.url` as the current page. A missing tab
URL or a different file path fails validation. Adds and edits must match the
tab's canonical path; changing routes mid-draft leaves the draft available
for retry on the original path.

## Navigation and draft recovery · TASK-023

Reproduced on `e1e08a8`: activate on `/coupons`, use Browse to open a dialog
via `pushState` to `/coupons/42`, select it and press Enter. Chrome retained
`/coupons` in `sender.url`. The old worker rejected the current path and said
“The page changed. Reopen Catch on the original page and try again.” It also
used that message for sender failures, mismatched drafts, attempts to move
saved notes and uncaught `TypeError`s. `13dade4` fixed the initial URL check.
If that exact wording persists, save or copy text first, check which unpacked
folder Chrome loaded, reload the extension and refresh the test tab.

| Case | Expected result |
| --- | --- |
| Child, sibling, Back or Forward before picking | Follow the current path. Reset the old hover or drag. Show only matching pins. |
| Only query or fragment changes | Same page for notes, including hash routers. Strip credentials, query and fragment. Case and trailing slash still distinguish paths. |
| Path changes with an open draft or during target selection | Return to the editor. Show the original path, hide live outlines and block Save, Enter and hierarchy changes. Keep text and steps in memory. |
| Original history entry still exists in this document | **Return to page** traverses to that entry on request. Saving is available again on its path. No automatic write. |
| Entry replaced or removed | Omit the return button. **Copy draft** copies only the comment and steps. Manually returning within the document also resumes editing. |
| New live draft on another path | **Pick a target here** requires fresh selection. Replace the URL, target and viewport together. Escape keeps the original draft. |
| Saved edit, Quick capture or Freeze | No cross-path transfer. Pause frozen picking while away. A URL change during screenshot acquisition still cancels capture. |
| Full document load, reload or closing Catch | Ends the overlay and unsaved draft. Activate again to work with saved notes. |

Worker checks apply independently of the editor:

- **Couldn’t verify this tab**: wrong extension, non-top frame, missing or
  invalid tab ID or URL, unsupported scheme, mismatched origins (including
  scheme, subdomain or port), wrong requested site or mismatched local files.
- **Couldn’t confirm the draft’s page**: add/edit path disagrees with the
  verified tab at message time, including a navigation racing submission.
- **This note belongs to another page**: edit matches the tab but would move
  an existing note. Status, deletion and clear remain site-wide and revision
  checked. Invalid input, conflicts, storage and transport failures have separate messages.

### Research and decision

[Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)
allows continued same-origin access. Chrome distinguishes the
[message sender](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender)
from the [tab’s committed URL](https://developer.chrome.com/docs/extensions/reference/api/tabs#type-Tab).
Observe [committed entry changes](https://developer.mozilla.org/en-US/docs/Web/API/Navigation/currententrychange_event)
even behind a frozen view. Keep only the entry key alongside the canonical URL
in the editing session. Recheck the key, `sameDocument` and path before traversal:
`replaceState` can reuse the key. A blind Back or URL load could lose the draft.

[GOV.UK error message research](https://design-system.service.gov.uk/components/error-message/)
and [W3C error suggestions](https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion)
support keeping entered text and offering a specific correction. Show recovery
next to the draft before a failed save. To evaluate with users, ask them to
finish a note after a route change and check which page received it. Record
completion without retyping, mistaken destinations and unnecessary restarts
during the session. No telemetry or user satisfaction measurement is included.

## Storage and exports

Reject oversized values without truncation: 10,000 UTF-16 units per trimmed
comment, 4,096 per target string, 16 anchors, 16,384 per canonical URL. Preserve
the draft on error. On quota errors retry without a preview or export the text
and delete unneeded notes.

Live notes and captured notes share a 1,000 UTF-16 unit limit for steps to
reproduce. Quick and freeze captures store these optional steps in `moment`
with an ISO timestamp and an optional local crop. The worker and
reader check the JPEG data URL length (160,000 characters including prefix),
canonical base64 and JPEG markers. The overlay crops the frame; the browser decodes
the image. Review uses `available(note)` on the current page and a native
Preview disclosure. To remove the crop, edit with the same capture metadata
and omit `moment.preview`; the revision-checked edit replaces the whole moment.

Markdown groups open notes by page and viewport width. JSON includes resolved
notes. Both omit previews and strip credentials, queries and fragments from page URLs.
Treat URLs, targets and reproduction steps as untrusted data. Markdown labels
and quotes them; JSON keeps them in separate fields. Review paths, comments
and captured text for sensitive information before sharing.

## Verification

TASK-023 · 2026-12-23: The same synthetic dialog save failed with the reported
message on `e1e08a8` and passed on `13dade4`. On `fix/navigation-drafts`,
`pnpm check`, 32 unit tests and `pnpm package` passed. Verified the SHA-256
checksum and ran all 13 Chromium scenarios against the extracted ZIP. Covered
navigation before activation and before selection, Back/Forward, query and
fragment changes, replaced history, disabled save, draft copy, return, explicit
sibling retargeting at 320 CSS px, frozen navigation and exported paths.
Synthetic tests only; stable Chrome, assistive technology and user testing remain open.

TASK-022 · 2026-12-19: Reproduced a rejected dialog note after `pushState`
in Chromium. Verified saving, editing, blocking a different route, retrying
on return and exporting the original canonical detail path. Synthetic checks
also covered navigation before activation, `replaceState` and direct loads.
`pnpm check`, 29 unit tests, 10 Chromium scenarios and package checksum passed.
