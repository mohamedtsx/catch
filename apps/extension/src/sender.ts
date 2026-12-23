import { pageFor, siteFor } from "./records/shared";

// Chrome can keep the original document URL in sender.url after pushState
// or replaceState. Only use the tab's current URL within that document's site.
export function senderTab({ id, frameId, tab, url }: chrome.runtime.MessageSender) {
  if (
    id !== chrome.runtime.id ||
    frameId !== 0 ||
    !url ||
    !tab?.url ||
    tab.id === undefined ||
    !Number.isSafeInteger(tab.id) ||
    tab.id < 0
  )
    return;
  try {
    const site = siteFor(url);
    if (site !== siteFor(tab.url) || (site === "file://" && pageFor(url) !== pageFor(tab.url)))
      return;
  } catch {
    // A malformed or unsupported browser URL cannot authorize a write or capture.
    return;
  }
  return { id: tab.id, url: tab.url, active: tab.active, windowId: tab.windowId };
}
