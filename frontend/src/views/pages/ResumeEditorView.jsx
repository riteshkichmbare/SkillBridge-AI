import { useResumeEditorController } from '../../controllers/useResumeEditorController';
import { CATEGORIES, resumeModel } from '../../models/resumeModel';
import Icon from '../components/Icon';
import ResumeStrength from '../components/ResumeStrength';
import { Err, PageHeader, Progress } from '../components/ui';

const SECTIONS = [['education', 'Education'], ['experience', 'Experience'], ['projects', 'Projects']];

export default function ResumeEditorView({ resume, onDone, go }) {
  const { parsed, skills, updateSkill, removeSkill, addSkill, getLines, setLines, save, busy, err } =
    useResumeEditorController({ resume, onDone, go });

  return (
    <>
      <PageHeader icon="resume" title={`Review ${resume.filename}`} sub="Fix anything that is wrong. Nothing is used for matching until you confirm." />
      <ResumeStrength parsed={parsed} before={resumeModel.strength(resume.parsed).percent} />
      <div className="card">
        <h2 className="card-title"><Icon name="spark" />Skills</h2>
        <div className="tbl">
          <table>
            <thead><tr><th>Skill</th><th>Category</th><th>Evidence</th><th><span className="sr-only">Remove</span></th></tr></thead>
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
                  <td><button className="icon-btn" aria-label="Remove" title="Remove" onClick={() => removeSkill(i)}><Icon name="trash" size={18} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn ghost" style={{ marginTop: '.6rem' }} onClick={addSkill}><Icon name="plus" size={18} />Add skill</button>
        <p className="mute small">A skill that your resume file does not mention counts only as listed in job matches, never as proven. To prove it, add it to your file or pass its skill test.</p>
      </div>
      {SECTIONS.map(([key, title]) => (
        <div className="card" key={key}>
          <h2 className="card-title"><Icon name={key === 'projects' ? 'bolt' : key === 'experience' ? 'dashboard' : 'book'} />{title}</h2>
          <p className="mute">One entry per line.</p>
          <textarea rows={4} aria-label={key} value={getLines(key)} onChange={e => setLines(key, e.target.value)} />
        </div>
      ))}
      <Err m={err} />
      <Progress on={busy} />
      <div className="action-bar">
        <button className="btn" disabled={busy} onClick={() => save(true)}><Icon name="check" size={18} />Confirm and continue</button>
        <button className="btn ghost" disabled={busy} onClick={() => save(false)}>Save draft</button>
        <button className="btn ghost" onClick={onDone}>Cancel</button>
      </div>
    </>
  );
}
