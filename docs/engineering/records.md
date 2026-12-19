# Records (P3–4)

One `chrome.storage.local` entry per HTTP(S) origin; files share `file://`.
The worker serializes validated writes from top-level tabs. Adds and edits must
match the page; status and deletion work across paths. Each write advances the
site revision. Clear checks the observed revision and retains the counters so
stale tabs cannot target new notes. Keep the original revision while editing.

Reject oversized values without truncation: 10,000 UTF-16 units per trimmed
comment, 4,096 per target string, 16 anchors, 16,384 per canonical URL. Preserve
the draft on error. Quota recovery: export JSON and delete unneeded notes.

Markdown groups open notes by page and viewport width. JSON includes resolved
notes. Both omit credentials, queries and fragments from page URLs. Review paths,
comments and captured text for sensitive information before sharing.
