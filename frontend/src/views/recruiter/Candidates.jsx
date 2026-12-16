import { useCandidatesController } from '../../controllers/useApplicantsController';
import Drawer from '../components/Drawer';
import Icon from '../components/Icon';
import { SkillFit } from '../components/Hiring';
import { Empty, Err, Progress, TextField, tone } from '../components/ui';

/** Job seekers who fit this job and have not applied. Nobody's name is shown: they decide if the company learns it. */
export default function Candidates({ post }) {
  const c = useCandidatesController(post.id);
  const { candidates, inviting, setInviting } = c;

  return (
    <>
      <p className="note-soft"><Icon name="shield" size={18} /><span>These people let companies find them. You see how their skills fit, not who they are. Invite someone, and you learn their name if they apply.</span></p>
      <Err m={!inviting && c.err} />
      <Progress on={c.busy} />
      {candidates && !candidates.length && (
        <div className="card">
          <Empty icon="users" title="No candidates yet">
            <p className="mute">Nobody who fits this job has turned on “Let companies find me”. Look again in a few days.</p>
          </Empty>
        </div>
      )}
      {candidates && !c.accepting && !!candidates.length && <p className="note">Open this job again to invite people to it.</p>}
      <ul className="openings">
        {candidates?.map((x, i) => (
          <li key={x.code} className="opening applicant">
            <span className={`score-big ${tone(x.score)}`}>{x.score}%<span className="sr-only"> match</span></span>
            <div className="grow">
              <h2>Candidate {i + 1}</h2>
              <SkillFit details={x.details} />
            </div>
            <div className="opening-side">
              {x.invitation === 'sent' && <span className="tag st good">Invited</span>}
              {x.invitation === 'declined' && <span className="tag st">Not interested</span>}
              {!x.invitation && c.accepting && <button className="btn small-btn" onClick={() => setInviting({ candidate: x, number: i + 1, message: '' })}><Icon name="send" size={18} />Invite<span className="sr-only"> candidate {i + 1}</span></button>}
            </div>
          </li>
        ))}
      </ul>

      {inviting && (
        <Drawer
          title={`Invite candidate ${inviting.number}`}
          onClose={() => setInviting(null)}
          footer={<><button className="btn" form="invite-form" disabled={c.busy}>Send the invitation</button><button type="button" className="btn ghost" onClick={() => setInviting(null)}>Cancel</button></>}
        >
          <form id="invite-form" onSubmit={e => { e.preventDefault(); c.invite(); }}>
            <p>They see {post.title}, your company and this message. Each person can be invited once.</p>
            <TextField label="Message (optional)" rows={5} maxLength={500} placeholder="Your SQL skills fit our team. We would like to hear from you." value={inviting.message} onChange={e => setInviting({ ...inviting, message: e.target.value })} />
            <Err m={c.err} />
          </form>
        </Drawer>
      )}
    </>
  );
}
