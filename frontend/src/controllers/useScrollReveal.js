import { useEffect } from 'react';

// What fades in as it scrolls into view. A part that holds other parts on this list
// (a row of tiles) is skipped, so each tile comes in by itself, one after the other.
const PARTS = '.home-section > *, .hiw-head > *, .hiw-stage, .tile, .faq details, .site-footer > *';

/**
 * Fades parts of the page up into place the first time they scroll into view.
 * Does nothing for people who ask for less motion, or where the browser cannot watch scrolling,
 * so the page always shows in full without it.
 */
export function useScrollReveal(root) {
  useEffect(() => {
    const box = root.current;
    if (!box || typeof IntersectionObserver === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    const seen = new WeakSet();
    const watch = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('rv-in');
        watch.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });

    const scan = () => {
      const all = [...box.querySelectorAll(PARTS)];
      for (const el of all) {
        if (seen.has(el) || all.some(o => o !== el && el.contains(o))) continue;
        seen.add(el);
        // Parts side by side come in one after the other.
        const place = [...el.parentElement.children].indexOf(el);
        el.style.setProperty('--rv-delay', `${Math.min(place, 5) * 70}ms`);
        el.classList.add('rv');
        watch.observe(el);
      }
    };
    scan();
    // Some parts appear later, once their data loads.
    const changes = new MutationObserver(scan);
    changes.observe(box, { childList: true, subtree: true });
    return () => { watch.disconnect(); changes.disconnect(); };
  }, [root]);
}
