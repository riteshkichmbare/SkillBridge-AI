import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import ErrorBoundary, { CrashMessage } from './views/components/ErrorBoundary';
import App from './App';
import PublicProfileView from './views/pages/PublicProfileView';
import { builderModel } from './models/builderModel';
import { resumeModel } from './models/resumeModel';
import { roadmapModel } from './models/roadmapModel';

const user = { id: 1, email: 'asha@example.com' };
const emptyDashboard = { resumes: 0, history: [], skills: null, progress: { percent: 0, next: null }, interviews: [] };
const resume = {
  id: 7, filename: 'resume.pdf', confirmed: false,
  parsed: { education: ['BSc'], experience: [], projects: [], skills: [{ name: 'Pyhton', category: 'languages', evidence: null }] },
};

const ok = body => () => Response.json(body);
const fail = (status, detail) => () => Response.json({ detail }, { status });
const noNotes = { items: [], unread: 0, byEmail: false, jobAlerts: true };
const noActivity = { devices: [], history: [] };
const loggedIn = { 'GET /api/activity': ok(noActivity), 'GET /api/auth/me': ok({ user }), 'GET /api/dashboard': ok(emptyDashboard), 'GET /api/notifications': ok(noNotes) };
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
  render(<App splashMs={0} />);
  return key => JSON.parse(fetch.mock.calls.find(([url, o]) => `${o.method} ${url}` === key)[1].body);
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const HOME = { level: 1, name: 'Skills on one side. Jobs on the other. We build the bridge.' };
const DASH = { level: 1, name: 'Dashboard' };

// Visitors start on the home page.
async function openLogin() {
  fireEvent.click(await screen.findByRole('button', { name: 'Log in' }));
  await screen.findByRole('heading', { level: 2, name: 'Log in' });
}

test('shows the splash screen first', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ user: null })));
  render(<App splashMs={300} />);
  await new Promise(resolve => setTimeout(resolve, 100));
  screen.getByRole('img', { name: 'SkillSetu' });
  expect(screen.queryByRole('heading', HOME)).toBeNull();
  await screen.findByRole('heading', HOME);
});

test('after logging in, the interview and roadmap pages use the newest match', async () => {
  const history = [{ id: 9, title: 'Web Intern', score: 60, date: '2026-12-09' }, { id: 3, title: 'Old job', score: 40, date: '2026-12-01' }];
  const newest = { match_id: 9, job_id: 2, title: 'Web Intern', date: '2026-12-09', score: 60, details: [], gaps: [], strong: [] };
  renderApp({
    ...loggedIn,
    'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history }),
    'GET /api/matches/9/gaps': ok(newest),
    'GET /api/roadmaps': ok([]),
  });
  await screen.findByRole('heading', DASH);
  click('Interview');
  await screen.findByRole('button', { name: 'Start test' });
  await screen.findByText('Web Intern');
});

test('stays logged in after a refresh, and logs out', async () => {
  renderApp({ ...loggedIn, 'POST /api/auth/logout': ok({ user: null }) });
  await screen.findByRole('heading', DASH);
  click('Account');
  click('Log out');
  await screen.findByRole('heading', HOME);
});

test('does not pretend to log out when the server fails', async () => {
  const alert = vi.fn();
  vi.stubGlobal('alert', alert);
  renderApp({ ...loggedIn, 'POST /api/auth/logout': fail(503, 'Database down.') });
  await screen.findByRole('heading', DASH);
  click('Account');
  click('Log out');
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not log out. Database down.'));
  screen.getByRole('heading', DASH);
});

test('logs in after a wrong password', async () => {
  const replies = { ...loggedOut, 'POST /api/auth/login': fail(401, 'Wrong email or password.') };
  const sent = renderApp(replies);
  await openLogin();
  type('Email', user.email);
  type('Password', 'secret123');
  const box = screen.getByLabelText('Password');
  expect(box.type).toBe('password');
  click('Show password');
  expect(box.type).toBe('text');
  click('Hide password');
  expect(box.type).toBe('password');
  click('Log in');
  expect((await screen.findByRole('alert')).textContent).toBe('Wrong email or password.');
  replies['POST /api/auth/login'] = ok({ user });
  click('Log in');
  await screen.findByRole('heading', DASH);
  expect(sent('POST /api/auth/login')).toEqual({ email: user.email, password: 'secret123' });
});

test('creates an account', async () => {
  renderApp({ ...loggedOut, 'POST /api/auth/signup': ok({ user }) });
  await openLogin();
  click('Create an account');
  type('Email', user.email);
  type('Password', 'weak');
  click('Sign up');
  expect((await screen.findByRole('alert')).textContent).toMatch('8+ characters');
  type('Password', 'secret123');
  click('Sign up');
  await screen.findByRole('heading', DASH);
});

test('after signing up, asks for the code from the email and logs in', async () => {
  const replies = { ...loggedOut, 'POST /api/auth/signup': ok({ user: null, detail: 'Sent.' }), 'POST /api/auth/confirm-email': fail(400, 'That code is not right.') };
  const sent = renderApp(replies);
  await openLogin();
  click('Create an account');
  type('Email', user.email);
  type('Password', 'secret123');
  click('Sign up');
  await screen.findByRole('heading', { name: 'Confirm your email' });
  screen.getByText(user.email);
  screen.getByText('Can’t find the email? Check your Spam folder.');

  type('Code from the email', '12');
  click('Confirm and log in');
  expect((await screen.findByRole('alert')).textContent).toBe('Enter the 6-digit code from the email.');
  type('Code from the email', '123 456');
  click('Confirm and log in');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('That code is not right.'));

  click('Send a new code');
  await screen.findByText(/We sent a new code/);
  expect(screen.getByLabelText('Code from the email').value).toBe('');
  replies['POST /api/auth/confirm-email'] = ok({ user });
  type('Code from the email', '654321');
  click('Confirm and log in');
  await screen.findByRole('heading', DASH);
  expect(sent('POST /api/auth/confirm-email')).toEqual({ email: user.email, password: 'secret123', code: '123456' });
});

test('logging in before the email is confirmed asks for the code too', async () => {
  renderApp({ ...loggedOut, 'POST /api/auth/login': ok({ user: null, confirmEmail: true }) });
  await openLogin();
  type('Email', user.email);
  type('Password', 'secret123');
  click('Log in');
  await screen.findByRole('heading', { name: 'Confirm your email' });
  click('Back to log in');
  await screen.findByRole('heading', { name: 'Log in' });
});

test('with 2FA on, asks for the authenticator code or a backup code after the password', async () => {
  const replies = { ...loggedOut, 'POST /api/auth/login': ok({ user: null, twoFactor: true }) };
  const sent = renderApp(replies);
  await openLogin();
  type('Email', user.email);
  type('Password', 'secret123');
  click('Log in');
  await screen.findByRole('heading', { name: 'Two-step verification' });

  type('6-digit code', '12345');
  click('Verify');
  expect((await screen.findByRole('alert')).textContent).toBe('Enter the 6-digit code from your authenticator app.');

  replies['POST /api/auth/two-factor/verify-totp'] = fail(401, 'Invalid code');
  type('6-digit code', '123 456');
  click('Verify');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Invalid code'));
  expect(sent('POST /api/auth/two-factor/verify-totp')).toEqual({ code: '123456' });

  click('Use a backup code');
  replies['POST /api/auth/two-factor/verify-backup-code'] = ok({ token: 'x' });
  replies['GET /api/auth/me'] = ok({ user });
  type('Backup code', ' abcde-12345 ');
  click('Verify');
  await screen.findByRole('heading', DASH);
  expect(sent('POST /api/auth/two-factor/verify-backup-code')).toEqual({ code: 'abcde-12345' });
});

test('shows the Google button only when the server has it, and never GitHub', async () => {
  renderApp({ ...loggedOut, 'GET /api/auth/providers': ok({ google: true }) });
  await openLogin();
  await screen.findByRole('button', { name: 'Continue with Google' });
  expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull();
});

test('explains a Google login that took too long or was opened twice', async () => {
  window.history.replaceState(null, '', '/login?error=state_mismatch');
  renderApp({ ...loggedOut, 'GET /api/auth/providers': ok({ google: true }) });
  await screen.findByRole('heading', { level: 2, name: 'Log in' });
  expect((await screen.findByRole('alert')).textContent).toMatch('That login took too long or was opened twice.');
  expect(window.location.search).toBe('');
});

test('turns on 2FA with a QR code, backup codes and a code from the app', async () => {
  const totpURI = 'otpauth://totp/SkillSetu:asha%40example.com?secret=ABCDEFGH&issuer=SkillSetu';
  const replies = {
    ...loggedIn,
    'GET /api/auth/me': ok({ user: { ...user, twoFactor: false, preferences: { role: '', hours: 6 } } }),
    'POST /api/auth/two-factor/enable': ok({ totpURI, backupCodes: ['aaaaa-11111', 'bbbbb-22222'] }),
    'POST /api/auth/two-factor/verify-totp': ok({ token: 'x' }),
  };
  const sent = renderApp(replies);
  await screen.findByRole('heading', DASH);
  click('Account');
  click('Settings & privacy');
  await screen.findByRole('button', { name: 'Turn on' });
  click('Turn on');
  type(/Your password/, 'secret123');
  click('Continue');
  await screen.findByTitle('QR code for your authenticator app');
  screen.getByText('ABCDEFGH');
  screen.getByText(/aaaaa-11111/);
  expect(sent('POST /api/auth/two-factor/enable')).toEqual({ password: 'secret123' });
  type('6-digit code', '654321');
  click('Turn on');
  await screen.findByText(/Two-step verification is on/);
  expect(sent('POST /api/auth/two-factor/verify-totp')).toEqual({ code: '654321' });
  click('OK');
  screen.getByText(/On\. Logging in asks for a code/);
});

test('asks for a reset link', async () => {
  const sent = renderApp({ ...loggedOut, 'POST /api/auth/forgot-password': ok({ detail: 'Sent.' }) });
  await openLogin();
  click('Forgot password');
  type('Email', user.email);
  click('Send reset link');
  await screen.findByText(/a reset link is on its way/);
  screen.getByText('Can’t find the email? Check your Spam folder.');
  expect(sent('POST /api/auth/forgot-password')).toEqual({ email: user.email });
});

test('sets a new password from the link in the email', async () => {
  window.history.replaceState(null, '', '/reset-password?token=abc');
  const sent = renderApp({ ...loggedOut, 'POST /api/auth/reset-password': ok({ detail: 'Changed.' }) });
  await screen.findByLabelText('New password');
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
  await screen.findByRole('heading', DASH);
  click('Dashboard');
  fireEvent.click(await screen.findByRole('button', { name: 'Upload your resume' }));
  await screen.findByText('Nothing uploaded yet.');
  fireEvent.click(screen.getByRole('checkbox'));
  await waitFor(() => expect(screen.getByLabelText('Resume file').disabled).toBe(false));
  fireEvent.change(screen.getByLabelText('Resume file'), { target: { files: [new File(['x'], 'resume.pdf')] } });
  await screen.findByRole('heading', { name: 'Review resume.pdf' });
  const bar = screen.getByRole('progressbar', { name: 'Resume strength' });
  expect(bar.getAttribute('aria-valuenow')).toBe('13');
  type('projects', 'Todo app');
  expect(bar.getAttribute('aria-valuenow')).toBe('25');
  screen.getByText('+12 points since you opened it');
  type('Skill name', 'Python');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm and continue' }).disabled).toBe(false));
  click('Confirm and continue');
  await screen.findByRole('heading', { level: 1, name: 'Jobs' });
  expect(sent('PUT /api/resumes/7')).toEqual({
    confirmed: true,
    parsed: { ...resume.parsed, projects: ['Todo app'], skills: [{ name: 'Python', category: 'languages', evidence: null }] },
  });
});

test('opens every page from the menu', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]), 'GET /api/roadmaps': ok([]), 'GET /api/interviews': ok([]) });
  await screen.findByRole('heading', DASH);
  const pages = { Dashboard: 'Dashboard', Resumes: 'Resumes', Jobs: 'Jobs', Roadmap: 'Learning roadmap', Interview: 'Mock interview', Results: 'Results' };
  for (const [button, heading] of Object.entries(pages)) {
    click(button);
    await screen.findByRole('heading', { level: 1, name: heading });
  }
  click('Account');
  screen.getByText('asha@example.com');
  click('Settings & privacy');
  await screen.findByRole('heading', { level: 1, name: 'Settings' });
  expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
  click('Dashboard');
  await screen.findByRole('heading', DASH);
});

test('matches a resume with a job, opens the result from the dashboard and builds a roadmap', async () => {
  const result = {
    match_id: 3, job_id: 5, title: 'Junior Developer', date: '2026-12-08', score: 50, strong: [],
    details: [{ skill: 'Python', importance: 'required', weight: 2, value: 0.5, evidence: 'Only listed' }],
    gaps: [{ rank: 1, skill: 'Python', status: 'weak', importance: 'required', reason: 'Listed, but no project or job shows it.' }],
  };
  const history = [{ id: 3, title: 'Junior Developer', score: 50, date: '2026-12-08' }];
  const sent = renderApp({
    ...loggedIn,
    'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history, skills: { title: 'Junior Developer', strong: 0, weak: 1, missing: 0 } }),
    'GET /api/resumes': ok([{ ...resume, confirmed: true }]),
    'POST /api/jobs': ok({ id: 5, title: 'Junior Developer', skills: [{ name: 'Python', importance: 'preferred' }] }),
    'POST /api/matches': ok(result),
    'GET /api/matches/3/gaps': ok(result),
    'GET /api/roadmaps': ok([]),
    'POST /api/roadmaps': ok({ id: 9, title: 'Junior Developer', note: '', items: [{ id: 1, week: 1, topic: 'Docker', hours: 2, task: 'Write a script', resource: null, done: false }] }),
    'PATCH /api/roadmaps/9/items/1': ok({ id: 1, done: true }),
  });
  await screen.findByRole('heading', DASH);
  click('Jobs');
  click('Match a job');
  fireEvent.change(await screen.findByPlaceholderText('Paste the job description here'), { target: { value: 'We need Python. '.repeat(6) } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Find job skills' }).disabled).toBe(false));
  click('Find job skills');
  fireEvent.change(await screen.findByLabelText('Importance'), { target: { value: 'required' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Calculate match' }).disabled).toBe(false));
  click('Calculate match');
  await screen.findByText('50%');
  expect(sent('POST /api/matches')).toMatchObject({ resume_id: 7, job_id: 5, job_skills: [{ name: 'Python', importance: 'required' }] });

  click('Dashboard');
  fireEvent.click(await screen.findByRole('button', { name: 'Open result' }));
  await screen.findByText('How the score was calculated');

  click('I already know this');
  click('Build a roadmap');
  const dateBox = await screen.findByLabelText('Target date');
  dateBox.showPicker = vi.fn();
  fireEvent.click(dateBox);
  expect(dateBox.showPicker).toHaveBeenCalled();
  fireEvent.change(dateBox, { target: { value: '2027-01-31' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Generate roadmap' }).disabled).toBe(false));
  click('Generate roadmap');
  fireEvent.click(await screen.findByRole('checkbox', { name: /Write a script/ }));
  await screen.findByText('100% complete');
  expect(sent('POST /api/roadmaps')).toEqual({ match_id: 3, hours: 6, target_date: '2027-01-31', exclude: ['Python'] });
  expect(sent('PATCH /api/roadmaps/9/items/1')).toEqual({ done: true });
});

test('names a pasted job without a title after the role in the goal', async () => {
  const result = { match_id: 3, job_id: 5, title: 'Data Analyst', date: '2026-12-09', score: 100, strong: ['SQL'], details: [], gaps: [] };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/auth/me': ok({ user: { ...user, preferences: { role: 'Data Analyst', hours: 6 } } }),
    'GET /api/resumes': ok([{ ...resume, confirmed: true }]),
    'POST /api/jobs': ok({ id: 5, title: 'Untitled job', skills: [{ name: 'SQL', importance: 'required' }] }),
    'POST /api/matches': ok(result),
  });
  await screen.findByRole('heading', DASH);
  click('Jobs');
  click('Match a job');
  fireEvent.change(await screen.findByPlaceholderText('Paste the job description here'), { target: { value: 'We need SQL. '.repeat(8) } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Find job skills' }).disabled).toBe(false));
  click('Find job skills');
  await screen.findByText('Skills in this job');
  expect(screen.queryByLabelText('Job title')).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Calculate match' }).disabled).toBe(false));
  click('Calculate match');
  await screen.findByText('100%');
  expect(sent('POST /api/matches')).toMatchObject({ job_id: 5, title: 'Data Analyst' });
});

test('takes a multiple-choice test, shows the score at the end and lists it in the results', async () => {
  const question = (id, chosen = null) => ({ id, skill: 'SQL', text: `Question ${id}?`, options: ['One', 'Two', 'Three', 'Four'], chosen });
  const item = (n, chosen, correct) => ({ skill: 'SQL', question: `Question ${n}?`, options: ['One', 'Two', 'Three', 'Four'], chosen, correct, isCorrect: chosen === correct, explanation: `Because ${n}` });
  const report = {
    id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 2, percent: 50,
    items: [item(1, 1, 1), item(2, 0, 2)], strengths: [], weak: ['SQL'],
  };
  const sent = renderApp({
    ...loggedIn,
    // The first question was answered before a page refresh.
    'GET /api/interviews/4': ok({ id: 4, title: 'Junior Developer', status: 'in_progress', questions: [question(1, 1), question(2)] }),
    'POST /api/interviews/4/answers': ok({ id: 2, chosen: 0 }),
    'GET /api/interviews/4/report': ok(report),
    'GET /api/interviews': ok([{ id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 2, percent: 50 }]),
  });
  sessionStorage.setItem('iv', JSON.stringify({ id: 4 }));
  await screen.findByRole('heading', DASH);
  click('Interview');
  await screen.findByRole('heading', { name: 'Question 2 of 2' });
  // No score or correct answer is shown during the test.
  expect(screen.queryByText(/correct/i)).toBeNull();
  expect(screen.getByRole('button', { name: 'Finish test' }).disabled).toBe(true);
  click('Previous');
  expect((await screen.findByRole('radio', { name: 'B. Two' })).checked).toBe(true);
  click('Next');
  fireEvent.click(await screen.findByRole('radio', { name: 'A. One' }));
  click('Finish test');

  await screen.findByRole('heading', { name: 'Your score' });
  expect(sent('POST /api/interviews/4/answers')).toEqual({ question_id: 2, choice: 0 });
  screen.getByText('50%');
  screen.getByText('✓ Your answer, correct');
  screen.getByText('✗ Your answer, wrong');
  screen.getByText('✓ Correct answer');
  expect(sessionStorage.getItem('iv')).toBeNull();

  click('See all results');
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  screen.getByText('Junior Developer');
  click('View');
  await screen.findByRole('heading', { name: 'Test result' });
  screen.getByText('Because 2');
  click('Back to all results');
  await screen.findByRole('heading', { level: 1, name: 'Results' });
});

test('the home page lets visitors fill the skill gaps, filter applicants and see both sides of an application', async () => {
  renderApp(loggedOut);
  await screen.findByRole('heading', HOME);
  const bridge = within(screen.getByRole('group', { name: /^Try it: fill the skill gaps/ }));
  bridge.getByText('50%');
  for (const skill of ['React', 'Git', 'SQL']) fireEvent.click(bridge.getByRole('button', { name: `Learn ${skill}` }));
  bridge.getByText('100%');
  bridge.getByText('Asha made it across.');
  fireEvent.click(bridge.getByRole('button', { name: 'Start again' }));
  bridge.getByText('50%');

  const demo = within(screen.getByRole('group', { name: /^Try it: filter the applicants/ }));
  demo.getByText('Karan Patel');
  fireEvent.click(demo.getByRole('button', { name: 'React' }));
  expect(demo.queryByText('Karan Patel')).toBeNull();
  fireEvent.click(demo.getByRole('button', { name: 'a Verified skill' }));
  expect(demo.getAllByRole('listitem').length).toBe(2);

  expect(screen.queryByText('asha@example.com', { selector: 'b' })).toBeNull();
  click(/Shortlisted$/);
  screen.getByText('asha@example.com', { selector: 'b' });
});

test('shows the home page to visitors and opens the right form', async () => {
  renderApp(loggedOut);
  await screen.findByRole('heading', HOME);
  const home = () => fireEvent.click(screen.getByRole('button', { name: 'SkillSetu home' }));
  // [button, the side of the website that the sign-up form starts on]
  for (const [name, side] of [['Find a job', /I'm looking for a job/], ['Hire people', /I'm hiring/], ['Create a job seeker account', /I'm looking for a job/], ['Create a recruiter account', /I'm hiring/], ['Sign up', /I'm looking for a job/]]) {
    click(name);
    await screen.findByRole('heading', { name: 'Create account' });
    expect(screen.getByRole('radio', { name: side }).checked).toBe(true);
    home();
  }
  await openLogin();
});

test('a logged-in user starts on the Dashboard and has no home page', async () => {
  window.history.replaceState(null, '', '/');
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]) });
  await screen.findByRole('heading', DASH);
  expect(window.location.pathname).toBe('/dashboard');
  expect(screen.queryByRole('heading', HOME)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Home' })).toBeNull();
  // The footer has no links to sections of the home page.
  expect(screen.queryByRole('navigation', { name: 'Explore' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'About' })).toBeNull();
  click('Resumes');
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  click('SkillSetu dashboard');
  await screen.findByRole('heading', DASH);
  // Back to the old home address, twice: it always becomes the Dashboard.
  for (const path of ['/', '/home']) {
    window.history.pushState(null, '', path);
    fireEvent.popState(window);
    await waitFor(() => expect(window.location.pathname).toBe('/dashboard'));
    screen.getByRole('heading', DASH);
  }
});

test('every page opens at the top, not where the last page was scrolled to', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]) });
  await screen.findByRole('heading', DASH);
  const toTop = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  try {
    click('Resumes');
    await screen.findByRole('heading', { level: 1, name: 'Resumes' });
    expect(toTop).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  } finally {
    toTop.mockRestore();
  }
});

test('jumps between pages with Ctrl+K', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]) });
  await screen.findByRole('heading', DASH);
  await act(async () => {}); // Let the page finish starting, so the shortcut is listening.
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
  const search = await screen.findByRole('combobox', { name: 'Search pages' }, { timeout: 3000 });
  // Only pages: Profile, Settings and Log out are in the profile menu.
  expect(screen.getAllByRole('option').map(o => o.textContent).join(' ')).not.toMatch(/Your profile|Settings|Log out/);
  fireEvent.change(search, { target: { value: 'resum' } });
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Quick jump' }), { key: 'Enter' });
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('scores resume strength out of 100 and says how to raise it', () => {
  expect(resumeModel.strength({}).percent).toBe(0);
  const full = {
    education: ['BSc Computer Science'],
    experience: ['Intern at Acme', 'Tutor'],
    projects: ['Chat app', 'Weather site', ' '],
    skills: Array.from({ length: 12 }, (_, i) => ({ name: `Skill ${i}`, category: 'other', evidence: 'Chat app' })),
  };
  expect(resumeModel.strength(full)).toMatchObject({ percent: 100 });
  const half = { ...full, experience: ['Intern'], projects: [], skills: full.skills.slice(0, 4).map((s, i) => ({ ...s, evidence: i ? null : 'x' })) };
  const { percent, parts } = resumeModel.strength(half);
  expect(parts.map(p => p.got)).toEqual([10, 6, 12, 0, 10]);
  expect(percent).toBe(38);
  expect(parts[0].tip).toBe('List at least 10 skills. You have 4.');
});

test('charts match and test scores over time in Your progress, oldest first', async () => {
  const history = [
    { id: 2, title: 'Web Intern', score: 70, date: '2026-12-09' },
    { id: 1, title: 'Junior Developer', score: 40, date: '2026-12-01' },
  ];
  const progress = { percent: 25, next: 'Learn SQL', week: 2, weeks: 4, due: 3, dueHours: 6 };
  const interviews = [{ id: 8, title: 'Web Intern', percent: 60, date: '2026-12-08' }, { id: 7, title: 'Web Intern', percent: 30, date: '2026-12-02' }];
  renderApp({ ...loggedIn, 'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history, progress, interviews }) });
  await screen.findByRole('heading', DASH);
  click('Dashboard');
  await screen.findByText('Your match score went up from 40% to 70%, over 2 matches.');
  screen.getByText('Your practice test score went up from 30% to 60%, over 2 tests.');
  screen.getByText('Week 2 of 4.');
  screen.getByText('3 tasks are due by now, about 6 hours.');
  const dots = screen.getAllByRole('button', { name: /^(Junior Developer|Web Intern), 2026/ });
  expect(dots.map(d => d.getAttribute('aria-label'))).toEqual([
    'Junior Developer, 2026-12-01: 40%', 'Web Intern, 2026-12-09: 70%',
    'Web Intern, 2026-12-02: 30%', 'Web Intern, 2026-12-08: 60%',
  ]);
  expect([...document.querySelectorAll('.imp-change')].map(e => e.textContent)).toEqual(['+30 points', '+30 points']);
  fireEvent.focus(dots[0]);
  expect(document.querySelector('.chart-tip').textContent).toBe('40%Junior Developer2026-12-01');
});

test('with one score so far, Your progress shows it and says how to see the change', async () => {
  const history = [{ id: 1, title: 'Junior Developer', score: 40, date: '2026-12-01' }];
  const interviews = [{ id: 7, title: 'Junior Developer', percent: 30, date: '2026-12-02' }];
  renderApp({ ...loggedIn, 'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history, interviews }) });
  await screen.findByRole('heading', DASH);
  click('Dashboard');
  await screen.findByText('Your first match score. Update your resume and match again to see how it changes.');
  screen.getByText('Your first test score. Take another test to see if it goes up.');
  expect([...document.querySelectorAll('.imp-change')].map(e => e.textContent)).toEqual(['40%', '30%']);
  click('Take another test');
  expect(window.location.pathname).toBe('/interview');
});

test('Results asks for a second test before it can chart the scores', async () => {
  renderApp({
    ...loggedIn,
    'GET /api/interviews': ok([{ id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 2, percent: 50 }]),
  });
  await screen.findByRole('heading', DASH);
  click('Results');
  await screen.findByText('Your first test score is 50%. Finish another test to see a chart of how your score changes.');
  expect(document.querySelector('.chart')).toBeNull();
});

test('practises the weak skills again from the score page, and saves the report as a PDF', async () => {
  const item = (n, chosen) => ({ skill: 'SQL', question: `Question ${n}?`, options: ['One', 'Two', 'Three', 'Four'], chosen, correct: 1, isCorrect: chosen === 1, explanation: `Because ${n}` });
  const report = { id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 0, total: 1, percent: 0, items: [item(1, 0)], strengths: [], weak: ['SQL'] };
  renderApp({
    ...loggedIn,
    'GET /api/interviews/4': ok({ id: 4, title: 'Junior Developer', status: 'in_progress', questions: [{ id: 1, skill: 'SQL', text: 'Question 1?', options: ['One', 'Two', 'Three', 'Four'], chosen: 0 }] }),
    'GET /api/interviews/4/report': ok(report),
    'POST /api/interviews/4/retry': ok({ id: 5, title: 'Junior Developer', status: 'in_progress', questions: [{ id: 9, skill: 'SQL', text: 'Practice question?', options: ['A1', 'B1', 'C1', 'D1'], chosen: null }] }),
  });
  sessionStorage.setItem('iv', JSON.stringify({ id: 4 }));
  await screen.findByRole('heading', DASH);
  click('Interview');
  await screen.findByRole('heading', { name: 'Question 1 of 1' });
  click('Finish test');
  await screen.findByRole('heading', { name: 'Your score' });

  const print = vi.fn(() => expect(document.title).toBe('SkillSetu - Test result, Junior Developer, 2026-12-08'));
  vi.stubGlobal('print', print);
  const title = document.title;
  click('Save as PDF');
  expect(print).toHaveBeenCalled();
  expect(document.title).toBe(title);
  // The saved PDF starts with whose report it is and when it was saved; the menu is left out.
  const head = document.querySelector('.print-head');
  expect(head.textContent).toContain(user.email);
  expect(head.textContent).toMatch(/Saved on \d{1,2} \w+ \d{4}/);

  screen.getByText('A new 10-question test on SQL only.');
  click('Practise these again');
  await screen.findByText('Practice question?');
  expect(JSON.parse(sessionStorage.getItem('iv'))).toEqual({ id: 5 });
  sessionStorage.clear();
});

test('shows Your profile and edits the name, photo, details and career goal there', async () => {
  const me = { ...user, name: 'asha', image: 'data:image/jpeg;base64,AAAA', preferences: { role: 'Data Analyst', hours: 6 } };
  const details = {
    phone: null, city: 'Nadiad', about: null, college: null, course: 'BCA', semester: null,
    graduationYear: null, linkedin: null, github: 'https://github.com/asha', portfolio: null,
  };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/auth/me': ok({ user: me }),
    'GET /api/users/me/profile': ok({ user: me, details, account: { memberSince: '2026-12-01', emailConfirmed: true, logins: ['email', 'google'] } }),
    'PUT /api/users/me/profile': ok({ user: { ...me, name: 'Asha Verma', image: null }, details: { ...details, college: 'DDU', graduationYear: 2027 } }),
    'PUT /api/users/me/preferences': ok({ role: 'Web Developer', hours: 8 }),
  });
  await screen.findByRole('heading', DASH);
  click('Account');
  fireEvent.click(await screen.findByRole('button', { name: /^Your profile/ }));
  await screen.findByRole('heading', { level: 1, name: 'asha' });
  expect(window.location.pathname).toBe('/profile');
  await screen.findByText('Nadiad');
  screen.getByRole('link', { name: 'github.com/asha' });
  screen.getByText('Email and password, Google');
  screen.getByText('1 December 2026');
  expect(screen.getAllByText('Not added').length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: 'Change in Settings' })).toBeNull();

  click('Edit profile');
  type('Your name', 'Asha Verma');
  click('Remove photo');
  type('College or university', 'DDU');
  type('Graduating in', '27');
  click('Save profile');
  expect((await screen.findByRole('alert')).textContent).toBe('Enter the year you graduate, like 2027.');
  type('Graduating in', '2027');
  type('Target job', ' Web Developer ');
  type('Study time (hours a week)', '0');
  click('Save profile');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Enter study time from 1 to 60 hours a week.'));
  type('Study time (hours a week)', '8');
  click('Save profile');
  await screen.findByText('Profile saved.');
  expect(sent('PUT /api/users/me/profile')).toEqual({
    name: 'Asha Verma', image: null,
    details: { phone: '', city: 'Nadiad', about: '', college: 'DDU', course: 'BCA', semester: '', graduationYear: 2027, linkedin: '', github: 'https://github.com/asha', portfolio: '' },
  });
  screen.getByText('DDU');
  expect(sent('PUT /api/users/me/preferences')).toEqual({ role: 'Web Developer', hours: 8 });
  screen.getByText('Aiming for Web Developer');
  screen.getByText('8 hours a week');
  expect(document.querySelector('.avatar-btn img')).toBeNull();

  // Settings no longer edits the profile.
  click('Account');
  click('Settings & privacy');
  await screen.findByRole('heading', { level: 1, name: 'Settings' });
  expect(screen.queryByLabelText('Your name')).toBeNull();
  expect(screen.queryByLabelText('Target role')).toBeNull();
  click('Dashboard');
  await screen.findByText(/^Good \w+, Asha Verma/);
});

test('knows the week of a roadmap and writes a weekly calendar reminder', () => {
  const items = [1, 1, 2, 3].map((week, i) => ({ id: i, week, hours: 2, done: i === 0 }));
  const roadmap = { id: 9, title: 'Web Intern', hours: 6, created: '2026-12-01', target: '2027-01-31', items };
  expect(roadmapModel.thisWeek(roadmap, new Date('2026-12-03T12:00'))).toEqual({ week: 1, weeks: 3, due: 1, dueHours: 2 });
  expect(roadmapModel.thisWeek(roadmap, new Date('2026-12-09T12:00'))).toMatchObject({ week: 2, due: 2 });
  expect(roadmapModel.thisWeek(roadmap, new Date('2027-03-01T12:00'))).toMatchObject({ week: 3, due: 3 });
  expect(roadmapModel.thisWeek({ ...roadmap, created: undefined })).toBeNull();

  // Thursday 10 December 2026: the first Saturday is the 12th.
  const ics = roadmapModel.calendarFile({ ...roadmap, title: 'Web, Intern; A' }, 6, '18:30', new Date('2026-12-10T09:00'));
  expect(ics).toContain('DTSTART:20261212T183000\r\nDTEND:20261212T213000');
  expect(ics).toContain('RRULE:FREQ=WEEKLY;UNTIL=20270131T235959');
  expect(ics).toContain('SUMMARY:Study time: Web\\, Intern\\; A');
  expect(ics).toContain('TRIGGER:-PT15M');
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
});

test('searches for jobs from the footer, and opens Jobs with the results', async () => {
  const found = { url: 'https://himalayas.app/jobs/2', title: 'Junior Data Analyst', company: 'Example Labs', level: 'Entry-level', type: 'Full Time', date: '2026-12-01', description: 'We need SQL. '.repeat(6) };
  renderApp({
    ...loggedIn,
    'GET /api/openings?q=Data+analyst': ok({ jobs: [], has_resume: false }),
    'GET /api/job-search?q=Data+analyst&beginner=true': ok([found]),
  });
  await screen.findByRole('heading', DASH);
  click('Data analyst');
  await screen.findByRole('heading', { level: 1, name: 'Jobs' });
  await screen.findByText('Junior Data Analyst');
  expect(screen.getByLabelText('Search jobs').value).toBe('Data analyst');
  type('Location', 'Remote');
  expect(screen.getByRole('link', { name: 'Search on LinkedIn' }).href).toBe('https://www.linkedin.com/jobs/search/?keywords=Data+analyst&location=India&f_WT=2');
  expect(screen.getByRole('link', { name: 'Search on Naukri' }).href).toBe('https://www.naukri.com/work-from-home-data-analyst-jobs');
});

test('shows the Terms and Privacy Policy to visitors, from the home page and the sign-up form', async () => {
  renderApp(loggedOut);
  await screen.findByRole('heading', HOME);
  fireEvent.click(screen.getAllByRole('button', { name: 'Terms and Conditions' })[0]);
  await screen.findByRole('heading', { level: 1, name: 'Terms and Conditions' });
  expect(window.location.pathname).toBe('/terms');
  screen.getByRole('heading', { name: /Scores and AI are guidance only/ });
  click('Privacy Policy');
  await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' });
  expect(window.location.pathname).toBe('/privacy');
  screen.getByRole('heading', { name: /How AI is used/ });
  click('← Back');
  await screen.findByRole('heading', HOME);
  expect(window.location.pathname).toBe('/');

  click('Sign up');
  await screen.findByRole('heading', { name: 'Create account' });
  screen.getByText(/By signing up, or continuing with Google, you agree to the/);
  click('Privacy Policy');
  await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' });
  click('← Back');
  await screen.findByRole('heading', { name: 'Create account' });
  expect(window.location.pathname).toBe('/signup');
});

test('a visitor can open the Terms and the Privacy Policy from their addresses without logging in', async () => {
  window.history.replaceState(null, '', '/privacy');
  renderApp(loggedOut);
  await screen.findByRole('heading', { level: 1, name: 'Privacy Policy' });
  expect(screen.queryByRole('heading', { name: 'Welcome back' })).toBeNull();
  click('← Back');
  await screen.findByRole('heading', HOME);
  expect(window.location.pathname).toBe('/');
});

test('opens the Terms from the footer once logged in', async () => {
  renderApp(loggedIn);
  await screen.findByRole('heading', DASH);
  click('Terms and Conditions');
  await screen.findByRole('heading', { level: 1, name: 'Terms and Conditions' });
  expect(window.location.pathname).toBe('/terms');
});

test('every page has its own address, and Back and Forward work', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]), 'GET /api/roadmaps': ok([]), 'GET /api/interviews': ok([]) });
  await screen.findByRole('heading', DASH);
  const pages = { Dashboard: '/dashboard', Resumes: '/resumes', Jobs: '/openings', Roadmap: '/roadmap', Interview: '/interview', Results: '/results' };
  for (const [button, path] of Object.entries(pages)) {
    click(button);
    expect(window.location.pathname).toBe(path);
  }
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  act(() => window.history.back());
  await screen.findByRole('heading', { level: 1, name: 'Mock interview' });
  act(() => window.history.forward());
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  click('SkillSetu dashboard');
  expect(window.location.pathname).toBe('/dashboard');
});

test('opens the page in the address', async () => {
  window.history.replaceState(null, '', '/results');
  renderApp({ ...loggedIn, 'GET /api/interviews': ok([]) });
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  cleanup();
  window.history.replaceState(null, '', '/settings/');
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]) });
  await screen.findByRole('heading', { level: 1, name: 'Settings' });
  expect(window.location.pathname).toBe('/settings');
});

test('the bell shows unread notifications, marks them read and opens their page', async () => {
  const now = new Date().toISOString();
  const notes = {
    items: [
      { id: 2, kind: 'result', title: 'Your test result is ready', body: 'You scored 70% on the Web Intern test.', link: 'results', read: false, date: now },
      { id: 1, kind: 'study', title: "You haven't studied this week", body: 'You have 2 open tasks.', link: 'roadmap', read: true, date: '2026-01-01T00:00:00Z' },
    ],
    unread: 1,
    byEmail: false,
  };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/notifications': ok(notes),
    'POST /api/notifications/read': ok({ unread: 0 }),
    'GET /api/interviews': ok([]),
  });
  const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
  expect(bell.textContent).toBe('1');
  fireEvent.click(bell);
  const menu = await screen.findByRole('region', { name: 'Your notifications' });
  expect(menu.textContent).toContain('You scored 70% on the Web Intern test.');
  expect(menu.textContent).toContain('Just now');
  expect(menu.textContent).toContain("You haven't studied this week");

  fireEvent.click(screen.getByRole('button', { name: /Your test result is ready/ }));
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  expect(window.location.pathname).toBe('/results');
  expect(sent('POST /api/notifications/read')).toEqual({ ids: [2] });
  expect(screen.queryByRole('region', { name: 'Your notifications' })).toBeNull();
  await screen.findByRole('button', { name: 'Notifications' });
});

test('the bell can mark everything read, and is empty when there is nothing new', async () => {
  const sent = renderApp({
    ...loggedIn,
    'GET /api/notifications': ok({ items: [{ id: 5, kind: 'jobs', title: 'New jobs for you', body: '3 new jobs.', link: 'match', read: false, date: new Date().toISOString() }], unread: 1, byEmail: false }),
    'POST /api/notifications/read': ok({ unread: 0 }),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
  await screen.findByText('3 new jobs.');
  click('Mark all as read');
  expect(sent('POST /api/notifications/read')).toEqual({});
  await screen.findByRole('button', { name: 'Notifications' });
  expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('region', { name: 'Your notifications' })).toBeNull();

  cleanup();
  renderApp(loggedIn);
  fireEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
  await screen.findByText(/You're all caught up/);
});

test('notification emails are turned on in Settings', async () => {
  window.history.replaceState(null, '', '/settings');
  const sent = renderApp({ ...loggedIn, 'PUT /api/notifications/settings': ok({ byEmail: true }) });
  const box = await screen.findByRole('checkbox', { name: 'Also send them by email to asha@example.com' });
  await waitFor(() => expect(box.disabled).toBe(false));
  expect(box.checked).toBe(false);
  fireEvent.click(box);
  await waitFor(() => expect(box.checked).toBe(true));
  expect(sent('PUT /api/notifications/settings')).toEqual({ byEmail: true });
});

test('weekly job alerts are on until they are turned off in Settings', async () => {
  window.history.replaceState(null, '', '/settings');
  const sent = renderApp({ ...loggedIn, 'PUT /api/notifications/settings': ok({ byEmail: false, jobAlerts: false }) });
  const box = await screen.findByRole('checkbox', { name: 'Weekly job alerts by email' });
  await waitFor(() => expect(box.checked).toBe(true));
  screen.getByText(/Interview reminders always come by email/);
  fireEvent.click(box);
  await waitFor(() => expect(box.checked).toBe(false));
  expect(sent('PUT /api/notifications/settings')).toEqual({ jobAlerts: false });
  await screen.findByText('Weekly job alerts are off.');
});

test('Download your data opens a page with everything, to save as a PDF', async () => {
  window.history.replaceState(null, '', '/settings');
  const sections = [
    { title: 'Account and profile', items: [{ title: 'Account', rows: [['Name', 'Asha'], ['Logs in with', ['Google']]] }] },
    { title: 'Login history', items: [{ rows: [], table: { columns: ['What', 'Time'], rows: [[{ activity: 'wrong_password' }, { date: '2026-12-16T10:12:00Z' }]] } }] },
  ];
  renderApp({ ...loggedIn, 'GET /api/users/me/export': ok({ date: '2026-12-16T10:12:00Z', sections }) });
  fireEvent.click(await screen.findByRole('button', { name: 'Download your data' }));
  await screen.findByRole('heading', { level: 1, name: 'Your data' });
  expect(window.location.pathname).toBe('/my-data');
  await screen.findByRole('cell', { name: 'Wrong password' });
  screen.getByText('Google');
  const print = vi.fn(() => expect(document.title).toBe('SkillSetu - My data, 2026-12-16'));
  vi.stubGlobal('print', print);
  click('Save as PDF');
  expect(print).toHaveBeenCalledOnce();
});

test('Settings shows the login activity and logs out another device', async () => {
  window.history.replaceState(null, '', '/settings');
  const date = '2026-12-16T10:12:00Z';
  const here = { id: 2, device: 'Chrome on Windows', ip: '203.0.113.7', date, current: true };
  const phone = { id: 1, device: 'Safari on iPhone', ip: '198.51.100.4', date, current: false };
  const history = Array.from({ length: 8 }, (_, i) => ({ id: i, kind: i ? 'login_password' : 'wrong_password', device: 'Edge on Windows', ip: null, date }));
  const replies = { ...loggedIn, 'GET /api/activity': ok({ devices: [here, phone], history }), 'DELETE /api/activity/devices/1': fail(503, 'Database down.') };
  renderApp(replies);
  await screen.findByText('This device');
  screen.getByText('Wrong password');
  expect(screen.getAllByText('Edge on Windows')).toHaveLength(6);
  click('Show 2 more');
  expect(screen.getAllByText('Edge on Windows')).toHaveLength(8);

  click(/^Log out device: Safari on iPhone/);
  expect((await screen.findByRole('alert')).textContent).toBe('Database down.');
  screen.getByText('Safari on iPhone');
  replies['DELETE /api/activity/devices/1'] = ok({ devices: [here], history });
  click(/^Log out device: Safari on iPhone/);
  await waitFor(() => expect(screen.queryByText('Safari on iPhone')).toBeNull());
  expect(screen.queryByRole('button', { name: 'Log out all other devices' })).toBeNull();
});

test('Settings says so when the email setting cannot load', async () => {
  window.history.replaceState(null, '', '/settings');
  renderApp({ ...loggedIn, 'GET /api/notifications': fail(404, 'Not found.') });
  expect((await screen.findByRole('alert')).textContent).toMatch('Could not load this setting.');
  expect(screen.getByRole('checkbox', { name: /Also send them by email/ }).disabled).toBe(true);
});

test('a Google photo is loaded without a referrer, and a broken one shows the first letter', async () => {
  const me = { ...user, name: 'asha', image: 'https://lh3.googleusercontent.com/a/photo=s96-c' };
  renderApp({ ...loggedIn, 'GET /api/auth/me': ok({ user: me }) });
  const button = await screen.findByRole('button', { name: 'Account' });
  const photo = button.querySelector('img');
  expect(photo.getAttribute('referrerpolicy')).toBe('no-referrer');
  fireEvent.error(photo);
  expect(button.querySelector('img')).toBeNull();
  expect(button.textContent).toBe('A');
});

const sqlRoadmap = { id: 9, title: 'Data Analyst', note: '', hours: 6, created: '2026-12-01', target: '2027-02-01', items: [{ id: 4, week: 1, topic: 'SQL joins', hours: 2, task: 'Practise joins', resource: null, done: false }] };
const sqlGame = {
  topic: 'SQL joins',
  pairs: [['JOIN', 'Combines rows from two tables.'], ['INNER JOIN', 'Keeps only rows that match in both tables.']].map(([term, meaning]) => ({ term, meaning })),
  questions: [
    { question: 'Which join keeps every row of the left table?', options: ['LEFT JOIN', 'INNER JOIN', 'CROSS JOIN', 'SELF JOIN'], answer: 0, explanation: 'A LEFT JOIN keeps all left rows.' },
    { question: 'What does ON do in a join?', options: ['Sorts rows', 'Says how rows match', 'Deletes rows', 'Names a table'], answer: 1, explanation: 'ON gives the matching rule.' },
  ],
};

test('each roadmap task links to something to read, video lectures and a game', async () => {
  window.history.replaceState(null, '', '/roadmap');
  const checked = { ...sqlRoadmap.items[0], id: 5, topic: 'Python', resource: 'https://docs.python.org/3/tutorial/' };
  renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([{ ...sqlRoadmap, items: [...sqlRoadmap.items, checked] }]) });
  // A topic without a checked link gets a search for beginner tutorials; one with a link gets that link.
  const search = await screen.findByRole('link', { name: 'Reading: SQL joins tutorials (opens a web search)' });
  expect(search.getAttribute('href')).toBe('https://www.google.com/search?q=SQL+joins+tutorial+for+beginners');
  expect(screen.getByRole('link', { name: 'Learning resource on Python' }).getAttribute('href')).toBe('https://docs.python.org/3/tutorial/');
  expect(screen.queryByRole('link', { name: /Reading: Python/ })).toBeNull();
  screen.getByRole('button', { name: 'Play to learn: Python' });
});

test('video lectures open as cards with thumbnails, loaded once', async () => {
  window.history.replaceState(null, '', '/roadmap');
  const video = { id: 'abcdefghijk', title: 'SQL joins full course', channel: 'Learn Hub', duration: '1:02:03', thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg', url: 'https://www.youtube.com/watch?v=abcdefghijk' };
  const search = 'https://www.youtube.com/results?search_query=SQL+joins+full+course+for+beginners';
  renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([sqlRoadmap]), 'GET /api/roadmaps/9/items/4/videos': ok({ videos: [video], search }) });
  const button = await screen.findByRole('button', { name: 'Video lectures on SQL joins' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  // Opening the videos does not tick the task.
  expect(screen.getByRole('checkbox').checked).toBe(false);
  const card = await screen.findByRole('link', { name: 'SQL joins full course, by Learn Hub, 1:02:03 long (opens YouTube)' });
  expect(card.getAttribute('href')).toBe(video.url);
  expect(card.querySelector('img').getAttribute('src')).toBe(video.thumbnail);
  expect(card.textContent).toContain('1:02:03');
  expect(screen.getByRole('link', { name: /More SQL joins courses on YouTube/ }).getAttribute('href')).toBe(search);

  // Closing and opening again does not ask the server again.
  fireEvent.click(button);
  expect(screen.queryByRole('region', { name: 'Video lectures on SQL joins' })).toBeNull();
  fireEvent.click(button);
  await screen.findByRole('link', { name: /SQL joins full course/ });
  expect(fetch.mock.calls.filter(([url]) => url.endsWith('/videos'))).toHaveLength(1);
});

test('without YouTube videos, video lectures offer a search instead', async () => {
  window.history.replaceState(null, '', '/roadmap');
  renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([sqlRoadmap]), 'GET /api/roadmaps/9/items/4/videos': fail(503, 'Busy.') });
  fireEvent.click(await screen.findByRole('button', { name: 'Video lectures on SQL joins' }));
  const link = await screen.findByRole('link', { name: /Search YouTube for SQL joins courses/ });
  expect(link.getAttribute('href')).toBe('https://www.youtube.com/results?search_query=SQL+joins+full+course+for+beginners');
});

test('Skill Quest teaches a topic in two rounds and keeps the best score', async () => {
  localStorage.clear();
  window.history.replaceState(null, '', '/roadmap');
  renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([sqlRoadmap]), 'POST /api/roadmaps/9/items/4/game': ok(sqlGame) });
  fireEvent.click(await screen.findByRole('button', { name: 'Play to learn: SQL joins' }));
  const panel = await screen.findByRole('dialog', { name: 'Skill Quest: SQL joins' });
  // Choosing the button did not tick the task.
  expect(screen.getByRole('checkbox').checked).toBe(false);

  // Round 1: a wrong pair costs points (never below 0), right pairs score.
  fireEvent.click(await within(panel).findByRole('button', { name: 'JOIN' }));
  fireEvent.click(within(panel).getByRole('button', { name: 'Keeps only rows that match in both tables.' }));
  expect(panel.textContent).toContain('0 points');
  fireEvent.click(within(panel).getByRole('button', { name: 'JOIN' }));
  fireEvent.click(within(panel).getByRole('button', { name: 'Combines rows from two tables.' }));
  fireEvent.click(within(panel).getByRole('button', { name: 'INNER JOIN' }));
  fireEvent.click(within(panel).getByRole('button', { name: 'Keeps only rows that match in both tables.' }));
  expect(panel.textContent).toContain('All 2 terms matched!');
  expect(panel.textContent).toContain('20 points');

  // Round 2: answer both questions right, whichever order they come in. The explanation teaches why.
  fireEvent.click(within(panel).getByRole('button', { name: 'Start quick fire' }));
  for (let i = 0; i < 2; i++) {
    const asked = sqlGame.questions.find(q => panel.textContent.includes(q.question));
    fireEvent.click(within(panel).getByRole('button', { name: new RegExp(asked.options[asked.answer]) }));
    expect(panel.textContent).toContain(asked.explanation);
    fireEvent.click(within(panel).getByRole('button', { name: i === 0 ? 'Next question' : 'See my score' }));
  }
  // 20 + 20 + (20 + 5 for two in a row) = 65 of 65: three stars.
  expect(within(panel).getByLabelText('3 of 3 stars')).toBeTruthy();
  expect(panel.textContent).toContain('65 points');
  expect(panel.textContent).toContain('New best score for SQL joins!');

  // Playing again reshuffles the same game, without asking the AI again.
  fireEvent.click(within(panel).getByRole('button', { name: 'Play again' }));
  expect(panel.textContent).toContain('0 of 2 matched');
  fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Skill Quest costs a life when the time runs out', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    window.history.replaceState(null, '', '/roadmap');
    renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([sqlRoadmap]), 'POST /api/roadmaps/9/items/4/game': ok({ ...sqlGame, pairs: sqlGame.pairs.slice(0, 1) }) });
    fireEvent.click(await screen.findByRole('button', { name: 'Play to learn: SQL joins' }));
    const panel = await screen.findByRole('dialog', { name: 'Skill Quest: SQL joins' });
    fireEvent.click(await within(panel).findByRole('button', { name: 'JOIN' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Combines rows from two tables.' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Start quick fire' }));
    expect(within(panel).getByLabelText('3 of 3 lives left')).toBeTruthy();
    for (let i = 0; i < 21; i++) await act(async () => { vi.advanceTimersByTime(1000); });
    expect(panel.textContent).toContain('Time is up.');
    expect(within(panel).getByLabelText('2 of 3 lives left')).toBeTruthy();
  } finally {
    vi.useRealTimers();
  }
});

test('Skill Quest says so when the game cannot be made', async () => {
  window.history.replaceState(null, '', '/roadmap');
  renderApp({ ...loggedIn, 'GET /api/roadmaps': ok([sqlRoadmap]), 'POST /api/roadmaps/9/items/4/game': fail(503, 'The AI is busy or not available. Please try again in a minute.') });
  fireEvent.click(await screen.findByRole('button', { name: 'Play to learn: SQL joins' }));
  expect((await within(await screen.findByRole('dialog')).findByRole('alert')).textContent).toMatch('The AI is busy');
});

test('a visitor who opens a page logs in first, then sees that page', async () => {
  window.history.replaceState(null, '', '/results');
  renderApp({ ...loggedOut, 'POST /api/auth/login': ok({ user }), 'GET /api/interviews': ok([]) });
  await screen.findByRole('heading', { level: 2, name: 'Log in' });
  expect(window.location.pathname).toBe('/results');
  type('Email', user.email);
  type('Password', 'secret123');
  click('Log in');
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  expect(window.location.pathname).toBe('/results');
});

test('opens the login and signup forms from their addresses, and sends unknown addresses home', async () => {
  window.history.replaceState(null, '', '/signup');
  renderApp(loggedOut);
  await screen.findByRole('heading', { level: 2, name: 'Create account' });
  click('SkillSetu home');
  await screen.findByRole('heading', HOME);
  expect(window.location.pathname).toBe('/');
  click('Log in');
  expect(window.location.pathname).toBe('/login');
  cleanup();
  window.history.replaceState(null, '', '/no-such-page');
  renderApp(loggedIn);
  await screen.findByRole('heading', DASH);
  expect(window.location.pathname).toBe('/dashboard');
});

test('the profile panel shows the profile and the numbers, and opens pages', async () => {
  const me = { ...user, name: 'Asha Patel', twoFactor: true, preferences: { role: 'Data Analyst', hours: 6 } };
  const dashboard = {
    ...emptyDashboard, resumes: 2,
    history: [{ id: 9, title: 'Web Intern', score: 60, date: '2026-12-09' }, { id: 3, title: 'Old job', score: 72, date: '2026-12-01' }],
    progress: { percent: 25, next: 'Learn SQL joins' },
    interviews: [{ id: 1, title: 'Web Intern', percent: 80, date: '2026-12-09' }],
  };
  const profile = { user: me, details: { city: 'Nadiad' }, account: { memberSince: '2026-12-01', emailConfirmed: true, logins: ['email'] } };
  renderApp({ ...loggedIn, 'GET /api/auth/me': ok({ user: me }), 'GET /api/dashboard': ok(dashboard), 'GET /api/matches/9/gaps': ok({}), 'GET /api/resumes': ok([]), 'GET /api/users/me/profile': ok(profile) });
  await screen.findByRole('heading', DASH);
  expect(screen.queryByRole('dialog', { name: 'Your profile' })).toBeNull();

  click('Account');
  const panel = await screen.findByRole('dialog', { name: 'Your profile' });
  screen.getByRole('heading', { level: 2, name: 'Asha Patel' });
  screen.getByText('Data Analyst');
  screen.getByText('Two-step verification on');
  await screen.findByRole('button', { name: /72%\s*best match/ });
  screen.getByRole('button', { name: /80%\s*best test/ });
  screen.getByRole('button', { name: /25%\s*roadmap done/ });
  screen.getByRole('button', { name: /My resumes\s*2 resumes/ });
  // The city is 1 of the 10 details, and there is no photo.
  screen.getByRole('button', { name: /Your profile\s*9% complete/ });
  expect(within(panel).queryByText('Your next step')).toBeNull();
  expect(panel.contains(document.activeElement)).toBe(true);

  fireEvent.keyDown(document, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Your profile' })).toBeNull());

  click('Account');
  fireEvent.click(await screen.findByRole('button', { name: /My resumes/ }));
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  expect(window.location.pathname).toBe('/resumes');
  expect(screen.queryByRole('dialog', { name: 'Your profile' })).toBeNull();
});

test('practises the weak skills again from a past test on the Results page', async () => {
  const item = (skill, chosen) => ({ skill, question: `${skill} question?`, options: ['One', 'Two', 'Three', 'Four'], chosen, correct: 1, isCorrect: chosen === 1, explanation: 'Because.' });
  const report = { id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 2, percent: 50, items: [item('SQL', 0), item('Git', 1)], strengths: ['Git'], weak: ['SQL'] };
  const practice = { id: 5, title: 'Junior Developer', status: 'in_progress', questions: [{ id: 9, skill: 'SQL', text: 'Practice question?', options: ['A1', 'B1', 'C1', 'D1'], chosen: null }] };
  const replies = {
    ...loggedIn,
    'GET /api/interviews': ok([{ id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 2, percent: 50 }]),
    'GET /api/interviews/4/report': ok(report),
    'POST /api/interviews/4/retry': ok(practice),
    'GET /api/interviews/5': ok(practice),
  };
  renderApp(replies);
  await screen.findByRole('heading', DASH);
  click('Results');
  fireEvent.click(await screen.findByRole('button', { name: 'View' }));
  await screen.findByRole('heading', { level: 1, name: 'Test result' });
  screen.getByText('A new 10-question test on SQL only.');

  click('Practise these again');
  await screen.findByText('Practice question?');
  expect(window.location.pathname).toBe('/interview');
  expect(JSON.parse(sessionStorage.getItem('iv'))).toEqual({ id: 5 });
  sessionStorage.clear();
});

test('hides "Practise these again" on a past test with no weak skills', async () => {
  const report = { id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 1, percent: 100, items: [{ skill: 'Git', question: 'Q?', options: ['A', 'B', 'C', 'D'], chosen: 1, correct: 1, isCorrect: true, explanation: '' }], strengths: ['Git'], weak: [] };
  renderApp({
    ...loggedIn,
    'GET /api/interviews': ok([{ id: 4, title: 'Junior Developer', date: '2026-12-08', correct: 1, total: 1, percent: 100 }]),
    'GET /api/interviews/4/report': ok(report),
  });
  await screen.findByRole('heading', DASH);
  click('Results');
  fireEvent.click(await screen.findByRole('button', { name: 'View' }));
  await screen.findByRole('heading', { level: 1, name: 'Test result' });
  expect(screen.queryByRole('button', { name: 'Practise these again' })).toBeNull();
});

test('a page that crashes shows "Something went wrong" and the menu keeps working', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  // Broken data from the server makes the Dashboard crash.
  renderApp({ ...loggedIn, 'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history: null }) });
  await screen.findByRole('heading', DASH);
  click('Dashboard');
  await screen.findByRole('heading', { name: 'Something went wrong' });
  screen.getByText(/This page stopped working. Your saved work is safe./);
  screen.getByRole('button', { name: 'Try again' });
  screen.getByRole('button', { name: 'Account' });
  click('Go to Resumes');
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  expect(screen.queryByRole('heading', { name: 'Something went wrong' })).toBeNull();
  quiet.mockRestore();
});

test('the whole app shows a message instead of a blank screen when something outside the pages crashes', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  let broken = true;
  const Part = () => { if (broken) throw new Error('Broken on purpose'); return <p>Working again</p>; };
  render(
    <ErrorBoundary fallback={({ error, reset }) => <CrashMessage error={error} text="It stopped."><button onClick={reset}>Try again</button></CrashMessage>}>
      <Part />
    </ErrorBoundary>,
  );
  screen.getByRole('heading', { name: 'Something went wrong' });
  screen.getByText('Broken on purpose');
  broken = false;
  click('Try again');
  screen.getByText('Working again');
  quiet.mockRestore();
});

test('keyboard users can skip the menu, and start at the heading of each page they open', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]) });
  await screen.findByRole('heading', DASH);
  click('Resumes');
  const heading = await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  await waitFor(() => expect(document.activeElement).toBe(heading));
  screen.getByRole('button', { name: 'Account' }).focus();
  fireEvent.click(screen.getByRole('link', { name: 'Skip to main content' }));
  expect(document.activeElement).toBe(heading);
});

test('quick jump tells screen readers which option is chosen', async () => {
  renderApp(loggedIn);
  await screen.findByRole('heading', DASH);
  // Pressed again until the page is ready for it.
  const box = await waitFor(() => {
    if (!screen.queryByRole('combobox', { name: 'Search pages' })) fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    return screen.getByRole('combobox', { name: 'Search pages' });
  });
  const options = within(document.getElementById('kbar-list')).getAllByRole('option');
  expect(box.getAttribute('aria-activedescendant')).toBe(options[0].id);
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(box.getAttribute('aria-activedescendant')).toBe(options[1].id);
  expect(options[1].getAttribute('aria-selected')).toBe('true');
});

// ---- Resume improver ----
const cv = {
  id: 9, filename: 'asha-cv.pdf', confirmed: true,
  parsed: {
    education: ['BCA, 2027'],
    experience: ['Worked on website for college fest'],
    projects: ['Built a React quiz app used by 200 students in 3 colleges'],
    skills: [{ name: 'React', category: 'frameworks', evidence: 'Quiz app' }, { name: 'HTML', category: 'languages', evidence: null }],
  },
};
const jobMatch = {
  match_id: 3, resume_id: 9, job_id: 4, title: 'Web Developer', date: '2026-12-10', score: 50, gaps: [], strong: ['React'],
  details: [
    { skill: 'React', importance: 'required', value: 1 },
    { skill: 'SQL', importance: 'required', value: 0 },
    { skill: 'Git', importance: 'preferred', value: 0 },
  ],
};
const withMatch = {
  ...loggedIn,
  'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history: [{ id: 3, title: 'Web Developer', score: 50, date: '2026-12-10' }] }),
  'GET /api/matches/3/gaps': ok(jobMatch),
  'GET /api/resumes': ok([cv]),
};

test('the resume improver checks the resume like an ATS does', async () => {
  window.history.replaceState(null, '', '/improve');
  renderApp(withMatch);
  await screen.findByRole('heading', { level: 1, name: 'Resume improver' });
  await screen.findByText('Web Developer', { selector: 'b' });
  screen.getByRole('tab', { name: 'ATS check', selected: true });
  // Sections 20/20, keywords 2 of 5 weight = 16/40, lines: one weak with 3 problems (0), one strong (1) = 20/40.
  expect(screen.getByRole('progressbar', { name: 'ATS score' }).getAttribute('aria-valuenow')).toBe('56');
  screen.getByText('SQL (required), Git');
  screen.getByText('“Worked on website for college fest”');
  screen.getByText('Starts with a weak phrase. Start with an action verb, like Built, Designed or Led.');
  screen.getByText('No number. Add a result, like how many users or how much time it saved.');
  expect(screen.queryByText('“Built a React quiz app used by 200 students in 3 colleges”')).toBeNull();
});

test('better wording: the user fills in the [brackets], then saves the line to the resume', async () => {
  window.history.replaceState(null, '', '/improve');
  const sent = renderApp({
    ...withMatch,
    'POST /api/matches/3/rewrite': ok({ suggestions: [{ section: 'experience', index: 0, original: 'Worked on website for college fest', better: 'Built the college fest website for [number of] visitors', why: 'Starts with an action verb.' }] }),
    'PUT /api/resumes/9': ok({ ...cv, parsed: { ...cv.parsed, experience: ['Built the college fest website for 800 visitors'] } }),
  });
  await screen.findByText('“Worked on website for college fest”');
  click('Get better wording');
  const box = await screen.findByLabelText('After (you can edit it)');
  screen.getByRole('tab', { name: 'Better wording', selected: true });
  screen.getByText('Fill in the parts in [brackets] with your real details, or remove them.');
  click('Save to my resume');
  await screen.findByText('Replace the parts in [brackets] with your real details, or remove them.');
  fireEvent.change(box, { target: { value: 'Built the college fest website for 800 visitors' } });
  click('Save to my resume');
  await screen.findByText('Saved to your resume.');
  expect(sent('PUT /api/resumes/9')).toEqual({
    confirmed: true,
    parsed: { ...cv.parsed, experience: ['Built the college fest website for 800 visitors'] },
  });
});

test('a tailored resume puts the job skills first and can be copied', async () => {
  window.history.replaceState(null, '', '/improve');
  const writeText = vi.fn(async () => {});
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  renderApp({
    ...withMatch,
    'POST /api/matches/3/tailor': ok({
      summary: 'Web developer who built a React quiz app for [number of] colleges.',
      skills: [{ name: 'React', forJob: true }, { name: 'HTML', forJob: false }],
      experience: ['Built the college fest website'], projects: ['Built a React quiz app'], education: ['BCA, 2027'],
    }),
  });
  fireEvent.click(await screen.findByRole('tab', { name: 'Tailored resume' }));
  click('Write a tailored version');
  await screen.findByRole('heading', { level: 2, name: 'asha' });
  expect(screen.getByText('React', { selector: '.imp-skills span' }).className).toBe('for-job');
  expect(screen.getByText('HTML', { selector: '.imp-skills span' }).className).toBe('');
  expect(screen.getByText('[number of]').tagName).toBe('MARK');
  click('Copy as text');
  await screen.findByRole('button', { name: 'Copied' });
  expect(writeText).toHaveBeenCalledWith('asha\n\nWeb developer who built a React quiz app for [number of] colleges.\n\nSKILLS\nReact, HTML\n\nEXPERIENCE\n- Built the college fest website\n\nPROJECTS\n- Built a React quiz app\n\nEDUCATION\n- BCA, 2027');
});

test('the cover letter is signed with the name in the browser, and can be edited', async () => {
  window.history.replaceState(null, '', '/improve');
  renderApp({
    ...withMatch,
    'POST /api/matches/3/cover-letter': ok({ letter: 'Dear Hiring Manager,\n\nI would like to apply.\n\nYours sincerely,\n[Your name]' }),
  });
  fireEvent.click(await screen.findByRole('tab', { name: 'Cover letter' }));
  click('Write a cover letter');
  const box = await screen.findByLabelText('Your cover letter (you can edit it)');
  expect(box.value).toBe('Dear Hiring Manager,\n\nI would like to apply.\n\nYours sincerely,\nasha');
  fireEvent.change(box, { target: { value: 'Dear Hiring Manager,\n\nHello.' } });
  expect(box.value).toBe('Dear Hiring Manager,\n\nHello.');
});

test('a cover letter can be written for another matched job', async () => {
  window.history.replaceState(null, '', '/resumes');
  const history = [{ id: 3, title: 'Web Developer', score: 50, date: '2026-12-10' }, { id: 2, title: 'Data Analyst', score: 40, date: '2026-12-09' }];
  renderApp({
    ...withMatch,
    'GET /api/dashboard': ok({ ...emptyDashboard, resumes: 1, history }),
    'GET /api/matches/2/gaps': ok({ ...jobMatch, match_id: 2, title: 'Data Analyst' }),
    'POST /api/matches/3/cover-letter': ok({ letter: 'For the web job' }),
    'POST /api/matches/2/cover-letter': ok({ letter: 'For the data job' }),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Cover letter' }));
  await screen.findByRole('tab', { name: 'Cover letter', selected: true });
  expect(window.location.pathname).toBe('/cover-letter');
  click('Write a cover letter');
  expect((await screen.findByLabelText(/^Your cover letter/)).value).toBe('For the web job');

  // Changing the job asks first, because the letter is cleared.
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  type('Job', '2');
  expect(screen.getByLabelText(/^Your cover letter/).value).toBe('For the web job');
  confirm.mockReturnValue(true);
  type('Job', '2');
  await screen.findByText('Data Analyst', { selector: 'b' });
  expect(screen.queryByLabelText(/^Your cover letter/)).toBeNull();
  click('Write a cover letter');
  expect((await screen.findByLabelText(/^Your cover letter/)).value).toBe('For the data job');
});

test('the resume improver asks for a job match first', async () => {
  window.history.replaceState(null, '', '/improve');
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([cv]) });
  await screen.findByRole('heading', { name: 'Choose a job first' });
  click('Match my resume with a job');
  expect(window.location.pathname).toBe('/openings');
});

test.each(['/improve', '/builder'])('%s has a way back to the resumes', async path => {
  window.history.replaceState(null, '', path);
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([cv]), 'GET /api/resume-drafts': ok([]) });
  fireEvent.click(await screen.findByRole('button', { name: '← Resumes' }));
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  expect(window.location.pathname).toBe('/resumes');
});

// ---- Resume builder ----
const emptyResume = { name: '', headline: '', email: '', phone: '', city: '', linkedin: '', github: '', portfolio: '', summary: '', education: [], experience: [], projects: [], skills: [], certificates: [], languages: '', achievements: '' };
const draftOf = (content, rest) => ({ id: 5, name: 'My resume', template: 'modern', accent: 'blue', content: { ...emptyResume, ...content }, updated_at: '2026-12-14T10:00:00Z', ...rest });
const step = name => fireEvent.click(within(screen.getByRole('navigation', { name: 'Steps' })).getByRole('button', { name: new RegExp(`^${name}`) }));
const openBuilder = (content, replies) => {
  window.history.replaceState(null, '', '/builder/5');
  return renderApp({ ...loggedIn, 'GET /api/resume-drafts/5': ok(draftOf(content)), 'PUT /api/resume-drafts/5': ok(draftOf(content)), ...replies });
};

test('starts a resume from the profile and opens it', async () => {
  window.history.replaceState(null, '', '/builder');
  const sent = renderApp({
    ...loggedIn,
    'GET /api/resume-drafts': ok([]),
    'POST /api/resume-drafts': ok(draftOf({ name: 'Asha Verma' })),
    'GET /api/resume-drafts/5': ok(draftOf({ name: 'Asha Verma' })),
  });
  const start = await screen.findByRole('button', { name: /Start from my profile/ });
  await waitFor(() => expect(start.disabled).toBe(false));
  fireEvent.click(start);
  await waitFor(() => expect(screen.getByLabelText('Full name').value).toBe('Asha Verma'));
  expect(sent('POST /api/resume-drafts')).toEqual({ from: 'profile' });
  expect(window.location.pathname).toBe('/builder/5');
});

test('the resume shows what is typed, and saves by itself', async () => {
  const sent = openBuilder({});
  await screen.findByLabelText('Full name');
  type('Full name', 'Asha Verma');
  step('Projects');
  click('Add a project');
  type('Project name', 'Quiz app');
  type('What you made', '- Built a quiz for 200 students\nTested it');
  step('Skills');
  const box = screen.getByLabelText('Add a skill');
  fireEvent.change(box, { target: { value: 'SQL, React, sql' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  click('Template: Modern');
  click('Classic');

  const paper = within(screen.getByRole('region', { name: 'Preview' }));
  paper.getByRole('heading', { name: 'Asha Verma' });
  paper.getByText('Built a quiz for 200 students');
  paper.getByText('SQL, React');
  screen.getByText('Saving…');
  await screen.findByText('All changes saved', {}, { timeout: 3000 });
  expect(sent('PUT /api/resume-drafts/5')).toMatchObject({ template: 'classic', content: { name: 'Asha Verma', skills: ['SQL', 'React'], projects: [{ name: 'Quiz app' }] } });
});

test('a change that could not be saved is not lost', async () => {
  let reply = fail(503, 'The database is not available.');
  openBuilder({}, { 'PUT /api/resume-drafts/5': () => reply() });
  await screen.findByLabelText('Full name');
  type('Full name', 'Asha');
  await screen.findByText('The database is not available.', {}, { timeout: 3000 });
  screen.getByText('Not saved');
  reply = ok(draftOf({ name: 'Asha' }));
  click('Save again');
  await screen.findByText('All changes saved');
});

test('the AI suggestion changes the resume only when it is used', async () => {
  const project = { name: 'Quiz app', tools: 'React', link: '', details: 'Worked on a quiz' };
  const sent = openBuilder({ projects: [project] }, { 'POST /api/resume-builder/points': ok({ points: ['Built a quiz'] }) });
  await screen.findByLabelText('Full name');
  step('Projects');
  click('Improve the wording');
  await screen.findByText('Built a quiz');
  expect(sent('POST /api/resume-builder/points')).toEqual({ title: 'Quiz app React', details: 'Worked on a quiz' });
  expect(screen.getByLabelText('What you made').value).toBe('Worked on a quiz');
  click('Use this');
  expect(screen.getByLabelText('What you made').value).toBe('Built a quiz');
});

test('the last step says what to fix, and sends the resume to the Jobs page', async () => {
  const sent = openBuilder({ name: 'Asha', skills: ['SQL'], projects: [{ name: 'Quiz', tools: '', link: '', details: 'Worked on a quiz' }] }, {
    'POST /api/resume-drafts/5/use': ok({ resume_id: 8 }),
    'GET /api/resumes': ok([{ ...resume, confirmed: true, filename: 'My resume' }]),
  });
  await screen.findByLabelText('Full name');
  step('Finish');
  screen.getByText('You have 1. Add tools you have really used.');
  click('Fix Points start with an action');
  screen.getByLabelText('What you made');
  step('Finish');
  click('Match it with a job');
  await waitFor(() => expect(window.location.pathname).toBe('/openings'));
  expect(() => sent('PUT /api/resume-drafts/5')).toThrow();
});

test('a link on the resume can never run script', () => {
  expect(builderModel.href('github.com/asha')).toBe('https://github.com/asha');
  expect(builderModel.href('javascript:alert(1)')).toBe('https://javascript:alert(1)');
});

// ---- Skill badges ----
const profilePage = { user, details: { city: 'Nadiad' }, account: { memberSince: '2026-12-01', emailConfirmed: true, logins: ['email'] } };
const badges = {
  pass_mark: 80,
  badges: [{ skill: 'SQL', percent: 90, interview_id: 4, date: '2026-12-10' }, { skill: 'Excel', percent: 100, interview_id: 2, date: '2026-12-09' }],
  suggestions: [{ skill: 'Docker', from: 'job' }, { skill: 'Git', from: 'resume' }],
};
const skillQuestion = { id: 31, skill: 'Docker', text: 'What does docker ps show?', options: ['Running containers', 'Images', 'Volumes', 'Networks'], chosen: null };
const skillTest = { id: 4, title: 'Docker skill test', skill: 'Docker', pass_mark: 80, status: 'in_progress', questions: [skillQuestion] };
const skillReport = (percent, badge) => ({
  id: 4, title: 'Docker skill test', skill: 'Docker', date: '2026-12-10', correct: percent / 10, total: 10, percent,
  items: [{ skill: 'Docker', question: skillQuestion.text, options: skillQuestion.options, chosen: 0, correct: 0, isCorrect: true, explanation: 'It lists them.' }],
  strengths: percent >= 80 ? ['Docker'] : [], weak: percent >= 80 ? [] : ['Docker'], pass_mark: 80, passed: percent >= 80, badge,
});

test('the profile shows verified skills, and a suggested skill starts its test', async () => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/profile');
  const sent = renderApp({
    ...loggedIn,
    'GET /api/users/me/profile': ok(profilePage),
    'GET /api/badges': ok(badges),
    'POST /api/interviews/skill': ok(skillTest),
    'GET /api/interviews/4': ok(skillTest),
  });
  const list = await screen.findByRole('list', { name: '2 verified skills' });
  within(list).getByRole('heading', { name: 'SQL' });
  within(list).getByText(/Perfect score/);
  screen.getByText('From your latest job match');
  fireEvent.click(screen.getByRole('button', { name: 'Take the Docker test' }));
  await screen.findByText('Docker skill test · 80% to pass');
  expect(sent('POST /api/interviews/skill')).toEqual({ skill: 'Docker' });
  expect(window.location.pathname).toBe('/interview');
  sessionStorage.clear();
});

test('a skill test can be started for any skill from the interview page', async () => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/interview');
  const sent = renderApp({ ...loggedIn, 'GET /api/badges': ok({ ...badges, suggestions: [] }), 'POST /api/interviews/skill': ok(skillTest) });
  await screen.findByRole('heading', { name: 'Verify one skill' });
  type('Skill to verify', 'docker');
  click('Test this skill');
  await screen.findByRole('heading', { name: skillQuestion.text });
  expect(sent('POST /api/interviews/skill')).toEqual({ skill: 'docker' });
  sessionStorage.clear();
});

async function finishSkillTest(report, extra = {}) {
  sessionStorage.setItem('iv', JSON.stringify({ id: 4 }));
  window.history.replaceState(null, '', '/interview');
  const sent = renderApp({
    ...loggedIn,
    'GET /api/interviews/4': ok(skillTest),
    'POST /api/interviews/4/answers': ok({ id: 31, chosen: 0 }),
    'GET /api/interviews/4/report': ok(report),
    ...extra,
  });
  fireEvent.click(await screen.findByLabelText(/Running containers/));
  click(/Finish test/);
  return sent;
}

test('passing a skill test shows the new badge', async () => {
  await finishSkillTest(skillReport(90, { skill: 'Docker', percent: 90, interview_id: 4, date: '2026-12-10', earned_now: true, improved_now: false }), {
    'GET /api/users/me/profile': ok(profilePage), 'GET /api/badges': ok(badges),
  });
  await screen.findByRole('heading', { name: 'You earned the Docker badge' });
  screen.getByText('Excellent');
  expect(screen.queryByRole('button', { name: /Take the test again/ })).toBeNull();
  click(/See my badges/);
  expect(window.location.pathname).toBe('/profile');
  sessionStorage.clear();
});

test('failing a skill test says how close it was, and it can be taken again', async () => {
  await finishSkillTest(skillReport(70, null), { 'POST /api/interviews/4/retry': ok({ ...skillTest, id: 5 }) });
  await screen.findByRole('heading', { name: 'Not verified yet' });
  screen.getByText(/You need 80% to verify Docker. You got 70%, so 1 more right answer would do it/);
  screen.getByRole('img', { name: '70% of the 80% needed' });
  click(/Take the test again/);
  await screen.findByRole('heading', { name: skillQuestion.text });
  sessionStorage.clear();
});

test('the match report marks verified skills and counts new badges when checked again', async () => {
  const verifiedMatch = {
    ...jobMatch, match_id: 8, score: 70,
    gaps: [{ rank: 1, skill: 'Git', status: 'missing', importance: 'preferred', reason: 'Not found in the resume.' }],
    details: jobMatch.details.map(d => (d.skill === 'SQL' ? { ...d, value: 1, verified: 90, evidence: 'Verified with a test (90%)' } : d)),
  };
  const sent = renderApp({
    ...withMatch,
    'GET /api/badges': ok({ ...badges, badges: [badges.badges[0]] }),
    'POST /api/matches/3/recheck': ok(verifiedMatch),
    'POST /api/interviews/skill': ok({ ...skillTest, title: 'Git skill test', skill: 'Git' }),
    'GET /api/interviews/4': ok({ ...skillTest, title: 'Git skill test', skill: 'Git' }),
  });
  await screen.findByRole('heading', DASH);
  click('Dashboard');
  fireEvent.click(await screen.findByRole('button', { name: 'Open result' }));
  await screen.findByText('You verified SQL after this match');
  expect(screen.queryByRole('button', { name: 'Verify SQL with a test' })).toBeNull();
  click('Check again');
  await screen.findByText(/Score updated with your badges: 50% →/);
  expect(screen.queryByText('You verified SQL after this match')).toBeNull();
  expect(document.querySelector('.verified-tag').textContent).toBe('Verified with a test, 90%');
  click('Verify Git with a test');
  await screen.findByText('Git skill test · 80% to pass');
  expect(sent('POST /api/interviews/skill')).toEqual({ skill: 'Git' });
  sessionStorage.clear();
});

// ---- Public profile ----
const publicPreview = {
  name: 'Asha Verma', member_since: '2026', show: [], photo: null, about: 'BCA student.', goal: 'Data Analyst', city: 'Nadiad',
  education: { college: 'DDU', course: 'BCA', graduation_year: 2027 }, links: [{ kind: 'linkedin', url: 'https://linkedin.com/in/asha' }],
  badges: [{ skill: 'SQL', percent: 90, interview_id: 4, date: '2026-12-10' }],
  roadmaps: [{ id: 2, title: 'Data analyst', topics: ['SQL', 'Excel'], tasks: 4, hours: 12, weeks: 2, finished: '2026-12-09' }],
  tests: [{ title: 'Data analyst', percent: 80, date: '2026-12-08' }],
};
const publicSettings = { enabled: false, slug: 'asha-verma', show: ['about', 'goal', 'education', 'links', 'badges', 'roadmaps', 'tests'], preview: publicPreview };

test('the public page is off by default, and the switch makes it public with the chosen parts', async () => {
  window.history.replaceState(null, '', '/profile');
  const replies = {
    ...loggedIn,
    'GET /api/users/me/profile': ok(profilePage),
    'GET /api/badges': ok({ ...badges, badges: [] }),
    'GET /api/users/me/public': ok(publicSettings),
    'PUT /api/users/me/public': ok({ ...publicSettings, enabled: true }),
  };
  const sent = renderApp(replies);
  const toggle = await screen.findByRole('switch', { name: /Make my page public/ });
  expect(toggle.checked).toBe(false);
  screen.getByText('Private');
  expect(screen.queryByRole('link', { name: /View my page/ })).toBeNull();
  // Each part says what it would add.
  within(screen.getByText('Verified skills', { selector: '.pub-part b' }).closest('label')).getByText('1 skill');
  within(screen.getByText('Best test scores', { selector: '.pub-part b' }).closest('label')).getByText('Best 80%');
  expect(screen.getByLabelText(/Photo/).checked).toBe(false);

  fireEvent.click(toggle);
  await screen.findByText('Your page is public. Anyone with the link can see it.');
  expect(sent('PUT /api/users/me/public')).toEqual({ enabled: true, slug: 'asha-verma', show: publicSettings.show });
  screen.getByText('Public');
  expect(screen.getByRole('link', { name: /View my page/ }).getAttribute('href')).toBe(`${window.location.origin}/u/asha-verma`);
  expect(screen.getByRole('link', { name: /Share on LinkedIn/ }).getAttribute('href'))
    .toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${window.location.origin}/u/asha-verma`)}`);

  // A bad link is caught while typing; spaces become hyphens.
  const slug = screen.getByLabelText('Your link');
  fireEvent.change(slug, { target: { value: 'a' } });
  screen.getByText('Use 3 to 30 characters for your link.');
  expect(screen.getByRole('button', { name: 'Save changes' }).disabled).toBe(true);
  fireEvent.change(slug, { target: { value: 'Asha V' } });
  expect(slug.value).toBe('asha-v');

  replies['PUT /api/users/me/public'] = ok({ ...publicSettings, enabled: true, slug: 'asha-v', show: ['badges', 'photo'] });
  fireEvent.click(screen.getByLabelText(/Photo/));
  ['About me', 'Career goal', 'Education', 'Links', 'Finished roadmaps', 'Best test scores'].forEach(label => fireEvent.click(screen.getByText(label, { selector: '.pub-part b' })));
  click('Save changes');
  await screen.findByText('Saved.');
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ enabled: true, slug: 'asha-v', show: ['badges', 'photo'] });
});

function renderPublic(slug, reply) {
  vi.stubGlobal('fetch', vi.fn(async url => (url === `/api/public/${slug}` ? reply() : Response.json({ detail: 'Not found.' }, { status: 404 }))));
  render(<PublicProfileView slug={slug} />);
}

test('anyone can open a public page and sees only what was shared', async () => {
  renderPublic('asha-verma', ok({ ...publicPreview, show: ['goal', 'education', 'links', 'badges', 'roadmaps', 'tests'], about: undefined, city: undefined }));
  await screen.findByRole('heading', { level: 1, name: 'Asha Verma' });
  screen.getByText('Aiming for Data Analyst');
  screen.getByText('BCA · DDU · Class of 2027');
  expect(screen.queryByText('Nadiad')).toBeNull();
  expect(screen.getByRole('link', { name: /LinkedIn/ }).href).toBe('https://linkedin.com/in/asha');
  const glance = screen.getByRole('list', { name: 'At a glance' });
  within(glance).getByText('verified skill');
  within(glance).getByText('80%');
  screen.getByRole('heading', { name: 'SQL' });
  screen.getByRole('heading', { name: 'Data analyst', level: 3 });
  screen.getByText(/Finished 9 Dec 2026/);
  screen.getByText(/They are not official certificates/);
  expect(document.title).toBe('Asha Verma · SkillSetu');
});

test('a private or unknown public page says so', async () => {
  renderPublic('someone-else', fail(404, 'This profile is private or does not exist.'));
  await screen.findByRole('heading', { name: 'This profile is private or does not exist' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('link', { name: 'Go to SkillSetu' }).getAttribute('href')).toBe('/');
});

/** Opens the support chat of a logged-in user. */
async function openSupport(ask) {
  const sent = renderApp({ ...loggedIn, 'POST /api/support/ask': ask });
  fireEvent.click(await screen.findByRole('button', { name: 'Support' }));
  return sent;
}

test('support chat: asks, answers, shows the questions left and reads the answer aloud', async () => {
  const synth = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  const sent = await openSupport(ok({ answer: 'Open the Resumes page.', left: 9 }));
  type('Your question', 'How do I start?');
  fireEvent.keyDown(screen.getByLabelText('Your question'), { key: 'Enter' });
  await screen.findByText(/Open the Resumes page\./);
  screen.getByText('9 of 10 questions left');
  expect(sent('POST /api/support/ask')).toEqual({ question: 'How do I start?', history: [] });
  expect(screen.getByLabelText('Your question').value).toBe('');

  click('Read aloud');
  expect(synth.speak.mock.calls[0][0].text).toBe('Open the Resumes page.');
  click('Stop');
  click('Read aloud');
  act(() => synth.speak.mock.calls[1][0].onend());
  screen.getByRole('button', { name: 'Read aloud' });
});

test('support chat: the mic writes the question in the box, to check before sending', async () => {
  let mic;
  vi.stubGlobal('SpeechRecognition', class { constructor() { mic = this; this.start = vi.fn(); this.abort = vi.fn(); } });
  await openSupport(ok({ answer: 'Yes.', left: 9 }));
  click('Speak your question');
  expect(mic.start).toHaveBeenCalled();
  act(() => mic.onresult({ results: [[{ transcript: 'is it' }], [{ transcript: ' free' }]] }));
  act(() => mic.onend());
  expect(screen.getByLabelText('Your question').value).toBe('is it free');
  screen.getByRole('button', { name: 'Speak your question' });

  click('Speak your question');
  act(() => { mic.onerror({ error: 'not-allowed' }); mic.onend(); });
  expect(screen.getByRole('alert').textContent).toContain('The microphone is blocked');
  click('Speak your question');
  click('Close support');
  expect(mic.abort).toHaveBeenCalled();
});

test('support chat: without a mic it says so, and a refused question stays in the box', async () => {
  await openSupport(fail(429, 'You have asked 10 questions. Please try again in 15 minutes, or email us.'));
  click('Speak your question');
  expect(screen.getByRole('alert').textContent).toContain('This browser cannot listen');
  type('Your question', 'One more?');
  click('Send');
  await screen.findByText(/You have asked 10 questions/);
  expect(screen.getByLabelText('Your question').value).toBe('One more?');
});

// ---- Feedback ----
test('sends feedback with stars, a topic and a message', async () => {
  const sent = renderApp({ ...loggedIn, 'POST /api/support/feedback': ok({ detail: 'Thank you for your feedback.' }) });
  await screen.findByRole('heading', DASH);
  fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('button', { name: 'Feedback' }));
  await screen.findByRole('heading', { level: 1, name: 'Feedback' });
  expect(window.location.pathname).toBe('/feedback');

  click('Send feedback');
  expect((await screen.findByRole('alert')).textContent).toBe('Choose a rating from 1 to 5 stars.');
  fireEvent.click(screen.getByRole('radio', { name: '2 of 5: Bad' }));
  type('What is it about?', 'problem');
  click('Send feedback');
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Tell us what is not working, so we can fix it.'));
  type('What is not working?', 'The timer stops.');
  click('Send feedback');
  await screen.findByRole('heading', { name: 'Thank you for your feedback' });
  expect(sent('POST /api/support/feedback')).toEqual({ rating: 2, topic: 'problem', message: 'The timer stops.' });
});

test('keeps the message when feedback could not be sent', async () => {
  window.history.replaceState(null, '', '/feedback');
  renderApp({ ...loggedIn, 'POST /api/support/feedback': fail(500, 'Something went wrong.') });
  fireEvent.click(await screen.findByRole('radio', { name: '5 of 5: Great' }));
  type('Your message (optional)', 'I like the roadmap.');
  click('Send feedback');
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Your message (optional)').value).toBe('I like the roadmap.');
});

// ---- Fake job detector ----
test('the fake job detector shows the warning signs with the exact words', async () => {
  window.history.replaceState(null, '', '/job-check');
  const why = 'A real company never takes a fee.';
  const signs = [{ sign: 'money', strong: true, title: 'It asks you for money', why, quotes: ['Pay Rs 999 for your ID card'] }];
  const sent = renderApp({ ...loggedIn, 'POST /api/job-check': ok({ risk: 'high', signs, used_ai: false }) });
  await screen.findByRole('heading', { level: 1, name: 'Fake job detector' });
  click('Check for warning signs');
  expect((await screen.findByRole('alert')).textContent).toMatch('Paste the whole job post');
  type('Job post or message', 'Work from home. Pay Rs 999 for your ID card today.');
  click('Check for warning signs');
  await screen.findByRole('heading', { name: 'High risk: this looks like a scam' });
  expect(sent('POST /api/job-check')).toEqual({ text: 'Work from home. Pay Rs 999 for your ID card today.' });
  screen.getByText('Pay Rs 999 for your ID card');
  screen.getByText(why);
  screen.getByText(/The AI was busy/);
  // Another text needs another check.
  type('Job post or message', 'Something else');
  expect(screen.queryByRole('heading', { name: /High risk/ })).toBeNull();
});

test('finding no warning signs never says that a job is real', async () => {
  window.history.replaceState(null, '', '/job-check');
  renderApp({ ...loggedIn, 'POST /api/job-check': ok({ risk: 'none', signs: [], used_ai: true }) });
  await screen.findByRole('heading', { level: 1, name: 'Fake job detector' });
  type('Job post or message', 'Junior developer at Acme. Two interviews in Pune.');
  click('Check for warning signs');
  await screen.findByRole('heading', { name: 'No warning signs found' });
  screen.getByText(/This does not prove that the job is real/);
});

test('a voice interview asks open questions, scores each typed answer once, and shows the total', async () => {
  const questions = [{ text: 'What is a React hook?', skill: 'React' }, { text: 'Tell me about a team project.', skill: 'Teamwork' }];
  const started = { id: 3, title: 'Frontend developer', status: 'in_progress', score: null, date: '2026-12-20', questions, answers: [] };
  const first = { answer: 'A function that adds state.', score: 6, feedback: 'Give an example.', better: 'useState adds state to a component.' };
  const second = { answer: 'We built a quiz app.', score: 8, feedback: 'Clear.', better: 'I led the frontend.' };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/interviews': ok([]),
    'POST /api/voice-interviews': ok(started),
    'POST /api/voice-interviews/3/answers': vi.fn()
      .mockImplementationOnce(ok({ ...started, answers: [first] }))
      .mockImplementationOnce(ok({ ...started, answers: [first, second], status: 'completed', score: 70 })),
  });
  await screen.findByRole('heading', DASH);
  click('Interview');
  await screen.findByRole('heading', { name: 'Voice interview' });
  type('Job role', 'Frontend developer');
  click('Start');
  await screen.findByText('What is a React hook?');
  expect(sent('POST /api/voice-interviews')).toEqual({ role: 'Frontend developer' });

  expect(screen.getByRole('button', { name: 'Submit answer' }).disabled).toBe(true);
  type('Your answer', 'A function that adds state.');
  click('Submit answer');
  await screen.findByText('Give an example.');
  screen.getByText('6');
  expect(sent('POST /api/voice-interviews/3/answers')).toEqual({ index: 0, answer: 'A function that adds state.' });
  click('Next question');
  await screen.findByText('Tell me about a team project.');
  type('Your answer', 'We built a quiz app.');
  click('Submit answer');
  await screen.findByText('Clear.');
  click('See your score');
  await screen.findByText('70');
  screen.getByRole('button', { name: 'Practise again' });
});

const usage = { premium: false, premium_until: null, limits: { interview: { used: 1, limit: 3 }, voice: { used: 0, limit: 2 }, improve: { used: 3, limit: 3 }, cover: { used: 0, limit: 3 } } };
const plans = { premium: { amount: 99, days: 30, title: 'SkillSetu Premium, 30 days', for: 'seeker' }, featured: { amount: 199, days: 30, title: 'Featured job, 30 days', for: 'recruiter' } };

test('Premium is paid in Razorpay, and only the server checks the payment', async () => {
  window.history.replaceState(null, '', '/plans');
  const signed = { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'a'.repeat(64) };
  const opened = vi.fn();
  vi.stubGlobal('Razorpay', class {
    constructor(options) { this.options = options; }
    on() {}
    open() { opened(this.options); this.options.handler(signed); }
  });
  const paid = { id: 1, plan: 'premium', title: 'SkillSetu Premium, 30 days', job: null, amount: 99, status: 'paid', date: '2026-12-20T10:00:00.000Z' };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/payments': vi.fn()
      .mockImplementationOnce(ok({ enabled: true, plans, payments: [], usage }))
      .mockImplementation(ok({ enabled: true, plans, payments: [paid], usage: { ...usage, premium: true, premium_until: '2027-01-19T10:00:00.000Z' } })),
    'POST /api/payments/order': ok({ key_id: 'rzp_test_x', order_id: 'order_1', amount: 9900, currency: 'INR', title: 'SkillSetu Premium, 30 days' }),
    'POST /api/payments/verify': ok({ payment: paid, already: false }),
  });
  await screen.findByRole('heading', { level: 1, name: 'Premium' });
  await screen.findByText('3 of 3');
  click('Get Premium for ₹99');
  await screen.findByText('Premium is on. Thank you!');
  expect(sent('POST /api/payments/order')).toEqual({ plan: 'premium', post_id: null });
  expect(opened.mock.calls[0][0]).toMatchObject({ key: 'rzp_test_x', order_id: 'order_1', amount: 9900, currency: 'INR' });
  expect(sent('POST /api/payments/verify')).toEqual(signed);
  await screen.findByRole('button', { name: 'Add 30 days' });
});

test('the Admin panel opens only for an admin', async () => {
  window.history.replaceState(null, '', '/admin');
  renderApp(loggedIn);
  await screen.findByRole('heading', DASH);
  cleanup();

  window.history.replaceState(null, '', '/admin');
  const overview = { users: { seekers: 12, recruiters: 3, blocked: 1, premium: 2 }, jobs: { open: 5, paused: 0, closed: 1, review: 1 }, companies: { verified: 2, unverified: 1 },
    applications: 40, revenue: { rupees: 497, payments: 3 }, reported_jobs: 1, feedback: { count: 4, average: 4.5 }, signups: Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(i + 7).padStart(2, '0')}`, count: i % 3 })) };
  renderApp({ ...loggedIn, 'GET /api/auth/me': ok({ user: { ...user, admin: true } }), 'GET /api/admin/overview': ok(overview) });
  await screen.findByRole('heading', { level: 1, name: 'Admin panel' });
  await screen.findByText('₹497');
  screen.getByText(/hidden after reports from job seekers/);
});
