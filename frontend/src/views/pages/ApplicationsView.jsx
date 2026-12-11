import { useApplicationsController } from '../../controllers/useApplicationsController';
import { applicationModel, STATUSES, statusOf } from '../../models/applicationModel';
import Drawer from '../components/Drawer';
import Icon from '../components/Icon';
import { DateField, Empty, Err, Field, PageHeader, Progress, tone } from '../components/ui';

/* The Applications board: every job the user is going for, from saved to offer. */
export default function ApplicationsView({ go, setMatch }) {
  const c = useApplicationsController({ go, setMatch });

  return (
    <>
      <PageHeader icon="compass" title="Applications" sub="Every job you are going for, from saved to offer. Drag a card, or open it to change it.">
        {!!c.list?.length && <button className="btn" onClick={() => c.open()}><Icon name="plus" size={18} />Add a job</button>}
      </PageHeader>
      <Err m={c.err} />
      <Progress on={c.busy} />
      {c.list === null && c.busy && (
        <div className="ap-board" aria-hidden="true">{STATUSES.map(s => <div key={s.key} className="skel ap-skel" />)}</div>
      )}
      {c.list && !c.list.length && (
        <div className="card">
          <Empty icon="compass" title="Track your first job">
            <p className="mute">Save jobs from the search, or add one you found yourself. Then move each one along: Saved, Applied, Interview, Offer.</p>
            <div className="row center-row">
              <button className="btn" onClick={() => go('match')}><Icon name="search" size={18} />Find jobs</button>
              <button className="btn ghost" onClick={() => c.open()}><Icon name="plus" size={18} />Add a job yourself</button>
            </div>
          </Empty>
        </div>
      )}
      {!!c.list?.length && (
        <>
          <Summary s={c.summary} onOpen={c.open} />
          <div className="ap-board">
            {c.columns.map(col => (
              <section
                key={col.key}
                className={`ap-col s-${col.key} ${c.over === col.key ? 'over' : ''}`}
                aria-label={`${col.label}, ${col.cards.length} ${col.cards.length === 1 ? 'job' : 'jobs'}`}
                onDragOver={e => { if (c.dragging) { e.preventDefault(); c.setOver(col.key); } }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) c.setOver(null); }}
                onDrop={e => { e.preventDefault(); c.drop(col.key); }}
              >
                <header className="ap-col-head">
                  <span className="ap-dot" aria-hidden="true" />
                  <h2>{col.label}</h2>
                  <span className="ap-count">{col.cards.length}</span>
                </header>
                {col.cards.length ? (
                  <ul className="ap-cards">
                    {col.cards.map(card => <Card key={card.id} card={card} c={c} />)}
                  </ul>
                ) : (
                  <p className="ap-empty">{c.dragging ? 'Drop here' : EMPTY[col.key]}</p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
      {c.drawer && <CardDrawer c={c} />}
    </>
  );
}

const EMPTY = {
  saved: 'Jobs you want to apply for.',
  applied: 'Move a card here when you apply.',
  interview: 'Interviews and tests.',
  offer: 'Your offers will show here.',
  rejected: 'Not this time. Keep going.',
};

function Summary({ s, onOpen }) {
  const due = s.next && applicationModel.deadline(s.next.deadline, s.next.status);
  return (
    <div className="ap-summary">
      <p><b className="num">{s.total}</b> {s.total === 1 ? 'job' : 'jobs'}</p>
      <p><b className="num">{s.sent}</b> applied</p>
      <p><b className="num">{s.interviews}</b> {s.interviews === 1 ? 'interview' : 'interviews'}</p>
      <p><b className="num">{s.offers}</b> {s.offers === 1 ? 'offer' : 'offers'}</p>
      {s.next && (
        <button className={`ap-next ${due.tone}`} onClick={() => onOpen(s.next)}>
          <Icon name="calendar" size={16} />
          <span>Next: <b>{s.next.title}</b>, {due.text.replace(/^Due /, '').toLowerCase()}</span>
        </button>
      )}
    </div>
  );
}

function Card({ card, c }) {
  const status = statusOf(card.status);
  const due = applicationModel.deadline(card.deadline, card.status);
  const where = [card.company, card.location].filter(Boolean).join(' · ');
  return (
    <li
      className={`ap-card ${c.dragging === card.id ? 'dragging' : ''}`}
      draggable
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(card.id)); c.setDragging(card.id); }}
      onDragEnd={() => { c.setDragging(null); c.setOver(null); }}
    >
      <div className="ap-card-top">
        <span className="job-logo" aria-hidden="true">{(card.company || card.title)[0]}</span>
        <div className="grow">
          <h3><button className="ap-open" onClick={() => c.open(card)}>{card.title}</button></h3>
          {where && <p className="ap-where">{where}</p>}
        </div>
      </div>
      {(card.match || due) && (
        <p className="ap-tags">
          {card.match && <span className={`ap-score ${tone(card.match.score)}`} title={`Your match for ${card.match.title}`}>{card.match.score}% match</span>}
          {due && <span className={`ap-due ${due.tone}`}><Icon name="calendar" size={14} />{due.text}</span>}
        </p>
      )}
      {card.notes && <p className="ap-notes">{card.notes}</p>}
      <div className="ap-card-foot">
        {status.next ? (
          <button className="ap-advance" onClick={() => c.move(card, status.next)}>
            {status.nextLabel}<Icon name="arrow" size={14} />
          </button>
        ) : <span />}
        {card.match && (
          <button className="icon-btn ap-mini" aria-label={`Roadmap for ${card.title}`} title="Open its roadmap" onClick={() => c.openRoadmap(card)}>
            <Icon name="map" size={16} />
          </button>
        )}
      </div>
    </li>
  );
}

function CardDrawer({ c }) {
  const { card } = c.drawer;
  const f = c.form;
  return (
    <Drawer
      title={card ? 'Job details' : 'Add a job'}
      onClose={c.close}
      footer={(
        <>
          {card && <button className="btn ghost danger" disabled={c.saving.busy} onClick={() => c.remove(card)}><Icon name="trash" size={18} />Delete</button>}
          <span className="grow" />
          <button className="btn ghost" onClick={c.close}>Cancel</button>
          <button className="btn" disabled={c.saving.busy} onClick={c.save}>{card ? 'Save changes' : 'Add to board'}</button>
        </>
      )}
    >
      <form onSubmit={e => { e.preventDefault(); c.save(); }}>
        <Field label="Job title" required maxLength={200} value={f.title} onChange={e => c.setField('title', e.target.value)} />
        <div className="dr-two">
          <div><Field label="Company" maxLength={200} value={f.company} onChange={e => c.setField('company', e.target.value)} /></div>
          <div><Field label="Location" maxLength={100} placeholder="Remote" value={f.location} onChange={e => c.setField('location', e.target.value)} /></div>
        </div>
        <Field label="Link to the job" type="url" inputMode="url" maxLength={500} placeholder="https://" value={f.url} onChange={e => c.setField('url', e.target.value)} />

        <fieldset className="ap-status-pick">
          <legend>Status</legend>
          <div className="ap-status-opts">
            {STATUSES.map(s => (
              <label key={s.key} className={`s-${s.key} ${f.status === s.key ? 'on' : ''}`}>
                <input type="radio" name="status" value={s.key} checked={f.status === s.key} onChange={() => c.setField('status', s.key)} />
                <span className="ap-dot" aria-hidden="true" />{s.label}
              </label>
            ))}
          </div>
        </fieldset>

        <DateField label="Deadline or next date" value={f.deadline} onChange={e => c.setField('deadline', e.target.value)} />
        <p className="mute small dr-hint">The last day to apply, or the date of your interview. You get a reminder 2 days before.</p>

        <label htmlFor="ap-notes">Notes</label>
        <textarea id="ap-notes" rows={4} maxLength={2000} placeholder="Who you spoke to, what they asked, what to prepare…" value={f.notes} onChange={e => c.setField('notes', e.target.value)} />

        <label htmlFor="ap-match">Job match</label>
        <select id="ap-match" value={f.match_id} onChange={e => c.setField('match_id', e.target.value)}>
          <option value="">Not matched yet</option>
          {(c.matches || []).map(m => <option key={m.id} value={m.id}>{m.title} · {m.score}% · {m.date}</option>)}
        </select>
        <button type="submit" hidden />
      </form>
      <Err m={c.saving.err} />

      {card && (
        <div className="dr-links">
          <h3>For this job</h3>
          {card.match ? (
            <>
              <button className="dr-link" onClick={() => c.openReport(card)}><Icon name="target" size={18} /><span><b>Match report</b><small>{card.match.score}% match, {card.match.date}</small></span></button>
              <button className="dr-link" onClick={() => c.openRoadmap(card)}><Icon name="map" size={18} /><span><b>Learning roadmap</b><small>Learn the skills this job needs</small></span></button>
            </>
          ) : (
            <button className="dr-link" onClick={() => c.matchResume(card)}><Icon name="target" size={18} /><span><b>Match my resume</b><small>{card.has_description ? 'See your score and skill gaps for this job' : 'Paste the job ad to see your score'}</small></span></button>
          )}
          {card.url && (
            <a className="dr-link" href={card.url} target="_blank" rel="noopener noreferrer"><Icon name="link" size={18} /><span><b>Open the job ad</b><small>{card.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</small></span></a>
          )}
        </div>
      )}
    </Drawer>
  );
}
