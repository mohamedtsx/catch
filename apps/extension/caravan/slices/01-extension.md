# 01 · Local feedback

Base `656dbe5`. [Contracts](../../../../docs/README.md) pin TypeScript signatures.

| Owner        | Paths relative to extension                  | Risk to review                                      |
| ------------ | -------------------------------------------- | --------------------------------------------------- |
| feat/capture | src/capture                                  | selector quality, input privacy, scrolled areas     |
| feat/records | src/records                                  | cross-tab edits, isolation, Markdown escaping       |
| feat/voice   | src/voice, public/voice.*                    | consent, caller scope and disconnect                |
| lead         | src/overlay, entry points, package and tests | actual action grant, shortcuts, draft recovery, ZIP |

Merge independent domains before the integrated Chromium smoke check. Keep
release decisions and test coverage separate from store submission.
