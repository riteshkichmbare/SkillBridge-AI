import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import ResumesPage from './ResumesPage.jsx'

const draft = {
  id: 7,
  file_name: 'resume.pdf',
  confirmed: false,
  created_at: '2026-12-08T06:00:00.000Z',
  skills: [
    { name: 'Pyhton', evidence: null },
    { name: 'React', evidence: 'Built a website with React' },
  ],
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// `replies` maps "METHOD address" to a function that returns the server's response.
function renderPage(replies) {
  const fetch = vi.fn(async (url, { method = 'GET' } = {}) => replies[`${method} ${url}`]())
  vi.stubGlobal('fetch', fetch)
  render(<ResumesPage />)
  return fetch
}

const list = (...resumes) => ({ 'GET /api/resumes': () => Response.json({ resumes }) })
const submitUpload = () => fireEvent.submit(screen.getByRole('button', { name: 'Upload' }).form)

test('uploads a resume, corrects the skills and confirms them', async () => {
  const skills = [
    { name: 'Python', evidence: null },
    { name: 'SQL', evidence: 'Wrote reports' },
  ]
  const fetch = renderPage({
    ...list(),
    'POST /api/resumes': () => Response.json({ resume: draft }, { status: 201 }),
    'PUT /api/resumes/7': () => Response.json({ resume: { ...draft, confirmed: true, skills } }),
  })
  await screen.findByText('You have not uploaded a resume yet.')
  submitUpload()

  fireEvent.change(await screen.findByLabelText('Skill 1'), { target: { value: 'Python' } })
  fireEvent.click(screen.getByRole('button', { name: 'Remove React' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add a skill' }))
  fireEvent.change(screen.getByLabelText('Skill 2'), { target: { value: 'SQL' } })
  fireEvent.change(screen.getByLabelText('Proof for skill 2'), { target: { value: 'Wrote reports' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm skills' }))

  await screen.findByRole('button', { name: 'Edit skills' })
  const card = screen.getByRole('region', { name: 'resume.pdf' })
  expect(within(card).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Python: listed, no proof yet',
    'SQL: Wrote reports',
  ])
  const [, options] = fetch.mock.calls.find(([, sent]) => sent?.method === 'PUT')
  expect(JSON.parse(options.body)).toEqual({ skills })
})

test('shows why an upload failed and lets the user try again', async () => {
  const detail = 'Upload a PDF or Word (.docx) file.'
  renderPage({ ...list(), 'POST /api/resumes': () => Response.json({ detail }, { status: 422 }) })
  await screen.findByText('You have not uploaded a resume yet.')
  submitUpload()
  expect((await screen.findByRole('alert')).textContent).toBe(detail)
  expect(screen.getByRole('button', { name: 'Upload' }).disabled).toBe(false)
})

test('shows the same file only once', async () => {
  renderPage({ ...list(draft), 'POST /api/resumes': () => Response.json({ resume: draft }) })
  await screen.findByRole('region', { name: 'resume.pdf' })
  submitUpload()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Upload' }).disabled).toBe(false))
  expect(screen.getAllByRole('region')).toHaveLength(1)
})

test('asks before deleting a resume', async () => {
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('confirm', confirm)
  const fetch = renderPage({
    ...list(draft),
    'DELETE /api/resumes/7': () => Response.json({ detail: 'Resume deleted.' }),
  })
  const button = await screen.findByRole('button', { name: 'Delete resume' })
  fireEvent.click(button)
  expect(fetch).toHaveBeenCalledTimes(1)
  fireEvent.click(button)
  await screen.findByText('You have not uploaded a resume yet.')
})
