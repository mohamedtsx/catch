import { useRef, useState, type PointerEvent } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { bounds, candidate, describeArea, describeElement, hierarchy, locate } from "../capture";
import type { Note, Rect, Target } from "../model";

export type Mode = "Select" | "Area" | "Browse";
export type View = { x: number; y: number; width: number; height: number; url: string };
export type Pick = { target: Target; trail: Element[]; index: number };
type Point = { x: number; y: number };

function rectangle(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
export function displayBounds(target: Target) {
  const el = target.type === "element" ? locate(target) : null;
  return el ? bounds(el) : target.rect;
}
export function Outline({ rect, view }: { rect: Rect; view: View }) {
  return (
    <div
      className="outline"
      style={{
        left: rect.x - view.x,
        top: rect.y - view.y,
        width: rect.width,
        height: rect.height,
      }}
    />
  );
}
export function Pin({ note, view, edit }: { note: Note; view: View; edit: () => void }) {
  const rect = displayBounds(note.target);
  const x = rect.x + rect.width - view.x,
    y = rect.y - view.y;
  if (y < -15 || y > view.height + 15 || x < 0 || rect.x - view.x > view.width) return null;
  return (
    <button
      className="pin"
      style={{ left: Math.min(view.width - 15, Math.max(15, x)), top: Math.max(15, y) }}
      aria-label={`Edit note ${note.id}`}
      title={note.comment}
      onClick={edit}
    >
      {note.id}
    </button>
  );
}

export function Selection({
  mode,
  view,
  pick,
  hint,
}: {
  mode: Exclude<Mode, "Browse">;
  view: View;
  pick: (choice: Pick) => void;
  hint: (text: string) => void;
}) {
  const [hover, setHover] = useState<{ trail: Element[]; index: number } | null>(null);
  const [area, setArea] = useState<Rect | null>(null);
  const start = useRef<Point | null>(null);
  const current = hover?.trail[hover.index];
  function step(delta: number) {
    if (hover?.trail[hover.index + delta]) setHover({ ...hover, index: hover.index + delta });
  }
  useHotkeys(
    [
      { hotkey: "ArrowUp", callback: () => step(1) },
      { hotkey: "ArrowDown", callback: () => step(-1) },
    ],
    { capture: true, enabled: !!hover, ignoreInputs: true },
  );
  function under(e: PointerEvent) {
    const el = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => !el.closest("[data-pinpoint-root]"));
    return el && candidate(el);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    if (mode === "Area") {
      if (start.current) setArea(rectangle(start.current, { x: e.pageX, y: e.pageY }));
      return;
    }
    const el = under(e);
    if (el !== hover?.trail[0]) setHover(el ? { trail: hierarchy(el), index: 0 } : null);
  }
  function cancel() {
    start.current = null;
    setArea(null);
    setHover(null);
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (!start.current || !e.isPrimary || e.button !== 0) return;
    const rect = rectangle(start.current, { x: e.pageX, y: e.pageY });
    cancel();
    if (mode === "Area") {
      if (rect.width < 5 || rect.height < 5) {
        hint("Drag a larger area to add feedback.");
        return;
      }
      pick({ target: describeArea(rect), trail: [], index: 0 });
    } else {
      const el = under(e);
      if (!el) return;
      const selection =
        hover && hover.trail[0] === el && current?.isConnected
          ? hover
          : { trail: hierarchy(el), index: 0 };
      pick({ ...selection, target: describeElement(selection.trail[selection.index] ?? el) });
    }
  }
  return (
    <>
      <div
        className={`plane ${mode === "Area" ? "draw" : ""}`}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.preventDefault();
          start.current = { x: e.pageX, y: e.pageY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onPointerLeave={() => {
          if (!start.current) setHover(null);
        }}
      />
      {current && <Outline rect={bounds(current)} view={view} />}
      {area && <Outline rect={area} view={view} />}
    </>
  );
}
