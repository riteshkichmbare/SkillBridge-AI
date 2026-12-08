import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.jsx'

const user = { id: 1, email: 'asha@example.com' }

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// `replies` maps an address to a function that returns the server's response.
function renderApp(replies, path = '/') {
  const fetch = vi.fn(async (url) =>
    url === '/api/health' ? Response.json({ status: 'ok' }) : replies[url](),
  )
  vi.stubGlobal('fetch', fetch)
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  return fetch
}

const loggedIn = {
  '/api/auth/me': () => Response.json({ user }),
  '/api/resumes': () => Response.json({ resumes: [] }),
}
const loggedOut = { '/api/auth/me': () => Response.json({ user: null }) }

function submit(button) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct horse' } })
  fireEvent.click(screen.getByRole('button', { name: button }))
}

test('opens each page from the menu', async () => {
  renderApp(loggedIn)
  const links = within(await screen.findByRole('navigation')).getAllByRole('link')
  expect(links).toHaveLength(7)
  for (const link of links) {
    fireEvent.click(link)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(link.textContent)
  }
})

test('sends logged-out visitors to the login page', async () => {
  renderApp(loggedOut, '/resumes')
  await screen.findByRole('heading', { name: 'Log in' })
})

test.each([
  ['/login', 'Log in'],
  ['/signup', 'Create account'],
])('%s sends the details, then opens the dashboard', async (path, button) => {
  const url = `/api/auth${path}`
  const fetch = renderApp({ ...loggedOut, [url]: () => Response.json({ user }) }, path)
  await screen.findByRole('heading', { name: button })
  submit(button)
  await screen.findByRole('heading', { name: 'Dashboard' })
  screen.getByText(user.email)
  const [, options] = fetch.mock.calls.find(([called]) => called === url)
  expect(JSON.parse(options.body)).toEqual({ email: user.email, password: 'correct horse' })
})

test('shows a login error and lets the user try again', async () => {
  const detail = 'Wrong email or password.'
  renderApp({ ...loggedOut, '/api/auth/login': () => Response.json({ detail }, { status: 401 }) })
  await screen.findByRole('heading', { name: 'Log in' })
  submit('Log in')
  expect((await screen.findByRole('alert')).textContent).toBe(detail)
  expect(screen.getByRole('button', { name: 'Log in' }).disabled).toBe(false)
})

test('asks for a reset link from the login page', async () => {
  const url = '/api/auth/forgot-password'
  const fetch = renderApp({ ...loggedOut, [url]: () => Response.json({ detail: 'Link sent.' }) })
  fireEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }))
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } })
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
  expect((await screen.findByRole('status')).textContent).toBe('Link sent.')
  const [, options] = fetch.mock.calls.find(([called]) => called === url)
  expect(JSON.parse(options.body)).toEqual({ email: user.email })
})

// Someone may open the link in a browser that is still logged in.
test.each([
  ['logged out', loggedOut],
  ['logged in', loggedIn],
])('sets a new password from the link while %s', async (_, session) => {
  const url = '/api/auth/reset-password'
  const replies = { ...session, [url]: () => Response.json({ detail: 'Changed.' }) }
  const fetch = renderApp(replies, '/reset-password?token=abc')
  fireEvent.change(await screen.findByLabelText('New password'), {
    target: { value: 'a new password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect((await screen.findByRole('status')).textContent).toBe('Changed.')
  const [, options] = fetch.mock.calls.find(([called]) => called === url)
  expect(JSON.parse(options.body)).toEqual({ token: 'abc', new_password: 'a new password' })
  fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }))
  screen.getByRole('heading', { name: 'Log in' })
})

test('logs out', async () => {
  renderApp({ ...loggedIn, '/api/auth/logout': () => Response.json({ user: null }) })
  fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))
  await screen.findByRole('heading', { name: 'Log in' })
})

test('says when the server cannot be reached', async () => {
  vi.stubGlobal('fetch', async () => {
    throw new TypeError('Failed to fetch')
  })
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
  await screen.findByText('Server: not reachable')
})
