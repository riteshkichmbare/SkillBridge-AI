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
  render(<App splashMs={0} />);
  return key => JSON.parse(fetch.mock.calls.find(([url, o]) => `${o.method} ${url}` === key)[1].body);
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const HOME = { level: 1, name: 'Find out what to learn for the job you want.' };

// Visitors start on the home page.
async function openLogin() {
  fireEvent.click(await screen.findByRole('button', { name: 'Log in' }));
  await screen.findByRole('heading', { level: 2, name: 'Log in' });
}

test('shows the splash screen first', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ user: null })));
  render(<App splashMs={300} />);
  await new Promise(resolve => setTimeout(resolve, 100));
  screen.getByRole('img', { name: 'SkillBridge AI' });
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
  await screen.findByRole('heading', HOME);
  click('Interview');
  await screen.findByRole('button', { name: 'Start test' });
  await screen.findByText('Web Intern');
});

test('stays logged in after a refresh, and logs out', async () => {
  renderApp({ ...loggedIn, 'POST /api/auth/logout': ok({ user: null }) });
  await screen.findByRole('heading', HOME);
  click('Log out');
  await screen.findByRole('heading', HOME);
});

test('does not pretend to log out when the server fails', async () => {
  const alert = vi.fn();
  vi.stubGlobal('alert', alert);
  renderApp({ ...loggedIn, 'POST /api/auth/logout': fail(503, 'Database down.') });
  await screen.findByRole('heading', HOME);
  click('Log out');
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not log out. Database down.'));
  screen.getByText('Welcome back, asha');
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
  await screen.findByRole('heading', HOME);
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
  await screen.findByRole('heading', HOME);
});

test('after signing up, asks to confirm the email', async () => {
  const detail = 'We sent a link to your email. Open it to confirm your email and log in.';
  renderApp({ ...loggedOut, 'POST /api/auth/signup': ok({ user: null, detail }) });
  await openLogin();
  click('Create an account');
  type('Email', user.email);
  type('Password', 'secret123');
  click('Sign up');
  await screen.findByText(detail);
  screen.getByRole('heading', { name: 'Log in' });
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
  await screen.findByRole('heading', HOME);
  expect(sent('POST /api/auth/two-factor/verify-backup-code')).toEqual({ code: 'abcde-12345' });
});

test('shows Google and GitHub buttons only when the server has them', async () => {
  renderApp({ ...loggedOut, 'GET /api/auth/providers': ok({ google: true, github: false }) });
  await openLogin();
  await screen.findByRole('button', { name: 'Continue with Google' });
  expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull();
});

test('explains a broken confirmation link', async () => {
  window.history.replaceState(null, '', '/?error=INVALID_TOKEN');
  renderApp(loggedOut);
  expect((await screen.findByRole('alert')).textContent).toMatch('not valid or has expired');
  expect(window.location.search).toBe('');
});

test('turns on 2FA with a QR code, backup codes and a code from the app', async () => {
  const totpURI = 'otpauth://totp/SkillBridge%20AI:asha%40example.com?secret=ABCDEFGH&issuer=SkillBridge+AI';
  const replies = {
    ...loggedIn,
    'GET /api/auth/me': ok({ user: { ...user, twoFactor: false, preferences: { role: '', hours: 6 } } }),
    'POST /api/auth/two-factor/enable': ok({ totpURI, backupCodes: ['aaaaa-11111', 'bbbbb-22222'] }),
    'POST /api/auth/two-factor/verify-totp': ok({ token: 'x' }),
  };
  const sent = renderApp(replies);
  await screen.findByRole('heading', HOME);
  click('Profile');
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
  await screen.findByRole('heading', HOME);
  click('Dashboard');
  fireEvent.click(await screen.findByRole('button', { name: 'Upload your resume' }));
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
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]), 'GET /api/roadmaps': ok([]), 'GET /api/interviews': ok([]) });
  await screen.findByRole('heading', HOME);
  const pages = { Dashboard: 'Dashboard', Resumes: 'Resumes', 'Job match': 'Job match', Roadmap: 'Learning roadmap', Interview: 'Mock interview', Results: 'Results', Profile: 'Profile' };
  for (const [button, heading] of Object.entries(pages)) {
    click(button);
    await screen.findByRole('heading', { level: 1, name: heading });
  }
  click('Home');
  await screen.findByRole('heading', HOME);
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
  await screen.findByRole('heading', HOME);
  click('Job match');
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

test('names a pasted job without a title after the role in the search', async () => {
  const result = { match_id: 3, job_id: 5, title: 'Data Analyst', date: '2026-12-09', score: 100, strong: ['SQL'], details: [], gaps: [] };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/resumes': ok([{ ...resume, confirmed: true }]),
    'POST /api/jobs': ok({ id: 5, title: 'Untitled job', skills: [{ name: 'SQL', importance: 'required' }] }),
    'POST /api/matches': ok(result),
  });
  await screen.findByRole('heading', HOME);
  click('Job match');
  type('Role or skill', 'Data Analyst');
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

test('finds a job and matches it without pasting', async () => {
  const found = { url: 'https://himalayas.app/jobs/1', title: 'Web Intern', company: 'Example Labs', level: 'Entry-level', type: 'Intern', date: '2026-12-01', description: 'We need Python. '.repeat(6) };
  const sent = renderApp({
    ...loggedIn,
    'GET /api/auth/me': ok({ user: { ...user, preferences: { role: 'Web developer', hours: 6 } } }),
    'GET /api/resumes': ok([{ ...resume, confirmed: true }]),
    'GET /api/job-search?q=Web+developer&beginner=true': ok([found]),
    'POST /api/jobs': ok({ id: 5, title: 'Web Intern', skills: [{ name: 'Python', importance: 'required' }] }),
  });
  await screen.findByRole('heading', HOME);
  click('Job match');
  await screen.findByText('Or paste a job description');
  expect(screen.getByRole('link', { name: 'Search on LinkedIn' }).href).toBe('https://www.linkedin.com/jobs/search/?keywords=Web+developer&location=India');
  expect(screen.getByRole('link', { name: 'Search on Naukri' }).href).toBe('https://www.naukri.com/web-developer-jobs');
  click('Search jobs');
  fireEvent.click(await screen.findByRole('button', { name: 'Match with my resume' }));
  await screen.findByText('Skills in this job');
  expect(sent('POST /api/jobs').text).toMatch(/^Web Intern\nExample Labs\nWe need Python/);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Choose another job' }).disabled).toBe(false));
  click('Choose another job');
  expect(screen.getByRole('link', { name: 'Apply' }).href).toBe(found.url);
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
  await screen.findByRole('heading', HOME);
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

test('shows the home page to visitors and opens the right form', async () => {
  renderApp(loggedOut);
  await screen.findByRole('heading', HOME);
  screen.getByRole('heading', { name: 'How it works' });
  click('Get started free');
  await screen.findByRole('heading', { name: 'Create account' });
  click('← Back to home');
  await screen.findByRole('heading', HOME);
  click('Create your free account');
  await screen.findByRole('heading', { name: 'Create account' });
  click('← Back to home');
  click('Sign up');
  await screen.findByRole('heading', { name: 'Create account' });
  click('← Back to home');
  await openLogin();
});

test('the home page opens the right pages once logged in', async () => {
  renderApp({ ...loggedIn, 'GET /api/resumes': ok([]), 'GET /api/roadmaps': ok([]), 'GET /api/interviews': ok([]) });
  await screen.findByText('Welcome back, asha');
  expect(screen.queryByRole('button', { name: 'Get started free' })).toBeNull();
  click('Open my dashboard');
  await screen.findByText('Start here');
  click('SkillBridge AI home');
  click('Open Resumes →');
  await screen.findByRole('heading', { level: 1, name: 'Resumes' });
  click('Home');
  click('Find a job match');
  await screen.findByRole('heading', { level: 1, name: 'Job match' });
  click('Home');
  click('Open Results →');
  await screen.findByRole('heading', { level: 1, name: 'Results' });
  click('Home');
  click('Take a mock interview');
  await screen.findByRole('heading', { level: 1, name: 'Mock interview' });
});
