import { useApplicantsController } from '../../controllers/useApplicantsController';
import { hiringModel, STAGES } from '../../models/hiringModel';
import { MAX_COMPARE } from '../../models/recruiterModel';
import { JobFacts, StageChip } from '../components/Hiring';
import Icon from '../components/Icon';
import { VerifiedTag } from '../components/SkillBadges';
import { Empty, Err, Progress, tone } from '../components/ui';
import { PostStatus } from './PostingsView';

/* One job and the people who applied to it */
export default function PostingView({ id, go }) {
  const c = useApplicantsController(id);
  const { post, filters, setFilter } = c;
  const back = <button className="link back-link" onClick={() => go('postings')}>← My jobs</button>;
  if (!post) return <>{back}<h1>Job</h1><Err m={c.err} /><Progress on={c.busy} /></>;

  return (
    <>
      {back}
      <header className="page-head">
        <div className="grow">
          <h1>{post.title} <PostStatus post={post} /></h1>
          <JobFacts job={post} more />
        </div>
        <button className="btn ghost" onClick={() => go('postjob', id)}><Icon name="pen" size={18} />Edit job</button>
      </header>
      <Err m={c.err} />
      <Progress on={c.busy} />

      {!post.applicants.length ? (
        <div className="card">
          <Empty icon="users" title="No applicants yet">
            <p className="mute">{post.accepting ? 'Job seekers can see this job now. You get a notification when someone applies.' : 'Nobody can apply to this job at the moment.'}</p>
          </Empty>
        </div>
      ) : c.comparing ? <Compare c={c} go={go} /> : (
        <>
          <div className="job-filters" role="group" aria-label="Filter applicants">
            <select aria-label="Stage" value={filters.stage} onChange={e => setFilter('stage', e.target.value)}>
              <option value="">All stages</option>
              {STAGES.map(([value, text]) => <option key={value} value={value}>{text} ({post.applicants.filter(a => a.stage === value).length})</option>)}
            </select>
            <select aria-label="Skill" value={filters.skill} onChange={e => setFilter('skill', e.target.value)}>
              <option value="">Any skill</option>
              {post.skills.map(s => <option key={s.name} value={s.name}>Has {s.name}</option>)}
            </select>
            <select aria-label="Match score" value={filters.score} onChange={e => setFilter('score', Number(e.target.value))}>
              <option value={0}>Any score</option>
              <option value={40}>40% or more</option>
              <option value={70}>70% or more</option>
            </select>
            <select aria-label="Sort by" value={filters.sort} onChange={e => setFilter('sort', e.target.value)}>
              <option value="score">Best match first</option>
              <option value="newest">Newest first</option>
            </select>
            <label className="inline"><input type="checkbox" checked={filters.verified} onChange={e => setFilter('verified', e.target.checked)} />Verified skill</label>
          </div>
          <div className="list-head">
            <p className="mute" role="status">{c.shown.length} of {post.applicants.length} {post.applicants.length === 1 ? 'applicant' : 'applicants'}</p>
            {post.applicants.length > 1 && (
              <button className="btn ghost small-btn" disabled={c.picked.length < 2} onClick={() => c.setComparing(true)}>
                {c.picked.length < 2 ? `Tick 2 or ${MAX_COMPARE} to compare` : `Compare ${c.picked.length} applicants`}
              </button>
            )}
          </div>
          {!c.shown.length && <div className="card"><Empty icon="search"><p>No applicants fit these filters.</p><button className="btn ghost" onClick={c.clear}>Clear the filters</button></Empty></div>}
          <ul className="openings">
            {c.shown.map(a => <Applicant key={a.id} a={a} c={c} go={go} />)}
          </ul>
          <p className="mute small">The score compares skills only and sorts the list. It is a guide: read the application before you decide. Nobody is rejected automatically.</p>
        </>
      )}
    </>
  );
}

const names = (details, test) => details.filter(test).map(d => d.skill).join(', ');

function Applicant({ a, c, go }) {
  const has = names(a.details, d => d.value > 0);
  const lacks = names(a.details, d => !d.value);
  const picked = c.picked.includes(a.id);
  return (
    <li className="opening applicant">
      <input type="checkbox" aria-label={`Compare ${a.name}`} checked={picked} disabled={!picked && c.full} onChange={() => c.toggle(a)} />
      <span className={`score-big ${tone(a.score)}`}>{a.score}%<span className="sr-only"> match</span></span>
      <div className="grow">
        <h2><button className="opening-link" onClick={() => go('applicants', a.id)}>{a.name}</button> <StageChip stage={a.stage} /></h2>
        {has && <p><span className="mute">Has</span> {has}</p>}
        {lacks && <p><span className="mute">Missing</span> {lacks}</p>}
        {!!a.badges.length && <p className="badge-line">{a.badges.slice(0, 4).map(b => <span key={b.skill}>{b.skill} <VerifiedTag percent={b.percent} /></span>)}</p>}
        <p className="mute small">Applied on {hiringModel.date(a.applied)}</p>
      </div>
      <div className="opening-side">
        {a.stage === 'applied' && <button className="btn ghost small-btn" disabled={c.busy} onClick={() => c.shortlist(a)}>Shortlist<span className="sr-only"> {a.name}</span></button>}
        <button className="btn small-btn" onClick={() => go('applicants', a.id)}>Open<span className="sr-only"> {a.name}</span></button>
      </div>
    </li>
  );
}

/** Two or three applicants side by side. */
function Compare({ c, go }) {
  const people = c.compared;
  const list = items => (items.length ? <ul>{items.map((text, i) => <li key={i}>{text}</li>)}</ul> : <span className="mute">None given</span>);
  return (
    <section className="card">
      <div className="list-head">
        <h2>Compare applicants</h2>
        <button className="btn ghost small-btn" onClick={() => c.setComparing(false)}>Back to the list</button>
      </div>
      <div className="tbl">
        <table className="compare">
          <thead>
            <tr><td />{people.map(a => <th key={a.id} scope="col"><button className="opening-link" onClick={() => go('applicants', a.id)}>{a.name}</button></th>)}</tr>
          </thead>
          <tbody>
            <tr><th scope="row">Match</th>{people.map(a => <td key={a.id}><span className={`score-big ${tone(a.score)}`}>{a.score}%</span></td>)}</tr>
            <tr><th scope="row">Stage</th>{people.map(a => <td key={a.id}><StageChip stage={a.stage} /></td>)}</tr>
            {c.post.skills.map(({ name, importance }) => (
              <tr key={name}>
                <th scope="row">{name}<small>{importance === 'required' ? 'must have' : 'nice to have'}</small></th>
                {people.map(a => {
                  const d = a.details.find(x => x.skill === name);
                  const [state, text] = d ? hiringModel.skillState(d) : ['', '–'];
                  return <td key={a.id}><span className={`fit-state ${state}`}>{text}</span>{d?.verified && <> <VerifiedTag percent={d.verified} /></>}</td>;
                })}
              </tr>
            ))}
            <tr><th scope="row">Education</th>{people.map(a => <td key={a.id}>{list(a.education)}</td>)}</tr>
            <tr><th scope="row">Experience</th>{people.map(a => <td key={a.id}>{list(a.experience)}</td>)}</tr>
            <tr><th scope="row">Projects</th>{people.map(a => <td key={a.id}>{list(a.projects)}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
