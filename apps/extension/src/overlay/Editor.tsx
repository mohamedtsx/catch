import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { ArrowUp, ChevronDown, ChevronUp, Mic, Square, Trash2, X } from "lucide-react";
import { bounds, describeElement, visibleTarget } from "../capture";
import { crop, type Frame } from "../capture/frame";
import type { Draft, Note, Target } from "../model";
import { targetLabel, targetSummary } from "../target-label";
import { startVoice } from "../voice";
import { Outline, type Pick, type View } from "../capture/Selection";
import type { Preferences } from "../voice/Options";

export type Session = Pick & {
  note?: Note;
  url: string;
  viewport: Draft["viewport"];
  retargeted?: boolean;
};
type Props = {
  session: Session;
  frame: Frame | null;
  view: View;
  prefs: Preferences;
  changingTarget: boolean;
  chooseTarget: () => void;
  chooseAncestor: (pick: Pick) => void;
  cancel: () => void;
  save: (draft: Draft) => Promise<void>;
  remove: () => Promise<void>;
};
export function Editor({
  session,
  view,
  frame,
  prefs,
  changingTarget,
  chooseTarget,
  chooseAncestor,
  cancel,
  save,
  remove,
}: Props) {
  const { note, trail, index, target } = session;
  const { title, subtitle, openedBy } = targetLabel(target);
  const [text, setText] = useState(note?.comment ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [voice, setVoice] = useState("");
  const [listening, setListening] = useState(false);
  const [consent, setConsent] = useState(false);
  const stop = useRef<(() => void) | undefined>(undefined);
  const input = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field || CSS.supports("field-sizing", "content")) return;
    // Chrome versions before field-sizing still support Catch.
    const scrollTop = field.scrollTop;
    field.style.height = "0";
    field.style.height = `${field.scrollHeight}px`;
    field.scrollTop = scrollTop;
  }, [text, view.width, changingTarget]);
  const moment = (session.retargeted ? undefined : note?.moment) ?? frame?.moment;
  const [steps, setSteps] = useState(note?.steps ?? note?.moment?.steps ?? "");
  const [retainedTarget, setRetainedTarget] = useState<Target | undefined>(
    note?.moment?.preview ? target : undefined,
  );
  const retain = retainedTarget === target;
  const preview = useMemo(
    () => moment?.preview ?? (frame && crop(frame, target.rect)),
    [moment, frame, target],
  );
  const live = !frame && visibleTarget(target);
  const rect =
    frame || (target.type === "area" && !moment) ? target.rect : live ? bounds(live) : null;
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el || changingTarget) return;
    if (!rect) {
      el.style.left = "50%";
      el.style.top = "50%";
      return;
    }
    const anchor = {
      getBoundingClientRect: () =>
        new DOMRect(rect.x - view.x, rect.y - view.y, rect.width, rect.height),
    };
    return autoUpdate(anchor, el, () => {
      void computePosition(anchor, el, {
        strategy: "fixed",
        placement: "right",
        middleware: [
          offset(14),
          flip({ crossAxis: false, fallbackPlacements: ["left", "bottom", "top"] }),
          shift({ crossAxis: true, padding: { top: 10, right: 10, left: 10, bottom: 90 } }),
        ],
      }).then(({ x, y }) => Object.assign(el.style, { left: `${x}px`, top: `${y}px` }));
    });
  }, [rect?.x, rect?.y, rect?.width, rect?.height, view, changingTarget]);
  function dictate() {
    setConsent(false);
    setVoice("Opening dictation…");
    setListening(true);
    stop.current = startVoice({
      onText: (phrase) => setText((old) => `${old}${old && !/\s$/.test(old) ? " " : ""}${phrase}`),
      onStatus: setVoice,
      onEnd: () => {
        stop.current = undefined;
        setListening(false);
        input.current?.focus({ preventScroll: true });
      },
    });
  }
  useEffect(() => {
    if (prefs.voice && prefs.auto && !note) dictate();
    return () => stop.current?.();
  }, [prefs.voice, prefs.auto, note]);
  function changeTarget(next: number) {
    const el = trail[next];
    if (!el || (el instanceof Element && !el.isConnected)) return;
    chooseAncestor({
      trail,
      index: next,
      target: el instanceof Element ? describeElement(el) : el,
    });
    setRetainedTarget(undefined);
    input.current?.focus({ preventScroll: true });
  }
  async function submit(deleting = false) {
    if (busy) return;
    if (!deleting && !text.trim()) {
      setError("Write a comment before saving.");
      input.current?.focus();
      return;
    }
    setBusy(true);
    stop.current?.();
    try {
      if (deleting) await remove();
      else {
        const draft: Draft = {
          url: session.url,
          viewport: session.viewport,
          target,
          comment: text.trim(),
        };
        if (moment) {
          draft.moment = { method: moment.method, capturedAt: moment.capturedAt };
          if (steps.trim()) draft.moment.steps = steps.trim();
          if (retain && preview) draft.moment.preview = preview;
        } else if (steps.trim()) draft.steps = steps.trim();
        await save(draft);
      }
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Could not save. Your draft is still here.");
    }
  }
  useHotkeys(
    [
      { hotkey: "Escape", callback: cancel },
      { hotkey: "Alt+ArrowUp", callback: () => changeTarget(index + 1) },
      { hotkey: "Alt+ArrowDown", callback: () => changeTarget(index - 1) },
    ],
    { enabled: !busy && !changingTarget, ignoreInputs: false, capture: true },
  );
  if (changingTarget) return null;
  const stepsField = (
    <input
      type="text"
      aria-label="Steps to reproduce"
      placeholder="How to reach this state (optional)"
      value={steps}
      maxLength={500}
      onChange={(e) => setSteps(e.target.value)}
    />
  );
  return (
    <>
      <div className="fixed inset-0 pointer-events-auto" />
      {rect && <Outline rect={rect} view={view} />}
      <div
        className="panel editor"
        role="dialog"
        aria-label="Feedback editor"
        ref={panel}
        style={rect ? {} : { transform: "translate(-50%,-50%)" }}
      >
        <div className="row">
          <span className="number">{note?.id ?? "+"}</span>
          <div className="target-heading">
            <strong className="note-title" title={title}>
              <bdi>{title}</bdi>
            </strong>
            {subtitle && (
              <span className="target-context" title={subtitle}>
                <bdi>{subtitle}</bdi>
              </span>
            )}
          </div>
          <button aria-label="Cancel editing" title="Cancel · Esc" disabled={busy} onClick={cancel}>
            <X />
          </button>
        </div>
        <div className="target-tools row">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              stop.current?.();
              chooseTarget();
            }}
          >
            Change target
          </button>
          {trail.length > 1 && (
            <>
              <select
                className="target ml-auto"
                aria-label="Element hierarchy"
                title="Element hierarchy"
                value={index}
                disabled={busy}
                onChange={(e) => changeTarget(Number(e.target.value))}
              >
                {trail.map((el, i) => (
                  <option key={i} value={i}>
                    {i === index
                      ? title
                      : el instanceof Element
                        ? `${el.localName}${el.id ? `#${el.id}` : ""}`
                        : targetLabel(el).title}
                  </option>
                ))}
              </select>
              <button
                aria-label="Select parent element"
                title="Parent · Alt+↑"
                disabled={busy || index >= trail.length - 1}
                onClick={() => changeTarget(index + 1)}
              >
                <ChevronUp />
              </button>
              <button
                aria-label="Select child element"
                title="Child · Alt+↓"
                disabled={busy || !index}
                onClick={() => changeTarget(index - 1)}
              >
                <ChevronDown />
              </button>
            </>
          )}
        </div>
        {!rect && (
          <p role="status">
            {target.type === "area" ? "Area from a frozen view" : "Target hidden or changed"} ·
            {note ? "Editing the saved feedback." : "You can keep this target or choose another."}
          </p>
        )}
        {session.retargeted && note?.moment?.preview && (
          <p>Saving a new target removes the old local preview.</p>
        )}
        {moment && (
          <div className="reference">
            {!note && moment.method === "freeze" && target.type === "element" && (
              <small>
                Saving confirms the outlined target: <bdi>{title}</bdi>
              </small>
            )}
            {preview && (
              <>
                <img src={preview} draggable={false} alt={`Captured view of ${title}`} />
                <label>
                  <input
                    type="checkbox"
                    checked={retain}
                    onChange={(e) => setRetainedTarget(e.target.checked ? target : undefined)}
                  />
                  Keep this crop locally · excluded from exports
                </label>
              </>
            )}
            {moment.preview && !retain && <p>Saving will remove the local image.</p>}
            {stepsField}
          </div>
        )}
        <details className="reference">
          <summary>Target details</summary>
          <p className="wrap-anywhere">
            <bdi>{targetSummary(target)}</bdi>
          </p>
          {openedBy && (
            <p className="wrap-anywhere">
              Opened with: <bdi>{openedBy}</bdi>
            </p>
          )}
          {!moment && stepsField}
        </details>
        <textarea
          autoFocus
          ref={input}
          rows={2}
          aria-label="Comment"
          placeholder="What would you change?"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        {error && <p role="alert">{error}</p>}
        {consent && (
          <p>
            Chrome may send audio to its speech service.{" "}
            <button className="link" onClick={dictate}>
              Start dictation
            </button>
          </p>
        )}
        {voice && <p role="status">{voice}</p>}
        <div className="row foot">
          <button
            aria-label={listening ? "Stop dictation" : "Dictate"}
            title="Dictate"
            onClick={() => {
              if (listening) stop.current?.();
              else if (prefs.voice) dictate();
              else setConsent(!consent);
            }}
          >
            {listening ? <Square /> : <Mic />}
            {prefs.voice && (listening ? "Stop" : "Dictate")}
          </button>
          {note && (
            <button
              className="danger"
              aria-label="Delete note"
              disabled={busy}
              onClick={() => (confirmDelete ? void submit(true) : setConfirmDelete(true))}
            >
              <Trash2 />
              {confirmDelete ? "Confirm delete" : ""}
            </button>
          )}
          <span className="flex-1" />
          <button
            className="primary size-8 p-0!"
            disabled={busy}
            aria-label="Save feedback"
            title="Save · Enter"
            onClick={() => void submit()}
          >
            <ArrowUp />
          </button>
        </div>
      </div>
    </>
  );
}
