import * as v from "valibot";

export const channel = "pinpoint:records";
export const readError = "Couldn’t read local notes. Reload the page and try again.";
export const keyFor = (site: string) => `pinpoint:records:v1:${site}`;

function page(href: string) {
  const url = new URL(href);
  if (!["https:", "http:", "file:"].includes(url.protocol)) {
    throw new TypeError("Catch supports web pages and local files only.");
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
export const stepsLimit = 1_000;
const steps = v.exactOptional(v.pipe(v.string(), v.maxLength(stepsLimit)));
export const capturedNameLimit = 4096;
const capturedName = v.pipe(v.string(), v.nonEmpty(), v.maxLength(capturedNameLimit));
const timestamp = v.pipe(v.string(), v.isoTimestamp());
const jpeg = "data:image/jpeg;base64,";

function isPreview(value: string) {
  if (value.length > 160_000 || !value.startsWith(jpeg)) return false;
  const encoded = value.slice(jpeg.length);
  try {
    const bytes = atob(encoded);
    // Require JPEG start, scan and end markers and canonical base64.
    return (
      bytes.startsWith("\xff\xd8\xff") &&
      bytes.includes("\xff\xda") &&
      bytes.endsWith("\xff\xd9") &&
      btoa(bytes) === encoded
    );
  } catch {
    return false;
  }
}

export const draft = v.strictObject({
  url: v.pipe(
    v.string(),
    v.url(),
    v.regex(/^(?:https?|file):/i),
    v.transform(pageFor),
    v.maxLength(16_384),
  ),
  comment: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(10_000)),
  viewport: v.strictObject({ width: positive, height: positive }),
  steps,
  moment: v.exactOptional(
    v.strictObject({
      method: v.picklist(["quick", "freeze"]),
      capturedAt: timestamp,
      steps,
      preview: v.exactOptional(v.pipe(v.string(), v.check(isPreview))),
    }),
  ),
  target: v.strictObject({
    type: v.picklist(["element", "area"]),
    label: metadata,
    rect: v.strictObject({ x: coordinate, y: coordinate, width: dimension, height: dimension }),
    selector: v.exactOptional(metadata),
    tag: v.exactOptional(metadata),
    excerpt: v.exactOptional(metadata),
    context: v.exactOptional(metadata),
    anchors: v.exactOptional(v.pipe(v.array(metadata), v.maxLength(16))),
    identity: v.exactOptional(
      v.strictObject({
        role: v.picklist([
          "button",
          "link",
          "heading",
          "field",
          "checkbox",
          "radio",
          "switch",
          "tab",
          "menu item",
          "option",
          "image",
          "dialog",
          "menu",
          "section",
          "row",
          "text",
          "element",
        ]),
        name: v.exactOptional(capturedName),
        within: v.exactOptional(
          v.strictObject({ kind: v.picklist(["section", "row"]), name: capturedName }),
        ),
        surface: v.exactOptional(
          v.strictObject({
            kind: v.picklist(["dialog", "menu", "popover", "section", "row", "main"]),
            name: v.exactOptional(capturedName),
            openedBy: v.exactOptional(capturedName),
          }),
        ),
      }),
    ),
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
      createdAt: timestamp,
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
