# Catch — Website Feedback for AI

Select an element or draw a rectangle on a website. Type or dictate a comment,
then copy open notes as Markdown for your coding assistant. Freeze a dropdown or
tooltip to keep it in view while you write.

Catch is a Manifest V3 Chrome extension in development. Notes stay in your Chrome
profile. Optional dictation may use Chrome's speech service. [Privacy details](PRIVACY.md).

[Contribute](CONTRIBUTING.md) · [Report a bug or suggest a feature](https://github.com/mohamedtsx/catch/issues/new/choose) · [Report a security issue](SECURITY.md)

## Build from source

Use Node 24.21+ in the 24.x line and pnpm 10.34.6. From a terminal:

```sh
git clone https://github.com/mohamedtsx/catch.git
cd catch
pnpm install --frozen-lockfile
pnpm build
```

## Load in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the `dist/` folder. If you have only
   `release/catch-0.1.2.zip`, extract it first and select the folder containing
   `manifest.json`.
3. Open a normal web page and click Catch in the Extensions menu. Pin it for
   quick access. The suggested shortcut is **Alt+Shift+F**; Chrome may reserve
   it or leave it unassigned. Check `chrome://extensions/shortcuts`.

## Give feedback

- **V** selects an element. Hover, press **↑ / ↓** to refine the target and click.
  In the editor use **Alt+↑ / ↓** for the hierarchy or click the pink **+**
  or note number to pick another target. **A** draws an area.
- Type a comment. **Enter** saves, **Shift+Enter** adds a line, **Esc** cancels.
  Click a numbered pin to edit or delete. Save before a full page load, reload
  or closing Catch. These end the editing session.
- If the site changes paths while the editor stays open, Catch keeps your draft
  and shows the path where you started. **Return to page** appears when that
  history entry is still available in the same document. You can **Copy draft**
  to keep the comment and steps. For a new live note, **Pick a target here**
  lets you use that text on the new page. Saved notes and frozen captures stay
  on their original paths.
- **B** lets the page handle clicks. After a full navigation, click Catch again.
  **F** reviews notes for the site. Pins match the page path and original width
  within 3 CSS pixels. Review includes other widths and resolved notes.
- **Copy AI** and **Markdown** include open notes. Use Markdown download if
  clipboard access fails. **JSON** includes all notes. Check [privacy](PRIVACY.md)
  before sharing. **More options** clears the site after confirmation.
- **Feedback options → Voice** enables the labeled Dictate button and optional
  automatic start. The separate microphone window asks before first use.
  Use **Stop listening** there to finish the last phrase before saving.

### Comment on a dropdown, tooltip or other temporary state

Both shortcuts work in **Select**, **Area** and **Browse** while Catch is active
and its editor and panels are closed. If you need to click or hover on the
website to open a menu, press **B** first. Keep the pointer over the item.

- **Alt+Shift+Q** captures the hovered or keyboard-focused element and opens
  the editor. Save or cancel to return to Browse.
- **Alt+Shift+Z** freezes the visible tab in Select. Click an element or press **A**
  and draw an area. In frozen Select, **← / →** cycles through elements and
  **Enter** opens a note. Save several notes on the same picture. **Esc** cancels
  the current draft; **Resume** or **Esc** outside the editor returns to Browse.
  The Freeze button in Browse also works when moving the pointer is safe.

Both commands take a temporary screenshot, which can include sensitive text.
Saving confirms the highlighted element. Check its outline and label first,
especially on curved shapes, overlays and animations. If the outline is wrong
or the page is too dense for element selection, use **A** to draw the exact area.
Add steps such as “Account → Settings”
to help someone reproduce it. To keep the displayed image, check **Keep this
crop locally**. Leave it unchecked for a text-only note. The steps are shared
in reports; images stay in this Chrome profile. For no screenshot at all,
use ordinary Select or Area outside Freeze.

Press **F** to review after resuming. **Preview** shows a saved crop even when
the original element has gone. Edit the note, uncheck the crop and save to
remove it. Missing or changed elements have no fallback pin. Frozen areas
are only pinned on their original frame. When a matching element becomes
visible again, its pin in Browse lets clicks pass through to the website.

Freeze captures one visible viewport. The website continues running; a full
navigation ends the session. Rapid animations may change during capture.
If an element cannot be identified, use Area. Retry after a moment if Chrome
limits captures, and keep the tab active and the viewport still while capturing.

Chrome blocks the Web Store and internal pages. Local files require **Allow
access to file URLs** under extension details. Targets inside iframes and shadow
trees are represented by their outer elements. Page changes can move pins;
area anchors are approximate. Query and hash routes share the same path.

## Contributing

Start with the [contributor guide](CONTRIBUTING.md) for setup, focused tests and
pull requests. The [project map](PROJECT.md) explains where each feature lives.
For a small task, see [good first issues](https://github.com/mohamedtsx/catch/labels/good%20first%20issue).

`pnpm package` requires Info-ZIP `zip`. It builds `dist/` and writes the ZIP and
SHA-256 checksum to `release/`. See the [publication checklist](docs/operations/release.md).

## License

Catch is available under the [MIT License](LICENSE). The build includes
third-party notices in `dist/THIRD-PARTY.md`.
