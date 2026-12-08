import { Err, Field, Progress } from './ui';

/* Find jobs. `s` is the job search controller. Without `onPick`, jobs can only be opened. */
export default function JobSearch({ s, onPick }) {
  return (
    <div className="card">
      <h2>Find jobs</h2>
      <p className="mute">Remote jobs open to people in India.</p>
      <form onSubmit={e => { e.preventDefault(); s.search(); }}>
        <Field label="Role or skill" required maxLength={100} placeholder="Web developer" value={s.role} onChange={e => s.setRole(e.target.value)} />
        <label className="inline">
          <input type="checkbox" checked={s.beginner} onChange={e => s.setBeginner(e.target.checked)} />
          Beginner jobs only
        </label>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button className="btn" disabled={s.busy}>Search jobs</button>
          {s.siteLinks.map(({ name, url }) => <a key={name} className="btn ghost" href={url} target="_blank" rel="noreferrer">Search on {name}</a>)}
        </div>
      </form>
      <Err m={s.err} />
      <Progress on={s.busy} />
      {s.jobs && !s.jobs.length && <p className="note">No jobs found. Try a shorter role, or include all levels.</p>}
      {!!s.jobs?.length && (
        <>
          <p className="mute" style={{ marginTop: '1rem' }}>
            {s.jobs.length} jobs from <a href="https://himalayas.app" target="_blank" rel="noreferrer">Himalayas</a>
          </p>
          {s.jobs.map(job => (
            <div className="row" key={job.url} style={{ padding: '.6rem 0', borderTop: '1px solid var(--line)' }}>
              <span className="grow">
                <b>{job.title}</b><br />
                <span className="mute">{[job.company, job.type, job.level, job.date].filter(Boolean).join(' · ')}</span>
              </span>
              {onPick && <button className="btn" onClick={() => onPick(job)}>Match with my resume</button>}
              <a className="btn ghost" href={job.url} target="_blank" rel="noreferrer">Apply</a>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
