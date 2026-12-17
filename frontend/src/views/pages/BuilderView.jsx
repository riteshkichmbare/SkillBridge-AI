import { useEffect, useRef, useState } from 'react';
import { useBuilderController } from '../../controllers/useBuilderController';
import { useBuilderEditorController } from '../../controllers/useBuilderEditorController';
import { ACCENTS, builderModel, STEPS, TEMPLATES } from '../../models/builderModel';
import BuilderForm from '../components/BuilderForm';
import Icon from '../components/Icon';
import ResumePaper, { Sheet } from '../components/ResumePaper';
import { Err, PageHeader, Progress } from '../components/ui';

/* The resume builder: the list of resumes, or one of them open at /builder/4. */
export default function BuilderView({ openId, go }) {
  return openId ? <Editor id={openId} go={go} /> : <Drafts go={go} />;
}

function Drafts({ go }) {
  const { drafts, busy, err, create, remove } = useBuilderController({ go });
  return (
    <>
      <button className="link back-link" onClick={() => go('resumes')}>← Resumes</button>
      <PageHeader icon="resume" title="Resume builder" sub="Write your resume step by step, see it as you type, and download it as a PDF." />
      <h2 className="sr-only">Start a resume</h2>
      <div className="rb-starts">
        <button className="rb-start main" disabled={busy} onClick={() => create('profile')}>
          <Icon name="user" size={24} />
          <span><b>Start from my profile</b> <span>Fills in your details, skills and latest resume for you to check.</span></span>
          <Icon name="arrow" />
        </button>
        <button className="rb-start" disabled={busy} onClick={() => create('blank')}>
          <Icon name="plus" size={24} />
          <span><b>Start empty</b> <span>Write everything yourself.</span></span>
          <Icon name="arrow" />
        </button>
      </div>
      <Err m={err} />
      <Progress on={busy} />
      {!!drafts.length && (
        <section aria-label="Your resumes">
          <h2>Your resumes</h2>
          <ul className="rb-drafts">
            {drafts.map(d => (
              <li key={d.id}>
                {/* A picture of the resume. The Edit button below does the same for keyboards and screen readers. */}
                <div className="rb-thumb" aria-hidden="true" onClick={() => go('builder', d.id)}><Sheet><ResumePaper draft={d} plain /></Sheet></div>
                <div className="rb-draft-info">
                  <b>{d.name}</b>
                  <span className="mute small">Edited {builderModel.editedOn(d.updated_at)}</span>
                  <div className="row">
                    <button className="btn ghost" onClick={() => go('builder', d.id)}>Edit{' '}<span className="sr-only">{d.name}</span></button>
                    <button className="btn text" disabled={busy} onClick={() => create('copy', d.id)}>Copy{' '}<span className="sr-only">{d.name}</span></button>
                    <button className="icon-btn" aria-label={`Delete ${d.name}`} title="Delete" disabled={busy} onClick={() => window.confirm(`Delete “${d.name}”?`) && remove(d)}><Icon name="trash" size={18} /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const STATUS = { saved: 'All changes saved', saving: 'Saving…', failed: 'Not saved' };

function Editor({ id, go }) {
  const c = useBuilderEditorController({ id, go });
  // On a phone only one of the two fits: the form or the resume.
  const [side, setSide] = useState('edit');
  const [gallery, setGallery] = useState(false);

  // A new step starts at its top: the steps in view, and the keyboard at its heading.
  const steps = useRef(null);
  const form = useRef(null);
  const shown = useRef(c.step);
  useEffect(() => {
    if (shown.current === c.step) return;
    shown.current = c.step;
    steps.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    if (steps.current?.getBoundingClientRect().top < 0) steps.current.scrollIntoView?.();
    const heading = form.current?.querySelector('h2');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, [c.step]);

  if (!c.draft) {
    return (
      <>
        <PageHeader icon="resume" title="Resume builder" />
        <Err m={c.loading.err} />
        <Progress on={c.loading.busy} />
        {c.loading.err && <button className="btn ghost" onClick={() => go('builder')}><Icon name="back" size={18} />All resumes</button>}
      </>
    );
  }

  const { note } = TEMPLATES.find(t => t.id === c.draft.template) || {};
  const open = key => {
    c.openStep(key);
    setSide('edit');
  };

  return (
    <div className={`rb-editor show-${side}`}>
      <div className="rb-bar">
        <button className="icon-btn rb-back" aria-label="All resumes" title="All resumes" onClick={() => go('builder')}><Icon name="back" /></button>
        <div className="rb-title">
          <h1 className="sr-only">Resume builder</h1>
          <input aria-label="Name of this resume" maxLength={100} value={c.draft.name} onChange={e => c.change({ name: e.target.value })} />
          <span className={`rb-status ${c.status}`} role="status">{c.status === 'saved' && <Icon name="check" size={14} />}{STATUS[c.status]}</span>
        </div>
        <button className="btn" onClick={c.download}><Icon name="download" size={18} />Download PDF</button>
      </div>
      {c.saveErr && (
        <div className="rb-save-err"><Err m={c.saveErr} /><button className="btn ghost" onClick={c.save}>Save again</button></div>
      )}

      <nav className="rb-steps" aria-label="Steps" ref={steps}>
        <ol>
          {STEPS.map(s => {
            const done = builderModel.isFilled(s.key, c.content);
            return (
              <li key={s.key}>
                <button aria-current={c.step === s.key ? 'step' : undefined} className={done ? 'done' : ''} onClick={() => open(s.key)}>
                  <Icon name={done ? 'check' : s.icon} size={16} />{s.label}{done && <span className="sr-only"> (filled in)</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="rb-switch" role="group" aria-label="Show">
        <button aria-pressed={side === 'edit'} onClick={() => setSide('edit')}><Icon name="pen" size={16} />Edit</button>
        <button aria-pressed={side === 'preview'} onClick={() => setSide('preview')}><Icon name="resume" size={16} />Preview</button>
      </div>

      <div className="rb-cols">
        <section className="card rb-form" ref={form} aria-label={STEPS.find(s => s.key === c.step).label}>
          {c.step === 'finish' ? <Finish c={c} open={open} /> : <BuilderForm key={c.step} c={c} />}
          <div className="rb-nav">
            {c.back && <button className="btn ghost" onClick={() => c.openStep(c.back.key)}><Icon name="back" size={18} />Back</button>}
            {c.next && <button className="btn" onClick={() => c.openStep(c.next.key)}>Next: {c.next.label}<Icon name="arrow" size={18} /></button>}
          </div>
        </section>
        <section className="rb-preview" aria-label="Preview">
          <Design c={c} gallery={gallery} setGallery={setGallery} />
          {gallery && <Gallery c={c} onPick={template => { c.change({ template }); setGallery(false); }} />}
          {note && !gallery && <p className="mute small rb-note">{note}</p>}
          <div className={gallery ? 'rb-behind' : ''}><Sheet onPages={c.setPages} label="Your resume"><ResumePaper draft={c.draft} /></Sheet></div>
        </section>
      </div>
    </div>
  );
}

/** The template and the color. */
function Design({ c, gallery, setGallery }) {
  const { template, accent } = c.draft;
  return (
    <div className="rb-design">
      <button className="btn ghost rb-template-btn" aria-expanded={gallery} onClick={() => setGallery(!gallery)}>
        <Icon name={gallery ? 'x' : 'palette'} size={17} />{gallery ? 'Close templates' : `Template: ${TEMPLATES.find(t => t.id === template)?.name}`}
      </button>
      <fieldset className="rb-accents">
        <legend className="sr-only">Color</legend>
        {ACCENTS.map(a => (
          <label key={a.id} title={a.name} style={{ '--dot': a.color }}>
            <input type="radio" name="rb-accent" checked={accent === a.id} onChange={() => c.change({ accent: a.id })} /><span className="sr-only">{a.name}</span>
          </label>
        ))}
      </fieldset>
      <span className={`rb-pages ${c.pages > 1 ? 'long' : ''}`}>{c.pages === 1 ? '1 page' : `${c.pages} pages`}</span>
    </div>
  );
}

const GROUPS = [
  { design: true, title: 'Designed', sub: 'Colour panels, shapes and icons. Best for email and printing.' },
  { design: false, title: 'Simple', sub: 'Best for job sites that scan resumes.' },
];

/** The user's own resume in every template, designed ones first. */
function Gallery({ c, onPick }) {
  const { draft } = c;
  return (
    <div className="rb-gallery" role="group" aria-label="Templates">
      {GROUPS.map(g => (
        <section key={g.title} aria-labelledby={`rb-group-${g.title}`}>
          <h3 id={`rb-group-${g.title}`} className="rb-group">{g.title} <span className="mute small">{g.sub}</span></h3>
          <ul>
            {TEMPLATES.filter(t => !!t.design === g.design).map(t => (
              <li key={t.id}>
                <button aria-pressed={draft.template === t.id} onClick={() => onPick(t.id)}>
                  <span className="rb-shot" aria-hidden="true"><Sheet><ResumePaper draft={{ ...draft, template: t.id }} plain /></Sheet></span>
                  <span className="rb-shot-name">{t.name}{draft.template === t.id && <Icon name="check" size={15} />}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Finish({ c, open }) {
  const left = c.checks.filter(x => !x.ok).length;
  return (
    <>
      <h2>{left ? `${left} ${left === 1 ? 'thing' : 'things'} to look at` : 'Your resume is ready'}</h2>
      <p className="mute rb-sub">{left ? 'These are tips, not rules. You can download it at any time.' : 'Read it out loud once more, then send it.'}</p>
      <ul className="rb-checks">
        {c.checks.map(x => (
          <li key={x.label} className={x.ok ? 'ok' : 'todo'}>
            <Icon name={x.ok ? 'check' : 'pen'} size={16} />
            <span><b>{x.label}{x.ok && <span className="sr-only">: done</span>}</b>{!x.ok && <span className="mute small">{x.tip}</span>}</span>
            {!x.ok && <button className="link" onClick={() => open(x.step)}>Fix{' '}<span className="sr-only">{x.label}</span></button>}
          </li>
        ))}
      </ul>
      <div className="rb-finish">
        <button className="btn" onClick={c.download}><Icon name="download" size={18} />Download PDF</button>
        <button className="btn ghost" disabled={c.using.busy} onClick={c.useForMatch}><Icon name="target" size={18} />Match it with a job</button>
      </div>
      <p className="mute small">In the window that opens, choose “Save as PDF”. Matching adds this resume to your Resumes page.</p>
      <Err m={c.using.err} />
      <Progress on={c.using.busy} />
    </>
  );
}
