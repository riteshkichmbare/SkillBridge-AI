import { useBadgesController } from '../../controllers/useBadgesController';
import { badgeModel } from '../../models/badgeModel';
import Icon from './Icon';
import { Err, Field, Progress } from './ui';

const levelClass = percent => (percent >= 100 ? 'lv-gold' : percent >= 90 ? 'lv-green' : 'lv-blue');

/** The round seal of a verified skill. Decorative: the text next to it says the same. */
const Seal = ({ percent, size = 'md', ghost = false }) => (
  <span className={`seal seal-${size} ${ghost ? 'is-ghost' : levelClass(percent)}`} aria-hidden="true">
    <Icon name="badge" size={size === 'lg' ? 44 : size === 'sm' ? 16 : 28} />
  </span>
);

/** "Verified 90%" next to a skill name. */
export const VerifiedTag = ({ percent }) => (
  <span className={`verified-tag ${levelClass(percent)}`} title={`Verified with a test: ${percent}%`}>
    <Icon name="badge" size={14} />Verified<span className="sr-only"> with a test,</span> {percent}%
  </span>
);

export function BadgeTile({ badge }) {
  return (
    <li className="badge-tile">
      <Seal percent={badge.percent} />
      <div>
        <h3>{badge.skill}</h3>
        <p className="badge-score"><b>{badge.percent}%</b> · {badgeModel.level(badge.percent)}</p>
        <p className="mute small">{badgeModel.earned(badge.date)}</p>
      </div>
    </li>
  );
}

/**
 * The badges earned, and buttons to verify the next skill. `onStarted` gets the new test.
 * `compact` leaves out the earned badges, for the Interview page.
 */
export function VerifiedSkills({ onStarted, compact = false, headingLevel = 2 }) {
  const c = useBadgesController({ onStarted });
  const H = `h${headingLevel}`;
  const badges = c.data?.badges || [];
  const groups = [
    ['job', 'From your latest job match'],
    ['resume', 'From your resume'],
  ].map(([from, label]) => [label, (c.data?.suggestions || []).filter(s => s.from === from)]).filter(([, list]) => list.length);

  return (
    <div className="vs">
      {!compact && (
        badges.length ? (
          <ul className="badge-grid" aria-label={`${badges.length} verified ${badges.length === 1 ? 'skill' : 'skills'}`}>
            {badges.map(b => <BadgeTile key={b.skill} badge={b} />)}
          </ul>
        ) : c.data && (
          <div className="badge-empty">
            <Seal ghost />
            <div>
              <p className="strong-text">No verified skills yet</p>
              <p className="mute small">Pass a skill test with {c.data.pass_mark}% or more and its badge shows here.</p>
            </div>
          </div>
        )
      )}

      <div className="vs-next">
        {!compact && <H className="vs-title">{badges.length ? 'Verify another skill' : 'Verify a skill'}</H>}
        <ul className="facts vs-facts">
          <li><Icon name="chat" size={16} />10 questions on one skill</li>
          <li><Icon name="clock" size={16} />15 minutes, 3 tries a week</li>
          <li><Icon name="badge" size={16} />{c.data?.pass_mark ?? 80}% or more to pass</li>
          <li><Icon name="target" size={16} />Counts as proven in job matches</li>
        </ul>
        {groups.map(([label, list]) => (
          <div className="vs-group" key={label}>
            <p className="vs-label">{label}</p>
            <div className="vs-chips">
              {list.map(s => (
                <button key={s.skill} className="vs-chip" disabled={c.busy} onClick={() => c.begin(s.skill)} aria-label={`Take the ${s.skill} test`}>
                  {c.starting === s.skill ? <span className="spin" aria-hidden="true" /> : <Icon name="plus" size={16} />}
                  {s.skill}
                </button>
              ))}
            </div>
          </div>
        ))}
        <form className="vs-other" noValidate onSubmit={e => { e.preventDefault(); c.beginOther(); }}>
          <div className="grow">
            <Field label={groups.length ? 'Or another skill' : 'Skill to verify'} placeholder="SQL, React, Excel…" maxLength={100} value={c.other} onChange={e => c.setOther(e.target.value)} />
          </div>
          <button className="btn" disabled={c.busy}>Test this skill<Icon name="arrow" size={18} /></button>
        </form>
        {c.busy && <p className="mute small" role="status">Writing your {c.starting} questions…</p>}
        <Err m={c.err || c.loadErr} />
        <Progress on={c.busy || c.loading} />
      </div>
    </div>
  );
}

/** At the top of a skill test's report: the badge earned, or how close it was. */
export function BadgeResult({ report, go }) {
  const { skill, percent, pass_mark: pass, badge } = report;
  const needed = Math.max(0, Math.ceil((pass / 100) * report.total) - report.correct);
  if (!report.passed) {
    return (
      <div className="card badge-result is-missed">
        <Seal ghost size="lg" />
        <div className="grow">
          <h2>Not verified yet</h2>
          <p>You need {pass}% to verify {skill}. You got {percent}%{needed > 0 && <>, so {needed} more right {needed === 1 ? 'answer' : 'answers'} would do it</>}.</p>
          <div className="pass-meter" role="img" aria-label={`${percent}% of the ${pass}% needed`}>
            <i style={{ width: `${percent}%` }} />
            <span className="pass-mark" style={{ left: `${pass}%` }}><b>{pass}%</b></span>
          </div>
          {badge && <p className="mute small">Your {skill} badge from an earlier test stays: {badge.percent}%.</p>}
        </div>
      </div>
    );
  }
  const title = badge?.earned_now ? `You earned the ${skill} badge` : badge?.improved_now ? `New best on ${skill}: ${percent}%` : `${skill} is verified`;
  return (
    <div className={`card badge-result is-won ${badge?.earned_now || badge?.improved_now ? 'is-new' : ''}`}>
      <Seal percent={badge?.percent ?? percent} size="lg" />
      <div className="grow">
        <p className="badge-kicker">{badgeModel.level(badge?.percent ?? percent)}</p>
        <h2>{title}</h2>
        <p>
          You scored {percent}%, above the {pass}% pass mark.
          {badge && percent < badge.percent && <> Your best stays {badge.percent}%.</>}
          {' '}{skill} shows as verified on your profile and counts as proven in your next job match.
        </p>
        <div className="row no-print">
          <button className="btn" onClick={() => go('profile')}><Icon name="badge" size={18} />See my badges</button>
          <button className="btn ghost" onClick={() => go('dashboard')}>Back to dashboard</button>
        </div>
      </div>
    </div>
  );
}
