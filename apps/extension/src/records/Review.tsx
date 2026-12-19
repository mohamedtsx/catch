import { useState } from "react";
import { Download, ExternalLink, X } from "lucide-react";
import type { Change, Note } from "../model";
import { targetLabel, targetSummary } from "../target-label";
import { groupNotes, json, markdown, mutate, siteFor } from "./index";

function download(notes: Note[], format: "md" | "json") {
  const isJSON = format === "json";
  const blob = new Blob([isJSON ? json(notes) : markdown(notes)], {
    type: isJSON ? "application/json" : "text/markdown;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `catch-${location.hostname || "files"}.${format}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
type Props = {
  notes: Note[];
  page: string;
  available: (note: Note) => boolean;
  close: () => void;
  edit: (note: Note) => void;
  copy: () => void;
  notify: (message: string) => void;
};
export function Review({ notes, page, available, close, edit, copy, notify }: Props) {
  const [pendingClear, setPendingClear] = useState<Note[] | null>(null);
  const confirm = pendingClear === notes;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = notes.filter((n) => n.status === "open").length;
  async function update(change: Change) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await mutate(change);
      setPendingClear(null);
      if (change.type === "clear") notify("Site feedback cleared.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update notes. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel drawer" aria-label="Review feedback">
      <header className="row">
        <div>
          <h2>Website feedback for AI</h2>
          <small>
            {notes.length} notes · {open} open · {notes.length - open} resolved
          </small>
        </div>
        <button autoFocus aria-label="Close review" onClick={close}>
          <X />
        </button>
      </header>
      <div className="list">
        {!notes.length && (
          <p>No notes on this site yet. Select an element or draw an area to add one.</p>
        )}
        {groupNotes(notes).map(([key, group]) => (
          <div key={key}>
            <h3>{key.slice(siteFor(page).length)}</h3>
            {group.map((n) => {
              const resolved = n.status === "resolved";
              const { moment } = n;
              const { title, subtitle, openedBy } = targetLabel(n.target);
              const steps = n.steps ?? moment?.steps;
              return (
                <article key={n.id} className={resolved ? "resolved" : ""}>
                  <div className="row">
                    <span className="number">{n.id}</span>
                    <button
                      className="note"
                      onClick={() => edit(n)}
                      title={n.url !== page ? "Open page, then activate Catch" : "Edit feedback"}
                    >
                      <span className="note-heading">
                        <strong className="note-title" title={title}>
                          <bdi>{title}</bdi>
                        </strong>
                        {n.target.tag && <small className="target">{`<${n.target.tag}>`}</small>}
                      </span>
                      {subtitle && (
                        <small title={subtitle}>
                          <bdi>{subtitle}</bdi>
                        </small>
                      )}
                      {n.url !== page && <ExternalLink aria-label="Other page" />}
                      <span>{n.comment}</span>
                      {n.url === page && !available(n) && (
                        <small>
                          {n.target.type === "area"
                            ? "Captured area only. No live target."
                            : "Target hidden or unavailable."}
                        </small>
                      )}
                    </button>
                    <button
                      className="secondary"
                      disabled={busy}
                      aria-label={`${resolved ? "Reopen" : "Resolve"} note ${n.id}`}
                      onClick={() =>
                        void update({
                          type: "status",
                          id: n.id,
                          revision: n.revision,
                          status: resolved ? "open" : "resolved",
                        })
                      }
                    >
                      {resolved ? "Reopen" : "Resolve"}
                    </button>
                  </div>
                  {(moment || steps || openedBy) && (
                    <div className="ml-8 mt-2 wrap-anywhere">
                      {moment && (
                        <small>
                          {moment.method === "quick" ? "Quick capture" : "Freeze"} ·{" "}
                          <time dateTime={moment.capturedAt}>
                            {new Date(moment.capturedAt).toLocaleString()}
                          </time>
                        </small>
                      )}
                      {openedBy && (
                        <p>
                          <strong>Opened with:</strong> <bdi>{openedBy}</bdi>
                        </p>
                      )}
                      {steps && (
                        <p className="whitespace-pre-wrap">
                          <strong>Steps to reproduce</strong>
                          {"\n"}
                          {steps}
                        </p>
                      )}
                    </div>
                  )}
                  {moment?.preview && (
                    <details>
                      <summary>Preview</summary>
                      <img
                        className="block max-h-64 max-w-full object-contain"
                        src={moment.preview}
                        alt={`Captured ${title} for note ${n.id}`}
                        loading="lazy"
                        draggable={false}
                      />
                      <p>Saved locally. Edit the note to remove this preview.</p>
                    </details>
                  )}
                  <details>
                    <summary>Technical details</summary>
                    <p className="wrap-anywhere">
                      <bdi>{targetSummary(n.target)}</bdi>
                    </p>
                    <code>
                      {n.target.selector ??
                        (n.target.type === "area" ? "Area selection" : "Selector unavailable")}
                      {"\n"}
                      {n.viewport.width} × {n.viewport.height}px{"\n"}
                      {Object.entries(n.target.rect)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                      {"\n"}
                      {n.target.context}
                      {n.target.excerpt && `\n${n.target.excerpt}`}
                      {n.target.anchors?.map((anchor) => `\n${anchor}`)}
                    </code>
                  </details>
                </article>
              );
            })}
          </div>
        ))}
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        <button className="primary wide" onClick={copy} disabled={!open}>
          Copy feedback for AI
        </button>
        <div className="row exports">
          <button onClick={() => download(notes, "md")} disabled={!open} title="Open notes">
            <Download /> Markdown
          </button>
          <button
            onClick={() => download(notes, "json")}
            disabled={!notes.length}
            title="All notes"
          >
            <Download /> JSON
          </button>
        </div>
        {notes.length > 0 && (
          <details
            onToggle={(e) => {
              if (!e.currentTarget.open) setPendingClear(null);
            }}
          >
            <summary>More options</summary>
            {confirm && (
              <p>
                Delete all {notes.length} notes{" "}
                {location.protocol === "file:" ? "across local files" : "on this site"}? This cannot
                be undone.
              </p>
            )}
            <div className="row">
              <button
                className="danger"
                disabled={busy}
                onClick={() => (confirm ? void update({ type: "clear" }) : setPendingClear(notes))}
              >
                {confirm ? "Delete all notes" : "Clear site feedback…"}
              </button>
              {confirm && <button onClick={() => setPendingClear(null)}>Cancel</button>}
            </div>
          </details>
        )}
      </footer>
    </section>
  );
}
