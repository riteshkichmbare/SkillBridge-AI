import { useResumesController } from '../../controllers/useResumesController';
import { Chip, Err, Progress } from '../components/ui';
import ResumeEditorView from './ResumeEditorView';

/* Resumes (R1–R5) */
export default function ResumesView({ go }) {
  const { list, editing, setEditing, consent, setConsent, busy, err, upload, remove, closeEditor } = useResumesController();

  const onFile = e => {
    const file = e.target.files[0];
    e.target.value = ''; // lets the same file be chosen again
    upload(file);
  };

  if (editing) return <ResumeEditorView resume={editing} onDone={closeEditor} go={go} />;

  return (
    <>
      <h1>Resumes</h1>
      <div className="card">
        <h2>Upload a resume</h2>
        <p className="mute">English PDF or DOCX, up to 5 MB.</p>
        <label className="inline">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          I agree that my resume is processed by an AI service. Names and contact details are removed first, and resume text is never logged.
        </label>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <input className="grow" type="file" accept=".pdf,.docx" disabled={!consent || busy} onChange={onFile} aria-label="Resume file" />
        </div>
        <Err m={err} />
        <Progress on={busy} />
      </div>
      <div className="card">
        <h2>Your versions</h2>
        {!list.length && <p>Nothing uploaded yet.</p>}
        {list.map(r => (
          <div className="row" key={r.id} style={{ padding: '.4rem 0', borderBottom: '1px solid var(--line)' }}>
            <span className="grow">
              {r.filename} {r.confirmed ? <Chip s="strong" /> : <span className="chip weak">not confirmed</span>}
            </span>
            <button className="btn ghost" onClick={() => setEditing(r)}>{r.confirmed ? 'View' : 'Review'}</button>
            <button className="btn ghost" onClick={() => window.confirm('Delete this resume version?') && remove(r.id)}>Delete</button>
          </div>
        ))}
      </div>
    </>
  );
}
