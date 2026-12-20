import { useState } from 'react';
import { usePostingsController } from '../../controllers/usePostingsController';
import { recruiterModel } from '../../models/recruiterModel';
import { JobFacts } from '../components/Hiring';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress } from '../components/ui';
import { SegmentRing } from './Charts';

/** Open, Paused, Closed, Hidden for a check, or "Last date passed" for an open job that is too old. */
export function PostStatus({ post: { status, accepting } }) {
  if (status === 'review') return <span className="tag st bad" title="Job seekers reported this job. Nobody can see it until the SkillSetu team checks it.">Hidden for a check</span>;
  const [tone, text] = status === 'closed' ? ['', 'Closed'] : status === 'paused' ? ['warn', 'Paused'] : accepting ? ['good', 'Open'] : ['bad', 'Last date passed'];
  return <span className={`tag st ${tone}`}>{text}</span>;
}

const STAGES = [['applied', 'New'], ['shortlisted', 'Shortlisted'], ['interview', 'Interview'], ['selected', 'Selected']];
const NAMES = { ...Object.fromEntries(STAGES), rejected: 'Not a fit' };
const DAY = 86400000;

// The tabs: a job that can't take applicants any more, closed or past its last date, counts as closed.
const groupOf = post => (post.status === 'paused' || post.status === 'review' ? 'paused' : post.status === 'open' && post.accepting ? 'open' : 'closed');
const TABS = [['all', 'All jobs'], ['open', 'Open'], ['paused', 'Paused'], ['closed', 'Closed']];

const midnight = day => new Date(`${day}T00:00`).getTime();
const today = () => new Date(new Date().toDateString()).getTime();

/** "Posted today", "Posted yesterday" or "Posted 4 days ago". */
function postedText(day) {
  const ago = Math.round((today() - midnight(day)) / DAY);
  return ago <= 0 ? 'Posted today' : ago === 1 ? 'Posted yesterday' : `Posted ${ago} days ago`;
}

/** How much of the time to apply has gone, and what is left. The text always says it; the meter only shows it. */
function TimeLeft({ post }) {
  const left = Math.round((midnight(post.last_date) - today()) / DAY);
  const span = Math.max(1, midnight(post.last_date) - midnight(post.posted));
  const gone = Math.min(100, Math.max(0, ((today() - midnight(post.posted)) / span) * 100));
  const text = post.status === 'closed' ? 'Closed to applicants' : left < 0 ? 'Last date passed' : left === 0 ? 'Last day today' : left === 1 ? '1 day left' : `${left} days left`;
  const soon = post.status !== 'closed' && left >= 0 && left <= 3;
  return (
    <div className={`time-left ${soon ? 'soon' : ''}`}>
      <b>{text}</b>
      {post.status !== 'closed' && left >= 0 && <span className="time-bar" aria-hidden="true"><i style={{ width: `${gone}%` }} /></span>}
      <small>{postedText(post.posted)}</small>
    </div>
  );
}

/** All jobs together: how many are open, and where all their applicants are now. */
function Overview({ posts }) {
  const sum = key => posts.reduce((n, p) => n + p.applicants[key], 0);
  const total = sum('total');
  const parts = [...STAGES.map(([key]) => key), 'rejected'].map(key => ({ key, count: sum(key) }));
  return (
    <section className="card overview" aria-labelledby="overview-title">
      <SegmentRing parts={parts}>
        <b>{total}</b><small>{total === 1 ? 'applicant' : 'applicants'}</small>
      </SegmentRing>
      <div className="overview-stages">
        <h2 id="overview-title">Where your applicants are now</h2>
        {total ? (
          <ul>
            {parts.map(({ key, count }) => (
              <li key={key} className={count ? '' : 'none'}>
                <i className={`swatch ${key}`} aria-hidden="true" />
                <span className="grow">{NAMES[key]}</span>
                <b>{count}</b>
                <span className="mini-bar" aria-hidden="true"><i className={key} style={{ width: `${(count / total) * 100}%` }} /></span>
                <small>{Math.round((count / total) * 100)}%</small>
              </li>
            ))}
          </ul>
        ) : <p className="mute">Nobody has applied yet. Applicants show up here as soon as they apply.</p>}
      </div>
      <dl className="overview-facts">
        <div><Icon name="briefcase" size={20} /><dt>Jobs</dt><dd>{posts.length}</dd></div>
        <div><Icon name="check" size={20} /><dt>Open now</dt><dd>{posts.filter(p => groupOf(p) === 'open').length}</dd></div>
      </dl>
    </section>
  );
}

/* Manage jobs */
export default function PostingsView({ go }) {
  const { posts, busy, err, setStatus, remove } = usePostingsController();
  const [tab, setTab] = useState('all');
  const count = key => (key === 'all' ? posts.length : posts.filter(p => groupOf(p) === key).length);
  const shown = posts?.filter(p => tab === 'all' || groupOf(p) === tab);

  return (
    <>
      <PageHeader icon="briefcase" title="Manage jobs" sub="Open a job to see the people who applied.">
        <button className="btn" onClick={() => go('postjob')}><Icon name="plus" size={18} />Post a job</button>
      </PageHeader>
      <Err m={err} />
      <Progress on={busy} />
      {posts && !posts.length && (
        <div className="card">
          <Empty icon="briefcase" title="No jobs yet">
            <p className="mute">Post a job and people on SkillSetu can apply to it straight away.</p>
            <button className="btn" onClick={() => go('postjob')}>Post a job</button>
          </Empty>
        </div>
      )}
      {!!posts?.length && (
        <>
          <Overview posts={posts} />
          <nav className="sub-tabs job-tabs" aria-label="Show jobs">
            {TABS.filter(([key]) => key === 'all' || count(key)).map(([key, text]) => (
              <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>{text} <span className="tab-count">{count(key)}</span></button>
            ))}
          </nav>
          {!shown.length && <p className="mute">No jobs here. <button className="link" onClick={() => setTab('all')}>Show all jobs</button></p>}
        </>
      )}
      <ul className="job-cards">
        {shown?.map(post => {
          const named = <span className="sr-only">: {post.title}</span>;
          const { total } = post.applicants;
          return (
            <li key={post.id} className={`card post ${groupOf(post)}`}>
              <div className="post-head">
                <span className="post-icon" aria-hidden="true"><Icon name={post.type === 'internship' ? 'clock' : 'briefcase'} size={22} /></span>
                <div className="grow">
                  <div className="post-top">
                    <h2><button className="opening-link" onClick={() => go('postings', post.id)}>{post.title}</button></h2>
                    <PostStatus post={post} />
                    {post.featured && <span className="tag featured-tag"><Icon name="spark" size={13} />Featured</span>}
                  </div>
                  <JobFacts job={post} more />
                </div>
                <TimeLeft post={post} />
              </div>

              {total ? (
                <ol className="post-stages" aria-label={`${total} ${total === 1 ? 'applicant' : 'applicants'}`}>
                  {STAGES.map(([key, text]) => (
                    <li key={key} className={`${key} ${post.applicants[key] ? '' : 'none'}`}>
                      <b>{post.applicants[key]}</b><span>{text}</span>
                    </li>
                  ))}
                  <li className="all"><b>{total}</b><span>{total === 1 ? 'Applicant' : 'Applicants'}{post.applicants.rejected > 0 && `, ${post.applicants.rejected} not a fit`}</span></li>
                </ol>
              ) : <p className="post-empty"><Icon name="users" size={18} />{groupOf(post) === 'open' ? 'No applicants yet. Job seekers can find this job now.' : 'No applicants.'}</p>}

              <div className="row post-actions">
                <button className="btn small-btn" onClick={() => go('postings', post.id)}>See applicants{named}</button>
                <button className="btn ghost small-btn" onClick={() => go('postjob', post.id)}><Icon name="pen" size={16} />Edit{named}</button>
                <button className="btn ghost small-btn" onClick={() => { recruiterModel.startCopy(post.id); go('postjob'); }}>Copy{named}</button>
                {post.status === 'open' && post.accepting && !post.featured && <button className="btn ghost small-btn" onClick={() => go('plans')}><Icon name="spark" size={16} />Feature{named}</button>}
                {post.status === 'review' ? null : post.status === 'open'
                  ? <button className="btn ghost small-btn" disabled={busy} onClick={() => setStatus(post, 'paused')}>Pause{named}</button>
                  : <button className="btn ghost small-btn" disabled={busy} onClick={() => setStatus(post, 'open')}>Open again{named}</button>}
                {!['closed', 'review'].includes(post.status) && <button className="btn ghost small-btn" disabled={busy} onClick={() => window.confirm(`Close “${post.title}”? Nobody can apply after that. The applicants stay.`) && setStatus(post, 'closed')}>Close{named}</button>}
                {!total && <button className="btn text small-btn" disabled={busy} onClick={() => window.confirm(`Delete “${post.title}”?`) && remove(post)}>Delete{named}</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
