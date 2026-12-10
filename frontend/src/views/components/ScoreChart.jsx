import { useState } from 'react';

// "2026-12-10" becomes "10 Dec".
const short = date => new Date(`${date}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const TOP = 8;    // % of the plot kept free above 100
const BOTTOM = 4; // % of the plot kept free below 0

/**
 * Scores over time, oldest on the left. `points` is [{ key, label, date, value }] with values 0 to 100.
 * One line, so no legend: the card title names it. Hover or focus a dot to read its score.
 */
export default function ScoreChart({ points, name, compact = false }) {
  const [hover, setHover] = useState(null);
  const n = points.length;
  const x = i => (n === 1 ? 50 : 4 + (i / (n - 1)) * 92);
  const y = v => TOP + (1 - v / 100) * (100 - TOP - BOTTOM);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const area = `${x(0)},${y(0)} ${line} ${x(n - 1)},${y(0)}`;
  const last = points[n - 1];
  const first = points[0];
  const change = last.value - first.value;
  const shown = hover ?? null;

  return (
    <figure className={`chart ${compact ? 'chart-compact' : ''}`}>
      <figcaption className={compact ? 'sr-only' : 'chart-cap'}>
        <span className="mute small">{name}, last {n}</span>
        <span className="small">
          <b className="num">{change > 0 ? '+' : ''}{change}</b> <span className="mute">points since the first</span>
        </span>
      </figcaption>
      <div className="chart-plot" onPointerLeave={() => setHover(null)}>
        {[100, 50, 0].map(v => (
          <span key={v} className="chart-grid" style={{ top: `${y(v)}%` }}><span>{v}</span></span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={area} className="chart-area" />
          <polyline points={line} className="chart-line" vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map((p, i) => (
          <button
            key={p.key}
            className={`chart-dot ${i === n - 1 ? 'last' : ''} ${shown === i ? 'on' : ''}`}
            style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
            aria-label={`${p.label}, ${p.date}: ${p.value}%`}
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
          />
        ))}
        {shown === null && <span className="chart-end num" style={{ left: `${x(n - 1)}%`, top: `${y(last.value)}%` }}>{last.value}%</span>}
        {shown !== null && (
          <span className={`chart-tip ${x(shown) > 70 ? 'flip' : ''}`} style={{ left: `${x(shown)}%`, top: `${y(points[shown].value)}%` }}>
            <b className="num">{points[shown].value}%</b>
            <span>{points[shown].label}</span>
            <span className="mute">{points[shown].date}</span>
          </span>
        )}
      </div>
      <div className="chart-x mute small" aria-hidden="true">
        <span>{short(first.date)}</span>
        {n > 1 && <span>{short(last.date)}</span>}
      </div>
    </figure>
  );
}
