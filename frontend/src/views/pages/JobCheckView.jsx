import { useSafetyController } from '../../controllers/useSafetyController';
import { safetyModel } from '../../models/safetyModel';
import Icon from '../components/Icon';
import JobTabs from '../components/JobTabs';
import { Err, PageHeader, Progress, TextField } from '../components/ui';

/* The fake job detector: paste a job post or a message and see its warning signs. */
export default function JobCheckView({ go }) {
  const c = useSafetyController();

  return (
    <>
      <PageHeader icon="briefcase" title="Fake job detector" sub="Got a job offer that feels wrong? Paste it here before you reply, pay or share anything." />
      <JobTabs page="jobcheck" go={go} />
      <form className="card" onSubmit={e => { e.preventDefault(); c.check(); }}>
        <TextField
          label="Job post or message"
          hint="Works with WhatsApp messages, emails and job posts, in English, Hindi or Hinglish. We do not save it."
          placeholder="Paste the full text here"
          rows={8}
          maxLength={safetyModel.MAX_TEXT}
          value={c.text}
          onChange={e => c.change(e.target.value)}
        />
        <Err m={c.err} />
        <Progress on={c.busy} />
        <div className="row">
          <button className="btn" disabled={c.busy}><Icon name="shield" size={18} />Check for warning signs</button>
          {c.text && <button type="button" className="btn ghost" disabled={c.busy} onClick={c.clear}>Clear</button>}
        </div>
      </form>
      <div role="status">{c.result && <Result result={c.result} />}</div>
    </>
  );
}

function Result({ result: { risk, signs, used_ai: usedAi } }) {
  const [icon, title, advice] = safetyModel.VERDICTS[risk];
  return (
    <>
      <section className={`card risk risk-${risk}`} aria-label="Result">
        <span className="risk-icon"><Icon name={icon} size={24} /></span>
        <div>
          <h2>{title}</h2>
          <p>{advice}</p>
        </div>
      </section>
      {!usedAi && <p className="note">The AI was busy, so only the common signs were checked. Try again in a minute for a full check.</p>}
      {!!signs.length && (
        <section className="card">
          <h2 className="card-title"><Icon name="flag" />{signs.length === 1 ? '1 warning sign' : `${signs.length} warning signs`}</h2>
          <ul className="risk-signs">
            {signs.map(s => (
              <li key={s.sign}>
                <h3>{s.title}{s.strong && <span className="pill bad">Serious</span>}</h3>
                {s.quotes.map(quote => <blockquote key={quote}>{quote}</blockquote>)}
                <p className="mute">{s.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        <h2 className="card-title"><Icon name="check" />Check it yourself</h2>
        <ul className="risk-checks">{safetyModel.CHECKS.map(text => <li key={text}>{text}</li>)}</ul>
        {risk !== 'none' && (
          <p><b>Already paid or shared bank details?</b> Call your bank, then the national cyber crime helpline on <a href="tel:1930">1930</a>, or report it at <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">cybercrime.gov.in</a>.</p>
        )}
        <p className="mute small">This is a guide made by simple rules and an AI. It can miss a scam or be wrong about an honest job.</p>
      </section>
    </>
  );
}
