import type { Change, Note } from "../model";
import {
  channel,
  decode,
  keyFor,
  pageFor,
  readError,
  readSite,
  siteFor,
  type SiteRecord,
} from "./shared";

export { pageFor, siteFor };
export { stepsLimit } from "./shared";
export { groupNotes, json, markdown } from "./report";

// The site-wide clear has no note ID. Use the version delivered to this tab.
let observed: { site: string; revision: number } | undefined;

export function watchNotes(
  listener: (notes: Note[]) => void,
  error: (message: string) => void,
): () => void {
  const site = siteFor(location.href);
  const key = keyFor(site);
  let initial = true;
  let snapshot: typeof observed;

  function publish(data: SiteRecord) {
    snapshot = observed = { site, revision: data.revision };
    listener(data.notes);
  }

  function onChange(changes: Record<string, chrome.storage.StorageChange>, area: string) {
    if (area !== "local" || !changes[key]) return;
    initial = false;
    try {
      publish(decode(site, changes[key].newValue));
    } catch {
      error(readError);
    }
  }

  // Subscribe first. A delayed initial read must never replace a live update.
  chrome.storage.onChanged.addListener(onChange);
  void readSite(site).then(
    (data) => {
      if (initial) publish(data);
    },
    () => {
      if (initial) error(readError);
    },
  );
  return () => {
    initial = false;
    if (observed === snapshot) observed = undefined;
    chrome.storage.onChanged.removeListener(onChange);
  };
}

export async function mutate(change: Change): Promise<void> {
  const site = siteFor(location.href);
  let payload: Change | { type: "clear"; revision: number } = change;
  if ("draft" in change) {
    payload = { ...change, draft: { ...change.draft, url: pageFor(change.draft.url) } };
  } else if (change.type === "clear") {
    const revision = observed?.site === site ? observed.revision : (await readSite(site)).revision;
    payload = { type: "clear", revision };
  }
  const retry = "Reload the page and check your notes before retrying.";
  let response: unknown;
  try {
    response = await chrome.runtime.sendMessage({ channel, site, change: payload });
  } catch {
    throw new Error(retry);
  }
  if (response !== true) throw new Error(typeof response === "string" ? response : retry);
}
