# Pinpoint privacy notice

Pinpoint runs when you activate it. It uses `activeTab` for temporary access
to the selected tab, `scripting` to display the feedback controls and `storage`
to save your notes and preferences in the current Chrome profile. It has no
permanent website permissions, analytics, ad SDK, account or reporting server.

Saved notes include comments, page origin and path, capture time, viewport,
coordinates and available element descriptions, CSS selectors, short text
excerpts or approximate area anchors. Page URLs omit credentials, query strings
and fragments. Common editable fields are excluded from excerpts. Paths, class
names and surrounding text can still contain personal information. Pages can
observe keyboard events. Avoid secrets and untrusted pages.

Notes are grouped by origin. Local files share one group and can reveal local
file paths. Notes remain until you delete them or remove the extension. Resolving
a note only changes its status. Delete a note in the editor or use **Review →
More options → Clear site feedback** to remove all notes for that site. The site
identifier and numbering counters remain to prevent stale edits. Uninstalling
removes extension storage. Previously downloaded files and clipboard contents
are outside Pinpoint's control.

Voice is optional. Chrome may send audio to its speech provider for recognition,
subject to the browser's settings and provider terms. Pinpoint does not record
or store audio. Final text is inserted into the draft; saving the note retains
it like typed feedback. Stop dictation in the microphone window. You can use
Text mode without microphone access.

Pinpoint does not upload reports to an AI service. Copying or downloading a
report places data on your clipboard or in a file. Review it before sending
it anywhere. JSON includes resolved notes.
