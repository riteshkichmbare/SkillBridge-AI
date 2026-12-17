import { usePostingsController } from '../../controllers/usePostingsController';
import { recruiterModel } from '../../models/recruiterModel';
import { JobFacts } from '../components/Hiring';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress } from '../components/ui';

/** Open, Paused, Closed, or "Last date passed" for an open job that is too old. */
export function PostStatus({ post: { status, accepting } }) {
  const [tone, text] = status === 'closed' ? ['', 'Closed'] : status === 'paused' ? ['warn', 'Paused'] : accepting ? ['good', 'Open'] : ['bad', 'Last date passed'];
  return <span className={`tag st ${tone}`}>{text}</span>;
}

const COUNTS = [['applied', 'new'], ['shortlisted', 'shortlisted'], ['interview', 'interview'], ['selected', 'selected'], ['rejected', 'rejected']];

/* Manage jobs */
export default function PostingsView({ go }) {
  const { posts, busy, err, setStatus, remove } = usePostingsController();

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
      {posts?.map(post => {
        const named = <span className="sr-only">: {post.title}</span>;
        return (
          <article key={post.id} className="card post">
            <div className="post-top">
              <h2><button className="opening-link" onClick={() => go('postings', post.id)}>{post.title}</button></h2>
              <PostStatus post={post} />
            </div>
            <JobFacts job={post} more />
            <p className="post-counts">
              <b>{post.applicants.total}</b> {post.applicants.total === 1 ? 'applicant' : 'applicants'}
              {COUNTS.filter(([key]) => post.applicants[key]).map(([key, text]) => <span key={key} className="tag">{post.applicants[key]} {text}</span>)}
            </p>
            <div className="row">
              <button className="btn small-btn" onClick={() => go('postings', post.id)}>See applicants{named}</button>
              <button className="btn ghost small-btn" onClick={() => go('postjob', post.id)}>Edit{named}</button>
              <button className="btn ghost small-btn" onClick={() => { recruiterModel.startCopy(post.id); go('postjob'); }}>Copy{named}</button>
              {post.status === 'open'
                ? <button className="btn ghost small-btn" disabled={busy} onClick={() => setStatus(post, 'paused')}>Pause{named}</button>
                : <button className="btn ghost small-btn" disabled={busy} onClick={() => setStatus(post, 'open')}>Open again{named}</button>}
              {post.status !== 'closed' && <button className="btn ghost small-btn" disabled={busy} onClick={() => window.confirm(`Close “${post.title}”? Nobody can apply after that. The applicants stay.`) && setStatus(post, 'closed')}>Close{named}</button>}
              {!post.applicants.total && <button className="btn text small-btn" disabled={busy} onClick={() => window.confirm(`Delete “${post.title}”?`) && remove(post)}>Delete{named}</button>}
            </div>
          </article>
        );
      })}
    </>
  );
}
