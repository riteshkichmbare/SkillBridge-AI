import { useMatchController } from '../../controllers/useMatchController';
import { useJobSearchController } from '../../controllers/useJobSearchController';
import JobSearch from '../components/JobSearch';
import Icon from '../components/Icon';
import { VerifiedTag } from '../components/SkillBadges';
import PrintButton from '../components/PrintButton';
import { Chip, CountUp, Empty, Err, Meter, PageHeader, Progress, tone, VERDICTS } from '../components/ui';

const STEPS = ['Choose a job', 'Check its skills', 'See your score'];

// Where the user is in the three steps of a match.
function Steps({ at }) {
  return (
    <ol className="stepper" aria-label="Steps">
      {STEPS.map((label, i) => (
        <li key={label} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot">{i < at ? <Icon name="check" size={14} /> : i + 1}</span>{label}
        </li>
      ))}
    </ol>
  );
}

/* Match and gaps (R11–R20) */
export default function MatchView({ go, openId, setMatch, prefs }) {
  const search = useJobSearchController({ prefs });
  const c = useMatchController({ go, openId, setMatch, role: search.role });

  if (c.result) return <MatchResult c={c} go={go} />;

  if (!c.resumes.length && !c.busy) {
    return (
      <>
        <PageHeader icon="target" title="Job match" sub="Compare your resume with a real job." />
        <div className="card">
          <Empty icon="resume" title="Confirm a resume first">
            <p className="mute">Upload and check your resume, then come back here.</p>
            <button className="btn" onClick={() => go('resumes')}>Go to resumes</button>
          </Empty>
          <Err m={c.err} />
        </div>
        <JobSearch s={search} />
      </>
    );
  }

  return (
    <>
      <PageHeader icon="target" title="Job match" sub="Find a job or paste one, check its skills, and see how well you fit." />
      <Steps at={c.job ? 1 : 0} />
      {!c.picked && !c.job && <JobSearch s={search} onPick={c.pickJob} />}
      <div className="card">
        <h2 className="card-title"><Icon name="resume" />{c.picked ? c.picked.title : 'Or paste a job description'}</h2>
        <label htmlFor="match-resume">Resume</label>
        <select id="match-resume" value={c.resumeId} onChange={e => c.setResumeId(e.target.value)}>
          {c.resumes.map(r => <option key={r.id} value={r.id}>{r.filename}</option>)}
        </select>
        <label>Job description</label>
        <textarea rows={9} value={c.text} onChange={e => c.setText(e.target.value)} placeholder="Paste the job description here" disabled={!!c.job} />
        {!c.job && (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={c.busy} onClick={c.extractJob}><Icon name="spark" size={18} />Find job skills</button>
          </div>
        )}
        {(c.picked || c.job) && (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn ghost" disabled={c.busy} onClick={c.reset}>Choose another job</button>
          </div>
        )}
      </div>
      {c.job && <JobSkills c={c} />}
      <Err m={c.err} />
      <Progress on={c.busy} />
    </>
  );
}

function JobSkills({ c }) {
  return (
    <div className="card">
      <h2 className="card-title"><Icon name="spark" />Skills in this job</h2>
      <p className="mute">The AI found these. Fix, add or remove skills, then calculate your score.</p>
      {!c.job.skills.length && <p className="note">No skills were found. Add some below to see a score.</p>}
      {c.job.skills.map((s, i) => (
        <div className="row skill-row" key={i}>
          <input className="grow" aria-label="Skill" value={s.name} onChange={e => c.updateSkill(i, { name: e.target.value })} />
          <select aria-label="Importance" value={s.importance} onChange={e => c.updateSkill(i, { importance: e.target.value })}>
            <option>required</option>
            <option>preferred</option>
          </select>
          <button className="icon-btn" aria-label="Remove" title="Remove" onClick={() => c.removeSkill(i)}><Icon name="trash" size={18} /></button>
        </div>
      ))}
      <div className="row" style={{ marginTop: '.8rem' }}>
        <button className="btn ghost" onClick={c.addSkill}><Icon name="plus" size={18} />Add skill</button>
        <button className="btn" disabled={!c.canCalculate} onClick={c.calculate}>Calculate match<Icon name="arrow" size={18} /></button>
      </div>
    </div>
  );
}

const listNames = names => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

function MatchResult({ c, go }) {
  const { result, gaps, known } = c;
  const t = tone(result.score);
  return (
    <>
      <Steps at={3} />
      <div className="card score-hero">
        <div className="score-main">
          <p className="mute">Match score</p>
          <div className="score"><CountUp value={result.score} suffix="%" /></div>
          <span className={`verdict ${t}`}><Icon name={t === 'good' ? 'check' : t === 'warn' ? 'spark' : 'bolt'} size={16} />{VERDICTS[t]}</span>
        </div>
        <div className="score-side">
          <h1>{result.title}</h1>
          <Meter percent={result.score} label={`Score ${result.score} out of 100`} />
          <div className="mini-stats">
            <span><b>{result.strong.length}</b> strong</span>
            <span><b>{result.gaps.filter(g => g.status === 'weak').length}</b> weak</span>
            <span><b>{result.gaps.filter(g => g.status === 'missing').length}</b> missing</span>
          </div>
          <p className="mute small">This is guidance based on skills and evidence only.</p>
        </div>
      </div>
      {c.rechecked && (
        <p className="recheck-done" role="status">
          <Icon name="trend" size={18} /><span>Score updated with your badges: {c.rechecked.from}% → <b>{c.rechecked.to}%</b>. The old score stays in your history.</span>
        </p>
      )}
      {!!c.newBadges.length && (
        <div className="recheck no-print">
          <span className="recheck-icon" aria-hidden="true"><Icon name="badge" size={22} /></span>
          <div className="grow">
            <p className="strong-text">You verified {listNames(c.newBadges)} after this match</p>
            <p className="mute small">Check the match again to count {c.newBadges.length === 1 ? 'it' : 'them'} as proven.</p>
          </div>
          <button className="btn" disabled={c.busy} onClick={c.recheck}><Icon name="retry" size={18} />Check again</button>
        </div>
      )}
      <div className="card">
        <h2 className="card-title"><Icon name="dashboard" />How the score was calculated</h2>
        <p className="mute small">Required skills count double. A skill shown in a project or job, or verified with a test, counts 1. A skill that is only listed counts 0.5.</p>
        <div className="tbl">
          <table>
            <thead><tr><th>Skill</th><th>Weight</th><th>Match</th><th>Evidence</th></tr></thead>
            <tbody>
              {result.details.map(d => (
                <tr key={d.skill}>
                  <td><b>{d.skill}</b> <span className="mute">({d.importance})</span>{d.verified && <> <VerifiedTag percent={d.verified} /></>}</td>
                  <td>{d.weight}</td>
                  <td><span className={`pill ${d.value === 1 ? 'good' : d.value ? 'warn' : 'bad'}`}>{d.value}</span></td>
                  <td className="mute">{d.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card">
        <h2 className="card-title"><Icon name="bolt" />Skill gaps, ranked</h2>
        {!gaps.length && <Empty icon="check"><p>No gaps left. Nice.</p></Empty>}
        <ul className="gaps">
          {gaps.map(g => (
            <li key={g.skill} className={`gap gap-${g.status}`}>
              <span className="gap-rank">{g.rank}</span>
              <div className="grow">
                <div className="row gap-head"><b>{g.skill}</b><Chip s={g.status} /><span className="mute small">{g.importance}</span></div>
                <p className="mute small">{g.reason}</p>
              </div>
              <div className="gap-acts">
                {!c.badges.some(b => b.skill.toLowerCase() === g.skill.toLowerCase()) && (
                  <button className="btn ghost small-btn" disabled={c.busy} onClick={() => c.verify(g.skill)}>
                    <Icon name="badge" size={16} />Verify{' '}<span className="sr-only">{g.skill}</span>{' '}with a test
                  </button>
                )}
                <button className="link" onClick={() => c.markKnown(g.skill)}>I already know this</button>
              </div>
            </li>
          ))}
        </ul>
        {!!known.length && (
          <p className="mute">
            Marked as known: {known.join(', ')}. They are left out of your roadmap; the score stays the same until you update your resume.
          </p>
        )}
      </div>
      <div className="action-bar">
        <button className="btn" onClick={c.buildRoadmap}><Icon name="map" size={18} />Build a roadmap</button>
        <button className="btn ghost" onClick={c.practiseInterview}><Icon name="chat" size={18} />Practise an interview</button>
        <button className="btn ghost" onClick={c.improveResume}><Icon name="pen" size={18} />Improve my resume</button>
        {c.tracked
          ? <button className="btn ghost" onClick={() => go('applications')}><Icon name="check" size={18} />On your board</button>
          : <button className="btn ghost" onClick={c.track}><Icon name="compass" size={18} />Track this job</button>}
        <button className="btn ghost" onClick={c.reset}>New match</button>
        <PrintButton name={`Match report, ${result.title}`} />
      </div>
      <Err m={c.err} />
      <Progress on={c.busy} />
    </>
  );
}
