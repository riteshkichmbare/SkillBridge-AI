import { useFeedbackController } from '../../controllers/useFeedbackController';
import { feedbackModel, MAX_MESSAGE } from '../../models/feedbackModel';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress, SelectField, TextField } from '../components/ui';

/* Feedback about the app, from job seekers and recruiters. */
export default function FeedbackView({ go }) {
  const { form, setField, send, sent, again, busy, err } = useFeedbackController();

  return (
    <>
      <PageHeader icon="star" title="Feedback" sub="Tell us what works and what we should fix." />
      <div className="card fb-card">
        {sent ? (
          <div role="status">
            <Empty icon="check" title="Thank you for your feedback">
              <p>We read every message.</p>
              <div className="row fb-done">
                <button className="btn" onClick={() => go('dashboard')}>Go to Dashboard</button>
                <button className="btn ghost" onClick={again}>Send more feedback</button>
              </div>
            </Empty>
          </div>
        ) : (
          <form onSubmit={e => { e.preventDefault(); send(); }}>
            <Stars value={form.rating} onChange={rating => setField('rating', rating)} />
            <SelectField label="What is it about?" options={feedbackModel.TOPICS} value={form.topic} onChange={e => setField('topic', e.target.value)} />
            <TextField
              label={form.topic === 'problem' ? 'What is not working?' : 'Your message (optional)'}
              hint={`${form.message.length} of ${MAX_MESSAGE} characters. Do not write passwords or codes here.`}
              rows={5}
              maxLength={MAX_MESSAGE}
              value={form.message}
              onChange={e => setField('message', e.target.value)}
            />
            <Err m={err} />
            <Progress on={busy} />
            <button className="btn" disabled={busy}>Send feedback</button>
          </form>
        )}
      </div>
    </>
  );
}

/** One to five stars. They are radio buttons, so the arrow keys and screen readers work. */
function Stars({ value, onChange }) {
  const word = feedbackModel.RATINGS.find(([stars]) => stars === value)?.[1];
  return (
    <fieldset className="stars">
      <legend>How is SkillSetu for you?</legend>
      {feedbackModel.RATINGS.map(([stars, text]) => (
        <label key={stars} className={stars <= value ? 'on' : ''} title={text}>
          <input type="radio" name="rating" className="sr-only" checked={stars === value} onChange={() => onChange(stars)} />
          <Icon name="star" size={34} />
          <span className="sr-only">{stars} of 5: {text}</span>
        </label>
      ))}
      <span className="stars-word" aria-hidden="true">{word || 'Choose a rating'}</span>
    </fieldset>
  );
}
