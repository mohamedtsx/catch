import { registerRecords } from "./records/worker";
import { registerVoice } from "./voice/worker";
import { registerFrames } from "./capture/worker";

registerRecords();
registerVoice();
registerFrames();

chrome.action.onClicked.addListener(async ({ id: tabId, url }) => {
  if (tabId === undefined) return;
  try {
    if (!url || !/^(https?|file):\/\//.test(url)) throw new Error("Unsupported page");
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    await chrome.action.setBadgeText({ tabId, text: "" });
    await chrome.action.setTitle({ tabId, title: "Toggle Pinpoint feedback" });
  } catch {
    // Chrome blocks protected surfaces, including the Web Store and internal pages.
    await Promise.allSettled([
      chrome.action.setBadgeText({ tabId, text: "!" }),
      chrome.action.setBadgeBackgroundColor({ tabId, color: "#ad004b" }),
      chrome.action.setTitle({
        tabId,
        title: "Pinpoint can't run here. Try a web page or allow file access.",
      }),
    ]);
  }
});
