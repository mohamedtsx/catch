import * as v from "valibot";
import {
  channel,
  counter,
  keyFor,
  pageFor,
  readError,
  readSite,
  request,
  siteFor,
  stepsLimit,
} from "./shared";

const conflict = "These notes changed in another tab. Review the latest notes and try again.";
const wrongPage = "The page changed. Reopen Catch on the original page and try again.";

async function write(message: unknown, sender: chrome.runtime.MessageSender) {
  const parsed = v.safeParse(request, message);
  if (!parsed.success) {
    const invalid = (key: string) =>
      parsed.issues.some((issue) => issue.path?.some((item) => item.key === key));
    if (invalid("comment")) return "Enter a comment between 1 and 10,000 characters.";
    if (invalid("steps"))
      return `Keep steps to ${stepsLimit.toLocaleString("en-US")} characters or fewer.`;
    if (invalid("preview")) return "Invalid or oversized preview. Uncheck it and try again.";
    return "Invalid note or page details. Try a smaller selection or reopen Catch.";
  }
  const { site, change } = parsed.output;
  const { tab, url } = sender;
  if (
    sender.id !== chrome.runtime.id ||
    sender.frameId !== 0 ||
    !url ||
    !v.is(counter, tab?.id) ||
    siteFor(url) !== site ||
    (tab?.url && pageFor(tab.url) !== pageFor(url)) ||
    ("draft" in change && change.draft.url !== pageFor(url))
  )
    return wrongPage;

  const data = await readSite(site);
  const revision = data.revision + 1;
  if (!Number.isSafeInteger(revision)) return "Revision limit reached.";
  if (change.type === "clear") {
    if (change.revision !== data.revision) return conflict;
    data.notes = [];
  } else if (change.type === "add") {
    data.notes.push({
      ...change.draft,
      id: ++data.lastId,
      revision,
      status: "open",
      createdAt: new Date().toISOString(),
    });
  } else {
    const index = data.notes.findIndex((note) => note.id === change.id);
    const note = data.notes[index];
    if (!note || note.revision !== change.revision) return conflict;
    if (change.type === "delete") {
      data.notes.splice(index, 1);
    } else if (change.type === "status") {
      data.notes[index] = { ...note, status: change.status, revision };
    } else {
      if (note.url !== change.draft.url) return wrongPage;
      data.notes[index] = {
        ...change.draft,
        id: note.id,
        status: note.status,
        createdAt: note.createdAt,
        revision,
      };
    }
  }
  data.revision = revision;
  try {
    await chrome.storage.local.set({ [keyFor(site)]: data });
    return true;
  } catch (error) {
    if (!/quota|bytes/i.test(String(error)))
      return "Couldn’t save local notes. Check available storage and try again.";
    return "draft" in change && change.draft.moment?.preview
      ? "Local storage is full. Uncheck the preview and try again."
      : "Local storage is full. Download your notes, then delete some and try again.";
  }
}

export function registerRecords(): void {
  // Keep each read, revision check and single-key write together, even across tabs.
  let tail = Promise.resolve();
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (!v.is(v.object({ channel: v.literal(channel) }), message)) return;
    tail = tail
      .then(() => write(message, sender))
      .then(respond, (error) => respond(error instanceof TypeError ? wrongPage : readError))
      .catch(() => {
        // A closed message port must not block the next tab's write.
      });
    return true;
  });
}
