import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A panel that slides in from the right, over the page. Escape or the backdrop closes it,
 * Tab stays inside it, and focus goes back to where it was when it closes.
 */
export default function Drawer({ title, onClose, children, footer, wide = false }) {
  const panel = useRef(null);
  const heading = useId();

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector('input, select, textarea, button:not(.dr-close)')?.focus();
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const items = [...panel.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const [first, last] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
    // Runs once per opening: `onClose` changes on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="dr-layer no-print">
      <div className="dr-scrim" onClick={onClose} />
      <div ref={panel} className={`dr${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={heading}>
        <div className="dr-head">
          <h2 id={heading}>{title}</h2>
          <button type="button" className="icon-btn dr-close" aria-label="Close" onClick={onClose}><Icon name="x" size={20} /></button>
        </div>
        <div className="dr-body">{children}</div>
        {footer && <div className="dr-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
