import { createRoot } from "react-dom/client";
import { App } from "./overlay/App";
import css from "./overlay/style.css?inline";

// This global belongs to Chrome's isolated world and survives repeated injections.
const scope = globalThis as typeof globalThis & { closePinpoint?: () => void };
function mount() {
  const host = document.createElement("div");
  host.dataset.pinpointRoot = "";
  // React Aria sheets see the shadow host as the focus target. Mark it as
  // overlay UI so their focus scope lets the note editor receive keystrokes.
  host.dataset.reactAriaTopLayer = "true";
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important";
  const shadow = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  shadow.adoptedStyleSheets = [sheet];
  const shell = document.createElement("div");
  shell.className = "shell";
  shadow.append(shell);
  document.documentElement.append(host);
  const root = createRoot(shell);
  const close = () => {
    if (scope.closePinpoint !== close) return;
    delete scope.closePinpoint;
    observer.disconnect();
    window.removeEventListener("pagehide", close);
    root.unmount();
    host.remove();
  };
  const observer = new MutationObserver(() => {
    if (!host.isConnected) close();
  });
  observer.observe(document.documentElement, { childList: true });
  window.addEventListener("pagehide", close);
  scope.closePinpoint = close;
  root.render(<App close={close} />);
}

if (scope.closePinpoint) scope.closePinpoint();
else mount();
