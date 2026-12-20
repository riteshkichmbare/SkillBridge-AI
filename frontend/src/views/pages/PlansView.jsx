import { usePlansController } from '../../controllers/usePlansController';
import { hiringModel } from '../../models/hiringModel';
import { paymentModel } from '../../models/paymentModel';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress, ProgressBar } from '../components/ui';
import './plans.css';

const LIMIT_NAMES = { interview: 'Mock interviews and skill tests', voice: 'Voice interviews', improve: 'Resume rewrites', cover: 'Cover letters' };

/* Plans and payments: Premium for job seekers, featured jobs for recruiters. Payments go through Razorpay. */
export default function PlansView({ user, setUser, go }) {
  const c = usePlansController({ user, setUser });
  const { data } = c;

  return (
    <>
      <PageHeader
        icon="spark"
        title={c.recruiter ? 'Featured jobs' : 'Premium'}
        sub={c.recruiter ? 'Show a job at the top of the job list for 30 days, with a Featured label.' : 'More AI practice every day. Everything else on SkillSetu stays free.'}
      />
      <Err m={c.err} />
      <Progress on={c.busy && !data} />
      {data && !data.enabled && <p className="note">Payments are not set up on this server yet.</p>}
      {data && (c.recruiter ? <Featured c={c} go={go} /> : <Premium c={c} />)}
      {data?.payments.length > 0 && (
        <section className="card" aria-label="Your payments">
          <h2 className="card-title"><Icon name="rupee" />Your payments</h2>
          <div className="tbl">
            <table>
              <thead><tr><th>Date</th><th>What</th><th>Amount</th></tr></thead>
              <tbody>
                {data.payments.map(p => (
                  <tr key={p.id}><td>{hiringModel.date(p.date.slice(0, 10))}</td><td>{p.title}{p.job && <span className="mute"> · {p.job}</span>}</td><td>{paymentModel.rupees(p.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <p className="mute small plans-safe"><Icon name="shield" size={15} /> Payments are handled by Razorpay. SkillSetu never sees your card, UPI PIN or bank details. Plans do not renew by themselves.</p>
    </>
  );
}

function Premium({ c }) {
  const { plans, usage } = c.data;
  const until = usage?.premium_until && new Date(usage.premium_until).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="plans-grid">
      <section className="card plan">
        <h2>Free</h2>
        <p className="plan-price">₹0</p>
        <ul className="plan-list">
          <li><Icon name="check" size={16} />Resume check, job match, roadmap and jobs</li>
          <li><Icon name="check" size={16} />3 mock interviews or skill tests a day</li>
          <li><Icon name="check" size={16} />2 voice interviews a day</li>
          <li><Icon name="check" size={16} />3 resume rewrites and 3 cover letters a day</li>
        </ul>
      </section>
      <section className={`card plan plan-best ${usage?.premium ? 'is-on' : ''}`}>
        <h2>Premium {usage?.premium && <span className="tag co-ok">On</span>}</h2>
        <p className="plan-price">{paymentModel.rupees(plans.premium.amount)} <span className="mute">for {plans.premium.days} days</span></p>
        <ul className="plan-list">
          <li><Icon name="check" size={16} />Everything in Free</li>
          <li><Icon name="check" size={16} />30 mock interviews or skill tests a day</li>
          <li><Icon name="check" size={16} />20 voice interviews a day</li>
          <li><Icon name="check" size={16} />30 resume rewrites and 30 cover letters a day</li>
        </ul>
        {usage?.premium && <p className="small">Premium is on until <b>{until}</b>. Paying again adds 30 days.</p>}
        <button className="btn big" disabled={c.busy || !c.data.enabled} onClick={() => c.pay('premium')}>
          <Icon name="spark" size={18} />{c.paying === 'premium' ? 'Opening Razorpay…' : usage?.premium ? 'Add 30 days' : `Get Premium for ${paymentModel.rupees(plans.premium.amount)}`}
        </button>
      </section>
      {usage && (
        <section className="card plans-usage" aria-label="Used today">
          <h2 className="card-title"><Icon name="clock" />Used today</h2>
          {Object.entries(usage.limits).map(([kind, { used, limit }]) => (
            <div className="usage-row" key={kind}>
              <span>{LIMIT_NAMES[kind]}</span>
              <span className="mute">{used} of {limit}</span>
              <ProgressBar percent={Math.min(100, (used / limit) * 100)} tone={used >= limit ? 'bad' : ''} />
            </div>
          ))}
          <p className="mute small">The limits start again at midnight, India time.</p>
        </section>
      )}
    </div>
  );
}

function Featured({ c, go }) {
  const { plans } = c.data;
  if (!c.data.jobs.length) {
    return (
      <div className="card">
        <Empty icon="briefcase" title="No open jobs to feature">
          <p className="mute">Only an open job can be featured. Post one first.</p>
          <button className="btn" onClick={() => go('postjob')}>Post a job</button>
        </Empty>
      </div>
    );
  }
  return (
    <section className="card">
      <h2 className="card-title"><Icon name="spark" />Feature a job for {paymentModel.rupees(plans.featured.amount)}</h2>
      <p className="mute">A featured job comes first in every job seeker&apos;s list for {plans.featured.days} days, with a Featured label. Paying again adds 30 days. It never changes how applicants are scored.</p>
      <ul className="feature-list">
        {c.data.jobs.map(job => (
          <li key={job.id}>
            <span className="grow"><b>{job.title}</b>{job.featured && <> <span className="tag featured-tag"><Icon name="spark" size={13} />Featured</span></>}<br /><span className="mute small">{job.applicants.total} applicants · last date {hiringModel.date(job.last_date)}</span></span>
            <button className="btn small-btn" disabled={c.busy || !c.data.enabled} onClick={() => c.pay('featured', job.id)}>
              {c.paying === job.id ? 'Opening Razorpay…' : job.featured ? 'Add 30 days' : 'Feature it'}<span className="sr-only">: {job.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
