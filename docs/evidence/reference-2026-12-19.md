# P1–P5 · reference intake

The [store listing](https://chromewebstore.google.com/detail/simple-website-feedback-f/cgeajecccmagkoodakhlibgnghpdcjeo)
advertises on-page selections, microphone/text input, ancestor navigation, local
cross-page review and coding-tool exports. Four public screenshots show the
bottom dark toolbar, pink pins, compact editor, upper right drawer and centered
preferences. The publisher's separate site could not be fetched during intake.

Google's update endpoint returned version 0.2.15 (53,436 bytes, SHA-256
`57b0c4c8b40e47baf0cf8a260facf1faa7e679dc5b76b15e5b24bc0f7ce00553`).
REA `analyze_javascript_application` on the extracted directory:
`ev_4f8180e13d14d3f0b78280f2b4388622411ee489d871526dea10d1637a9316e2`,
artifact `e4e73a112f1dfd782554cd38733b02e03f3962cfc2aa0f50802f5326b5fd1d1f`.
Static inspection only; REA reports incomplete graph coverage, including bounded
alias expansion. The package was never executed. No claim of runtime equivalence.

Follow-up static review: manifest declares MV3, activeTab, storage, scripting and
offscreen. Content controls (lines 388–440) describe V/A/B/F, hierarchy, multiline
entry and voice preferences. Page identity and viewport matching (73–76, 633)
exclude hashes and queries and tolerate 3 CSS pixels of width variation. Review
and export (1066–1150) distinguish open Markdown and complete JSON. These are
feature requirements, not a versioned interchange specification.

Independent choices: extension-origin dictation window instead of embedded voice
resources/offscreen meter, explicit save and cancellation, revision checks and
independent storage/export schema. No source, imagery, signing identity or other
publisher assets included. No claim of importing old notes.
