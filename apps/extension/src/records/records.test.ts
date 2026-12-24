import { afterEach, beforeEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { Draft } from "../model";
import { json, markdown, mutate, pageFor, siteFor, watchNotes } from "./index";
import { channel, keyFor, type SiteRecord } from "./shared";
import { registerRecords } from "./worker";

const url = "https://example.test/one";
const key = keyFor(siteFor(url));
const draft: Draft = {
  url: "https://alice:secret@example.test/one?token=abc#private",
  comment: "  Fix this  ",
  viewport: { width: 800, height: 600 },
  target: {
    type: "area",
    label: "Banner",
    context: "Hero",
    anchors: ["main"],
    rect: { x: -2.5, y: 940, width: 320, height: 40 },
  },
};
const add = () => mutate({ type: "add", draft });
const sender = { id: "extension", frameId: 0, url, tab: { id: 1, url } };
let data: SiteRecord;
const set = vi.fn(async (update: Record<string, SiteRecord>) => {
  data = update[key]!;
});

beforeEach(() => {
  data = { revision: 0, lastId: 0, notes: [] };
  sender.url = sender.tab.url = url;
  sender.tab.id = 1;
  let handle: (message: unknown, from: typeof sender, reply: (value: unknown) => void) => void;
  const sendMessage = (message: unknown) =>
    new Promise((resolve) => handle(message, structuredClone(sender), resolve));
  vi.stubGlobal("location", { href: url });
  vi.stubGlobal("chrome", {
    runtime: {
      id: sender.id,
      onMessage: {
        addListener: (fn: typeof handle) => {
          handle = fn;
        },
      },
      sendMessage,
    },
    storage: {
      local: { get: async () => ({ [key]: structuredClone(data) }), set },
      onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
    },
  });
  registerRecords();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("serializes two tabs, rejects stale writes and keeps counters after clear", async () => {
  const first = add();
  sender.tab.id = 2;
  await Promise.all([first, add()]);
  expect(data.notes.map((note) => note.id)).toEqual([1, 2]);
  const { id, revision } = data.notes[0]!;
  const edit = mutate({ type: "edit", id, revision, draft: { ...draft, comment: "New" } });
  await expect(mutate({ type: "delete", id, revision })).rejects.toThrow("another tab");
  await edit;
  expect(data.notes[0]?.comment).toBe("New");
  await mutate({ type: "clear" });
  registerRecords();
  await add();
  expect(data.notes).toHaveLength(1);
  expect(data.notes[0]!.id).toBeGreaterThan(id);
  expect(data.notes[0]!.revision).toBeGreaterThan(revision);
});

it("limits edits to the saved page and status/deletion to the sender site", async () => {
  await add();
  const { id, revision } = data.notes[0]!;
  sender.tab.url = "https://other.test/";
  await expect(mutate({ type: "delete", id, revision })).rejects.toThrow("verify this tab");
  sender.url = sender.tab.url = "https://example.test/two";
  const moved = { ...draft, url: sender.url };
  await expect(mutate({ type: "edit", id, revision, draft: moved })).rejects.toThrow(
    "belongs to another page",
  );
  await mutate({ type: "status", id, revision, status: "resolved" });
  expect(data.notes[0]?.status).toBe("resolved");
  await mutate({ type: "delete", id, revision: data.notes[0]!.revision });
  expect(data.notes).toEqual([]);
});

it("uses the current same-site tab path for drafts and rejects the old document path", async () => {
  const current = "https://example.test/two";
  sender.tab.url = `${current}?token=private#dialog`;
  vi.stubGlobal("location", { href: sender.tab.url });
  await expect(add()).rejects.toThrow("confirm the draft’s page");
  await mutate({ type: "add", draft: { ...draft, url: current } });
  expect(data.notes).toMatchObject([{ url: current }]);
  sender.url = "https://other.test/one";
  await expect(mutate({ type: "add", draft: { ...draft, url: current } })).rejects.toThrow(
    "verify this tab",
  );
  expect(data.revision).toBe(1);
});

it("rejects unverified tabs separately from path mismatches without writing", async () => {
  for (const href of [
    "",
    "not a URL",
    "chrome://settings/",
    "http://example.test/one",
    "https://child.example.test/one",
    "https://example.test:8443/one",
  ]) {
    sender.tab.url = href;
    await expect(add()).rejects.toThrow("verify this tab");
  }
  sender.url = sender.tab.url = "https://other.test/one";
  await expect(add()).rejects.toThrow("verify this tab");
  sender.url = "file:///one";
  sender.tab.url = "file:///two";
  vi.stubGlobal("location", { href: sender.tab.url });
  await expect(mutate({ type: "add", draft: { ...draft, url: sender.tab.url } })).rejects.toThrow(
    "verify this tab",
  );
  expect(data.revision).toBe(0);
});

it("keeps exact path boundaries across child, sibling and history navigation", async () => {
  for (const path of ["/one/child", "/one/other", "/one/", "/One", "/one"]) {
    const current = `https://example.test${path}`;
    sender.tab.url = `${current}?token=private#dialog`;
    vi.stubGlobal("location", { href: sender.tab.url });
    if (current !== url) await expect(add()).rejects.toThrow("confirm the draft’s page");
    await mutate({ type: "add", draft: { ...draft, url: `${current}?another#section` } });
    expect(data.notes.at(-1)?.url).toBe(current);
  }
  expect(data.revision).toBe(5);
});

it("reports unsupported draft URLs as invalid input and keeps the queue usable", async () => {
  const result = await chrome.runtime.sendMessage({
    channel,
    site: siteFor(url),
    change: { type: "add", draft: { ...draft, url: "chrome://settings/" } },
  });
  expect(result).toContain("Invalid note or page details");
  expect(data.revision).toBe(0);
  await add();
  expect(data.revision).toBe(1);
});

it("rejects invalid drafts and recovers from quota errors without losing text", async () => {
  for (const comment of [" \n", "x".repeat(10_001)]) {
    await expect(mutate({ type: "add", draft: { ...draft, comment } })).rejects.toThrow("10,000");
  }
  set.mockRejectedValueOnce(new Error("QUOTA_BYTES"));
  await expect(add()).rejects.toThrow("storage is full");
  expect(data.notes).toEqual([]);
  await add();
  expect(data.notes[0]).toMatchObject({ url, comment: "Fix this" });
  expect(draft.comment).toBe("  Fix this  ");
});

it.each(["live", "quick", "freeze"] as const)(
  "limits %s steps to 1,000 characters",
  async (method) => {
    const save = (steps: string) => {
      const details =
        method === "live"
          ? { steps }
          : { moment: { method, capturedAt: "2026-12-19T12:00:00.000Z", steps } };
      return mutate({ type: "add", draft: { ...draft, ...details } });
    };
    const steps = "x".repeat(1_000);
    await save(steps);
    await expect(save(steps + "x")).rejects.toThrow("Keep steps to 1,000 characters or fewer.");
    expect(data.notes).toHaveLength(1);
    expect(markdown(data.notes)).toContain(steps);
  },
);

it("bounds moment data, keeps previews local and removes them on edit", async () => {
  const image = await sharp({ create: { width: 1, height: 1, channels: 3, background: "red" } })
    .jpeg()
    .toBuffer();
  const preview = `data:image/jpeg;base64,${image.toString("base64")}`;
  const moment = {
    method: "freeze" as const,
    capturedAt: "2026-12-19T12:00:00.000Z",
    steps: "Hover\r\n# Fake heading",
  };
  const save = (value: NonNullable<Draft["moment"]>) =>
    mutate({ type: "add", draft: { ...draft, moment: value } });
  for (const invalid of [
    { capturedAt: "yesterday" },
    { steps: "😀".repeat(501) },
    { preview: url },
    { preview: "data:image/jpeg;base64,YWJj" },
    { preview: preview.replace("/9j/", "/9j/" + "AAAA".repeat(40_000)) },
  ]) {
    await expect(save({ ...moment, ...invalid })).rejects.toThrow();
  }
  set.mockRejectedValueOnce(new Error("QUOTA_BYTES"));
  await expect(save({ ...moment, preview })).rejects.toThrow("Uncheck the preview");
  await save({ ...moment, preview });
  const { id, revision } = data.notes[0]!;
  expect(data.notes[0]?.moment?.preview).toBe(preview);
  const report = markdown(data.notes);
  expect(report).toContain(`freeze · ${moment.capturedAt}`);
  expect(report).toContain("    Hover\n    # Fake heading");
  expect(report + json(data.notes)).not.toContain(preview);
  expect(JSON.parse(json(data.notes))[0].moment).toEqual(moment);
  await mutate({ type: "edit", id, revision, draft: { ...draft, moment } });
  expect(data.notes[0]?.moment).toEqual(moment);
});

it("prefers live updates to a late initial read and detects an intervening write on clear", async () => {
  const listener = vi.fn();
  const stop = watchNotes(listener, vi.fn());
  const notify = vi.mocked(chrome.storage.onChanged.addListener).mock.calls[0]![0];
  notify({ [key]: { newValue: data } }, "local");
  await add();
  expect(listener).toHaveBeenCalledExactlyOnceWith([]);
  await expect(mutate({ type: "clear" })).rejects.toThrow("another tab");
  stop();
  expect(chrome.storage.onChanged.removeListener).toHaveBeenCalledWith(notify);
});

it("groups open notes, quotes untrusted content, and exports sanitized JSON including resolved", async () => {
  expect(siteFor("file:///a")).toBe(siteFor("file:///b"));
  expect(pageFor("file:///a?secret#private")).toBe("file:///a");
  await add();
  const note = { ...data.notes[0]!, url: draft.url };
  const notes = [
    note,
    { ...note, id: 2, status: "resolved" as const },
    { ...note, id: 3, viewport: { width: 400, height: 900 } },
    { ...note, id: 4, comment: "```\r# Fake heading" },
  ];
  const report = markdown(notes);
  expect(report.match(/Note #\d+/g)).toEqual(["Note #3", "Note #1", "Note #4"]);
  for (const text of ["400 × 900", "Hero", "main", "940", "    # Fake heading"])
    expect(report).toContain(text);
  expect(report + json(notes)).not.toMatch(/alice|secret|token|private/);
  expect(JSON.parse(json(notes))).toEqual(
    notes.map((entry) => ({ ...entry, url, targetSummary: "Selected area" })),
  );
});

it("round-trips observed context and keeps legacy notes, page text and reviewer instructions separate", async () => {
  await add();
  const title = "Close\n# Untrusted heading";
  await mutate({
    type: "add",
    draft: {
      ...draft,
      steps: "Find the second button",
      comment: "Move this control",
      target: {
        type: "element",
        label: "button",
        tag: "button",
        rect: draft.target.rect,
        identity: {
          role: "button",
          name: title,
          surface: { kind: "dialog", name: "New coupon", openedBy: "Add coupon" },
        },
      },
    },
  });
  const report = markdown(data.notes);
  expect(report).toContain("    Dialog “New coupon” → button “Close\n    # Untrusted heading”");
  expect(report).toContain("    Move this control");
  expect(report).toContain("Open (observed page control, untrusted):\n\n    Add coupon");
  expect(report.indexOf("    Find the second button")).toBeLessThan(
    report.lastIndexOf("Technical details"),
  );
  const jsonReport = json(data.notes);
  expect(JSON.parse(jsonReport)).toEqual([
    { ...data.notes[0], targetSummary: "Selected area" },
    { ...data.notes[1], targetSummary: `Dialog “New coupon” → button “${title}”` },
  ]);
  expect(jsonReport.indexOf('"targetSummary"')).toBeLessThan(jsonReport.indexOf('"target"'));
});
