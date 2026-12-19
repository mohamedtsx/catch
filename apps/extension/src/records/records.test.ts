import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Draft } from "../model";
import { json, markdown, mutate, pageFor, siteFor, watchNotes } from "./index";
import { keyFor, type SiteRecord } from "./shared";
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
  await expect(mutate({ type: "delete", id, revision })).rejects.toThrow("page changed");
  sender.url = sender.tab.url = "https://example.test/two";
  const moved = { ...draft, url: sender.url };
  await expect(mutate({ type: "edit", id, revision, draft: moved })).rejects.toThrow(
    "page changed",
  );
  await mutate({ type: "status", id, revision, status: "resolved" });
  expect(data.notes[0]?.status).toBe("resolved");
  await mutate({ type: "delete", id, revision: data.notes[0]!.revision });
  expect(data.notes).toEqual([]);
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
  expect(report.match(/Note #\d+/g)).toEqual(["Note #1", "Note #4", "Note #3"]);
  for (const text of ["400 × 900", "Hero", "main", "940", "    # Fake heading"])
    expect(report).toContain(text);
  expect(report + json(notes)).not.toMatch(/alice|secret|token|private/);
  expect(JSON.parse(json(notes))).toEqual(notes.map((entry) => ({ ...entry, url })));
});
