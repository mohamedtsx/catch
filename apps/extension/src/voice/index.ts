import { EDITOR, isVoiceEvent } from "./protocol";

export function startVoice(callbacks: {
  onText(text: string): void;
  onStatus(message: string): void;
  onEnd(): void;
}): () => void {
  let port: chrome.runtime.Port | undefined;
  let ended = false;

  function finish(message: string) {
    if (ended) return;
    ended = true;
    port?.disconnect();
    callbacks.onStatus(message);
    callbacks.onEnd();
  }

  const stop = () => finish("Dictation stopped.");
  try {
    port = chrome.runtime.connect({ name: EDITOR });
    port.onMessage.addListener((message: unknown) => {
      if (ended || !isVoiceEvent(message)) return;
      if (message.kind === "text") callbacks.onText(message.value);
      else if (message.kind === "status") callbacks.onStatus(message.value);
      else finish(message.value);
    });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      finish("Dictation disconnected. Continue typing or try again.");
    });
  } catch {
    // Give the caller time to store the stop handle before onEnd clears it.
    queueMicrotask(() => finish("Dictation unavailable. Continue typing or reload the page."));
    return stop;
  }
  callbacks.onStatus("Opening dictation…");
  return stop;
}
