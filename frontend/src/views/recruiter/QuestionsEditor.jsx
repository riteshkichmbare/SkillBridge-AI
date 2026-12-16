import Icon from '../components/Icon';

const MAX = 5;
const READY = [
  { text: 'Can you work at the place of this job?', type: 'yesno', wanted: 'yes' },
  { text: 'When can you start?', type: 'text', wanted: null },
  { text: 'What pay do you expect?', type: 'text', wanted: null },
];

/** The questions that applicants answer when they apply. */
export default function QuestionsEditor({ questions, onChange }) {
  const change = (at, part) => onChange(questions.map((q, i) => (i === at ? { ...q, ...part } : q)));
  const add = question => onChange([...questions, question]);
  const unused = READY.filter(r => !questions.some(q => q.text === r.text));

  return (
    <>
      {questions.map((q, i) => (
        <div className="q-edit" key={i}>
          <div className="q-edit-top">
            <input className="grow" aria-label={`Question ${i + 1}`} required maxLength={200} placeholder="Do you have your own laptop?" value={q.text} onChange={e => change(i, { text: e.target.value })} />
            <button type="button" className="icon-btn" aria-label={`Remove question ${i + 1}`} title="Remove" onClick={() => onChange(questions.filter((_, x) => x !== i))}><Icon name="trash" size={18} /></button>
          </div>
          <div className="row">
            <select aria-label={`Answer to question ${i + 1}`} value={q.type} onChange={e => change(i, { type: e.target.value, wanted: null })}>
              <option value="yesno">Yes or no</option>
              <option value="text">Their own words</option>
            </select>
            {q.type === 'yesno' && (
              <select aria-label={`Answer you hope for in question ${i + 1}`} value={q.wanted || ''} onChange={e => change(i, { wanted: e.target.value || null })}>
                <option value="">Any answer is fine</option>
                <option value="yes">I hope for yes</option>
                <option value="no">I hope for no</option>
              </select>
            )}
          </div>
        </div>
      ))}
      {questions.length < MAX && (
        <div className="row">
          <button type="button" className="btn ghost small-btn" onClick={() => add({ text: '', type: 'yesno', wanted: null })}><Icon name="plus" size={18} />Add a question</button>
          {unused.map(r => <button key={r.text} type="button" className="btn soft small-btn" onClick={() => add(r)}>{r.text}</button>)}
        </div>
      )}
      {questions.some(q => q.wanted) && <p className="mute small">Applicants do not see which answer you hope for. Another answer is only marked: nobody is rejected for it.</p>}
    </>
  );
}
