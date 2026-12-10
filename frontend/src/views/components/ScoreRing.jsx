import { tone } from './ui';

/**
 * A circular progress bar for a score out of 100. The ring fills clockwise from the top,
 * in green, amber or red. With `big`, the percentage is printed in the middle.
 */
export default function ScoreRing({ percent, label, size = 168, stroke = 12, big = true }) {
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  return (
    <div
      className={`ring ${tone(percent)}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}%`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(Math.max(percent, 0), 100) / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {big && <span className="ring-num" aria-hidden="true">{percent}<small>%</small></span>}
    </div>
  );
}
