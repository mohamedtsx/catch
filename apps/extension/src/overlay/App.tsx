import { useCallback, useEffect, useRef, useState } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { Hand, List, MousePointer2, Settings2, SquareDashed, X, Pause, Play } from "lucide-react";
import { hierarchy, observeSurfaceOpeners, visibleTarget } from "../capture";
import { FrozenView, useFrame } from "../capture/frame";
import { markdown, mutate, pageFor, watchNotes } from "../records";
import type { Note } from "../model";
import { Editor, type Session } from "./Editor";
import {
  displayBounds,
  Pin,
  Selection,
  type Mode,
  type View,
  type Pick,
} from "../capture/Selection";
import { Review } from "../records/Review";
import { Options, type Preferences } from "../voice/Options";

function measure(): View {
  return {
    x: scrollX,
    y: scrollY,
    width: innerWidth,
    height: innerHeight,
    url: pageFor(location.href),
  };
}
const modes = [
  ["Select", MousePointer2, "V"],
  ["Area", SquareDashed, "A"],
  ["Browse", Hand, "B"],
] as const;
const prefsKey = "pinpoint.preferences";
const frozenAway = "Return to the captured page or resume browsing.";

export function App({ close }: { close: () => void }) {
  const [live, setView] = useState(measure);
  const [mode, setMode] = useState<Mode>("Select");
  const [notes, setNotes] = useState<Note[]>([]);
  const [panel, setPanel] = useState<"review" | "options" | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [changingTarget, setChangingTarget] = useState<Mode | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({ voice: false, auto: false });
  const [toast, setToast] = useState("");
  const [failed, setFailed] = useState("");
  const timer = useRef<number>(0);
  const notify = useCallback((message: string) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);
  function pick(selection: Pick, at: View) {
    const { url, width, height } = at;
    setSession({
      ...selection,
      url,
      entryKey: window.navigation?.currentEntry?.key,
      viewport: { width, height },
    });
  }
  const { surface, frame, take, pending, resume } = useFrame(
    !panel && !session,
    measure,
    pick,
    () => setMode("Select"),
    notify,
  );
  const view = frame?.view ?? live;
  const pausedFrame = frame && frame.view.url !== live.url;
  const trackElements =
    !session &&
    notes.some(
      (n) =>
        n.url === live.url &&
        n.target.type === "element" &&
        (panel === "review" || (n.status === "open" && (mode !== "Browse" || n.moment))),
    );
  function browse() {
    resume();
    setMode("Browse");
    setPanel(null);
    setToast("");
  }
  function finish() {
    setSession(null);
    setChangingTarget(null);
    if (frame?.moment.method === "quick") browse();
  }
  useEffect(() => {
    return observeSurfaceOpeners();
  }, []);
  useEffect(() => {
    // Track the live path even when a frozen view owns the displayed coordinates.
    let url = pageFor(location.href);
    function navigate() {
      const next = measure();
      if (next.url !== url) setChangingTarget(null);
      url = next.url;
      setView(next);
    }
    window.navigation?.addEventListener("currententrychange", navigate);
    return () => window.navigation?.removeEventListener("currententrychange", navigate);
  }, []);
  useEffect(() => {
    if (frame) return;
    let raf = 0;
    function refresh() {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          setView(measure());
        });
    }
    const events = new AbortController();
    const { signal } = events;
    window.addEventListener("scroll", refresh, { capture: true, signal });
    window.addEventListener("resize", refresh, { signal });
    refresh();
    const observer = new MutationObserver(refresh);
    if (trackElements) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "hidden",
          "open",
          "class",
          "style",
          "aria-hidden",
          "aria-expanded",
          "aria-label",
          "aria-labelledby",
          "role",
          "id",
        ],
      });
      window.addEventListener("transitionend", refresh, { signal });
      window.addEventListener("animationend", refresh, { signal });
      window.addEventListener("toggle", refresh, { capture: true, signal });
      window.addEventListener("focusin", refresh, { signal });
      window.addEventListener("focusout", refresh, { signal });
      window.addEventListener("pointerover", refresh, { signal });
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      events.abort();
    };
  }, [frame, trackElements]);
  useEffect(() => {
    const unwatch = watchNotes((list) => {
      setNotes(list);
      setFailed("");
    }, setFailed);
    chrome.storage.local
      .get(prefsKey)
      .then((data) => {
        const saved = data[prefsKey] as Preferences | undefined;
        if (saved) setPrefs({ voice: saved.voice === true, auto: saved.auto === true });
      })
      .catch(() => notify("Could not load input settings."));
    return () => {
      unwatch();
      clearTimeout(timer.current);
    };
  }, [notify]);
  function choose(next: Mode) {
    if (next === "Browse") return browse();
    setPanel(null);
    setMode(next);
    if (next === "Select")
      requestAnimationFrame(() =>
        surface.current?.querySelector<HTMLElement>(".plane")?.focus({ preventScroll: true }),
      );
  }
  function review() {
    setPanel((p) => (p === "review" ? null : "review"));
  }
  useHotkeys(
    [
      ...modes.map(([name, , hotkey]) => ({ hotkey, callback: () => choose(name) })),
      {
        hotkey: "F",
        callback: () => {
          if (!frame) review();
        },
      },
      { hotkey: "Escape", callback: () => (frame ? browse() : panel ? setPanel(null) : close()) },
    ],
    {
      enabled: !pending && !session && panel !== "options",
      capture: true,
      ignoreInputs: true,
      requireReset: true,
    },
  );
  useHotkeys([{ hotkey: "Escape", callback: () => setChangingTarget(null) }], {
    enabled: !!changingTarget,
    capture: true,
    ignoreInputs: false,
  });
  const open = notes.filter((n) => n.status === "open");
  async function copy() {
    if (!open.length) {
      notify("No open feedback to copy.");
      return;
    }
    try {
      await navigator.clipboard.writeText(markdown(notes));
      notify(`${open.length} open ${open.length === 1 ? "note" : "notes"} copied for AI.`);
    } catch {
      setPanel("review");
      notify("Clipboard unavailable. Download Markdown instead.");
    }
  }
  function edit(note: Note) {
    if (note.url !== view.url) {
      location.assign(note.url);
      return;
    }
    const el = !frame && !note.moment && visibleTarget(note.target);
    const rect = !frame && displayBounds(note);
    if (rect && (rect.y < view.y || rect.y > view.y + view.height - 120))
      window.scrollTo({ top: Math.max(0, rect.y - 100), behavior: "instant" });
    if (Math.abs(note.viewport.width - view.width) > 3)
      notify(`Recorded at ${note.viewport.width}px. Now ${view.width}px.`);
    setPanel(null);
    setSession({
      target: note.target,
      index: 0,
      trail: el ? hierarchy(el) : [],
      note,
      url: note.url,
      entryKey: window.navigation?.currentEntry?.key,
      viewport: note.viewport,
    });
  }
  const note = session?.note;
  const selection = changingTarget ?? (!session && !panel ? mode : null);
  const selectionMode = pausedFrame || selection === "Browse" ? null : selection;
  const canPickElement = !frame || Boolean(frame.targets?.trails.length);
  const content = (
    <div
      ref={surface}
      className="surface"
      lang="en"
      dir="ltr"
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      {selectionMode && (
        <Selection
          key={`${selectionMode}:${view.url}`}
          mode={selectionMode}
          view={view}
          hint={notify}
          frozen={frame?.targets}
          frame={!!frame}
          focus={!!changingTarget}
          pick={(selection) => {
            if (pending) return;
            const at = frame?.view ?? measure();
            if (view.url !== pageFor(location.href)) {
              setChangingTarget(null);
              notify(frame ? frozenAway : "Choose a target on this page.");
              return;
            }
            if (!changingTarget) {
              pick(selection, at);
              return;
            }
            if (!session || ((note || frame) && session.url !== at.url)) {
              setChangingTarget(null);
              return;
            }
            setSession({
              ...session,
              ...selection,
              url: at.url,
              entryKey: window.navigation?.currentEntry?.key,
              viewport: { width: at.width, height: at.height },
              retargeted: true,
            });
            setChangingTarget(null);
          }}
        />
      )}
      {!session &&
        !pending &&
        !pausedFrame &&
        open
          .filter(
            (n) =>
              n.url === view.url &&
              (mode !== "Browse" || n.moment) &&
              Math.abs(n.viewport.width - view.width) <= 3 &&
              (!frame || n.moment?.capturedAt === frame.moment.capturedAt),
          )
          .map((n) => (
            <Pin
              key={n.id}
              view={view}
              frozen={!!frame}
              passive={mode === "Browse"}
              note={n}
              edit={() => edit(n)}
            />
          ))}
      {session && (
        <Editor
          session={session}
          view={view}
          away={session.url !== live.url}
          prefs={prefs}
          changingTarget={!!changingTarget}
          chooseTarget={() => setChangingTarget(canPickElement ? "Select" : "Area")}
          chooseAncestor={(selection) => setSession({ ...session, ...selection })}
          frame={frame}
          cancel={finish}
          save={async (draft) => {
            await mutate(
              note
                ? { type: "edit", id: note.id, revision: note.revision, draft }
                : { type: "add", draft },
            );
            finish();
            notify("Feedback saved.");
          }}
          remove={async () => {
            if (!note) return;
            await mutate({ type: "delete", id: note.id, revision: note.revision });
            finish();
            notify("Note deleted.");
          }}
        />
      )}
      {panel === "review" && (
        <Review
          notes={notes}
          available={(n) => n.url === view.url && !!displayBounds(n)}
          page={view.url}
          edit={edit}
          close={() => setPanel(null)}
          notify={notify}
          copy={() => void copy()}
        />
      )}
      {panel === "options" && (
        <Options
          prefs={prefs}
          close={() => setPanel(null)}
          change={(next) => {
            setPrefs(next);
            chrome.storage.local
              .set({ [prefsKey]: next })
              .catch(() => notify("Input settings couldn't be saved."));
          }}
        />
      )}
      <div className="dock fixed flex flex-col items-center gap-2">
        <div className="notice" role="status">
          {failed ||
            (pausedFrame && !session && frozenAway) ||
            toast ||
            (changingTarget
              ? changingTarget === "Select"
                ? "Choose a new target · Click or use ← → and Enter"
                : changingTarget === "Area"
                  ? "Drag to mark a new area"
                  : "Open the page state you need, then choose Element or Area"
              : frame
                ? "Frozen view · " +
                  (session
                    ? "Full view is temporary"
                    : mode === "Area"
                      ? "Drag to mark an area"
                      : frame.targets?.trails.length
                        ? "Choose the outlined target · ← → and Enter · Esc to resume"
                        : "No reliable element map · Press A to mark an area")
                : selectionMode
                  ? mode === "Area"
                    ? "Drag to highlight an area"
                    : "Click an element to annotate  ·  ↑ Parent  ↓ Child"
                  : "")}
        </div>
        {mode === "Browse" && !panel && !session && (
          <div className="moment-tools row">
            <span title="Hover or focus a page element and use this shortcut">
              Quick capture <kbd>Alt+Shift+Q</kbd>
            </span>
            <button
              aria-label="Freeze visible tab"
              aria-keyshortcuts="Alt+Shift+Z"
              title="Freeze the visible tab in memory"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => void take("freeze", e.nativeEvent)}
            >
              <Pause /> Freeze <kbd>Alt+Shift+Z</kbd>
            </button>
          </div>
        )}
        {changingTarget ? (
          <nav aria-label="Change target" className="toolbar retarget-toolbar">
            {canPickElement && (
              <button
                aria-pressed={changingTarget === "Select"}
                onClick={() => setChangingTarget("Select")}
              >
                Element
              </button>
            )}
            <button
              aria-pressed={changingTarget === "Area"}
              onClick={() => setChangingTarget("Area")}
            >
              Area
            </button>
            {!frame && (
              <button
                aria-pressed={changingTarget === "Browse"}
                onClick={() => setChangingTarget("Browse")}
              >
                Browse page
              </button>
            )}
            <button onClick={() => setChangingTarget(null)}>Cancel target change</button>
          </nav>
        ) : (
          !(session && frame) && (
            <nav aria-label="Catch feedback" className="toolbar" inert={!!session || pending}>
              {modes
                .filter(([name]) => !frame || name !== "Browse")
                .map(([name, Icon, key]) => (
                  <button
                    key={name}
                    aria-label={name}
                    disabled={!!pausedFrame}
                    aria-pressed={mode === name}
                    title={`${name} · ${key}`}
                    onClick={() => choose(name)}
                  >
                    <Icon />
                    <span className="mode">{name}</span>
                  </button>
                ))}
              <span className="separator" />
              {frame ? (
                <button className="primary" onClick={browse}>
                  <Play /> Resume
                </button>
              ) : (
                <>
                  <button
                    aria-label="Feedback options"
                    title="Settings and keyboard shortcuts"
                    onClick={() => setPanel("options")}
                  >
                    <Settings2 />
                  </button>
                  <button
                    aria-label="Review feedback"
                    title="Review feedback · F"
                    aria-expanded={panel === "review"}
                    onClick={review}
                  >
                    <List />
                    <span className="count">{open.length}</span>
                  </button>
                  <button
                    className="primary"
                    title="Copy open feedback as Markdown"
                    onClick={() => void copy()}
                  >
                    Copy AI
                  </button>
                  <button aria-label="Close feedback" title="Close feedback" onClick={close}>
                    <X />
                  </button>
                </>
              )}
            </nav>
          )
        )}
      </div>
    </div>
  );
  return frame ? (
    <FrozenView
      frame={frame}
      resume={changingTarget ? () => setChangingTarget(null) : session ? finish : browse}
    >
      {content}
    </FrozenView>
  ) : (
    content
  );
}
