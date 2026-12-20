import { useOpeningsController } from '../../controllers/useOpeningsController';
import { hiringModel, TYPES, WORKPLACES } from '../../models/hiringModel';
import { CompanyCheck, CompanyLogo, JobFacts, StageChip } from '../components/Hiring';
import Icon from '../components/Icon';
import JobTabs from '../components/JobTabs';
import PlaceList from '../components/PlaceList';
import { Empty, Err, PageHeader, Progress, tone } from '../components/ui';

const STAGE_TEXT = { applied: 'You applied', rejected: 'Not selected' };

/* Jobs posted by companies on SkillSetu, together with jobs from other websites */
export default function OpeningsView({ go, prefs }) {
  const c = useOpeningsController({ prefs, go });

  return (
    <>
      <PageHeader icon="briefcase" title="Jobs" sub="Jobs from companies on SkillSetu and from other websites, in one place. Match them with your resume, then apply." />
      <JobTabs page="openings" go={go} />
      <form className="job-filters" role="search" onSubmit={e => { e.preventDefault(); c.search(); }}>
        <input className="grow" type="search" aria-label="Search jobs" placeholder="Role, skill or company" maxLength={100} value={c.filters.q} onChange={e => c.setFilter('q', e.target.value)} />
        <input className="place" type="text" aria-label="Location" placeholder="City or Remote" list="job-places" maxLength={60} value={c.view.place} onChange={e => c.setView('place', e.target.value)} />
        <PlaceList />
        <select aria-label="Type" value={c.filters.type} onChange={e => c.setFilter('type', e.target.value)}>
          <option value="">Jobs and internships</option>
          {TYPES.map(([value, text]) => <option key={value} value={value}>{text}s</option>)}
        </select>
        <select aria-label="Workplace" value={c.filters.workplace} onChange={e => c.setFilter('workplace', e.target.value)}>
          <option value="">Any workplace</option>
          {WORKPLACES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
        <button className="btn" disabled={c.busy}><Icon name="search" size={18} />Search</button>
      </form>
      <div className="job-more">
        <label className="inline">
          <input type="checkbox" checked={c.beginner} onChange={e => c.setBeginner(e.target.checked)} />
          Only beginner jobs from Himalayas
        </label>
        <span className="row">
          {c.siteLinks.map(({ name, url }) => <a key={name} className="btn ghost small-btn" href={url} target="_blank" rel="noreferrer">Search on {name}</a>)}
        </span>
      </div>
      <Err m={c.err} />
      <Err m={c.webErr} />
      <Progress on={c.busy} />

      {c.hasResume === false && !!c.list?.length && (
        <p className="note row">
          <span className="grow">Add and confirm a resume to see how well you match each job.</span>
          <button className="btn ghost small-btn" onClick={() => go('resumes')}>Go to Resumes</button>
        </p>
      )}

      {(!!c.list?.length || !!c.view.source) && (
        <div className="list-head">
          <p className="mute" role="status">
            {c.list.length} {c.list.length === 1 ? 'job' : 'jobs'}
            {c.list.some(item => item.source === 'himalayas') && (
              <>, with jobs for “{c.webQuery}” from <a href="https://himalayas.app" target="_blank" rel="noreferrer">Himalayas</a></>
            )}
          </p>
          <div className="row">
            <label className="sort-by">Show
              <select value={c.view.source} onChange={e => c.setView('source', e.target.value)}>
                <option value="">All jobs</option>
                <option value="skillsetu">SkillSetu</option>
                <option value="himalayas">Himalayas</option>
              </select>
            </label>
            {c.hasResume && (
              <label className="sort-by">Sort by
                <select value={c.sort} onChange={e => c.setSort(e.target.value)}>
                  <option value="newest">Newest</option>
                  <option value="match">Best match</option>
                </select>
              </label>
            )}
          </div>
        </div>
      )}
      <ul className="openings">
        {c.list?.map(({ source, key, job }) => (source === 'skillsetu'
          ? <PostedJob key={key} job={job} onOpen={() => go('openings', job.id)} onApply={() => c.apply(job)} onMatch={() => c.match(job)} />
          : <WebJob key={key} job={job} onMatch={() => c.match(job)} />))}
      </ul>

      {c.list && !c.list.length && !c.busy && (
        <div className="card">
          {c.searched ? (
            <Empty icon="search" title="No jobs fit this search">
              <p className="mute">Try fewer words, or another place, type or workplace.</p>
              <button className="btn ghost" onClick={c.clear}>Show all jobs</button>
            </Empty>
          ) : (
            <Empty icon="briefcase" title="No open jobs right now">
              <p className="mute">Search on LinkedIn or Naukri above, or paste a job you found to match it with your resume.</p>
              <button className="btn" onClick={() => go('match')}>Paste a job</button>
            </Empty>
          )}
        </div>
      )}
    </>
  );
}

// A job posted by a company here.
function PostedJob({ job, onOpen, onApply, onMatch }) {
  return (
    <li className="opening">
      <CompanyLogo {...job.company} />
      <div className="grow">
        <h2><button className="opening-link" onClick={onOpen}>{job.title}</button></h2>
        <p className="opening-co">{job.company.name} <span className="tag src">SkillSetu</span> <CompanyCheck verified={job.company.verified} />{job.featured && <> <span className="tag featured-tag"><Icon name="spark" size={13} />Featured</span></>}</p>
        <JobFacts job={job} />
        <p className="skill-chips">{job.skills.slice(0, 6).map(s => <span key={s.name}>{s.name}</span>)}</p>
      </div>
      <div className="opening-side">
        {job.score !== null && <p className={`pill ${tone(job.score)}`}>{job.score}% match</p>}
        {job.stage && <StageChip stage={job.stage} text={STAGE_TEXT[job.stage]} />}
        {!job.stage && <button className="btn small-btn" onClick={onApply} aria-label={`Apply: ${job.title}`}>Apply</button>}
        <button className="btn ghost small-btn" onClick={onMatch} aria-label={`Match with my resume: ${job.title}`}>Match with my resume</button>
      </div>
    </li>
  );
}

// A job from Himalayas. Applying happens on their website.
function WebJob({ job, onMatch }) {
  const facts = [['briefcase', job.type], ['pin', 'Remote'], ['trend', job.level], ['calendar', `Posted ${hiringModel.date(job.date)}`]].filter(([, text]) => text);
  return (
    <li className="opening">
      <CompanyLogo name={job.company || job.title} />
      <div className="grow">
        <h2>{job.title}</h2>
        <p className="opening-co">{job.company} <span className="tag">Himalayas</span></p>
        <ul className="job-facts">{facts.map(([icon, text]) => <li key={icon}><Icon name={icon} size={16} />{text}</li>)}</ul>
      </div>
      <div className="opening-side">
        <a className="btn small-btn" href={job.url} target="_blank" rel="noreferrer" aria-label={`Apply on Himalayas: ${job.title}`}>Apply on Himalayas</a>
        <button className="btn ghost small-btn" onClick={onMatch} aria-label={`Match with my resume: ${job.title}`}>Match with my resume</button>
      </div>
    </li>
  );
}
