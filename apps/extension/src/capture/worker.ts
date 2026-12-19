// captureVisibleTab addresses a window, not a tab. Refuse stale requests and
// discard the result if the selected tab changed while Chrome captured it.
async function capture({ id, tab, frameId, url }: chrome.runtime.MessageSender) {
  if (
    id !== chrome.runtime.id ||
    frameId !== 0 ||
    tab?.id === undefined ||
    !tab.active ||
    !url ||
    !/^(https?|file):\/\//.test(url)
  )
    return;
  const { windowId, id: tabId } = tab;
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
