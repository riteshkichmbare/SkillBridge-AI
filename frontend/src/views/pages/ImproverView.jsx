import { TABS, useImproverController } from '../../controllers/useImproverController';
import { displayName } from '../../models/authModel';
import { improverModel } from '../../models/improverModel';
import Icon from '../components/Icon';
import PrintButton from '../components/PrintButton';
import ScoreRing from '../components/ScoreRing';
import { Empty, Err, PageHeader, Progress, ScoreParts, SelectField } from '../components/ui';

const SECTION_NAMES = { experience: 'Experience', projects: 'Projects' };

/** Text with each [placeholder] marked, so the user sees what to fill in. */
function WithPlaceholders({ text }) {
  return text.split(/(\[[^\]\n]{1,40}\])/).map((part, i) =>
    i % 2 ? <mark key={i} className="ph" title="Fill this in with your real details">{part}</mark> : part,
  );
}

const FillIn = ({ text }) =>
  improverModel.hasPlaceholder(text) ? (
    <p className="imp-fill"><Icon name="pen" size={16} />Fill in the parts in [brackets] with your real details, or remove them.</p>
  ) : null;

/* The resume improver: get the resume past automatic job filters, then in front of a person. */
export default function ImproverView({ match, setMatch, startTab = 'ats', go, user }) {
  const c = useImproverController({ match, setMatch, user, startTab });
  const back = <button className="link back-link" onClick={() => go('resumes')}>← Resumes</button>;

  if (!match?.match_id) {
    return (
      <>
        {back}
        <PageHeader icon="resume" title="Resume improver" sub="Check your resume against a job, then make it stronger." />
        <div className="card">
          <Empty icon="target" title="Choose a job first">
            <p>The improver works on one job: match your resume with it first.</p>
            <button className="btn" onClick={() => go('openings')}>Match my resume with a job</button>
          </Empty>
        </div>
      </>
    );
  }

  const keys = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const at = TABS.findIndex(([key]) => key === c.tab);
    const next = TABS[(at + step + TABS.length) % TABS.length][0];
    c.setTab(next);
    document.getElementById(`imp-tab-${next}`)?.focus();
  };

  return (
    <div className="imp-page">
      {back}
      <PageHeader icon="resume" title="Resume improver" sub="Check your resume against a job, then make it stronger.">
        {c.job && <button className="btn ghost" onClick={() => go('match', c.job.match_id)}><Icon name="back" size={18} />Match report</button>}
      </PageHeader>
      {c.jobs.length > 1 && c.job && (
        <div className="imp-job no-print">
          <SelectField
            label="Job"
            options={c.jobs.map(j => [j.id, `${j.title} (${j.score}% match, ${j.date})`])}
            value={c.job.match_id}
            disabled={c.picking}
            onChange={e => c.pickJob(Number(e.target.value))}
          />
        </div>
      )}
      {c.job && c.resume && (
        <p className="lede-small no-print">
          For <b>{c.job.title}</b>, with <b>{c.resume.filename}</b>. <button className="link" onClick={() => go('openings')}>Use another job</button>
        </p>
      )}
      <Err m={c.loading.err} />
      <Progress on={c.loading.busy} />
      {c.ats && (
        <>
          <div className="seg-tabs imp-tabs no-print" role="tablist" aria-label="Resume tools" onKeyDown={keys}>
            {TABS.map(([key, label]) => (
              <button key={key} id={`imp-tab-${key}`} role="tab" aria-selected={c.tab === key} aria-controls="imp-panel" tabIndex={c.tab === key ? 0 : -1} onClick={() => c.setTab(key)}>{label}</button>
            ))}
          </div>
          <div id="imp-panel" role="tabpanel" aria-labelledby={`imp-tab-${c.tab}`}>
            {c.tab === 'ats' && <AtsCheck c={c} />}
            {c.tab === 'rewrite' && <BetterWording c={c} />}
            {c.tab === 'tailor' && <Tailored c={c} name={displayName(user)} />}
            {c.tab === 'letter' && <CoverLetter c={c} />}
          </div>
        </>
      )}
    </div>
  );
}

function AtsCheck({ c }) {
  const { percent, parts, sections, keywords, weak } = c.ats;
  const openWording = () => {
    c.setTab('rewrite');
    if (!c.suggestions && !c.writing.busy) c.suggest();
  };
  return (
    <>
      <section className="card" aria-label="ATS score">
        <h2 className="card-title"><Icon name="shield" />ATS check for {c.job.title}</h2>
        <p className="mute">Many companies use an applicant tracking system (ATS) that reads resumes before a person does. It looks for clear sections, the job's keywords and strong lines.</p>
        <div className="strength-body">
          <div className="strength-ring"><ScoreRing percent={percent} label="ATS score" /></div>
          <ScoreParts parts={parts} />
        </div>
      </section>

      <div className="grid-2">
        <section className="card" aria-label="Sections">
          <h2 className="card-title"><Icon name="resume" />Sections</h2>
          <ul className="imp-checks">
            {sections.map(s => (
              <li key={s.name} className={s.ok ? 'ok' : 'no'}>
                <Icon name={s.ok ? 'check' : 'x'} size={16} />
                <span>{s.name}{!s.ok && <span className="mute"> is missing. Add it, even with one line.</span>}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card" aria-label="Keywords from the job">
          <h2 className="card-title"><Icon name="search" />Keywords from the job</h2>
          {!!keywords.found.length && <p><span className="mute">Shown with proof:</span> {keywords.found.join(', ')}</p>}
          {!!keywords.listed.length && <p><span className="mute">Listed, but no project or job shows them:</span> {keywords.listed.join(', ')}</p>}
          {keywords.missing.length ? (
            <>
              <p><span className="mute">Missing:</span> {keywords.missing.map(k => `${k.skill}${k.importance === 'required' ? ' (required)' : ''}`).join(', ')}</p>
              <p className="mute small">Add a missing keyword only if you really have the skill, and show where you used it.</p>
            </>
          ) : <p className="ok-text"><Icon name="check" size={16} /> Every skill the job asks for is in your resume.</p>}
        </section>
      </div>

      <section className="card" aria-label="Lines to improve">
        <h2 className="card-title"><Icon name="pen" />Lines to improve</h2>
        {weak.length ? (
          <>
            <ul className="imp-lines">
              {weak.map(l => (
                <li key={`${l.section}-${l.index}`}>
                  <p className="mute small">{SECTION_NAMES[l.section]}</p>
                  <p className="imp-line">“{l.text}”</p>
                  <ul className="imp-problems">{l.problems.map(p => <li key={p}>{p}</li>)}</ul>
                </li>
              ))}
            </ul>
            <button className="btn" onClick={openWording}><Icon name="spark" size={18} />Get better wording</button>
          </>
        ) : <p className="ok-text"><Icon name="check" size={16} /> Every line starts with an action and shows a result. Nice work.</p>}
      </section>

      <section className="card" aria-label="Format tips">
        <h2 className="card-title"><Icon name="book" />Format tips</h2>
        <ul className="imp-tips">
          <li>Use one column. Filters can mix up tables, text boxes, columns and pictures.</li>
          <li>Use the usual headings: Education, Experience, Projects, Skills.</li>
          <li>Send a PDF or DOCX, named like <b>Asha-Patel-Resume.pdf</b>.</li>
          <li>Use the same words as the job ad, such as “React” when the ad says React.</li>
        </ul>
      </section>
    </>
  );
}

function BetterWording({ c }) {
  const list = c.suggestions;
  return (
    <section className="card" aria-label="Better wording">
      <h2 className="card-title"><Icon name="spark" />Better wording</h2>
      <p className="mute">The AI rewrites your weakest lines to start with an action and show a result. Parts in [brackets] are for you to fill in with real details. Read every line before you save it: the AI can still get things wrong, and your resume must only say what is true.</p>
      <div className="row">
        <button className="btn" disabled={c.writing.busy} onClick={c.suggest}><Icon name={list ? 'retry' : 'spark'} size={18} />{list ? 'Suggest again' : 'Suggest better wording'}</button>
      </div>
      {c.writing.busy && <p className="mute small">Reading your resume…</p>}
      <Progress on={c.writing.busy} />
      <Err m={c.writing.err} />
      {list && !list.length && <p className="ok-text"><Icon name="check" size={16} /> Your lines are already strong. Nothing to change.</p>}
      {list && !!list.length && (
        <ol className="imp-suggestions">
          {list.map(s => {
            const key = c.keyOf(s);
            const state = c.done[key];
            const draft = c.drafts[key] ?? '';
            return (
              <li key={key} className={state ? `is-${state}` : ''}>
                <p className="mute small">{SECTION_NAMES[s.section]}, line {s.index + 1}</p>
                <p className="imp-before"><span className="mute">Before:</span> {s.original}</p>
                <label htmlFor={`sug-${key}`}>After (you can edit it)</label>
                <textarea id={`sug-${key}`} rows={2} value={draft} disabled={!!state} onChange={e => c.setDraft(s, e.target.value)} />
                {!state && <FillIn text={draft} />}
                <p className="mute small">{s.why}</p>
                {state === 'saved' && <p className="ok-text"><Icon name="check" size={16} /> Saved to your resume.</p>}
                {state === 'skipped' && <p className="mute small">Skipped.</p>}
                {!state && (
                  <div className="row">
                    <button className="btn" disabled={c.saving.busy} onClick={() => c.saveLine(s)}>Save to my resume</button>
                    <button className="btn ghost" onClick={() => c.skipLine(s)}>Skip</button>
                  </div>
                )}
                <Err m={c.lineErr[key]} />
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Tailored({ c, name }) {
  const t = c.tailored;
  const text = t ? improverModel.asText(t, name) : '';
  return (
    <section className="card" aria-label="Tailored resume">
      <h2 className="card-title no-print"><Icon name="target" />Tailored resume</h2>
      <p className="mute no-print">A copy of your resume tuned for {c.job.title}: a short summary at the top, the job's skills first, and the most useful lines first. Your saved resume stays the same.</p>
      <div className="row no-print">
        <button className="btn" disabled={c.tailoring.busy} onClick={c.tailor}><Icon name={t ? 'retry' : 'spark'} size={18} />{t ? 'Write again' : 'Write a tailored version'}</button>
      </div>
      {c.tailoring.busy && <p className="mute small">Writing your tailored resume…</p>}
      <Progress on={c.tailoring.busy} />
      <Err m={c.tailoring.err} />
      {t && (
        <>
          <FillIn text={text} />
          <article className="imp-resume">
            {name && <h2 className="imp-name">{name}</h2>}
            <p className="imp-summary"><WithPlaceholders text={t.summary} /></p>
            {!!t.skills.length && (
              <>
                <h3>Skills</h3>
                <p className="imp-skills">
                  {t.skills.map(s => <span key={s.name} className={s.forJob ? 'for-job' : ''} title={s.forJob ? 'Asked for in this job' : undefined}>{s.name}</span>)}
                </p>
              </>
            )}
            {[['Experience', t.experience], ['Projects', t.projects], ['Education', t.education]].map(([title, list]) => !!list.length && (
              <div key={title}>
                <h3>{title}</h3>
                <ul>{list.map((line, i) => <li key={i}><WithPlaceholders text={line} /></li>)}</ul>
              </div>
            ))}
          </article>
          <p className="mute small no-print">Skills asked for in this job are <span className="for-job-key">highlighted</span>.</p>
          <div className="row no-print">
            <button className="btn ghost" onClick={() => c.copy('tailored', text)}><Icon name="check" size={18} />{c.copied === 'tailored' ? 'Copied' : 'Copy as text'}</button>
            <PrintButton name={`Tailored resume, ${c.job.title}`} />
          </div>
        </>
      )}
    </section>
  );
}

function CoverLetter({ c }) {
  return (
    <section className="card" aria-label="Cover letter">
      <h2 className="card-title no-print"><Icon name="mail" />Cover letter</h2>
      <p className="mute no-print">A first draft from your resume and the job ad for {c.job.title}. Read it, make it sound like you, fill in anything in [brackets], and remove anything that is not true.</p>
      <div className="row no-print">
        <button className="btn" disabled={c.lettering.busy} onClick={c.writeLetter}><Icon name={c.letter ? 'retry' : 'spark'} size={18} />{c.letter ? 'Write again' : 'Write a cover letter'}</button>
      </div>
      {c.lettering.busy && <p className="mute small">Writing your letter…</p>}
      <Progress on={c.lettering.busy} />
      <Err m={c.lettering.err} />
      {c.letter && (
        <>
          <FillIn text={c.letter} />
          <label className="no-print" htmlFor="cover-letter">Your cover letter (you can edit it)</label>
          <textarea id="cover-letter" className="imp-letter no-print" rows={16} value={c.letter} onChange={e => c.setLetter(e.target.value)} />
          <div className="print-only imp-letter-print">{c.letter}</div>
          <div className="row no-print">
            <button className="btn ghost" onClick={() => c.copy('letter', c.letter)}><Icon name="check" size={18} />{c.copied === 'letter' ? 'Copied' : 'Copy the letter'}</button>
            <PrintButton name={`Cover letter, ${c.job.title}`} />
          </div>
        </>
      )}
    </section>
  );
}
