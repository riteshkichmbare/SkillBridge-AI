// Small presentational pieces shared by the pages.
import { useEffect, useId, useState } from 'react';
import Icon from './Icon';

// A daily AI limit offers the way to raise it.
const openPlans = () => { window.history.pushState(null, '', '/plans'); window.dispatchEvent(new PopStateEvent('popstate')); };
export const Err = ({ m }) => (m ? (
  <p className="err" role="alert"><Icon name="x" size={16} />{m}{m.includes('Get Premium') && <> <button type="button" className="link" onClick={openPlans}>See Premium</button></>}</p>
) : null);

export const Progress = ({ on }) => (on ? <div className="bar busy" role="progressbar" aria-label="Working"><i /></div> : null);

export const ProgressBar = ({ percent, tone = '' }) => <div className={`bar ${tone}`}><i style={{ width: `${percent}%` }} /></div>;

/** "1 job" or "3 jobs". */
export const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "Good morning", "Good afternoon" or "Good evening", by the user's clock. */
export const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

export const Chip = ({ s }) => <span className={`chip ${s}`}>{s}</span>;

/** good, warn or bad for a score out of 100. The text label always goes with the color. */
export const tone = score => (score >= 70 ? 'good' : score >= 40 ? 'warn' : 'bad');
/** A match score as a ring that fills up. The number is always written inside it. */
export function ScoreRing({ score, size = '' }) {
  return <span className={`ring ${tone(score)} ${size}`} style={{ '--p': score }}><b>{score}%</b><span className="sr-only"> match</span></span>;
}

export const VERDICTS = { good: 'Strong fit', warn: 'Getting close', bad: 'Room to grow' };

/** The title of a page, with a short line under it and optional buttons on the right. */
const SECTIONS = { dashboard: 'Overview', resume: 'Your documents', target: 'Matching', map: 'Learning', chat: 'Practice', trophy: 'Results', user: 'Account', briefcase: 'Jobs', users: 'Applicants', building: 'Company', star: 'Help us improve' };

export function PageHeader({ icon, title, sub, children }) {
  return (
    <header className="page-head">
      <div className="grow">
        {SECTIONS[icon] && SECTIONS[icon] !== title && <p className="eyebrow">{SECTIONS[icon]}</p>}
        <h1>{title}</h1>
        {sub && <p className="mute">{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </header>
  );
}

/** A number that counts up once when it appears. Without animation support it shows the number at once. */
export function CountUp({ value, suffix = '' }) {
  const animate = typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(animate ? 0 : value);
  useEffect(() => {
    if (!animate) { setShown(value); return; }
    let frame;
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / 900);
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, animate]);
  return <>{shown}{suffix}</>;
}

/** A headline number in a small card. */
export function StatTile({ icon, label, value, suffix = '', note, toneOf }) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className={`stat-icon ${toneOf || ''}`}><Icon name={icon} size={18} /></span>}
      </div>
      <div className="stat-value">{value === null ? '–' : <CountUp value={value} suffix={suffix} />}</div>
      {note && <p className="stat-note">{note}</p>}
    </div>
  );
}

/** One ratio against 100. The fill color says how good it is; the number beside it says the same in text. */
export const Meter = ({ percent, label }) => (
  <div className={`meter ${tone(percent)}`} role="img" aria-label={label || `${percent} out of 100`}>
    <i style={{ width: `${Math.max(percent, 2)}%` }} />
  </div>
);

/** What each part of a score earned, like "Projects 15/20". */
export const ScoreParts = ({ parts }) => (
  <ul className="strength-parts">
    {parts.map(p => (
      <li key={p.label}>
        <span>{p.label}</span>
        <span className="strength-bar" aria-hidden="true"><i style={{ width: `${(p.got / p.max) * 100}%` }} /></span>
        <span className="num ta-right">{p.got}<span className="mute">/{p.max}</span></span>
      </li>
    ))}
  </ul>
);

/** A friendly empty state with an icon and an action. */
export function Empty({ icon, title, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={28} /></span>
      {title && <h2>{title}</h2>}
      {children}
    </div>
  );
}

// Clicking anywhere in the box opens the browser's calendar, not only clicking the small icon.
export const DateField = props => <Field type="date" onClick={e => e.currentTarget.showPicker?.()} {...props} />;

/** Says what is wrong with a field, right under it. */
export const FieldError = ({ id, m }) => (m ? <p id={id} className="field-err"><Icon name="x" size={14} />{m}</p> : null);

export function Field({ label, error, ...props }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      <FieldError id={`${id}-err`} m={error} />
    </>
  );
}

/** A list to choose from. `options` is a list of [value, text]. */
export function SelectField({ label, options, ...props }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} {...props}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
    </>
  );
}

export function TextField({ label, hint, error, ...props }) {
  const id = useId();
  const described = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(' ');
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} aria-invalid={error ? true : undefined} aria-describedby={described || undefined} {...props} />
      <FieldError id={`${id}-err`} m={error} />
      {hint && <p id={`${id}-hint`} className="mute small">{hint}</p>}
    </>
  );
}

// A password box with an eye button that shows or hides what was typed.
export function PasswordField({ label, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input id={id} type={shown ? 'text' : 'password'} {...props} />
        <button type="button" className="eye" aria-label={shown ? 'Hide password' : 'Show password'} title={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <EyeIcon crossed={shown} />
        </button>
      </div>
    </>
  );
}

// An open eye means "click to show"; a crossed-out eye means "click to hide".
function EyeIcon({ crossed }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M3 3l18 18" />}
    </svg>
  );
}
