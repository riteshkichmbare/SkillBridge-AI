// Small presentational pieces shared by the pages.
import { useId, useState } from 'react';

export const Err = ({ m }) => (m ? <p className="err" role="alert">{m}</p> : null);

export const Progress = ({ on }) => (on ? <div className="bar busy" role="progressbar" aria-label="Working"><i /></div> : null);

export const ProgressBar = ({ percent }) => <div className="bar"><i style={{ width: `${percent}%` }} /></div>;

export const Chip = ({ s }) => <span className={`chip ${s}`}>{s}</span>;

// Clicking anywhere in the box opens the browser's calendar, not only clicking the small icon.
export const DateField = props => <Field type="date" onClick={e => e.currentTarget.showPicker?.()} {...props} />;

export function Field({ label, ...props }) {
  const id = useId();
  return <><label htmlFor={id}>{label}</label><input id={id} {...props} /></>;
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
