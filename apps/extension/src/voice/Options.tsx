import { useLayoutEffect, useRef } from "react";
import { Keyboard, Mic, X } from "lucide-react";
export type Preferences = { voice: boolean; auto: boolean };

type Props = { prefs: Preferences; change: (value: Preferences) => void; close: () => void };
export function Options({ prefs, change, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="panel settings" ref={dialog} aria-label="Feedback options" onCancel={close}>
      <header className="row">
        <h2>Feedback options</h2>
        <button aria-label="Close options" onClick={close}>
          <X />
        </button>
      </header>
      <h3>Input method</h3>
      <div className="row choices">
        <button aria-pressed={!prefs.voice} onClick={() => change({ voice: false, auto: false })}>
          <Keyboard /> Text
        </button>
        <button
          aria-pressed={prefs.voice}
          onClick={() => change({ voice: true, auto: prefs.auto })}
        >
          <Mic /> Voice
        </button>
      </div>
      <p>
        {prefs.voice
          ? "Use Dictate in the editor to open the microphone window."
          : "Select a target, type feedback and press Enter."}
      </p>
      <p>
        Notes stay in this browser. Dictation needs microphone access and Chrome may send audio to
        its speech service.
      </p>
      {prefs.voice && (
        <label>
          <input
            type="checkbox"
            checked={prefs.auto}
            onChange={(e) => change({ voice: true, auto: e.target.checked })}
          />{" "}
          Open dictation for new notes
        </label>
      )}
      <details>
        <summary>Keyboard shortcuts</summary>
        {[
          ["Select / Area / Browse", "V / A / B"],
          ["Review notes", "F"],
          ["Parent / child", "↑ / ↓"],
          ["Change target in editor", "Alt + ↑ / ↓"],
          ["Save", "Enter"],
          ["New line", "Shift + Enter"],
          ["Cancel or close", "Esc"],
        ].map(([label, key]) => (
          <div className="row shortcut" key={key}>
            <span>{label}</span>
            <kbd>{key}</kbd>
          </div>
        ))}
      </details>
      <small>Pinpoint · Website feedback</small>
    </dialog>
  );
}
