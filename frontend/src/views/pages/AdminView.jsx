import { useAdminController } from '../../controllers/useAdminController';
import { REPORT_REASON_TEXT } from '../../models/adminModel';
import { hiringModel } from '../../models/hiringModel';
import { paymentModel } from '../../models/paymentModel';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress } from '../components/ui';
import './admin.css';

const TABS = [['overview', 'Overview'], ['reports', 'Reported jobs'], ['companies', 'Companies'], ['users', 'Users'], ['payments', 'Payments'], ['feedback', 'Feedback']];
const FILTERS = {
  companies: [['', 'All'], ['unverified', 'Not verified'], ['verified', 'Verified']],
  users: [['', 'All'], ['seeker', 'Job seekers'], ['recruiter', 'Recruiters'], ['premium', 'Premium'], ['blocked', 'Blocked']],
};
const date = value => hiringModel.date(String(value).slice(0, 10));

/* The Admin panel: what is happening on SkillSetu, and the decisions only the team can make. */
export default function AdminView() {
  const c = useAdminController();
  const Tab = { overview: Overview, reports: Reports, companies: Companies, users: Users, payments: Payments, feedback: Feedback }[c.tab];

  return (
    <>
      <PageHeader icon="shield" title="Admin panel" sub="Only the emails in ADMIN_EMAILS can open this page. Every change is written in the server log." />
      <nav className="sub-tabs admin-tabs" aria-label="Admin sections">
        {TABS.map(([key, label]) => <button key={key} aria-current={c.tab === key ? 'page' : undefined} onClick={() => c.setTab(key)}>{label}</button>)}
      </nav>
      {FILTERS[c.tab] && (
        <form className="admin-search" role="search" onSubmit={e => { e.preventDefault(); c.find(); }}>
          <label className="sr-only" htmlFor="admin-q">Search</label>
          <input id="admin-q" type="search" placeholder={c.tab === 'users' ? 'Email or name' : 'Name, website or email'} maxLength={100} value={c.search.q} onChange={e => c.setSearch({ q: e.target.value })} />
          <label className="sr-only" htmlFor="admin-filter">Show</label>
          <select id="admin-filter" value={c.search.filter} onChange={e => c.setSearch({ filter: e.target.value })}>
            {FILTERS[c.tab].map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
          <button className="btn small-btn">Search</button>
        </form>
      )}
      <Err m={c.err} />
      <Progress on={c.busy} />
      {c.rows && <Tab c={c} rows={c.rows} />}
    </>
  );
}

function Overview({ rows: o }) {
  const tiles = [
    ['users', 'Job seekers', o.users.seekers], ['building', 'Recruiters', o.users.recruiters], ['briefcase', 'Open jobs', o.jobs.open],
    ['send', 'Applications', o.applications], ['rupee', 'Revenue', paymentModel.rupees(o.revenue.rupees)], ['spark', 'Premium now', o.users.premium],
  ];
  const top = Math.max(1, ...o.signups.map(s => s.count));
  return (
    <>
      <ul className="admin-tiles">
        {tiles.map(([icon, label, value]) => <li key={label} className="card"><Icon name={icon} size={20} /><b>{value}</b><span>{label}</span></li>)}
      </ul>
      <div className="admin-grid">
        <section className="card">
          <h2 className="card-title"><Icon name="flag" />Needs a decision</h2>
          <p><b>{o.reported_jobs}</b> {o.reported_jobs === 1 ? 'job is' : 'jobs are'} hidden after reports from job seekers.</p>
          <p><b>{o.companies.unverified}</b> {o.companies.unverified === 1 ? 'company has' : 'companies have'} not verified {o.companies.unverified === 1 ? 'itself' : 'themselves'} yet ({o.companies.verified} verified).</p>
          <p><b>{o.users.blocked}</b> blocked {o.users.blocked === 1 ? 'user' : 'users'}. {o.revenue.payments} paid {o.revenue.payments === 1 ? 'order' : 'orders'} in all.</p>
          <p>Feedback: <b>{o.feedback.count}</b> {o.feedback.count === 1 ? 'message' : 'messages'}{o.feedback.average !== null && <>, {o.feedback.average} stars on average</>}.</p>
        </section>
        <section className="card">
          <h2 className="card-title"><Icon name="users" />Sign-ups, last 14 days</h2>
          <ol className="admin-bars" aria-label="Sign-ups for each of the last 14 days">
            {o.signups.map(s => (
              <li key={s.day} title={`${date(s.day)}: ${s.count}`}>
                <i style={{ height: `${(s.count / top) * 100}%` }} /><span className="sr-only">{date(s.day)}: {s.count}</span>
              </li>
            ))}
          </ol>
          <p className="mute small">{o.signups.reduce((sum, s) => sum + s.count, 0)} new accounts in 14 days.</p>
        </section>
      </div>
    </>
  );
}

function Reports({ c, rows }) {
  if (!rows.length) return <div className="card"><Empty icon="check" title="No reported jobs"><p className="mute">When job seekers report a job, it shows here.</p></Empty></div>;
  return (
    <ul className="admin-list">
      {rows.map(job => (
        <li key={job.id} className="card">
          <div className="row">
            <h2 className="grow admin-job">{job.title} <span className={`tag st ${job.status === 'review' ? 'bad' : ''}`}>{job.status === 'review' ? 'Hidden' : job.status}</span></h2>
            <button className="btn small-btn" disabled={c.busy} onClick={() => c.decide(job, 'restore')}>It is fine: show it</button>
            <button className="btn small-btn danger" disabled={c.busy || job.status === 'closed'} onClick={() => c.decide(job, 'remove')}>Remove it</button>
          </div>
          <p className="mute small">{job.company.name} · {job.company.verified ? 'Verified' : 'Not verified'} · {job.company.email}{job.company.website && <> · <a href={job.company.website} target="_blank" rel="noreferrer">website</a></>}</p>
          <details>
            <summary>The job description</summary>
            <p className="keep-lines small">{job.description}</p>
          </details>
          <h3 className="admin-sub">{job.reports.length} {job.reports.length === 1 ? 'report' : 'reports'}</h3>
          <ul className="admin-reports">
            {job.reports.map((r, i) => <li key={i}><b>{REPORT_REASON_TEXT[r.reason] || r.reason}</b>{r.note && <> — “{r.note}”</>} <span className="mute small">({r.by}, {date(r.date)})</span></li>)}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function Companies({ c, rows }) {
  return (
    <Table empty="No companies found." head={['Company', 'Contact', 'Jobs', 'Since', '']} rows={rows.map(co => [
      <><b>{co.name}</b> {co.verified ? <span className="tag co-ok">Verified</span> : <span className="tag co-new">Not verified</span>}{co.blocked && <> <span className="tag st bad">Blocked</span></>}<br /><span className="mute small">{co.industry}, {co.city}{co.website && <> · <a href={co.website} target="_blank" rel="noreferrer">{co.website.replace(/^https?:\/\//, '')}</a></>}</span></>,
      <span className="small">{co.contact_email}<br /><span className="mute">{co.account_email}</span></span>,
      co.jobs,
      date(co.created),
      <button className="btn ghost small-btn" disabled={c.busy} onClick={() => c.verify(co, !co.verified)}>{co.verified ? 'Remove Verified' : 'Mark verified'}<span className="sr-only">: {co.name}</span></button>,
    ])} />
  );
}

function Users({ c, rows }) {
  return (
    <Table empty="No users found." head={['User', 'Type', 'Applications', 'Since', '']} rows={rows.map(u => [
      <><b>{u.email}</b>{u.admin && <> <span className="tag">Admin</span></>}{u.premium && <> <span className="tag featured-tag">Premium</span></>}{u.blocked && <> <span className="tag st bad">Blocked</span></>}{!u.confirmed && <> <span className="tag">Email not confirmed</span></>}<br /><span className="mute small">{u.name}</span></>,
      u.type === 'recruiter' ? 'Recruiter' : u.type === 'seeker' ? 'Job seeker' : 'Not chosen',
      u.applications,
      date(u.created),
      u.admin ? <span className="mute small">Admin</span> : <button className={`btn small-btn ${u.blocked ? 'ghost' : 'danger'}`} disabled={c.busy} onClick={() => c.block(u, !u.blocked)}>{u.blocked ? 'Unblock' : 'Block'}<span className="sr-only">: {u.email}</span></button>,
    ])} />
  );
}

function Payments({ rows }) {
  return (
    <Table empty="No payments yet." head={['Date', 'Who', 'What', 'Amount', 'Razorpay']} rows={rows.map(p => [
      date(p.date), p.email, <>{p.plan === 'premium' ? 'Premium' : 'Featured job'}{p.job && <span className="mute"> · {p.job}</span>}</>,
      <>{paymentModel.rupees(p.amount)} {p.status !== 'paid' && <span className="tag">Not paid</span>}</>,
      <span className="mute small mono-id">{p.payment_id || p.order_id}</span>,
    ])} />
  );
}

function Feedback({ rows }) {
  return (
    <Table empty="No feedback yet." head={['Date', 'Stars', 'Topic', 'Message', 'From']} rows={rows.map(f => [
      date(f.date), <span aria-label={`${f.rating} stars`}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span>, f.topic, f.message || <span className="mute">No message</span>, <span className="small">{f.email}</span>,
    ])} />
  );
}

function Table({ head, rows, empty }) {
  if (!rows.length) return <div className="card"><p className="mute">{empty}</p></div>;
  return (
    <div className="card tbl admin-table">
      <table>
        <thead><tr>{head.map((h, i) => <th key={i}>{h || <span className="sr-only">Action</span>}</th>)}</tr></thead>
        <tbody>{rows.map((cells, i) => <tr key={i}>{cells.map((cell, j) => <td key={j} data-label={head[j] || undefined}><div>{cell}</div></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
