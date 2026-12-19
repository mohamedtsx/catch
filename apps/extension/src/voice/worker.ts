import { EDITOR, POPUP, isVoiceEvent, type VoiceEvent } from "./protocol";

type Session = {
  editor: chrome.runtime.Port;
  tabId: number;
  url: string;
  timeout: ReturnType<typeof setTimeout>;
  popup?: chrome.runtime.Port;
  windowId?: number;
};

function send(port: chrome.runtime.Port, message: VoiceEvent | "ready"): boolean {
  try {
    port.postMessage(message);
    return true;
  } catch {
    // A tab can disappear before Chrome delivers its disconnect event.
    return false;
  }
}

export function registerVoice(): void {
  let active: Session | undefined;
  const unavailable = "Could not open dictation. Continue typing or try again.";

  function end(session: Session, value?: string) {
    if (active !== session) return;
    active = undefined;
    clearTimeout(session.timeout);
    if (value) send(session.editor, { kind: "end", value });
    session.editor.disconnect();
    session.popup?.disconnect();
    if (session.windowId !== undefined) {
      void chrome.windows.remove(session.windowId).catch(() => {});
    }
  }

  // Either the popup port or windows.create can arrive first.
  function pair(session: Session) {
    if (!session.popup || session.windowId === undefined) return;
    if (session.popup.sender?.tab?.windowId !== session.windowId) return end(session, unavailable);
    clearTimeout(session.timeout);
    session.popup.onMessage.addListener((message: unknown) => {
      if (active !== session || !isVoiceEvent(message)) return;
      if (message.kind === "end") end(session, message.value);
      else if (!send(session.editor, message)) end(session);
    });
    if (!send(session.popup, "ready")) end(session, unavailable);
  }

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== EDITOR && port.name !== POPUP) return;
    const sender = port.sender;
    const tabId = sender?.tab?.id;
    if (sender?.id !== chrome.runtime.id || sender.frameId !== 0 || tabId === undefined)
      return port.disconnect();
    if (port.name === POPUP) {
      const session = active;
      if (!session || session.popup || sender.url !== session.url) return port.disconnect();
      session.popup = port;
      port.onDisconnect.addListener(() => end(session, "Dictation window closed."));
      return pair(session);
    }
    if (!/^(https?|file):\/\//.test(sender.url ?? "")) return port.disconnect();
    if (active) {
      send(port, { kind: "end", value: "Stop the other dictation first, or continue typing." });
      return port.disconnect();
    }
    const session: Session = {
      editor: port,
      tabId,
      url: chrome.runtime.getURL(`voice.html?session=${crypto.randomUUID()}`),
      timeout: setTimeout(() => end(session, unavailable), 15_000),
    };
    active = session;
    port.onDisconnect.addListener(() => end(session));
    void chrome.windows
      .create({ type: "popup", url: session.url, focused: true, width: 420, height: 360 })
      .then((popup) => {
        if (popup?.id === undefined) return end(session, unavailable);
        if (active !== session) return chrome.windows.remove(popup.id);
        session.windowId = popup.id;
        pair(session);
      })
      .catch(() => end(session, unavailable));
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    if (active?.tabId === tabId) end(active);
    else if (active?.popup?.sender?.tab?.id === tabId) end(active, "Dictation window closed.");
  });
}
