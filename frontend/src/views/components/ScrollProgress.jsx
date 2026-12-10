import { useEffect, useState } from 'react';

/** A thin bar at the top of the page that fills as you scroll down. */
export default function ScrollProgress() {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setDone(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  return <div className="scroll-progress no-print" aria-hidden="true" style={{ transform: `scaleX(${done})` }} />;
}
