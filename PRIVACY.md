# Catch privacy notice

Catch runs when you activate it. It uses `activeTab` for temporary access
to the selected tab, `scripting` to display the feedback controls and `storage`
to save your notes and preferences in the current Chrome profile. It has no
permanent website permissions, analytics, ad SDK, account or reporting server.

Saved notes include comments, page origin and path, capture time, viewport,
coordinates and available element descriptions, CSS selectors, short text
excerpts or approximate area anchors. Page URLs omit credentials, query strings
and fragments. Common editable fields are excluded from excerpts. Paths, class
names and surrounding text can still contain personal information. Pages can
observe keyboard events. Avoid secrets and untrusted pages.

**Screenshots.** Only explicit Quick capture and Freeze commands request a
picture of the visible tab. Their shortcuts work in Select, Area and Browse.
Ordinary selection and drawing take no screenshots. The image can
include private messages, entered values, account details and embedded content
even when that information is excluded from text excerpts. There is no automatic
redaction. Close sensitive content before capture. Freeze also collects temporary
element descriptions and positions for selection.

Catch keeps the full view in memory until you finish Quick capture, resume
browsing, close the extension or leave the page. **Keep this crop locally** is
off for each new note. If selected, the displayed JPEG (up to 560 × 320 pixels)
is stored with the note. For large targets this can include most or all of the
viewport at reduced size. Edit the note, uncheck the option and save to remove
the image. Deleting or clearing notes removes their previews too. Catch excludes
images from Copy AI, Markdown and JSON. Capture method, time and any reproduction
steps are part of the text reports.

Notes are grouped by origin. Local files share one group and can reveal local
file paths. Notes remain until you delete them or remove the extension. Resolving
a note only changes its status. Delete a note in the editor or use **Review →
More options → Clear site feedback** to remove all notes for that site. The site
identifier and numbering counters remain to prevent stale edits. Uninstalling
removes extension storage. Previously downloaded files and clipboard contents
are outside Catch's control.

Voice is optional. Chrome may send audio to its speech provider for recognition,
subject to the browser's settings and provider terms. Catch does not record
or store audio. Final text is inserted into the draft; saving the note retains
it like typed feedback. Stop dictation in the microphone window. You can use
Text mode without microphone access.

Catch does not upload reports to an AI service. Copying or downloading a
report places data on your clipboard or in a file. Review it before sending
it anywhere. JSON includes resolved notes.
