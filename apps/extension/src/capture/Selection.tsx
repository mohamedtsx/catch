import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import {
  bounds,
  candidate,
  describeArea,
  describeElement,
  hierarchy,
  pageHit,
  visibleTarget,
  type FrozenTargets,
} from "./index";
import type { Note, Rect, Target } from "../model";

export type Mode = "Select" | "Area" | "Browse";
export type View = { x: number; y: number; width: number; height: number; url: string };
type Hit = Element | Target;
export type Pick = { target: Target; trail: Hit[]; index: number };
type Point = { x: number; y: number };

function rectangle(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
export function displayBounds(note: Note) {
  if (note.target.type === "area") return note.moment ? null : note.target.rect;
  const el = visibleTarget(note.target);
  return el ? bounds(el) : null;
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
export function Pin({
  note,
  view,
  edit,
  frozen,
  passive,
}: {
  note: Note;
  view: View;
  edit: () => void;
  frozen: boolean;
  passive: boolean;
}) {
  const rect = frozen ? note.target.rect : displayBounds(note);
  if (!rect) return null;
  const x = rect.x + rect.width - view.x,
    y = rect.y - view.y;
  if (y < -15 || y > view.height + 15 || x < 0 || rect.x - view.x > view.width) return null;
  const style = { left: Math.min(view.width - 15, Math.max(15, x)), top: Math.max(15, y) };
  if (passive)
    return (
      <span className="pin pointer-events-none!" aria-hidden="true" style={style}>
        {note.id}
      </span>
    );
  return (
    <button
      className="pin"
      style={style}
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
  frozen,
}: {
  mode: Exclude<Mode, "Browse">;
  view: View;
  pick: (choice: Pick) => void;
  hint: (text: string) => void;
  frozen: FrozenTargets | undefined;
}) {
  const [hover, setHover] = useState<{ trail: Hit[]; index: number } | null>(null);
  const [area, setArea] = useState<Rect | null>(null);
  const start = useRef<Point | null>(null);
  const plane = useRef<HTMLDivElement>(null);
  const keyboard = frozen && mode === "Select" && frozen.trails.length > 0;
  useLayoutEffect(() => {
    if (keyboard) plane.current?.focus({ preventScroll: true });
  }, [keyboard]);
  const current = hover?.trail[hover.index];
  function step(delta: number) {
    if (hover?.trail[hover.index + delta]) setHover({ ...hover, index: hover.index + delta });
  }
  function cycle(delta: number) {
    if (!frozen?.trails.length) return;
    const { trails } = frozen;
    const i = hover ? trails.findIndex((t) => t === hover.trail) : delta === 1 ? -1 : 0;
    setHover({ trail: trails[(i + delta + trails.length) % trails.length]!, index: 0 });
  }
  useHotkeys(
    [
      { hotkey: "ArrowUp", callback: () => step(1) },
      { hotkey: "ArrowDown", callback: () => step(-1) },
    ],
    { capture: true, enabled: !!hover, ignoreInputs: true },
  );
  function under(e: PointerEvent) {
    if (frozen) return frozen.at(e.clientX, e.clientY);
    const el = pageHit(e.clientX, e.clientY);
    return el ? hierarchy(candidate(el)) : [];
  }
  function point(e: PointerEvent) {
    return { x: e.clientX + view.x, y: e.clientY + view.y };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    if (mode === "Area") {
      if (start.current) setArea(rectangle(start.current, point(e)));
      return;
    }
    const trail = under(e);
    if (trail[0] !== hover?.trail[0]) setHover(trail.length ? { trail, index: 0 } : null);
  }
  function cancel() {
    start.current = null;
    setArea(null);
    setHover(null);
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    if (!start.current || !e.isPrimary || e.button !== 0) return;
    const rect = rectangle(start.current, point(e));
    cancel();
    if (mode === "Area") {
      if (rect.width < 5 || rect.height < 5) {
        hint("Drag a larger area to add feedback.");
        return;
      }
      pick({ target: frozen ? frozen.area(rect) : describeArea(rect), trail: [], index: 0 });
    } else {
      const trail = under(e);
      const index = hover && hover.trail[0] === trail[0] ? hover.index : 0;
      const hit = trail[index];
      if (!hit) {
        hint("No reliable element here. Draw an area instead.");
        return;
      }
      pick({ trail, index, target: hit instanceof Element ? describeElement(hit) : hit });
    }
  }
  return (
    <>
      <div
        ref={plane}
        tabIndex={keyboard ? 0 : undefined}
        role={keyboard ? "button" : undefined}
        aria-label={
          keyboard
            ? "Frozen elements. Left and right arrows choose an element. Enter adds a note."
            : undefined
        }
        onKeyDown={(e) => {
          if (!keyboard) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            cycle(e.key === "ArrowLeft" ? -1 : 1);
          else if (e.key === "Enter" || e.key === " ") {
            const trail = hover?.trail ?? frozen.trails[0]!;
            const index = hover?.index ?? 0;
            const target = trail[index];
            if (target && !(target instanceof Element)) pick({ target, trail, index });
          } else return;
          e.preventDefault();
        }}
        className={`plane ${mode === "Area" ? "draw" : ""}`}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.preventDefault();
          start.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onPointerLeave={() => {
          if (!start.current) setHover(null);
        }}
      />
      {keyboard && (
        <span className="sr-only" role="status">
          {current && !(current instanceof Element) && `${current.label} ${current.excerpt ?? ""}`}
        </span>
      )}
      {current && (
        <Outline rect={current instanceof Element ? bounds(current) : current.rect} view={view} />
      )}
      {area && <Outline rect={area} view={view} />}
    </>
  );
}
