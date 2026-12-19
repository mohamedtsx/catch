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
overlay and wrong-tag matches. No frame or shadow-internal traversal.

Excerpts skip common editors, form values and overlay subtrees, with a
100-node and 160-character limit. Page text, IDs and classes may still be
sensitive. Treat all metadata as untrusted.

Rectangles are document CSS pixels. Supply top-left coordinates and positive
dimensions. Areas retain this rectangle and sample the visible center and
four quadrants through the overlay. Anchors are optional context only.

2026-12-19: four jsdom risk tests and typecheck passed. A standalone Vite
bundle in Chromium 156 verified both scroll axes, overlay hit testing,
relocation and editable-text exclusion. TASK-005 covers the built extension.

## Live editor focus · TASK-013

React Aria sees the closed shadow host when focus enters Catch. Mark the host
with `data-react-aria-top-layer` before attaching it so a sheet's focus scope
accepts the editor. This leaves the site's focus handling in place and takes
no screenshot. Other focus-trap implementations may use different rules.

2026-12-19: the Chromium regression reproduced note text entering a page input
before the fix. An isolated HeroUI 3.2.8 Drawer with synthetic fields also
reproduced the failure. After the fix, activating Catch before or after opening
the Drawer allowed typing, saving, reopening and canceling without changing
the field or closing the sheet. The authenticated portal was not exercised.

## P7–8 frozen targets · TASK-008

Call `snapshot()` before moving focus. `at(x, y)` takes viewport coordinates;
`area(rect)` samples the captured trails using the original scroll offset.
Only plain target data is needed after capture. Release the snapshot on resume.

The walk checks up to 6,000 elements and 384 visible centers, stopping after
roughly 40 ms once eight probes have run. A single browser call can take longer.
Skip trails deeper than 32. Finder searches start only in the first 10 ms for
up to 32 targets, then verified IDs still work. Centers and rectangular bounds
approximate partial overlap and clipping. Large or deeply scrolled pages may
have incomplete coverage; area notes work even without selectors.

Before the walk, prioritize the hovered element for capture and keyboard
traversal. Pointer hits still prefer its children. Use `visibleTarget` for live
pins and suppress the pin on `null`. It checks visibility, size, center hit
inside the viewport, label, context and excerpt after `locate`. Changed text can
suppress a valid pin; replacements identical in all saved fields are
indistinguishable across reloads.

2026-12-19: six capture tests, focused lint and typecheck passed. Standalone
Chromium 156 with synthetic content verified nested controls through the overlay,
scroll, removal, stable area anchors, opacity and same-tag text changes.
