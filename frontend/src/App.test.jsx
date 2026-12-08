import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';

const user = { id: 1, email: 'asha@example.com' };
const emptyDashboard = { resumes: 0, history: [], skills: null, progress: { percent: 0, next: null }, interviews: [] };
const resume = {
  id: 7, filename: 'resume.pdf', confirmed: false,
  parsed: { education: ['BSc'], experience: [], projects: [], skills: [{ name: 'Pyhton', category: 'languages', evidence: null }] },
};

const ok = body => () => Response.json(body);
const fail = (status, detail) => () => Response.json({ detail }, { status });
const loggedIn = { 'GET /api/auth/me': ok({ user }), 'GET /api/dashboard': ok(emptyDashboard) };
const loggedOut = { ...loggedIn, 'GET /api/auth/me': ok({ user: null }) };

beforeEach(() => window.history.replaceState(null, '', '/'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// `replies` maps "METHOD address" to a function that returns the server's response.
function renderApp(replies) {
  const fetch = vi.fn(async (url, { method }) => replies[`${method} ${url}`]());
  vi.stubGlobal('fetch', fetch);
  render(<App />);
  return key => JSON.parse(fetch.mock.calls.find(([url, o]) => `${o.method} ${url}` === key)[1].body);
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));

test('stays logged in after a refresh, and logs out', async () => {
  renderApp({ ...loggedIn, 'POST /api/auth/logout': ok({ user: null }) });
  await screen.findByText('Start here');
  click('Log out');
  await screen.findByRole('heading', { name: 'Log in' });
});

test('does not pretend to log out when the server fails', async () => {
  const alert = vi.fn();
  vi.stubGlobal('alert', alert);
  renderApp({ ...loggedIn, 'POST /api/auth/logout': fail(503, 'Database down.') });
  await screen.findByText('Start here');
  click('Log out');
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not log out. Database down.'));
  screen.getByText('Start here');
});

test('logs in after a wrong password', async () => {
  const replies = { ...loggedOut, 'POST /api/auth/login': fail(401, 'Wrong email or password.') };
  const sent = renderApp(replies);
  await screen.findByRole('heading', { name: 'Log in' });
  type('Email', user.email);
  type('Password', 'secret123');
  click('Log in');
  expect((await screen.findByRole('alert')).textContent).toBe('Wrong email or password.');
  replies['POST /api/auth/login'] = ok({ user });
  click('Log in');
  await screen.findByText('Start here');
  expect(sent('POST /api/auth/login')).toEqual({ email: user.email, password: 'secret123' });
});

test('creates an account', async () => {
  renderApp({ ...loggedOut, 'POST /api/auth/signup': ok({ user }) });
  await screen.findByRole('heading', { name: 'Log in' });
  click('Create an account');
  type('Email', user.email);
  type('Password', 'weak');
  click('Sign up');
  expect((await screen.findByRole('alert')).textContent).toMatch('8+ characters');
  type('Password', 'secret123');
  click('Sign up');
  await screen.findByText('Start here');
});

test('asks for a reset link', async () => {
  const sent = renderApp({ ...loggedOut, 'POST /api/auth/forgot-password': ok({ detail: 'Sent.' }) });
  await screen.findByRole('heading', { name: 'Log in' });
  click('Forgot password');
  type('Email', user.email);
  click('Send reset link');
  await screen.findByText(/a reset link is on its way/);
  expect(sent('POST /api/auth/forgot-password')).toEqual({ email: user.email });
});

test('sets a new password from the link in the email', async () => {
  window.history.replaceState(null, '', '/reset-password?token=abc');
  const sent = renderApp({ ...loggedOut, 'POST /api/auth/reset-password': ok({ detail: 'Changed.' }) });
  type('New password', 'secret456');
  click('Change password');
  await screen.findByText(/Your password has been changed/);
  expect(sent('POST /api/auth/reset-password')).toEqual({ token: 'abc', new_password: 'secret456' });
});

test('uploads a resume, corrects it and confirms it', async () => {
  const sent = renderApp({
    ...loggedIn,
    'GET /api/resumes': ok([]),
    'POST /api/resumes': ok(resume),
    'PUT /api/resumes/7': ok({ ...resume, confirmed: true }),
  });
  await screen.findByText('Start here');
  click('Upload your resume');
  await screen.findByText('Nothing uploaded yet.');
  fireEvent.click(screen.getByRole('checkbox'));
  await waitFor(() => expect(screen.getByLabelText('Resume file').disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('Resume file'), { target: { files: [new File(['x'], 'resume.pdf')] } });
  await screen.findByRole('heading', { name: 'Review resume.pdf' });
  type('Skill name', 'Python');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm and continue' }).disabled).toBe(false));
  click('Confirm and continue');
  await screen.findByRole('heading', { name: 'Job match' });
  expect(sent('PUT /api/resumes/7')).toEqual({
    confirmed: true,
    parsed: { ...resume.parsed, skills: [{ name: 'Python', category: 'languages', evidence: null }] },
  });
});

test('opens every page from the menu', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]), 'GET /api/roadmaps': fail(501, 'Not built yet.') });
  await screen.findByText('Start here');
  const pages = { Resumes: 'Resumes', 'Job match': 'Job match', Roadmap: 'Learning roadmap', Interview: 'Mock interview', Profile: 'Profile' };
  for (const [button, heading] of Object.entries(pages)) {
    click(button);
    await screen.findByRole('heading', { level: 1, name: heading });
  }
});
