import { useState } from "react";
import { Download, ExternalLink, X } from "lucide-react";
import type { Change, Note } from "../model";
import { json, markdown, mutate } from "../records";

function download(notes: Note[], format: "md" | "json") {
  const isJSON = format === "json";
  const blob = new Blob([isJSON ? json(notes) : markdown(notes)], {
    type: isJSON ? "application/json" : "text/markdown;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `pinpoint-${location.hostname || "files"}.${format}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
type Props = {
  notes: Note[];
  page: string;
  close: () => void;
  edit: (note: Note) => void;
  copy: () => void;
  notify: (message: string) => void;
};
export function Review({ notes, page, close, edit, copy, notify }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = notes.filter((n) => n.status === "open").length;
  const groups = new Map<string, Note[]>();
  for (const n of [...notes].sort(
    (a, b) => a.url.localeCompare(b.url) || a.viewport.width - b.viewport.width || a.id - b.id,
  )) {
    const key = `${new URL(n.url).pathname} · ${n.viewport.width} px`;
    const group = groups.get(key) ?? [];
    group.push(n);
    groups.set(key, group);
  }
  async function update(change: Change) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await mutate(change);
      setConfirm(false);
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
        {[...groups].map(([key, group]) => (
          <div key={key}>
            <h3>{key}</h3>
            {group.map((n) => {
              const resolved = n.status === "resolved";
              return (
                <article key={n.id} className={resolved ? "resolved" : ""}>
                  <div className="row">
                    <span className="number">{n.id}</span>
                    <button
                      className="note"
                      onClick={() => edit(n)}
                      title={n.url !== page ? "Open page, then activate Pinpoint" : "Edit feedback"}
                    >
                      <strong>
                        {n.target.label} {n.url !== page && <ExternalLink />}
                      </strong>
                      <span>{n.comment}</span>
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
                  <details>
                    <summary>Technical details</summary>
                    <code>
                      {n.target.selector ?? "Area selection"}
                      {"\n"}
                      {n.viewport.width} × {n.viewport.height}px{"\n"}
                      {Object.entries(n.target.rect)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                      {"\n"}
                      {n.target.context}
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
              if (!e.currentTarget.open) setConfirm(false);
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
                onClick={() => (confirm ? void update({ type: "clear" }) : setConfirm(true))}
              >
                {confirm ? "Delete all notes" : "Clear site feedback…"}
              </button>
              {confirm && <button onClick={() => setConfirm(false)}>Cancel</button>}
            </div>
          </details>
        )}
      </footer>
    </section>
  );
}
