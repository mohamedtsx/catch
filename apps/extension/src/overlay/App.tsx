import { useCallback, useEffect, useRef, useState } from "react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { Hand, List, MousePointer2, Settings2, SquareDashed, X } from "lucide-react";
import { hierarchy, locate } from "../capture";
import { markdown, mutate, pageFor, watchNotes } from "../records";
import type { Note } from "../model";
import { Editor, type Preferences, type Session } from "./Editor";
import { displayBounds, Pin, Selection, type Mode, type View } from "./Selection";
import { Review } from "./Review";
import { Options } from "./Options";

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

export function App({ close }: { close: () => void }) {
  const [view, setView] = useState(measure);
  const [mode, setMode] = useState<Mode>("Select");
  const [notes, setNotes] = useState<Note[]>([]);
  const [panel, setPanel] = useState<"review" | "options" | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({ voice: false, auto: false });
  const [toast, setToast] = useState("");
  const [failed, setFailed] = useState("");
  const timer = useRef<number>(0);
  const notify = useCallback((message: string) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);
  useEffect(() => {
    let frame = 0;
    function refresh() {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          setView(measure());
        });
    }
    const events = new AbortController();
    const { signal } = events;
    window.addEventListener("scroll", refresh, { capture: true, signal });
    window.addEventListener("resize", refresh, { signal });
    const navigation = (window as Window & { navigation?: EventTarget }).navigation;
    navigation?.addEventListener("currententrychange", refresh, { signal });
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
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
      events.abort();
    };
  }, [notify]);
  function choose(next: Mode) {
    setPanel(null);
    setMode(next);
  }
  function review() {
    setPanel((p) => (p === "review" ? null : "review"));
  }
  useHotkeys(
    [
      ...modes.map(([name, , hotkey]) => ({ hotkey, callback: () => choose(name) })),
      { hotkey: "F", callback: review },
      { hotkey: "Escape", callback: () => (panel ? setPanel(null) : close()) },
    ],
    {
      enabled: !session && panel !== "options",
      capture: true,
      ignoreInputs: true,
      requireReset: true,
    },
  );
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
    const el = note.target.type === "element" ? locate(note.target) : null;
    const rect = displayBounds(note.target);
    if (rect.y < view.y || rect.y > view.y + view.height - 120)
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
      viewport: note.viewport,
    });
  }
  const note = session?.note;
  const selecting = !session && !panel && mode !== "Browse";
  return (
    <div
      className="surface"
      lang="en"
      dir="ltr"
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      {selecting && (
        <Selection
          key={mode}
          mode={mode}
          view={view}
          hint={notify}
          pick={(selection) =>
            setSession({
              ...selection,
              url: pageFor(location.href),
              viewport: { width: innerWidth, height: innerHeight },
            })
          }
        />
      )}
      {!session &&
        mode !== "Browse" &&
        open
          .filter((n) => n.url === view.url && Math.abs(n.viewport.width - view.width) <= 3)
          .map((n) => <Pin key={n.id} view={view} note={n} edit={() => edit(n)} />)}
      {session && (
        <Editor
          session={session}
          view={view}
          prefs={prefs}
          cancel={() => setSession(null)}
          save={async (draft) => {
            await mutate(
              note
                ? { type: "edit", id: note.id, revision: note.revision, draft }
                : { type: "add", draft },
            );
            setSession(null);
            notify("Feedback saved.");
          }}
          remove={async () => {
            if (!note) return;
            await mutate({ type: "delete", id: note.id, revision: note.revision });
            setSession(null);
            notify("Note deleted.");
          }}
        />
      )}
      {panel === "review" && (
        <Review
          notes={notes}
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
      <div className="dock">
        <div className="notice" role="status">
          {failed ||
            toast ||
            (selecting
              ? mode === "Area"
                ? "Drag to highlight an area"
                : "Click an element to annotate  ·  ↑ Parent  ↓ Child"
              : "")}
        </div>
        <nav aria-label="Pinpoint feedback" className="toolbar">
          {modes.map(([name, Icon, key]) => (
            <button
              key={name}
              aria-label={name}
              aria-pressed={mode === name}
              disabled={!!session}
              title={`${name} · ${key}`}
              onClick={() => choose(name)}
            >
              <Icon />
              <span className="mode">{name}</span>
            </button>
          ))}
          <span className="separator" />
          <button
            aria-label="Feedback options"
            disabled={!!session}
            title="Settings and keyboard shortcuts"
            onClick={() => setPanel("options")}
          >
            <Settings2 />
          </button>
          <button
            aria-label="Review feedback"
            disabled={!!session}
            title="Review feedback · F"
            aria-expanded={panel === "review"}
            onClick={review}
          >
            <List />
            <span className="count">{open.length}</span>
          </button>
          <button
            className="primary"
            disabled={!!session}
            title="Copy open feedback as Markdown"
            onClick={() => void copy()}
          >
            Copy AI
          </button>
          <button
            aria-label="Close feedback"
            title="Close feedback"
            disabled={!!session}
            onClick={close}
          >
            <X />
          </button>
        </nav>
      </div>
    </div>
  );
}
