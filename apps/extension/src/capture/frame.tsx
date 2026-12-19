import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { candidate, describeElement, hierarchy, snapshot, type FrozenTargets } from "./index";
import type { View, Pick } from "./Selection";
import type { Draft, Rect } from "../model";

type Moment = NonNullable<Draft["moment"]>;
export type Frame = {
  image: HTMLImageElement;
  view: View;
  moment: Moment;
  targets?: FrozenTargets;
};

// Capture only on a deliberate Browse command. Keep the page's hover and
// focus untouched until Chrome has returned pixels for this exact viewport.
const paint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
export function useFrame(
  enabled: boolean,
  measure: () => View,
  open: (pick: Pick, view: View) => void,
  notify: (text: string) => void,
) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [pending, setPending] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const pointer = useRef<Element | null>(null);
  useEffect(() => {
    if (!enabled || frame) return;
    function track(e: Event) {
      if (e.isTrusted && e.target instanceof Element)
        pointer.current = e.target.closest("[data-pinpoint-root]") ? null : e.target;
    }
    window.addEventListener("pointermove", track, true);
    window.addEventListener("pointerover", track, true);
    window.addEventListener("focusin", track, true);
    return () => {
      pointer.current = null;
      window.removeEventListener("pointermove", track, true);
      window.removeEventListener("pointerover", track, true);
      window.removeEventListener("focusin", track, true);
    };
  }, [enabled, frame]);

  async function take(method: Moment["method"], event: Event) {
    const bar = dock.current;
    if (!event.isTrusted || !enabled || !bar || bar.style.opacity || document.hidden) return;
    const view = measure();
    const href = location.href;
    const moment = { method, capturedAt: new Date().toISOString() };
    const quick = method === "quick";
    const el = pointer.current ?? document.activeElement;
    if (
      quick &&
      (!el?.isConnected ||
        el.matches("body,html,[data-pinpoint-root]") ||
        !el.matches(":hover,:focus") ||
        !el.getClientRects().length)
    ) {
      notify("Hover or focus a page element, then press Alt+Shift+Q.");
      return;
    }
    bar.style.opacity = "0";
    setPending(true);
    try {
      const trail =
        quick && el
          ? hierarchy(candidate(el))
              .slice(0, 12)
              .map((node) => describeElement(node))
          : [];
      if (quick && !trail.length) throw new Error();
      const targets = quick ? {} : { targets: snapshot(pointer.current ?? undefined) };
      await paint();
      await paint();
      if (!bar.isConnected || document.hidden) return;
      if (location.href !== href || (quick && !el?.matches(":hover,:focus"))) throw new Error();
      const pixels: unknown = await chrome.runtime.sendMessage("pinpoint:frame");
      if (typeof pixels !== "string" || !pixels.startsWith("data:image/png;base64,"))
        throw new Error();
      const image = new Image();
      image.src = pixels;
      await image.decode();
      if (!bar.isConnected || document.hidden) return;
      if (
        location.href !== href ||
        view.width !== innerWidth ||
        view.height !== innerHeight ||
        view.x !== scrollX ||
        view.y !== scrollY
      )
        throw new Error();
      setFrame({ view, image, moment, ...targets });
      if (trail[0]) open({ trail, target: trail[0], index: 0 }, view);
    } catch {
      notify("Couldn’t capture this tab. Keep it active and still, then retry or use Select.");
    } finally {
      bar.style.opacity = "";
      setPending(false);
    }
  }
  useHotkeys(
    [
      { hotkey: "Alt+Shift+Q", callback: (e) => void take("quick", e) },
      { hotkey: "Alt+Shift+Z", callback: (e) => void take("freeze", e) },
    ],
    {
      enabled: enabled && !pending && !frame,
      ignoreInputs: false,
      capture: true,
      requireReset: true,
    },
  );
  return { dock, frame, pending, take, resume: () => setFrame(null) };
}

// A native modal goes above page popovers and isolates keyboard navigation.
// The bitmap and hit coordinates stay in their original CSS pixel space.
export function FrozenView({
  frame,
  children,
  resume,
}: {
  frame: Frame;
  children: ReactNode;
  resume: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    canvas.current!.getContext("2d")!.drawImage(frame.image, 0, 0);
    el.showModal();
    el.querySelector("textarea")?.focus({ preventScroll: true });
    return () => el.close();
  }, [frame]);
  return (
    <dialog
      ref={dialog}
      className="frozen"
      aria-label="Frozen website view"
      onCancel={(e) => {
        e.preventDefault();
        resume();
      }}
    >
      <canvas
        aria-hidden="true"
        ref={canvas}
        width={frame.image.naturalWidth}
        height={frame.image.naturalHeight}
        style={{ width: frame.view.width, height: frame.view.height }}
      />
      {children}
    </dialog>
  );
}

// Map document CSS pixels to the actual bitmap, including browser zoom/HiDPI.
export function crop({ view, image }: Frame, rect: Rect) {
  const x = rect.x - view.x,
    y = rect.y - view.y;
  // Keep short labels next to edge-aligned fields intact on narrow screens.
  const left = x < 88 ? 0 : x - 64;
  const top = y < 80 ? 0 : y - 56;
  const right = x + rect.width + 64;
  const bottom = y + rect.height + 56;
  const w = (right > view.width - 24 ? view.width : right) - left;
  const h = (bottom > view.height - 24 ? view.height : bottom) - top;
  if (w <= 0 || h <= 0) return;
  const scale = Math.min(1.5, 560 / w, 320 / h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);
  ctx.drawImage(image, -left, -top, view.width, view.height);
  ctx.strokeStyle = "#ed006a";
  ctx.lineWidth = 2 / scale;
  ctx.strokeRect(x - left, y - top, rect.width, rect.height);
  for (const quality of [0.78, 0.5]) {
    const preview = canvas.toDataURL("image/jpeg", quality);
    if (preview.length <= 160_000 && preview.startsWith("data:image/jpeg;base64,")) return preview;
  }
}
