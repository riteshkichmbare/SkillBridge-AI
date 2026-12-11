import { useEffect, useRef, useState } from 'react';

// Wide screens pin the section and move through the steps while scrolling. Phones tap the steps instead.
const WIDE = '(min-width: 900px)';

/**
 * "How it works" on the home page. On wide screens the section stays on screen while the page scrolls
 * through a tall track, and the scroll position picks the active step. Choosing a step jumps to it.
 */
export function useHowItWorksController(count) {
  const [active, setActive] = useState(0);
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(WIDE).matches);
  const track = useRef(null);

  useEffect(() => {
    const query = window.matchMedia?.(WIDE);
    if (!query) return undefined;
    const onChange = () => setWide(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!wide) return undefined;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = track.current?.getBoundingClientRect();
        if (!box) return;
        const room = box.height - window.innerHeight;
        if (room <= 0) return;
        const done = Math.min(Math.max(-box.top / room, 0), 0.9999);
        setActive(Math.floor(done * count));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [wide, count]);

  /** Shows step `i`: on wide screens by scrolling to its part of the track. */
  const pick = i => {
    setActive(i);
    const box = track.current?.getBoundingClientRect();
    if (!wide || !box) return;
    const room = box.height - window.innerHeight;
    const top = window.scrollY + box.top + (room * (i + 0.5)) / count;
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  };

  return { active, wide, track, pick };
}
