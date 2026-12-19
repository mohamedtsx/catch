// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { startVoice } from "./index";
import { POPUP } from "./protocol";
import { registerVoice } from "./worker";

function event<T = void>() {
  const addListener = vi.fn<(listener: (arg: T) => void) => void>();
  return { addListener, emit: (arg: T) => addListener.mock.calls.forEach(([fn]) => fn(arg)) };
}

// Wire the actual editor, worker and window together with paired in-memory ports.
async function open(permission = "granted", wrongUrl = false) {
  vi.resetModules();
  document.body.innerHTML = readFileSync("apps/extension/public/voice.html", "utf8");
  vi.spyOn(window, "close").mockImplementation(() => {});
  const onConnect = event<unknown>();
  const onRemoved = event<number>();
  const create = vi.fn(async ({ url }: { url: string }) => ({ id: 7, url }));
  const remove = vi.fn(async () => {});
  function connect({ name }: { name: string }) {
    const client = { onMessage: event<unknown>(), onDisconnect: event() };
    const worker = { onMessage: event<unknown>(), onDisconnect: event() };
    const popup = name === POPUP;
    const url = popup && !wrongUrl ? create.mock.calls[0]![0].url : "https://example.org/";
    const sender = { id: "test", url, frameId: 0, tab: { id: popup ? 2 : 1, windowId: 7 } };
    queueMicrotask(() =>
      onConnect.emit({
        ...worker,
        name,
        sender,
        postMessage: client.onMessage.emit,
        disconnect: client.onDisconnect.emit,
      }),
    );
    return { ...client, postMessage: worker.onMessage.emit, disconnect: worker.onDisconnect.emit };
  }
  const runtime = {
    id: "test",
    connect,
    onConnect,
    getURL: (path: string) => `chrome-extension://test/${path}`,
  };
  vi.stubGlobal("chrome", { runtime, tabs: { onRemoved }, windows: { create, remove } });
  const trackStop = vi.fn();
  const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: trackStop }] }));
  vi.stubGlobal("navigator", {
    permissions: { query: async () => ({ state: permission }) },
    mediaDevices: { getUserMedia },
  });
  const speech = {
    start: vi.fn(),
    stop: vi.fn(),
    abort: vi.fn(),
    onstart: vi.fn(),
    onresult: vi.fn(),
    onend: vi.fn(),
    onerror: vi.fn(),
  };
  vi.stubGlobal("webkitSpeechRecognition", function () {
    return speech;
  });
  registerVoice();
  const callbacks = { onText: vi.fn(), onStatus: vi.fn(), onEnd: vi.fn() };
  const stop = startVoice(callbacks);
  await import("./window");
  await Promise.resolve();
  return { ...callbacks, speech, onRemoved, remove, stop, getUserMedia, trackStop };
}

afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  document.body.className = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("delivers only new finals to this draft, including the last result on Stop", async () => {
  const { speech, onStatus, onText, onEnd } = await open();
  speech.onstart();
  expect(onStatus).toHaveBeenLastCalledWith("Listening…");
  const first = { isFinal: true, 0: { transcript: " One " } };
  const last = { isFinal: false, 0: { transcript: "Two" } };
  speech.onresult({ resultIndex: 0, results: [first, last] });
  expect(onText.mock.calls).toEqual([["One"]]);
  document.querySelector<HTMLButtonElement>("#stop")!.click();
  expect(speech.stop).toHaveBeenCalledOnce();
  last.isFinal = true;
  speech.onresult({ resultIndex: 0, results: [first, last] });
  speech.onend();
  speech.onresult({ resultIndex: 2, results: [first, last, last] });
  expect(onText.mock.calls).toEqual([["One"], ["Two"]]);
  expect(onEnd).toHaveBeenCalledOnce();
});

it("does not start speech from a mismatched popup", async () => {
  const { speech, stop } = await open("granted", true);
  expect(speech.start).not.toHaveBeenCalled();
  expect(window.close).toHaveBeenCalledOnce();
  stop();
});

it("releases a late permission grant if the draft was dismissed", async () => {
  const { stop, getUserMedia, trackStop, speech } = await open("prompt");
  expect(getUserMedia).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>("#start")!.click();
  stop();
  await Promise.resolve();
  expect(trackStop).toHaveBeenCalledOnce();
  expect(speech.start).not.toHaveBeenCalled();
});

it("aborts on tab removal and ignores duplicate cleanup", async () => {
  const { speech, onRemoved, remove, stop } = await open();
  expect(speech.start).toHaveBeenCalledOnce();
  onRemoved.emit(1);
  stop();
  expect(speech.abort).toHaveBeenCalledOnce();
  expect(remove).toHaveBeenCalledExactlyOnceWith(7);
});

it.each(["denied", "network"])("returns to typing after %s", async (reason) => {
  const { speech, onEnd, onStatus } = await open(reason === "denied" ? "denied" : "granted");
  if (reason === "network") speech.onerror({ error: reason });
  else expect(speech.start).not.toHaveBeenCalled();
  expect(onStatus).toHaveBeenLastCalledWith(expect.stringMatching(/continue typing/i));
  expect(onEnd).toHaveBeenCalledOnce();
});
