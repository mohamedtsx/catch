# P5 · Dictation

The editor owns settings, disclosure and the draft. Explain that the browser may
send audio to its speech service before enabling Voice or automatic start. Call
`startVoice` on manual start or when opening an opted-in draft. Append each
`onText` string to the latest draft with appropriate spacing. Display `onStatus`
through `onEnd`, which clears the stop handle. Call stop before switching,
saving or closing a draft: it discards pending speech immediately. **Stop listening**
in the popup allows up to three seconds for a final result.

Register `registerVoice()` in the worker. Bundle `voice/window.ts` as `voice.js`
beside `voice.html` and `voice.css`. Only one editor port can own the microphone.
The worker pairs the extension window by sender, random URL and window ID. Its
20-second port messages keep the MV3 worker alive during pauses. Disconnect or
tab closure ends the session. No audio or transcript is stored by this slice.

The extension window requests microphone access on **Start listening** and
immediately releases the permission stream. With an existing grant, it starts
Web Speech directly. The editor remains usable if the service fails.

## Verification · 2026-12-19

Six Vitest cases cover final results, wrong sender URL, late permission, tab
removal, denial and network failure. A temporary Chromium MV3 harness exercised
the popup, fake microphone, simulated final text, Stop, reuse of a grant and
source-tab close. This did not exercise the integrated editor or real speech.

Manual gates in Chrome:

1. With a fresh grant prompt, check disclosure, deny access and keep typing in
   the same draft. Reset permission, allow and speak twice. Check the microphone
   indicator, listening status, final text order and Stop.
2. Enable automatic start, open a new draft and pause for 30 seconds. Check a
   second tab cannot receive speech. Close the popup, draft or source tab in
   separate runs. Check capture stops and late speech never reaches another draft.
3. Try an unavailable service or microphone. Confirm the error remains visible,
   the draft survives and retry works after recovery.
