import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { autoUpdate, computePosition, flip, offset, shift } from "@floating-ui/dom";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { ArrowUp, ChevronDown, ChevronUp, Mic, Square, Trash2, X } from "lucide-react";
import { bounds, describeElement, visibleTarget } from "../capture";
import { crop, type Frame } from "../capture/frame";
import type { Draft, Note } from "../model";
import { startVoice } from "../voice";
import { Outline, type Pick, type View } from "../capture/Selection";
import type { Preferences } from "../voice/Options";

export type Session = Pick & { note?: Note; url: string; viewport: Draft["viewport"] };
type Props = {
  session: Session;
  frame: Frame | null;
  view: View;
  prefs: Preferences;
  cancel: () => void;
  save: (draft: Draft) => Promise<void>;
  remove: () => Promise<void>;
};
export function Editor({ session, view, frame, prefs, cancel, save, remove }: Props) {
  const { note, trail } = session;
  const [selection, setSelection] = useState<Pick>(session);
  const { index, target } = selection;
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
  const moment = note?.moment ?? frame?.moment;
  const [steps, setSteps] = useState(moment?.steps ?? "");
  const [retain, setRetain] = useState(!!moment?.preview);
  const preview = useMemo(
    () => moment?.preview ?? (frame && crop(frame, target.rect)),
    [moment, frame, target],
  );
  const live = !frame && visibleTarget(target);
  const rect =
    frame || (target.type === "area" && !moment) ? target.rect : live ? bounds(live) : null;
  useLayoutEffect(() => {
    const el = panel.current!;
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
          flip({ fallbackPlacements: ["left", "bottom", "top"] }),
          shift({ crossAxis: true, padding: { top: 10, right: 10, left: 10, bottom: 90 } }),
        ],
      }).then(({ x, y }) => Object.assign(el.style, { left: `${x}px`, top: `${y}px` }));
    });
  }, [rect?.x, rect?.y, rect?.width, rect?.height, view]);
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
    setSelection({ trail, index: next, target: el instanceof Element ? describeElement(el) : el });
    setRetain(false);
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
        }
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
    { enabled: !busy, ignoreInputs: false, capture: true },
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
          {trail.length ? (
            <select
              className="target"
              aria-label="Element hierarchy"
              title={target.label}
              value={index}
              onChange={(e) => changeTarget(Number(e.target.value))}
            >
              {trail.map((el, i) => (
                <option key={i} value={i}>
                  {i === index
                    ? target.label
                    : el instanceof Element
                      ? `${el.localName}${el.id ? `#${el.id}` : ""}`
                      : el.label}
                </option>
              ))}
            </select>
          ) : (
            <strong className="truncate">{target.label}</strong>
          )}
          <small>{session.viewport.width}px</small>
          {trail.length > 0 && (
            <>
              <button
                aria-label="Select parent element"
                title="Parent · Alt+↑"
                disabled={index >= trail.length - 1}
                onClick={() => changeTarget(index + 1)}
              >
                <ChevronUp />
              </button>
              <button
                aria-label="Select child element"
                title="Child · Alt+↓"
                disabled={!index}
                onClick={() => changeTarget(index - 1)}
              >
                <ChevronDown />
              </button>
            </>
          )}
          <button aria-label="Cancel editing" title="Cancel · Esc" disabled={busy} onClick={cancel}>
            <X />
          </button>
        </div>
        {!rect && (
          <p role="status">
            {target.type === "area" ? "Area from a frozen view" : "Target hidden or changed"} ·
            Editing the original note.
          </p>
        )}
        {moment && (
          <div className="reference">
            {!note && moment.method === "freeze" && target.type === "element" && (
              <small>Saving confirms the outlined target: {target.label}</small>
            )}
            {preview && (
              <>
                <img
                  src={preview}
                  draggable={false}
                  alt={`Captured view of ${target.excerpt || target.label}`}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={retain}
                    onChange={(e) => setRetain(e.target.checked)}
                  />
                  Keep this crop locally · excluded from exports
                </label>
              </>
            )}
            {moment.preview && !retain && <p>Saving will remove the local image.</p>}
            <input
              type="text"
              aria-label="Steps to reproduce"
              placeholder="How to reach this state (optional)"
              value={steps}
              maxLength={500}
              onChange={(e) => setSteps(e.target.value)}
            />
          </div>
        )}
        <textarea
          autoFocus
          ref={input}
          rows={Math.min(6, Math.max(2, text.split("\n").length))}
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
