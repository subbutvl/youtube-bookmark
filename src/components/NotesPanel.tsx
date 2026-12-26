import { useEffect, useRef, useState } from 'react';
import { IconClose } from './Icons';

interface Props {
  note: string;
  highlights: string[];
  onNote: (note: string) => void;
  onRemoveHighlight: (passage: string) => void;
  onClose: () => void;
}

/** The article's note and highlights, beside the reader view. */
export function NotesPanel({ note, highlights, onNote, onRemoveHighlight, onClose }: Props) {
  const [draft, setDraft] = useState(note);
  const saved = useRef(note);
  const latest = useRef(draft);
  latest.current = draft;

  useEffect(() => {
    // A note changed elsewhere (another drawer) replaces an untouched draft.
    if (latest.current === saved.current) setDraft(note);
    saved.current = note;
  }, [note]);

  // Saves a second after typing stops, and when the panel closes.
  useEffect(() => {
    if (draft === saved.current) return;
    const t = window.setTimeout(() => {
      saved.current = draft;
      onNote(draft);
    }, 1000);
    return () => window.clearTimeout(t);
  }, [draft, onNote]);
  useEffect(
    () => () => {
      if (latest.current !== saved.current) onNote(latest.current);
    },
    [],
  );

  return (
    <aside className="notes-panel" aria-label="Notes and highlights">
      <div className="notes-head">
        <b>Notes</b>
        <button type="button" className="icon-btn sm" aria-label="Close notes" title="Close notes" onClick={onClose}><IconClose /></button>
      </div>
      <textarea className="input notes-text" placeholder="Your note on this article" aria-label="Note" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      <b>Highlights</b>
      {highlights.length ? (
        <ul className="notes-highlights">
          {highlights.map((h) => (
            <li key={h}>
              <mark>{h}</mark>
              <button type="button" className="icon-btn sm" aria-label="Remove highlight" title="Remove highlight" onClick={() => onRemoveHighlight(h)}><IconClose size={12} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <span className="hint">Select text in the article and click Highlight.</span>
      )}
    </aside>
  );
}
