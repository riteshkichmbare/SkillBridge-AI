import { useState } from 'react';
import { applicationModel } from '../../models/applicationModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import Icon from './Icon';
import { Err, Field, Progress } from './ui';

/* Find jobs. `s` is the job search controller. Without `onPick`, jobs can only be opened. */
export default function JobSearch({ s, onPick }) {
  // Jobs saved to the Applications board: url -> 'saving' or 'saved'.
  const [saved, setSaved] = useState({});
  const [saveErr, setSaveErr] = useState('');
  const save = async job => {
    setSaved(m => ({ ...m, [job.url]: 'saving' }));
    setSaveErr('');
    try {
      await applicationModel.saveFromSearch(job);
      setSaved(m => ({ ...m, [job.url]: 'saved' }));
    } catch (e) {
      setSaved(m => ({ ...m, [job.url]: undefined }));
      setSaveErr(e.message);
    }
  };
  return (
    <div className="card">
      <h2 className="card-title"><Icon name="search" />Find jobs</h2>
      <p className="mute">Remote jobs open to people in India. Add a city to also search LinkedIn and Naukri there.</p>
      <form onSubmit={e => { e.preventDefault(); s.search(); }}>
        <Field label="Role or skill" required maxLength={100} placeholder="Web developer" value={s.role} onChange={e => s.setRole(e.target.value)} />
        <Field label="Location" maxLength={60} placeholder="Anywhere in India" list="job-places" value={s.place} onChange={e => s.setPlace(e.target.value)} />
        <PlaceList />
        <label className="inline">
          <input type="checkbox" checked={s.beginner} onChange={e => s.setBeginner(e.target.checked)} />
          Beginner jobs only
        </label>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button className="btn" disabled={s.busy}><Icon name="search" size={18} />Search jobs</button>
          {s.siteLinks.map(({ name, url }) => <a key={name} className="btn ghost" href={url} target="_blank" rel="noreferrer">Search on {name}</a>)}
        </div>
      </form>
      <Err m={s.err} />
      <Progress on={s.busy} />
      {s.city && s.jobs && (
        <p className="note">
          These jobs are remote, so you can do them from {s.city}. For offices in {s.city}, use the LinkedIn and Naukri buttons above.
        </p>
      )}
      <Err m={saveErr} />
      {s.jobs && !s.jobs.length && <p className="note">No jobs found. Try a shorter role, or include all levels.</p>}
      {!!s.jobs?.length && (
        <>
          <p className="mute" style={{ marginTop: '1rem' }}>
            {s.jobs.length} {s.jobs.length === 1 ? 'job' : 'jobs'} from <a href="https://himalayas.app" target="_blank" rel="noreferrer">Himalayas</a>
          </p>
          <ul className="jobs">
            {s.jobs.map(job => (
              <li className="job" key={job.url}>
                <span className="job-logo" aria-hidden="true">{(job.company || job.title)[0]}</span>
                <span className="grow">
                  <b>{job.title}</b>
                  <span className="job-meta">
                    {[job.company, job.type, job.level, job.date].filter(Boolean).map((x, i) => <span key={i} className="tag">{x}</span>)}
                  </span>
                </span>
                <span className="row">
                  {onPick && <button className="btn" onClick={() => onPick(job)}>Match with my resume</button>}
                  <button
                    className={`btn ghost save-job ${saved[job.url] === 'saved' ? 'is-saved' : ''}`}
                    aria-label={saved[job.url] === 'saved' ? `Saved ${job.title} to Applications` : `Save ${job.title} to Applications`}
                    disabled={!!saved[job.url]}
                    onClick={() => save(job)}
                  >
                    <Icon name={saved[job.url] === 'saved' ? 'check' : 'plus'} size={18} />{saved[job.url] === 'saved' ? 'Saved' : 'Save'}
                  </button>
                  <a className="btn ghost" href={job.url} target="_blank" rel="noreferrer">Apply</a>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Suggestions for the location boxes. */
export function PlaceList() {
  return <datalist id="job-places">{jobSearchModel.PLACES.map(p => <option key={p} value={p} />)}</datalist>;
}
