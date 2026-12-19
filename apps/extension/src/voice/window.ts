import { POPUP, type VoiceEvent } from "./protocol";

// lib.dom includes the result and error events but not Chrome's recognizer.
type Recognizer = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: () => void;
  onend: () => void;
  onerror: (event: SpeechRecognitionErrorEvent) => void;
  onresult: (event: SpeechRecognitionEvent) => void;
  start(): void;
  stop(): void;
  abort(): void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognizer;
  webkitSpeechRecognition?: new () => Recognizer;
};

const speech = window as SpeechWindow;
const Recognition = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
const title = document.querySelector("h1")!;
const start = document.querySelector<HTMLButtonElement>("#start")!;
const stop = document.querySelector<HTMLButtonElement>("#stop")!;
const port = chrome.runtime.connect({ name: POPUP });
const denied = "Microphone access blocked. Allow access for Pinpoint or continue typing.";
const unavailable = "Dictation unavailable in this browser. Continue typing.";
const noMic = "No microphone available. Check your input device or continue typing.";
const errors: Partial<Record<SpeechRecognitionErrorCode, string>> = {
  "not-allowed": denied,
  "service-not-allowed": "Speech recognition is blocked. Continue typing.",
  "audio-capture": noMic,
  "no-speech": "No speech detected. Try again or continue typing.",
  network: "Speech service unavailable. Check your connection or continue typing.",
};

let recognizer: Recognizer | undefined;
let ended = false;
let listening = false;
let heartbeat: number | undefined;
let stopTimeout: number | undefined;

function finish(value?: string) {
  if (ended) return;
  ended = true;
  clearInterval(heartbeat);
  clearTimeout(stopTimeout);
  try {
    recognizer?.abort();
  } catch {
    // Some implementations reject abort after a failed start.
  }
  if (value) send({ kind: "end", value });
}

function close() {
  finish();
  port.disconnect();
  window.close();
}

function send(message: VoiceEvent | "active") {
  try {
    port.postMessage(message);
  } catch {
    close();
  }
}

function status(heading: string, value = heading) {
  title.textContent = heading;
  send({ kind: "status", value });
}

async function begin(requestAccess: boolean) {
  if (!Recognition || ended) return;
  start.hidden = true;
  if (requestAccess) {
    status("Allow microphone access", "Allow microphone access in the Pinpoint window.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Recognition owns its own capture. Release even if cancelled during the prompt.
      for (const track of stream.getTracks()) track.stop();
    } catch (error) {
      return finish(
        error instanceof DOMException && error.name === "NotAllowedError" ? denied : noMic,
      );
    }
  }
  if (ended) return;
  try {
    recognizer = new Recognition();
    recognizer.lang = navigator.language;
    recognizer.continuous = true;
    recognizer.interimResults = false;
    recognizer.onstart = () => {
      if (ended) return;
      listening = true;
      document.body.classList.add("listening");
      stop.textContent = "Stop listening";
      status("Listening…");
    };
    let next = 0;
    recognizer.onresult = ({ resultIndex, results }) => {
      for (let i = Math.max(next, resultIndex); !ended && i < results.length; i++) {
        const result = results[i];
        if (!result?.isFinal) continue;
        next = i + 1;
        const value = result[0]?.transcript.trim();
        if (value) send({ kind: "text", value });
      }
    };
    recognizer.onerror = ({ error }) => finish(errors[error] ?? unavailable);
    recognizer.onend = () => finish("Dictation stopped.");
    status("Starting dictation…");
    if (!ended) recognizer.start();
  } catch {
    finish(unavailable);
  }
}

async function ready() {
  if (!Recognition || !navigator.mediaDevices?.getUserMedia) return finish(unavailable);
  // Open ports alone don't keep an MV3 worker alive during a pause in speech.
  heartbeat = window.setInterval(() => send("active"), 20_000);
  const permission = await navigator.permissions
    ?.query({ name: "microphone" })
    .catch(() => undefined);
  if (ended) return;
  if (permission?.state === "denied") return finish(denied);
  if (permission?.state === "granted") return begin(false);
  status("Start dictation", "Choose Start listening in the Pinpoint window.");
  start.hidden = false;
  start.addEventListener("click", () => void begin(true), { once: true });
  start.focus();
}

stop.addEventListener("click", () => {
  if (!listening || !recognizer) return finish("Dictation cancelled.");
  stop.disabled = true;
  document.body.classList.remove("listening");
  status("Finishing…", "Finishing dictation…");
  // Allow the service to return its last final result, but never wait indefinitely.
  stopTimeout = window.setTimeout(() => finish("Dictation stopped."), 3_000);
  try {
    recognizer.stop();
  } catch {
    finish("Dictation stopped.");
  }
});
window.addEventListener("pagehide", () => {
  finish();
  port.disconnect();
});
port.onDisconnect.addListener(() => {
  void chrome.runtime.lastError;
  close();
});
port.onMessage.addListener((message: unknown) => {
  if (message === "ready" && !ended && heartbeat === undefined) void ready();
});
