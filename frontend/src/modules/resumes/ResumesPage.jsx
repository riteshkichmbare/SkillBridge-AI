// Resume upload and parsing (R1-R5). Owner: Ritesh.
import { useEffect, useState } from 'react'
import { api } from '../../api.js'
import SkillsForm from './SkillsForm.jsx'
import './ResumesPage.css'

export default function ResumesPage() {
  // null = still loading.
  const [resumes, setResumes] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/resumes').then(
      (body) => setResumes(body.resumes),
      (err) => setError(err.message),
    )
  }, [])

  async function upload(event) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setUploading(true)
    try {
      const { resume } = await api('/resumes', { method: 'POST', body: new FormData(form) })
      // Uploading the same file again returns the resume that is already in the list.
      setResumes((old) => [resume, ...(old ?? []).filter(({ id }) => id !== resume.id)])
      form.reset()
    } catch (err) {
      setError(err.message)
    }
    setUploading(false)
  }

  function saved(resume) {
    setResumes((old) => old.map((item) => (item.id === resume.id ? resume : item)))
    setEditingId(null)
  }

  async function remove({ id, file_name }) {
    if (!window.confirm(`Delete ${file_name} and its skills?`)) return
    setError('')
    try {
      await api(`/resumes/${id}`, { method: 'DELETE' })
      setResumes((old) => old.filter((item) => item.id !== id))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <h1>Resumes</h1>
      <form className="resume-card" onSubmit={upload}>
        <label htmlFor="file">Upload your resume (PDF or Word, up to 5 MB)</label>
        <input id="file" name="file" type="file" accept=".pdf,.docx" required />
        <small>
          An AI service reads the text to find your skills. We first remove your name, email, phone
          number and links where we can find them.
        </small>
        <button type="submit" className="primary" disabled={uploading}>
          {uploading ? 'Reading your resume…' : 'Upload'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {!resumes && !error && <p>Loading…</p>}
      {resumes?.length === 0 && <p>You have not uploaded a resume yet.</p>}
      {resumes?.map((resume) => (
        <section key={resume.id} className="resume-card" aria-label={resume.file_name}>
          <h2>{resume.file_name}</h2>
          {resume.confirmed && editingId !== resume.id ? (
            <>
              <ul className="skill-list">
                {resume.skills.map(({ name, evidence }) => (
                  <li key={name}>
                    <strong>{name}</strong>: {evidence ?? 'listed, no proof yet'}
                  </li>
                ))}
              </ul>
              <div className="resume-actions">
                <button type="button" onClick={() => setEditingId(resume.id)}>
                  Edit skills
                </button>
              </div>
            </>
          ) : (
            <SkillsForm resume={resume} onSaved={saved} onCancel={() => setEditingId(null)} />
          )}
          <button type="button" className="delete" onClick={() => remove(resume)}>
            Delete resume
          </button>
        </section>
      ))}
    </>
  )
}
