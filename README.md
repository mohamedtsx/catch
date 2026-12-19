# Pinpoint — Website Feedback for AI

Select an element or draw a rectangle on a website. Leave a comment, then copy
the open notes as Markdown for a coding assistant. Pinpoint runs locally as a
Manifest V3 Chrome extension. It is an independent implementation with a new
name, icon and report format. It cannot import another extension's storage.

## Load in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the `dist/` folder. If you have only
   `release/pinpoint-0.1.2.zip`, extract it first and select the folder containing
   `manifest.json`.
3. Open a normal web page and click Pinpoint in the Extensions menu. Pin it for
   quick access. The suggested shortcut is **Alt+Shift+F**; Chrome may reserve
   it or leave it unassigned. Check `chrome://extensions/shortcuts`.

## Give feedback

- **V** selects an element. Hover, press **↑ / ↓** to refine the target and click.
  In the editor use the target menu or **Alt+↑ / ↓**. **A** draws an area.
- Type a comment. **Enter** saves, **Shift+Enter** adds a line, **Esc** cancels.
  Click a numbered pin to edit or delete. Unsaved text is lost on navigation,
  extension toggle or reload. Save before leaving.
- **B** lets the page handle clicks. After a full navigation, click Pinpoint again.
  **F** reviews notes for the site. Pins match the page path and original width
  within 3 CSS pixels. Review includes other widths and resolved notes.
- **Copy AI** and **Markdown** include open notes. Use Markdown download if
  clipboard access fails. **JSON** includes all notes. Check [privacy](PRIVACY.md)
  before sharing. **More options** clears the site after confirmation.
- **Feedback options → Voice** enables the labeled Dictate button and optional
  automatic start. The separate microphone window asks before first use.
  Use **Stop listening** there to finish the last phrase before saving.

### Comment on a dropdown, tooltip or other temporary state

Press **B** to browse, open the menu, and keep the pointer over the item.
Choose one of these commands while the item is still visible:

- **Alt+Shift+Q** captures the hovered or keyboard-focused element and opens
  the editor. Save or cancel to return to Browse.
- **Alt+Shift+Z** freezes the visible tab. Select an element or press **A**
  and draw an area. In frozen Select, **← / →** cycles through elements and
  **Enter** opens a note. Save several notes on the same picture. **Esc** cancels
  the current draft; **Resume** or **Esc** outside the editor returns to Browse.
  The Freeze button in Browse also works when moving the pointer is safe.

Both commands take a temporary screenshot, which can include sensitive text.
Check the outlined target before saving. Add steps such as “Account → Settings”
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

## Build and verify

Use Node 24.21+ in the 24.x line, pnpm 10.34.6 and Info-ZIP `zip`.

```sh
pnpm install --frozen-lockfile
pnpm package
```

`pnpm build` refreshes only `dist/`. `pnpm package` also creates the ZIP and
SHA-256 receipt under `release/`. Generated output is ignored by Git.
Reload the extension and refresh the active page after replacing a build.

Checks run on demand, including the manual GitHub Actions workflow:

```sh
pnpm check
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser check uses the existing build and a disposable Chromium profile.
See [project map](PROJECT.md), [Caravan](apps/extension/caravan/progress.md),
[release evidence](docs/evidence/state-aware-2026-12-19.md) and
[publication checklist](docs/operations/release.md).
