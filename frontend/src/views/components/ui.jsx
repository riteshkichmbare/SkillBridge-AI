// Small presentational pieces shared by the pages.
import { useId } from 'react';

export const Err = ({ m }) => (m ? <p className="err" role="alert">{m}</p> : null);

export const Progress = ({ on }) => (on ? <div className="bar busy" role="progressbar" aria-label="Working"><i /></div> : null);

export const ProgressBar = ({ percent }) => <div className="bar"><i style={{ width: `${percent}%` }} /></div>;

export const Chip = ({ s }) => <span className={`chip ${s}`}>{s}</span>;

export function Field({ label, ...props }) {
  const id = useId();
  return <><label htmlFor={id}>{label}</label><input id={id} {...props} /></>;
}
