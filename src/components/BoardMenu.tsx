import { useEffect, useRef, useState } from 'react';
import { IconBookmark } from './Icons';

interface Props {
  /** Every board name, sorted. */
  boards: string[];
  /** Boards the article is on now. */
  selected: string[];
  onChange: (boards: string[]) => void;
  /** Smaller icon button (article rows) or a labelled button (the reader drawer). */
  variant: 'icon' | 'button';
}

/** A button that opens a checklist of boards, with a box to make a new one. */
export function BoardMenu({ boards, selected, onChange, variant }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', away);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  const toggle = (b: string) => onChange(selected.includes(b) ? selected.filter((x) => x !== b) : [...selected, b]);
  const add = () => {
    const n = name.trim();
    if (!n) return;
    const known = boards.find((b) => b.toLowerCase() === n.toLowerCase()) ?? n;
    if (!selected.includes(known)) onChange([...selected, known]);
    setName('');
  };
  const on = selected.length > 0;
  const label = on ? `On ${selected.length === 1 ? selected[0] : `${selected.length} boards`}` : 'Add to board';

  return (
    <span className="board-menu" ref={box}>
      {variant === 'icon' ? (
        <button type="button" className="icon-btn sm board-btn" aria-pressed={on} aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>
          <IconBookmark size={14} fill={on ? 'currentColor' : 'none'} />
        </button>
      ) : (
        <button type="button" className="btn btn-sm board-btn" aria-pressed={on} aria-expanded={open} title="Boards" onClick={() => setOpen((o) => !o)}>
          <IconBookmark size={14} fill={on ? 'currentColor' : 'none'} />{label}
        </button>
      )}
      {open && (
        <div className="board-pop" role="dialog" aria-label="Boards">
          {boards.length ? (
            boards.map((b) => (
              <label key={b} className="board-opt">
                <input type="checkbox" checked={selected.includes(b)} onChange={() => toggle(b)} />
                <span className="ellipsis">{b}</span>
              </label>
            ))
          ) : (
            <span className="hint">No boards yet. Name one below.</span>
          )}
          <input
            className="input"
            autoFocus
            placeholder="New board"
            aria-label="New board name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') add();
              if (e.key === 'Escape') setOpen(false);
            }}
          />
        </div>
      )}
    </span>
  );
}
