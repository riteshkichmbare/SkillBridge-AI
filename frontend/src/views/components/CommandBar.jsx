import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/**
 * Quick jump: Ctrl+K (or ⌘K) opens a search box over the page. `commands` is a list of
 * { label, icon, hint, run }. Arrow keys move, Enter runs, Escape closes.
 */
export default function CommandBar({ open, setOpen, commands }) {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef(null);

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => { if (open) { setQuery(''); setAt(0); setTimeout(() => input.current?.focus()); } }, [open]);

  if (!open) return null;
  const words = query.toLowerCase().trim();
  const shown = commands.filter(c => c.label.toLowerCase().includes(words));
  const run = c => { setOpen(false); c.run(); };

  const onKey = e => {
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(i + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && shown[at]) run(shown[at]);
  };

  return (
    <div className="kbar-back" onPointerDown={e => e.target === e.currentTarget && setOpen(false)}>
      <div className="kbar" role="dialog" aria-modal="true" aria-label="Quick jump" onKeyDown={onKey}>
        <div className="kbar-search">
          <Icon name="search" size={20} />
          <input ref={input} value={query} onChange={e => { setQuery(e.target.value); setAt(0); }} placeholder="Where do you want to go?" aria-label="Search pages and actions" role="combobox" aria-expanded="true" aria-controls="kbar-list" aria-autocomplete="list" aria-activedescendant={shown.length ? `kbar-${at}` : undefined} />
        </div>
        <ul id="kbar-list" role="listbox">
          {shown.map((c, i) => (
            <li key={c.label} role="none">
              <button id={`kbar-${i}`} role="option" aria-selected={i === at} tabIndex={-1} onMouseEnter={() => setAt(i)} onClick={() => run(c)}>
                <Icon name={c.icon} size={18} />{c.label}{c.hint && <span className="kbar-hint">{c.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <p className="kbar-empty" role="status">Nothing matches “{query}”.</p>}
        <div className="kbar-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>
      </div>
    </div>
  );
}
