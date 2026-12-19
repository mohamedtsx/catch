# Integration handoff

Shared base `656dbe5` on main. See [assignments](slices/01-extension.md),
[team policy](team-policy.md) and [TASKS](../../../TASKS.md) for current state.
Source research: [0.2.15 intake](../../../docs/evidence/reference-2026-12-19.md).

| Branch       | Delivered | Integrated on main |
| ------------ | --------- | ------------------ |
| feat/capture | `06a05cb` | `8b231df`          |
| feat/records | `edda673` | `8b231df`          |
| feat/voice   | `9fb2f61` | `fbbeb4d`          |

All three worktrees were clean at handoff. The lead consolidated types and
grouping in `d363219` and colocated UI in `4eb0544`. Continue from main, not
the individual delivery branches. [Verification](../../../docs/evidence/release-2026-12-19.md)
is local. Owner acceptance and store publication remain open.

## Pinpoint 1.1 · State-aware annotation

The lead reproduced hover and focus loss on 1.0.0 and recorded the
[P7–9 assignments](slices/02-state-aware.md) in `724485b`. Both worktrees were
clean at handoff. `feat/moment-review` (`193f6f2`) merged at `ff89efe`;
`feat/frozen-targets` (`bd8273d`) merged at `93e90ba`. The lead integrated
the frame handler, keyboard selection, UI and browser tests in `2dc81f2`.
[Local evidence and outstanding gates](../../../docs/evidence/state-aware-2026-12-19.md).
