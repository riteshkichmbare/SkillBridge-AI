import { resumeModel } from '../../models/resumeModel';
import { useResumesController } from '../../controllers/useResumesController';
import { useState } from 'react';
import Icon from '../components/Icon';
import { Empty, Err, PageHeader, Progress } from '../components/ui';
import ResumeEditorView from './ResumeEditorView';
import ScoreRing from '../components/ScoreRing';

/* Resumes (R1–R5) */
export default function ResumesView({ go }) {
  const { list, editing, setEditing, consent, setConsent, busy, err, upload, remove, closeEditor } = useResumesController();

  const onFile = e => {
    const file = e.target.files[0];
    e.target.value = ''; // lets the same file be chosen again
    upload(file);
  };

  const [over, setOver] = useState(false);
  const canUpload = consent && !busy;
  const onDrop = e => {
    e.preventDefault();
    setOver(false);
    if (canUpload && e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
  };

  if (editing) return <ResumeEditorView resume={editing} onDone={closeEditor} go={go} />;

  return (
    <>
      <PageHeader icon="resume" title="Resumes" sub="Upload your resume, then check the skills the AI found.">
        <button className="btn" onClick={() => go('builder')}><Icon name="plus" size={18} />Build a resume</button>
        <button className="btn ghost" onClick={() => go('improve')}><Icon name="pen" size={18} />Resume improver</button>
        <button className="btn ghost" onClick={() => go('letter')}><Icon name="mail" size={18} />Cover letter</button>
      </PageHeader>
      <div className="card">
        <h2 className="card-title"><Icon name="upload" />Upload a resume</h2>
        <label className="inline consent">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          I agree that my resume is processed by an AI service. Names and contact details are removed first, and resume text is never logged.
        </label>
        <label
          className={`drop ${over ? 'over' : ''} ${canUpload ? '' : 'off'}`}
          onDragOver={e => { e.preventDefault(); setOver(canUpload); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <input className="sr-only" type="file" accept=".pdf,.docx" disabled={!canUpload} onChange={onFile} aria-label="Resume file" />
          <span className="drop-icon"><Icon name={busy ? 'spark' : 'upload'} size={28} /></span>
          <b>{busy ? 'Reading your resume…' : consent ? 'Drop your resume here, or click to choose' : 'Tick the box above to upload'}</b>
          <span className="mute small">English PDF or DOCX, up to 5 MB.</span>
        </label>
        <Err m={err} />
        <Progress on={busy} />
      </div>
      <div className="card">
        <h2 className="card-title"><Icon name="resume" />Your versions</h2>
        {!list.length && <Empty icon="resume"><p>Nothing uploaded yet.</p><p>No resume? <button className="link" onClick={() => go('builder')}>Build one here</button>.</p></Empty>}
        <ul className="files">
          {list.map((r, i) => {
            const score = resumeModel.strength(r.parsed).percent;
            // The list is newest first, so the next one is the version before this one.
            const older = list[i + 1] && resumeModel.strength(list[i + 1].parsed).percent;
            const change = older === undefined ? 0 : score - older;
            return (
            <li className="file" key={r.id}>
              <span className="file-icon"><Icon name="resume" size={22} /></span>
              <span className="grow">
                <b>{r.filename}</b>
                <span className="small mute">
                  {r.parsed?.skills?.length || 0} skills found ·{' '}
                  <span className="mini-strength"><ScoreRing percent={score} label={`Strength of ${r.filename}`} size={22} stroke={4} big={false} />strength <b className="num">{score}%</b></span>
                  {change !== 0 && <span className={`delta ${change > 0 ? 'up' : 'down'}`}> {change > 0 ? '+' : ''}{change} since the last version</span>}
                </span>
              </span>
              {r.confirmed ? <span className="chip strong"><Icon name="check" size={14} />confirmed</span> : <span className="chip weak">not confirmed</span>}
              <button className="btn ghost" onClick={() => setEditing(r)}>{r.confirmed ? 'View' : 'Review'}</button>
              <button className="icon-btn" aria-label="Delete" title="Delete" onClick={() => window.confirm('Delete this resume version?') && remove(r.id)}><Icon name="trash" size={18} /></button>
            </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
