import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconChevronDown } from './Icons';

export interface MenuAction {
  label: string;
  hint?: string;
  disabled?: boolean;
  onPick: () => void;
}

/** A button that opens a short list of actions. */
export function ActionMenu({ label, icon, actions, title, disabled }: { label: string; icon?: ReactNode; actions: MenuAction[]; title?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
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

  return (
    <span className="board-menu" ref={box}>
      <button type="button" className="btn" aria-haspopup="menu" aria-expanded={open} title={title} disabled={disabled} onClick={() => setOpen((o) => !o)}>
        {icon}{label}<IconChevronDown size={13} />
      </button>
      {open && (
        <div className="board-pop action-pop" role="menu" aria-label={label}>
          {actions.map((a) => (
            <button
              type="button"
              role="menuitem"
              key={a.label}
              className="action-opt"
              disabled={a.disabled}
              onClick={() => {
                setOpen(false);
                a.onPick();
              }}
            >
              <span>{a.label}</span>
              {a.hint && <span className="hint">{a.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
