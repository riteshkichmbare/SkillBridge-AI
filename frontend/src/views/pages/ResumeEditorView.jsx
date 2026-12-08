import { useResumeEditorController } from '../../controllers/useResumeEditorController';
import { CATEGORIES } from '../../models/resumeModel';
import { Err, Progress } from '../components/ui';

const SECTIONS = [['education', 'Education'], ['experience', 'Experience'], ['projects', 'Projects']];

export default function ResumeEditorView({ resume, onDone, go }) {
  const { skills, updateSkill, removeSkill, addSkill, getLines, setLines, save, busy, err } =
    useResumeEditorController({ resume, onDone, go });

  return (
    <>
      <h1>Review {resume.filename}</h1>
      <p className="mute">Fix anything that is wrong. Nothing is used for matching until you confirm.</p>
      <div className="card">
        <h2>Skills</h2>
        <div className="tbl">
          <table>
            <thead><tr><th>Skill</th><th>Category</th><th>Evidence</th><th /></tr></thead>
            <tbody>
              {skills.map((s, i) => (
                <tr key={i}>
                  <td><input aria-label="Skill name" value={s.name} onChange={e => updateSkill(i, { name: e.target.value })} /></td>
                  <td>
                    <select aria-label="Category" value={s.category} onChange={e => updateSkill(i, { category: e.target.value })}>
                      {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                    </select>
                  </td>
                  <td>{s.evidence || <span className="mute">only listed</span>}</td>
                  <td><button className="link" onClick={() => removeSkill(i)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn ghost" style={{ marginTop: '.6rem' }} onClick={addSkill}>Add skill</button>
      </div>
      {SECTIONS.map(([key, title]) => (
        <div className="card" key={key}>
          <h2>{title}</h2>
          <p className="mute">One entry per line.</p>
          <textarea rows={4} aria-label={key} value={getLines(key)} onChange={e => setLines(key, e.target.value)} />
        </div>
      ))}
      <Err m={err} />
      <Progress on={busy} />
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => save(true)}>Confirm and continue</button>
        <button className="btn ghost" disabled={busy} onClick={() => save(false)}>Save draft</button>
        <button className="btn ghost" onClick={onDone}>Cancel</button>
      </div>
    </>
  );
}
