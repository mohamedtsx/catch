# Records (P3–4, P8–9)

One `chrome.storage.local` entry per HTTP(S) origin; files share `file://`.
The worker serializes validated writes from top-level tabs. Adds and edits must
match the page; status and deletion work across paths. Each write advances the
site revision. Clear checks the observed revision and retains the counters so
stale tabs cannot target new notes. Keep the original revision while editing.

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
