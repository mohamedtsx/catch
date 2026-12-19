import * as v from "valibot";

export const channel = "pinpoint:records";
export const readError = "Couldn’t read local notes. Reload the page and try again.";
export const keyFor = (site: string) => `pinpoint:records:v1:${site}`;

function page(href: string) {
  const url = new URL(href);
  if (!["https:", "http:", "file:"].includes(url.protocol)) {
    throw new TypeError("Pinpoint supports web pages and local files only.");
  }
  return url;
}

export function siteFor(href: string): string {
  const url = page(href);
  return url.protocol === "file:" ? "file://" : url.origin;
}

export function pageFor(href: string): string {
  const { protocol, host, pathname } = page(href);
  return `${protocol}//${host}${pathname}`;
}

export const counter = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const positive = v.pipe(counter, v.minValue(1));
const identity = { id: positive, revision: positive };
const status = v.picklist(["open", "resolved"]);
const coordinate = v.pipe(v.number(), v.finite());
const dimension = v.pipe(coordinate, v.minValue(0));
const metadata = v.pipe(v.string(), v.maxLength(4096));
export const draft = v.strictObject({
  url: v.pipe(v.string(), v.url(), v.transform(pageFor), v.maxLength(16_384)),
  comment: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(10_000)),
  viewport: v.strictObject({ width: positive, height: positive }),
  target: v.strictObject({
    type: v.picklist(["element", "area"]),
    label: metadata,
    rect: v.strictObject({ x: coordinate, y: coordinate, width: dimension, height: dimension }),
    selector: v.exactOptional(metadata),
    tag: v.exactOptional(metadata),
    excerpt: v.exactOptional(metadata),
    context: v.exactOptional(metadata),
    anchors: v.exactOptional(v.pipe(v.array(metadata), v.maxLength(16))),
  }),
});

export const request = v.strictObject({
  channel: v.literal(channel),
  site: v.string(),
  change: v.variant("type", [
    v.strictObject({ type: v.literal("add"), draft }),
    v.strictObject({ type: v.literal("edit"), ...identity, draft }),
    v.strictObject({ type: v.literal("status"), ...identity, status }),
    v.strictObject({ type: v.literal("delete"), ...identity }),
    v.strictObject({ type: v.literal("clear"), revision: counter }),
  ]),
});

const record = v.strictObject({
  revision: counter,
  lastId: counter,
  notes: v.array(
    v.strictObject({
      ...draft.entries,
      ...identity,
      status,
      createdAt: v.pipe(v.string(), v.isoTimestamp()),
    }),
  ),
});

export type SiteRecord = v.InferOutput<typeof record>;

export function decode(site: string, raw: unknown): SiteRecord {
  if (raw === undefined) return { revision: 0, lastId: 0, notes: [] };
  const data = v.parse(record, raw);
  if (
    data.notes.some(
      (note) =>
        siteFor(note.url) !== site || note.id > data.lastId || note.revision > data.revision,
    )
  )
    throw new Error(readError);
  return data;
}

export async function readSite(site: string): Promise<SiteRecord> {
  const key = keyFor(site);
  try {
    const values = await chrome.storage.local.get(key);
    return decode(site, values[key]);
  } catch {
    throw new Error(readError);
  }
}
