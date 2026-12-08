// Lets the user correct the skills the AI found, then confirm them (R4).
import { useRef, useState } from 'react'
import { putJson } from '../../api.js'

export default function SkillsForm({ resume, onSaved, onCancel }) {
  const nextKey = useRef(resume.skills.length)
  const [skills, setSkills] = useState(() => resume.skills.map((skill, key) => ({ ...skill, key })))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function change(key, values) {
    setSkills(skills.map((skill) => (skill.key === key ? { ...skill, ...values } : skill)))
  }

  function add() {
    setSkills([...skills, { key: nextKey.current++, name: '', evidence: null }])
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const body = { skills: skills.map(({ name, evidence }) => ({ name, evidence: evidence || null })) }
      const { resume: saved } = await putJson(`/resumes/${resume.id}`, body)
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save}>
      <p>
        Check the skills below. Correct or remove anything wrong, and add what is missing. “Proof” is
        where your resume shows you using the skill. Leave it empty if there is none.
      </p>
      <ul className="skill-rows">
        {skills.map(({ key, name, evidence }, i) => (
          <li key={key}>
            <input
              aria-label={`Skill ${i + 1}`}
              placeholder="Skill"
              value={name}
              maxLength={100}
              required
              onChange={(event) => change(key, { name: event.target.value })}
            />
            <input
              aria-label={`Proof for skill ${i + 1}`}
              placeholder="Proof (optional)"
              value={evidence ?? ''}
              maxLength={500}
              onChange={(event) => change(key, { evidence: event.target.value })}
            />
            <button
              type="button"
              aria-label={`Remove ${name || `skill ${i + 1}`}`}
              onClick={() => setSkills(skills.filter((skill) => skill.key !== key))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      <div className="resume-actions">
        <button type="button" onClick={add}>
          Add a skill
        </button>
        <button type="submit" className="primary" disabled={saving || skills.length === 0}>
          {saving ? 'Saving…' : 'Confirm skills'}
        </button>
        {resume.confirmed && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
