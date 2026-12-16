import { useDashboardController } from '../../controllers/useDashboardController';
import HeroArt from '../components/HeroArt';
import Icon from '../components/Icon';
import ScoreChart from '../components/ScoreChart';
import SkillRadar from '../components/SkillRadar';
import { displayName } from '../../models/authModel';
import { dashboardModel } from '../../models/dashboardModel';
import { progressModel } from '../../models/progressModel';
import { Chip, Empty, Err, Meter, PageHeader, Progress, StatTile, tone } from '../components/ui';

/* Dashboard (S16–S20) */
// "Good morning", "Good afternoon" or "Good evening", by the user's clock.
const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

export default function DashboardView({ go, user }) {
  const { data, busy, err } = useDashboardController();
  const name = displayName(user);
  const hello = name && <p className="hello">{greeting()}, {name} </p>;

  if (!data) {
    return (
      <>
        {hello}
        <PageHeader icon="dashboard" title="Dashboard" />
        <Err m={err} />
        <Progress on={busy} />
        {busy && (
          <div aria-hidden="true">
            <div className="stats">{[1, 2, 3, 4].map(i => <div key={i} className="skel skel-tile" />)}</div>
            <div className="skel skel-card" />
          </div>
        )}
      </>
    );
  }

  if (!data.resumes) {
    return (
      <>
        {hello}
        <PageHeader icon="dashboard" title="Dashboard" sub="Your progress shows up here." />
        <div className="card hero-card">
          <div className="empty-art"><HeroArt /></div>
          <Empty icon="upload" title="Start here">
            <p className="mute">Upload your resume to see how well you fit a job.</p>
            <div className="steps-mini" aria-hidden="true">
              <span><b>1</b> Resume</span><Icon name="arrow" size={16} /><span><b>2</b> Jobs</span>
              <Icon name="arrow" size={16} /><span><b>3</b> Roadmap</span><Icon name="arrow" size={16} /><span><b>4</b> Interview</span>
            </div>
            <button className="btn big" onClick={() => go('resumes')}><Icon name="upload" size={18} />Upload your resume</button>
          </Empty>
        </div>
      </>
    );
  }

  const latest = data.history[0];
  const best = data.interviews.length ? Math.max(...data.interviews.map(i => i.percent)) : null;

  return (
    <>
      {hello}
      <PageHeader icon="dashboard" title="Dashboard" sub="Scores are guidance, not a hiring decision." />
      {latest && (
        <p className="lede">
          You match <em>{latest.score}%</em> of {latest.title}.{' '}
          {data.progress.percent ? <>Your roadmap is {data.progress.percent}% done.</> : <>Your roadmap is waiting.</>}
        </p>
      )}
      <div className="stats">
        <StatTile icon="target" label="Latest match" value={latest ? latest.score : null} suffix="%" note={latest?.title || 'No match yet'} toneOf={latest && tone(latest.score)} />
        <StatTile icon="map" label="Roadmap done" value={data.progress.percent} suffix="%" note={data.progress.next ? 'Keep going' : 'No tasks open'} />
        <StatTile icon="trophy" label="Best test score" value={best} suffix="%" note={`${data.interviews.length} ${data.interviews.length === 1 ? 'test' : 'tests'} finished`} toneOf={best !== null ? tone(best) : ''} />
        <StatTile icon="resume" label="Resumes" value={data.resumes} note="Uploaded versions" />
      </div>
      <Improvement data={data} go={go} />
      <NextStep data={data} go={go} />
      <div className="grid-2">
        {data.skills && <SkillSummary skills={data.skills} />}
        <MatchHistory history={data.history} go={go} />
        <RoadmapProgress progress={data.progress} go={go} />
        <InterviewScores interviews={data.interviews} go={go} />
      </div>
    </>
  );
}

/**
 * How the user improved: the newest job's match (or all matches), and the practice tests.
 * Lists are newest first, so they are turned around to compare the oldest with the newest.
 * With only one score so far, the tile shows it and says how to see the change.
 */
function Improvement({ data, go }) {
  const latest = data.history[0];
  const sameJob = latest ? data.history.filter(h => h.title === latest.title) : [];
  const matches = [...(sameJob.length > 1 ? sameJob : data.history)].reverse();
  const tests = [...data.interviews].reverse().map(i => ({ ...i, percent: Math.round(i.percent) }));
  const tiles = [
    {
      key: 'match',
      label: 'Match score',
      what: sameJob.length > 1 ? `Your match for ${latest.title}` : 'Your match score',
      unit: 'matches',
      first: 'Your first match score. Update your resume and match again to see how it changes.',
      action: 'Match again',
      page: 'openings',
      points: matches.map(h => ({ key: h.id, label: h.title, date: h.date, value: h.score })),
    },
    {
      key: 'tests',
      label: 'Practice test score',
      what: 'Your practice test score',
      unit: 'tests',
      first: 'Your first test score. Take another test to see if it goes up.',
      action: 'Take another test',
      page: 'interview',
      points: tests.map(i => ({ key: i.id, label: i.title, date: i.date, value: i.percent })),
    },
  ]
    .filter(t => t.points.length)
    .map(t => ({ ...t, c: progressModel.change(t.points.map(p => p.value)) }));
  if (!tiles.length) return null;
  return (
    <section className="improve" aria-label="Your progress">
      <h2 className="card-title"><Icon name="trend" />Your progress</h2>
      <div className={`improve-grid n${tiles.length}`}>
        {tiles.map(({ key, label, what, unit, first, action, page, points, c }) => (c ? (
          <article key={key} className={`improve-tile ${c.change > 0 ? 'up' : c.change < 0 ? 'down' : ''}`}>
            <p className="stat-label">{label}</p>
            <p className="imp-change num">{c.change > 0 ? '+' : ''}{c.change}<small> points</small></p>
            <p className="imp-text">{what} {progressModel.describe(c)}, over {c.count} {unit}.</p>
            <ScoreChart compact name={label} points={points} />
          </article>
        ) : (
          <article key={key} className="improve-tile first">
            <p className="stat-label">{label}</p>
            <p className="imp-change num">{points[0].value}<small>%</small></p>
            <p className="imp-text">{first}</p>
            <button className="btn ghost" onClick={() => go(page)}>{action}<Icon name="arrow" size={18} /></button>
          </article>
        )))}
      </div>
    </section>
  );
}

// One suggestion: the next thing that moves the user forward.
function NextStep({ data, go }) {
  const { text, action, page } = dashboardModel.nextStep(data);
  return (
    <div className="next-step">
      <span className="next-icon"><Icon name="bolt" size={22} /></span>
      <div className="grow">
        <p className="next-label">Your next step</p>
        <p className="next-text">{text}</p>
      </div>
      <button className="btn" onClick={() => go(page)}>{action}<Icon name="arrow" size={18} /></button>
    </div>
  );
}

function MatchHistory({ history, go }) {
  return (
    <div className="card span-2">
      <h2 className="card-title"><Icon name="target" />Match history</h2>
      {history.length ? (
        <div className="tbl">
          <table>
            <thead><tr><th>Job</th><th>Score</th><th>Date</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td className="strong-text">{h.title}</td>
                  <td>
                    <div className="score-cell">
                      <span className="num">{h.score}%</span>
                      <Meter percent={h.score} label={`Score ${h.score} out of 100`} />
                    </div>
                  </td>
                  <td className="mute nowrap">{h.date}</td>
                  <td className="ta-right"><button className="link" onClick={() => go('match', h.id)}>Open result</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty icon="target">
          <p>No matches yet.</p>
          <button className="btn" onClick={() => go('openings')}>Find a job to match</button>
        </Empty>
      )}
    </div>
  );
}

// The radar chart, then one whole (the job's skills) split into three parts, with the count printed on each part.
function SkillSummary({ skills: { title, strong, weak, missing, radar = [] } }) {
  const total = strong + weak + missing;
  const drawn = radar.length >= 3;
  const parts = [['strong', strong], ['weak', weak], ['missing', missing]].filter(([, n]) => n);
  return (
    <div className="card span-2">
      <h2 className="card-title"><Icon name="spark" />{drawn ? 'Your skills and' : 'Skills for'} {title}</h2>
      {drawn && (
        <>
          <p className="mute">
            The closer the blue shape is to the outer line, the better you fit this job. Skills with no proof on your resume stop halfway.
            {total > radar.length && ` These are the ${radar.length} most important of ${total} skills.`}
          </p>
          <SkillRadar skills={radar} />
        </>
      )}
      {!drawn && <p className="mute">Match a job that asks for 3 or more skills to see your skill chart here.</p>}
      <div className="segbar" role="img" aria-label={`${strong} strong, ${weak} weak, ${missing} missing`}>
        {parts.map(([s, n]) => <span key={s} className={`seg ${s}`} style={{ flex: n }} title={`${n} ${s}`}>{n / total > 0.12 ? n : ''}</span>)}
      </div>
      <p className="legend">
        <Chip s="strong" /> {strong} &nbsp;<Chip s="weak" /> {weak} &nbsp;<Chip s="missing" /> {missing} &nbsp;
        <span className="mute">of {total}</span>
      </p>
    </div>
  );
}

function RoadmapProgress({ progress, go }) {
  return (
    <div className="card">
      <h2 className="card-title"><Icon name="map" />Roadmap progress</h2>
      {progress.next || progress.percent ? (
        <>
          <div className="big-row"><span className="big-num">{progress.percent}%</span><span className="mute">done</span></div>
          <div className="bar"><i style={{ width: `${progress.percent}%` }} /></div>
          {progress.next && <p className="next-task"><Icon name="clock" size={16} />Next: {progress.next}</p>}
          {progress.week && progress.percent < 100 && (
            <p className={`reminder ${progress.due ? 'due' : ''}`}>
              <Icon name="bell" size={16} />
              <span>
                <b>Week {progress.week} of {progress.weeks}.</b>{' '}
                {progress.due
                  ? `${progress.due} ${progress.due === 1 ? 'task is' : 'tasks are'} due by now, about ${progress.dueHours} hours.`
                  : 'You are on track. Nice work.'}
              </span>
            </p>
          )}
        </>
      ) : (
        <Empty icon="map">
          <p>No roadmap yet.</p>
          <button className="btn ghost" onClick={() => go('roadmap')}>Build a roadmap</button>
        </Empty>
      )}
    </div>
  );
}

function InterviewScores({ interviews, go }) {
  return (
    <div className="card">
      <h2 className="card-title"><Icon name="trophy" />Interview scores</h2>
      {interviews.length ? (
        <>
          <ul className="meter-list">
            {interviews.slice(0, 5).map(i => (
              <li key={i.id}>
                <span className="ml-name">{i.title}</span>
                <Meter percent={i.percent} label={`${i.title}: ${i.percent} out of 100`} />
                <span className="num">{i.percent}%</span>
              </li>
            ))}
          </ul>
          <button className="btn ghost" onClick={() => go('results')}>See all results</button>
        </>
      ) : (
        <Empty icon="chat">
          <p>No finished tests.</p>
          <button className="btn ghost" onClick={() => go('interview')}>Practise an interview</button>
        </Empty>
      )}
    </div>
  );
}
