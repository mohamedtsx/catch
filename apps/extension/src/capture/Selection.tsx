import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import {
  bounds,
  candidate,
  describeArea,
  describeElement,
  hierarchy,
  keyboardElements,
  pageHit,
  visibleElement,
  visibleTarget,
  type FrozenTargets,
} from "./index";
import type { Note, Rect, Target } from "../model";
import { targetLabel } from "../target-label";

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
  frame = false,
  focus = false,
}: {
  mode: Exclude<Mode, "Browse">;
  view: View;
  pick: (choice: Pick) => void;
  hint: (text: string) => void;
  frozen: FrozenTargets | undefined;
  frame?: boolean;
  focus?: boolean;
}) {
  const [hover, setHover] = useState<{ trail: Hit[]; index: number } | null>(null);
  const [area, setArea] = useState<Rect | null>(null);
  const start = useRef<Point | null>(null);
  const plane = useRef<HTMLDivElement>(null);
  const keyboard = mode === "Select" && (!frame || Boolean(frozen?.trails.length));
  useLayoutEffect(() => {
    if (focus || (keyboard && frame)) plane.current?.focus({ preventScroll: true });
  }, [keyboard, frame, focus]);
  const current = hover?.trail[hover.index];
  const focused =
    current && keyboard
      ? targetLabel(current instanceof Element ? describeElement(current, 0) : current)
      : null;
  function step(delta: number) {
    if (hover?.trail[hover.index + delta]) setHover({ ...hover, index: hover.index + delta });
  }
  function cycle(delta: number) {
    const trails = frozen?.trails ?? keyboardElements().map(hierarchy);
    if (!trails.length) {
      hint("No visible controls or headings to choose.");
      return;
    }
    const active = trails.findIndex((trail) => trail[0] === hover?.trail[0]);
    const index =
      active < 0
        ? delta === 1
          ? 0
          : trails.length - 1
        : (active + delta + trails.length) % trails.length;
    setHover({ trail: trails[index]!, index: 0 });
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
      const target = frozen
        ? frozen.area(rect)
        : frame
          ? ({ type: "area", label: "Area", rect } as const)
          : describeArea(rect);
      pick({ target, trail: [], index: 0 });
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
        tabIndex={keyboard ? 0 : focus ? -1 : undefined}
        role={keyboard ? "button" : undefined}
        aria-label={
          keyboard
            ? "Choose a target. Left and right arrows move between targets. Enter selects."
            : undefined
        }
        onKeyDown={(e) => {
          if (!keyboard) return;
          if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            cycle(e.key === "ArrowLeft" ? -1 : 1);
          else if (e.key === "Enter" || e.key === " ") {
            const trail =
              hover?.trail ??
              frozen?.trails[0] ??
              keyboardElements().slice(0, 1).flatMap(hierarchy);
            const index = hover?.index ?? 0;
            const target = trail[index];
            if (target instanceof Element) {
              if (visibleElement(target)) pick({ target: describeElement(target), trail, index });
              else hint("That target is no longer visible. Choose another.");
            } else if (target) pick({ target, trail, index });
            else hint("No visible controls or headings to choose.");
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
          {focused && [focused.title, focused.subtitle].filter(Boolean).join(" · ")}
        </span>
      )}
      {current && (
        <Outline rect={current instanceof Element ? bounds(current) : current.rect} view={view} />
      )}
      {area && <Outline rect={area} view={view} />}
    </>
  );
}
