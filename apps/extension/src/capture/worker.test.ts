import { afterEach, expect, it, vi } from "vitest";
import { registerFrames } from "./worker";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("only returns a frame to its active top-level tab, even across a switch back", async () => {
  const url = "https://site.test/";
  const tab = { id: 7, windowId: 2, active: true, url };
  const sender = { id: "extension", url, tab, frameId: 0 };
  const onMessage = { addListener: vi.fn() };
  const onActivated = { addListener: vi.fn(), removeListener: vi.fn() };
  const captureVisibleTab = vi.fn(async () => "pixels");
  const query = vi.fn(async () => [tab]);
  vi.stubGlobal("chrome", {
    runtime: { id: sender.id, onMessage },
    tabs: { onActivated, captureVisibleTab, query },
  });
  registerFrames();
  const request = (from = sender) =>
    new Promise((reply) => onMessage.addListener.mock.calls[0]![0]("pinpoint:frame", from, reply));
  expect(await request({ ...sender, frameId: 1 })).toBeUndefined();
  expect(await request({ ...sender, id: "other" })).toBeUndefined();
  expect(await request({ ...sender, url: "https://other.test/" })).toBeUndefined();
  expect(
    await request({ ...sender, url: "file:///one", tab: { ...tab, url: "file:///two" } }),
  ).toBeUndefined();
  query.mockResolvedValueOnce([{ ...tab, id: 8 }]);
  expect(await request()).toBeUndefined();
  query.mockResolvedValueOnce([{ ...tab, url: `${url}elsewhere` }]);
  expect(await request()).toBeUndefined();
  expect(captureVisibleTab).not.toHaveBeenCalled();
  captureVisibleTab.mockImplementationOnce(async () => {
    onActivated.addListener.mock.calls.at(-1)![0]({ windowId: tab.windowId });
    return "discard";
  });
  expect(await request()).toBeUndefined();
  captureVisibleTab.mockRejectedValueOnce(new Error("Permission denied"));
  expect(await request()).toBeNull();
  expect(await request()).toBe("pixels");
  expect(await request({ ...sender, url: `${url}original` })).toBe("pixels");
  expect(onActivated.removeListener.mock.calls).toEqual(onActivated.addListener.mock.calls);
});
