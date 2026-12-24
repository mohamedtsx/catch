# Human-readable feedback targets · TASK-015

## Capture and persistence

Live selection, quick capture and freeze share `describeElement`. The target
keeps its existing tag, excerpt, selector, context and rectangle. New notes
can also carry the semantic role, name and containing dialog, menu, popover,
row, section or main landmark. A named row or section inside a sheet also
appears in its context. Editor and review share the same title rules and
visually truncate long names around 40 characters; the captured name is
available in details and exports. Older notes read through the same schema: the title
falls back to their saved excerpt or a truthful generic name. No storage
migration is required. A rollback build must retain support for the optional
`target.identity` and `steps` fields to read notes made by this build.

Names use bounded, local DOM observations: meaningful rendered text, explicitly
referenced ARIA labels, `aria-label`, associated native labels and standard
markup fallbacks. The resolver bounds captured names at 4,096 characters and
is not a complete browser accessibility tree. It does not read editable field
values or infer a name from a glyph, CSS class, selector or reviewer comment.

An opening cue requires a trusted activation observed while Catch is active,
a DOM association to that surface (`aria-controls`, `popovertarget` or
`commandfor`), and an observed transition to visible. An opener is forgotten
from live tracking when its surface closes; saved notes keep the captured cue.
Live pin verification checks the role, name and container alongside the existing
hit and selector checks. An opener is not required to verify a reopened pin.

## Editor and export

The comment field starts at two lines, grows as text wraps, and scrolls
internally at 35% of the viewport height. It uses native CSS field sizing
where available and measures the textarea on older supported Chrome versions.

The editor and Review use one line for the title and muted context, separated
by a middle dot. Long titles end in an ellipsis; hovering shows the full text.
The editor's pink **+** or
note number starts **Pick another target** without a title menu.
Alt+↑/↓ still moves through the hierarchy. Target details uses a full-width
field with “Steps to reproduce” as both placeholder and accessible name.

Choosing another target keeps the editor mounted. Use
pointer selection or the keyboard picker (left/right, then Enter); Escape
returns to the form. Browse page allows reopening a live sheet or menu without
discarding the draft. Selecting another target preserves the comment and manual
reproduction steps. A saved note stays on the same page with its existing
revision check. A new live draft can follow an explicit selection on a different
path during [draft recovery](records.md#navigation-and-draft-recovery--task-023).
Retargeting a saved capture removes its obsolete
preview; when selecting again in a currently frozen view, the new crop still
requires explicit local retention. Quick capture has the original element
hierarchy and lets reviewers mark a different area of the frozen pixels.
The worker replaces the draft fields as a unit, preserving the note ID, status
and creation date. Omitted optional fields therefore clear on edit.

Markdown groups open notes by URL and viewport and shows the comment,
human-readable target, observed opener and optional reproduction steps before
the diagnostic data. Untrusted labels, surface names, openers and reproduction
steps stay quoted. JSON includes the readable `targetSummary` alongside the
existing structured fields for all notes. Both formats still remove page URL
credentials, query and fragment, and omit previews.

## Verification

TASK-021 · 2026-12-19: Chromium measured “Element · Starts” as one line
in the editor and Review at 320 and 1160 CSS px. The 320px regression test
checks the bounds of both text runs before and after saving.

TASK-017 · 2026-12-19: Chromium verified the inline tag at 320px in Review,
the full-width steps field in the editor, saved steps, and retargeting from
the tag menu. All 8 Chromium scenarios and 25 unit tests passed.

2026-12-19 · Node 24.22.0, pnpm 10.34.6. `pnpm check`, `pnpm test`
(25 tests), `pnpm build` and `pnpm test:e2e` (8 Chromium journeys) passed.

- At a 320 CSS px viewport, Chromium distinguished duplicate Close controls,
  recorded a pointer-opened sheet after it disappeared, and preserved a comment
  through Escape, Browse page and keyboard retargeting.
- Chromium exercised saved quick-capture preview removal on retargeting,
  preservation of reviewer steps, and captured names through quick and frozen
  selection. The React Aria sheet focus regression test still passes.
- Focused tests cover long names, row context, renamed icon-only controls,
  legacy storage, untrusted Markdown quoting, and exclusion of editable values
  and page URL parameters.

This is built-extension verification in local Chromium. The [release
gates](../operations/release.md) still apply before publication.

Review note N1: `pnpm check` and an isolated Chromium check of textarea growth,
scrolling and focus at 320 CSS px passed. Extension build held for final review.
