# Catch tasks

| ID | Owner / branch | Outcome and exit gate | State |
| --- | --- | --- | --- |
| TASK-001 | lead / main | Source intake, contracts, build, UI, release evidence and ZIP for P1–P6 | done locally · `4eb0544` |
| TASK-002 | capture / feat/capture | P2 target metadata and hierarchy, DOM tests | done · `06a05cb`, 4 tests |
| TASK-003 | records / feat/records | P3–4 storage boundary and export, validation and race tests | done · `edda673`, 5 tests |
| TASK-004 | voice / feat/voice | P5 dictation lifecycle, recovery and tests | done · `9fb2f61`, 6 simulated tests; live speech gate remains |
| TASK-005 | lead / main | P6 integrated Chromium workflows and local package checks | done · [evidence](docs/evidence/release-2026-12-19.md) |
| TASK-006 | owner / release | Live microphone, Chrome compatibility, accessibility and [publication gates](docs/operations/release.md) | planned · no submission authorized |
| TASK-007 | lead / feat/state-aware | Validate transient UI interference; implement quick capture, frozen annotation and contextual review; verify release | done locally · `2dc81f2` · [evidence](docs/evidence/state-aware-2026-12-19.md) |
| TASK-008 | capture / feat/frozen-targets | P7 preserve visible DOM targets without consulting changed layout | done · `bd8273d` |
| TASK-009 | records / feat/moment-review | P8–9 contextual review, image omission and storage validation | done · `193f6f2` |
| TASK-010 | lead / chore/prerelease-0.1.2 | P6 reset unpublished version to 0.1.2 and reserve 1.0.0 for production | done · ZIP, unpacked reload and 3 Chromium scenarios passed |
| TASK-011 | lead / chore/catch-name | Rename Pinpoint to Catch while retaining existing storage keys | done · packaged manifest, checksum, 19 unit tests and 3 Chromium scenarios passed |
| TASK-012 | lead / chore/github-contributions | Public GitHub contribution guide, templates, security reporting and MIT licensing | [mohamedtsx/catch](https://github.com/mohamedtsx/catch) · [contributing](CONTRIBUTING.md) |
| TASK-013 | lead / fix/sheet-note-focus | P2 keep live notes editable over React Aria sheets | done · [Chromium and Drawer checks](docs/engineering/capture.md#live-editor-focus--task-013) |
| TASK-014 | lead / fix/frozen-targets | P0, P7–9 deterministic frozen selection and capture shortcuts in all live modes | done · [target checks](docs/engineering/capture.md#p0-p78-frozen-targets--task-014) |
| TASK-015 | lead / feat/feedback-targets | Human-readable titles, captured surface context, draft-safe retargeting and exports | done locally · [verification](docs/engineering/feedback-targets.md#verification) |
| TASK-016 | lead / fix/compact-capture-toolbar | One-line Browse shortcuts and smaller Freeze icon | done · [Chromium checks](docs/engineering/frames.md#verification) |
| TASK-017 | lead / fix/compact-note-editor | Inline target tag, target menu and full-width reproduction steps | done · [verification](docs/engineering/feedback-targets.md#verification) |
| TASK-018 | lead / fix/steps-limit | Allow 1,000 characters for reproduction steps across all note types | done · [records](docs/engineering/records.md) |
| TASK-019 | lead / fix/plain-note-titles | Remove HTML tags from editor and Review titles, retain target menu | done · [editor](docs/engineering/feedback-targets.md#editor-and-export) |
| TASK-020 | lead / fix/remove-title-menu | Plain editor title, retarget via the note marker | done · [editor](docs/engineering/feedback-targets.md#editor-and-export) |
| TASK-021 | lead / fix/single-line-note-title | Keep title and muted context on one line in the editor and Review | done · [verification](docs/engineering/feedback-targets.md#verification) |
| TASK-022 | lead / fix/dialog-note-save | Save dialog notes and capture the current route after in-app navigation | done · [verification](docs/engineering/records.md#verification) |
| TASK-023 | lead / fix/navigation-drafts | Distinguish navigation failures, preserve in-app drafts and offer safe return or fresh selection | done locally · [cases and verification](docs/engineering/records.md#navigation-and-draft-recovery--task-023) |

See [requirements](product/README.md) and [contracts](docs/README.md). Next: TASK-024.
