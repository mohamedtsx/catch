import { senderTab } from "../sender";

// captureVisibleTab addresses a window, not a tab. Refuse stale requests and
// discard the result if the selected tab changed while Chrome captured it.
async function capture(sender: chrome.runtime.MessageSender) {
  const tab = senderTab(sender);
  if (!tab?.active) return;
  const { windowId, id: tabId, url } = tab;
  let switched = false;
  function changed(info: chrome.tabs.OnActivatedInfo) {
    if (info.windowId === windowId) switched = true;
  }
  async function current() {
    const [active] = await chrome.tabs.query({ active: true, windowId });
    return !switched && active?.id === tabId && active.url === url;
  }
  chrome.tabs.onActivated.addListener(changed);
  try {
    if (!(await current())) return;
    const image = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
    if (await current()) return image;
  } finally {
    chrome.tabs.onActivated.removeListener(changed);
  }
}

export function registerFrames() {
  chrome.runtime.onMessage.addListener((message: unknown, sender, reply) => {
    if (message !== "pinpoint:frame") return;
    void capture(sender).then(reply, () => reply(null));
    return true;
  });
}
