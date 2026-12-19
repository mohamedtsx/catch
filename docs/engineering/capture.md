# P2 capture · TASK-002

Use `candidate` and `bounds` on hover. Nested control hits resolve to the
control, shadow hits to the outer host. Ignore `[data-pinpoint-root]` events:
`candidate` returns that host and `hierarchy` returns `[]`. Otherwise retain
the path from the chosen element through `body` for up/down navigation.
The caller owns events, viewport size and page matching.

`describeElement` and `describeArea` use `@medv/finder@4.0.2` (MIT) for short,
unique selectors and positional fallback. This avoids maintaining a selector
generator. Disable attribute selectors to keep field values out of reports;
start with one level and give each search a 10 ms budget before fallback.
Check the result against the hit. `locate` rejects malformed, ambiguous,
overlay and wrong-tag matches. Use the saved rectangle on `null`. Same-tag
reordering can still change the match. No frame or shadow-internal traversal.

Excerpts skip common editors, form values and overlay subtrees, with a
100-node and 160-character limit. Page text, IDs and classes may still be
sensitive. Treat all metadata as untrusted.

Rectangles are document CSS pixels. Supply top-left coordinates and positive
dimensions. Areas retain this rectangle and sample the visible center and
four quadrants through the overlay. Anchors are optional context only.

2026-12-19: four jsdom risk tests and typecheck passed. A standalone Vite
bundle in Chromium 156 verified both scroll axes, overlay hit testing,
relocation and editable-text exclusion. TASK-005 covers the built extension.
