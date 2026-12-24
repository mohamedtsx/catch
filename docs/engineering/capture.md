# P2 capture · TASK-002

Use `candidate` and `bounds` on hover. Nested control hits resolve to the
control, shadow hits to the outer host. Ignore `[data-pinpoint-root]` events:
`candidate` returns that host and `hierarchy` returns `[]`. Otherwise retain
the path from the chosen element through `body` for up/down navigation.
The caller owns events, viewport size and page matching.

`describeElement` and `describeArea` use `@medv/finder@4.0.2` (MIT) for short,
unique selectors and positional fallback. This avoids maintaining a selector
generator. Disable attribute selectors to keep field values out of reports;
start with one level and check at most 64 paths before fallback. Disable
time-based fallback and recursive path shortening so load cannot change the selector.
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

## P0, P7–8 frozen targets · TASK-014

Call `snapshot()` before moving focus. `at(x, y)` takes viewport coordinates;
`area(rect)` uses up to five distinct selectors from actual browser hits inside
the drawn rectangle, in scan order, using the original scroll offset.
Only plain target data is needed after capture. Release the snapshot on resume.

Collect visible box edges in CSS pixels. Split into horizontal bands and split
each band at the edges of the boxes crossing it. Ask Chromium for the front
element at each region's center while Catch is hidden. A partially covered
button can therefore have multiple exposed regions. Keep the first 32 nodes
of each path, including the hit. The first 32 distinct nodes get six Finder
checks each; later nodes use verified IDs only. No clock controls eligibility.

The pointed target gets priority for selector generation and keyboard traversal.
Above 4,096 visible boxes or 32,768 regions, discard the entire map and offer
Area. Scanning is synchronous, so dense pages can take longer. The sampled
point identifies a real target; it cannot prove ownership of every pixel of
a curved, transformed or animated shape. A pointer chooses a highlighted
candidate. Saving confirms that outline. Never consult a changed page to
replace a missing candidate.

Use `visibleTarget` for live
pins and suppress the pin on `null`. It checks visibility, size, center hit
inside the viewport, label, context and excerpt after `locate`. Changed text can
suppress a valid pin; replacements identical in all saved fields are
indistinguishable across reloads.

2026-12-19: the original build failed to select the last of 600 visible cells
after 6,500 preceding elements. The rebuilt extension selected both ends of
the grid, a 40-level nested button and both overlapping buttons after removing
the page content. A synthetic Chromium comparison checked tag and left edge
at 900 points each on six layouts (grids, scroll offsets, a table and cards).
All 5,400 matched. These are sample checks, not a guarantee for arbitrary CSS.
