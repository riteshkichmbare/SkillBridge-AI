import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';
import { hiringModel } from './models/hiringModel';
import { recruiterModel } from './models/recruiterModel';

const ok = body => () => Response.json(body);
const fail = (status, detail) => () => Response.json({ detail }, { status });

const recruiter = { id: 2, email: 'hr@acme.example', name: 'hr', accountType: 'recruiter', preferences: { role: '', hours: 6 } };
const seeker = { id: 1, email: 'asha@example.com', name: 'asha', accountType: 'seeker', preferences: { role: '', hours: 6 } };
const about = 'We build billing software for small shops in Gujarat.';
const company = { name: 'Acme Software', website: null, industry: 'Software', size: '11-50', city: 'Ahmedabad', about, logo: null, verified: false, contact_name: 'Ravi Shah', contact_title: 'HR manager', contact_email: recruiter.email, contact_phone: null };
const description = 'You will build screens for our billing software with React, and store its data in a MySQL database with the team.';
const post = {
  id: 4, title: 'Junior web developer', description, type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, pay_period: 'month', openings: 2,
  last_date: '2099-01-31', education: null, experience: 'fresher', status: 'open', accepting: true, posted: '2026-12-10',
  skills: [{ name: 'React', importance: 'required' }, { name: 'SQL', importance: 'required' }],
};
const fit = (react, sql, verified) => [
  { skill: 'React', importance: 'required', weight: 2, value: react, evidence: react === 1 ? 'Quiz app in React' : 'Only listed' },
  { skill: 'SQL', importance: 'required', weight: 2, value: sql, evidence: 'Not found in the resume', ...(verified && { verified }) },
];
const person = (id, name, score, details, more) => ({
  id, post_id: 4, name, score, stage: 'applied', applied: '2026-12-11', interview_at: null, interview_info: null, note: null, message: null, details,
  education: ['BCA'], experience: [], projects: ['Quiz app'], skills: ['React'], badges: [], contact: null, ...more,
});
const asha = person(7, 'Asha Verma', 100, fit(1, 1, 90), { badges: [{ skill: 'SQL', percent: 90 }] });
const rohan = person(8, 'Rohan Mehta', 50, fit(1, 0));
const karan = person(9, 'Karan Patel', 25, fit(0.5, 0), { stage: 'rejected' });
const counts = { applied: 2, shortlisted: 0, interview: 0, selected: 0, rejected: 1, total: 3 };
const dashboard = { jobs: 1, open_jobs: 1, stages: counts, new_applicants: [{ id: 7, name: 'Asha Verma', score: 100, job: post.title, applied: '2026-12-11', interview_at: null }], interviews: [] };

const notes = ok({ items: [], unread: 0, byEmail: false });
const hiring = {
  'GET /api/auth/me': ok({ user: recruiter }), 'GET /api/notifications': notes, 'GET /api/company': ok({ company }),
  'GET /api/recruiter/dashboard': ok(dashboard), 'GET /api/postings': ok([{ ...post, applicants: counts }]), 'GET /api/postings/4': ok({ ...post, applicants: [asha, rohan, karan] }),
};

const match = { resume_id: 5, score: 50, details: fit(1, 0) };
const opening = { ...post, company, match, application: null };
const resume = { id: 5, filename: 'asha.pdf', confirmed: true, parsed: { education: [], experience: [], projects: [], skills: [] } };
const application = { id: 3, post_id: 4, title: post.title, company: company.name, logo: null, accepting: true, score: 50, stage: 'applied', applied: '2026-12-14', updated: '2026-12-14', interview_at: null, interview_info: null, contact: null };
const looking = {
  'GET /api/auth/me': ok({ user: seeker }), 'GET /api/notifications': notes, 'GET /api/resumes': ok([resume, { ...resume, id: 6, filename: 'asha-new.pdf' }]),
  'GET /api/users/me/profile': ok({ user: seeker, details: { phone: '+91 98765 43210' }, account: {} }),
  'GET /api/dashboard': ok({ resumes: 0, history: [], skills: null, progress: { percent: 0, next: null }, interviews: [] }),
  'GET /api/openings': ok({ has_resume: true, jobs: [{ ...post, company, score: 50, stage: null }, { ...post, id: 5, title: 'Data intern', type: 'internship', company, score: 80, stage: 'applied' }] }),
  'GET /api/job-search?q=Developer&beginner=true': ok([]),
  'GET /api/openings/4': ok(opening), 'GET /api/applications': ok([application]),
};

beforeEach(() => { window.history.replaceState(null, '', '/'); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function open(path, replies) {
  window.history.replaceState(null, '', path);
  const fetch = vi.fn(async (url, { method }) => {
    const reply = replies[`${method} ${url}`];
    if (!reply) throw new Error(`Not expected: ${method} ${url}`);
    return reply();
  });
  vi.stubGlobal('fetch', fetch);
  render(<App splashMs={0} />);
  const calls = key => fetch.mock.calls.filter(([url, o]) => `${o.method} ${url}` === key);
  return { calls: key => calls(key).length, sent: key => JSON.parse(calls(key).at(-1)[1].body), urls: () => fetch.mock.calls.map(([url]) => url) };
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const heading = name => screen.findByRole('heading', { level: 1, name });

test('a recruiter signs up and fills in the company before anything else', async () => {
  const replies = { ...hiring, 'GET /api/auth/me': ok({ user: null }), 'POST /api/auth/signup': ok({ user: recruiter }), 'GET /api/company': ok({ company: null }), 'PUT /api/company': ok({ company }) };
  const server = open('/', replies);
  fireEvent.click(await screen.findByRole('button', { name: "I'm hiring" }));
  expect((await screen.findByRole('radio', { name: /I'm hiring/ })).checked).toBe(true);
  type('Work email', recruiter.email);
  type('Password', 'secret123');
  click('Sign up');
  await heading('Tell us about your company');
  expect(server.sent('POST /api/auth/signup')).toEqual({ email: recruiter.email, password: 'secret123', account_type: 'recruiter' });

  // Every page about hiring asks for the company first.
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'My jobs' }));
  screen.getByRole('heading', { level: 1, name: 'Tell us about your company' });
  type('Your name', 'Ravi Shah');
  type('Your job title', 'HR manager');
  type('Company name', 'Acme Software');
  type('Industry', 'Software');
  type('City', 'Ahmedabad');
  type('About the company', about);
  click('Save and continue');
  await screen.findByText('Ravi Shah, Acme Software');
  expect(server.sent('PUT /api/company')).toMatchObject({ contact_email: recruiter.email, name: 'Acme Software', size: '1-10', logo: null });
  // Nothing of the job seeker's side was asked for.
  expect(server.urls().some(url => /dashboard$/.test(url) && !/recruiter/.test(url))).toBe(false);
});

test('someone new from Google chooses a side once', async () => {
  const replies = { ...looking, 'GET /api/auth/me': ok({ user: { ...seeker, accountType: null } }), 'PUT /api/users/me/account-type': ok({ user: seeker }) };
  const server = open('/', replies);
  await heading('Welcome to SkillSetu');
  expect(screen.getByRole('radio', { name: /looking for a job/ }).checked).toBe(true);
  click('Continue');
  await heading('Dashboard');
  expect(server.sent('PUT /api/users/me/account-type')).toEqual({ account_type: 'seeker' });
});

test('each side has its own pages, whatever the address says', async () => {
  open('/resumes', hiring);
  await heading('Dashboard');
  expect(window.location.pathname).toBe('/dashboard');
  const menu = within(screen.getByRole('navigation', { name: 'Main' }));
  expect(menu.getAllByRole('button').map(b => b.textContent)).toEqual(['Dashboard', 'My jobs', 'Post a job', 'Company']);
  cleanup();
  open('/postings/4', looking);
  await heading('Dashboard');
  expect(window.location.pathname).toBe('/dashboard');
});

test('posts a job with the skills the AI found', async () => {
  const server = open('/postjob', {
    ...hiring, 'POST /api/postings/skills': ok({ skills: [{ name: 'React', importance: 'required' }, { name: 'Docker', importance: 'preferred' }] }),
    'POST /api/postings': ok(post), 'GET /api/postings/4': ok({ ...post, applicants: [] }),
  });
  await screen.findByLabelText('Job title');
  expect(screen.getByRole('button', { name: 'Find skills in the description' }).disabled).toBe(true);
  type('Job title', post.title);
  type('Description', description);
  click('Add a skill');
  type('Skill 1', 'react');
  click('Find skills in the description');
  await screen.findByText(/The AI added 1 skill\./);
  type('Type', 'internship');
  type('Lowest stipend in ₹ (optional)', '8000');
  type('City', 'Ahmedabad');
  click('Post this job');
  await screen.findByRole('heading', { name: 'No applicants yet' });
  expect(window.location.pathname).toBe('/postings/4');
  expect(server.sent('POST /api/postings')).toMatchObject({
    title: post.title, type: 'internship', pay_min: 8000, pay_max: null, openings: 1, city: 'Ahmedabad',
    skills: [{ name: 'react', importance: 'required' }, { name: 'Docker', importance: 'preferred' }],
  });
});

test('pauses and closes a job, and says why a job cannot be opened again', async () => {
  vi.stubGlobal('confirm', () => true);
  const replies = { ...hiring, 'PATCH /api/postings/4/status': ok({ ...post, status: 'paused', accepting: false }) };
  const server = open('/postings', replies);
  fireEvent.click(await screen.findByRole('button', { name: /^Pause/ }));
  await screen.findByText('Paused');
  expect(server.sent('PATCH /api/postings/4/status')).toEqual({ status: 'paused' });
  // It has applicants, so it can only be closed.
  expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  replies['PATCH /api/postings/4/status'] = fail(409, 'The last date to apply has passed.');
  click(/^Open again/);
  expect((await screen.findByRole('alert')).textContent).toBe('The last date to apply has passed.');
});

test('filters applicants, and compares two side by side', async () => {
  open('/postings/4', hiring);
  await screen.findByText('3 of 3 applicants');
  const shown = () => screen.getAllByRole('heading', { level: 2 }).map(h => h.querySelector('button')?.textContent).filter(Boolean);
  expect(shown()).toEqual(['Asha Verma', 'Rohan Mehta', 'Karan Patel']);
  type('Stage', 'applied');
  expect(shown()).toEqual(['Asha Verma', 'Rohan Mehta']);
  type('Skill', 'SQL');
  expect(shown()).toEqual(['Asha Verma']);
  type('Stage', 'rejected');
  click('Clear the filters');
  type('Match score', '40');
  expect(shown()).toEqual(['Asha Verma', 'Rohan Mehta']);
  type('Match score', '0');
  fireEvent.click(screen.getByLabelText('Verified skill'));
  expect(shown()).toEqual(['Asha Verma']);
  fireEvent.click(screen.getByLabelText('Verified skill'));
  type('Sort by', 'newest');
  expect(shown()).toEqual(['Karan Patel', 'Rohan Mehta', 'Asha Verma']);

  expect(screen.getByRole('button', { name: 'Tick 2 or 3 to compare' }).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText('Compare Asha Verma'));
  fireEvent.click(screen.getByLabelText('Compare Karan Patel'));
  click('Compare 2 applicants');
  const table = within(screen.getByRole('table'));
  expect(table.getAllByRole('columnheader').map(th => th.textContent)).toEqual(['Asha Verma', 'Karan Patel']);
  expect(table.getByRole('row', { name: /^SQL/ }).textContent).toMatch(/Proven.*90%Missing/);
  click('Back to the list');
  expect(shown()).toHaveLength(3);
});

test('the contact details show only after shortlisting, then an interview is set', async () => {
  const single = { ...asha, job: post.title, required_education: 'BCA' };
  const contact = { email: 'asha@example.com', phone: '+91 98765 43210', resume_file: 'asha.pdf' };
  const replies = { ...hiring, 'GET /api/applicants/7': ok(single), 'PATCH /api/applicants/7/stage': ok({ ...single, stage: 'shortlisted', contact }), 'PUT /api/applicants/7/note': ok({ note: 'Call on Monday' }) };
  const server = open('/applicants/7', replies);
  await heading('Asha Verma');
  screen.getByText(/^Shortlist Asha Verma to see/);
  expect(screen.queryByRole('link', { name: /asha@|Download/ })).toBeNull();

  click('Shortlist');
  expect((await screen.findByRole('link', { name: contact.email })).getAttribute('href')).toBe('mailto:asha@example.com');
  expect(screen.getByRole('link', { name: 'Download asha.pdf' }).getAttribute('href')).toBe('/api/applicants/7/resume');
  expect(server.sent('PATCH /api/applicants/7/stage')).toEqual({ stage: 'shortlisted' });

  const at = '2099-01-05T05:30:00.000Z';
  replies['PATCH /api/applicants/7/stage'] = ok({ ...single, stage: 'interview', contact, interview_at: at, interview_info: 'Google Meet' });
  click('Set an interview');
  type('Date and time', recruiterModel.timeForForm(at));
  type('Where or how (optional)', 'Google Meet');
  click('Save and tell them');
  await screen.findByText(`Interview on ${hiringModel.time(at)}`);
  expect(server.sent('PATCH /api/applicants/7/stage')).toEqual({ stage: 'interview', interview_at: at, interview_info: 'Google Meet' });

  type('Your note', 'Call on Monday');
  click('Save note');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save note' }).disabled).toBe(true));

  // A "no" is never sent by one wrong click.
  const asked = vi.fn(() => false);
  vi.stubGlobal('confirm', asked);
  const before = server.calls('PATCH /api/applicants/7/stage');
  click('Reject');
  expect(asked).toHaveBeenCalledWith(expect.stringContaining('Reject Asha Verma?'));
  expect(server.calls('PATCH /api/applicants/7/stage')).toBe(before);
});

test('finds jobs, sorts them by match and searches', async () => {
  const replies = { ...looking, 'GET /api/openings?q=cobol': ok({ has_resume: true, jobs: [] }), 'GET /api/job-search?q=cobol&beginner=true': ok([]) };
  open('/openings', replies);
  await screen.findByText('2 jobs');
  const titles = () => screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent);
  expect(titles()).toEqual(['Junior web developer', 'Data intern']);
  screen.getByText('You applied');
  type(/Sort by/, 'match');
  expect(titles()).toEqual(['Data intern', 'Junior web developer']);
  type('Search jobs', 'cobol');
  click('Search');
  await screen.findByRole('heading', { name: 'No jobs fit this search' });
  click('Show all jobs');
  await screen.findByText('2 jobs');
});

const webJob = { url: 'https://himalayas.app/jobs/1', title: 'Remote web developer', company: 'Example Labs', level: 'Entry-level', type: 'Full Time', date: '2026-12-12', description: 'We need React. '.repeat(8) };

test('shows jobs from recruiters and other websites in one list', async () => {
  const server = open('/openings', {
    ...looking,
    'GET /api/auth/me': ok({ user: { ...seeker, preferences: { role: 'Web developer', hours: 6 } } }),
    'GET /api/openings?workplace=office': looking['GET /api/openings'],
    'GET /api/job-search?q=Web+developer&beginner=true': ok([webJob]),
    'POST /api/jobs': ok({ id: 5, title: webJob.title, skills: [{ name: 'React', importance: 'required' }] }),
  });
  await screen.findByText(/^3 jobs/);
  const titles = () => screen.queryAllByRole('heading', { level: 2 }).map(h => h.textContent);
  expect(titles()).toEqual(['Remote web developer', 'Junior web developer', 'Data intern']);
  type(/Sort by/, 'match');
  expect(titles()).toEqual(['Data intern', 'Junior web developer', 'Remote web developer']);
  expect(screen.getByRole('link', { name: 'Apply on Himalayas: Remote web developer' }).href).toBe(webJob.url);
  type(/^Show/, 'skillsetu');
  expect(titles()).toEqual(['Data intern', 'Junior web developer']);
  type(/^Show/, '');

  // A city keeps its own jobs and the remote ones, and goes into the LinkedIn and Naukri links.
  type('Location', 'Pune');
  expect(titles()).toEqual(['Remote web developer']);
  expect(screen.getByRole('link', { name: 'Search on Naukri' }).href).toBe('https://www.naukri.com/web-developer-jobs-in-pune');
  expect(screen.getByRole('link', { name: 'Search on LinkedIn' }).href).toContain('location=Pune');
  type('Location', '');
  // Jobs from Himalayas are all remote.
  type('Workplace', 'office');
  await screen.findByText('2 jobs');
  type('Workplace', '');
  await screen.findByText(/^3 jobs/);

  click('Match with my resume: Remote web developer');
  await screen.findByText('Skills in this job');
  expect(server.sent('POST /api/jobs').text).toMatch(/^Remote web developer\nExample Labs\nWe need React/);
});

test('applies from the list, and matches with the skills the recruiter chose', async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  open('/openings', { ...looking, 'POST /api/jobs': ok({ id: 5, title: 'Something else', skills: [{ name: 'Teamwork', importance: 'required' }] }) });
  await screen.findByText('2 jobs');
  // Nobody applies twice.
  expect(screen.queryByRole('button', { name: 'Apply: Data intern' })).toBeNull();
  click('Apply: Junior web developer');
  await screen.findByRole('heading', { name: 'Apply for this job' });
  expect(window.location.pathname).toBe('/openings/4');
  expect(scrolled.mock.contexts.at(-1).id).toBe('apply');
  delete Element.prototype.scrollIntoView;

  click('← All jobs');
  await screen.findByText('2 jobs');
  click('Match with my resume: Junior web developer');
  await screen.findByText('Skills in this job');
  expect(screen.getAllByLabelText('Skill').map(x => x.value)).toEqual(['React', 'SQL']);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Choose another job' }).disabled).toBe(false));
  click('Choose another job');
  await screen.findByText('2 jobs');
});

test('still shows the jobs of recruiters when the other website is down', async () => {
  open('/openings', { ...looking, 'GET /api/job-search?q=Developer&beginner=true': fail(503, 'The job search is busy.') });
  await screen.findByText('The job search is busy.');
  await screen.findByText('2 jobs');
});

test('shows the match and what is shared, then applies', async () => {
  const replies = { ...looking, 'GET /api/openings/4?resume_id=6': ok({ ...opening, match: { ...match, resume_id: 6, score: 75 } }), 'POST /api/openings/4/apply': ok(application) };
  const server = open('/openings/4', replies);
  await heading('Junior web developer');
  screen.getByText('Not verified');
  screen.getByRole('link', { name: /Report this job/ });
  screen.getByText(/Your practice test scores/);
  // The name made from the email is not offered as a full name.
  expect(screen.getByLabelText('Full name').value).toBe('');
  await waitFor(() => expect(screen.getByLabelText('Phone (optional)').value).toBe('+91 98765 43210'));
  await screen.findByRole('option', { name: 'asha-new.pdf' });

  type('Resume', '6');
  await screen.findByRole('button', { name: 'Apply with a 75% match' });
  type('Full name', 'Asha Verma');
  click('Apply with a 75% match');
  expect((await screen.findByRole('alert')).textContent).toMatch('Tick the box');
  expect(server.calls('POST /api/openings/4/apply')).toBe(0);
  fireEvent.click(screen.getByLabelText(/I agree to share/));
  click('Apply with a 75% match');
  await screen.findByRole('heading', { name: /^You applied on/ });
  expect(server.sent('POST /api/openings/4/apply')).toEqual({ resume_id: 6, name: 'Asha Verma', phone: '+91 98765 43210', message: '', agree: true });
  expect(screen.queryByRole('button', { name: /^Apply with/ })).toBeNull();
});

test('without a resume, a job asks for one first', async () => {
  open('/openings/4', { ...looking, 'GET /api/resumes': ok([]), 'GET /api/openings/4': ok({ ...opening, match: null }) });
  await screen.findByRole('heading', { name: 'Add a resume to apply' });
  expect(screen.queryByLabelText('Full name')).toBeNull();
});

test('follows applications, and withdraws one', async () => {
  vi.stubGlobal('confirm', () => true);
  const at = '2099-01-05T05:30:00.000Z';
  const list = [
    { ...application, stage: 'interview', interview_at: at, interview_info: 'Office, 2nd floor', contact: { name: 'Ravi Shah', title: 'HR manager', email: 'ravi@acme.example' } },
    { ...application, id: 2, title: 'Data intern', stage: 'rejected' },
  ];
  open('/applications', { ...looking, 'GET /api/applications': ok(list), 'DELETE /api/applications/3': ok({ detail: 'Application withdrawn.' }) });
  await screen.findByText(`Interview on ${hiringModel.time(at)}`);
  screen.getByRole('link', { name: 'ravi@acme.example' });
  screen.getByText('Not selected this time');
  // The company already decided on the second one.
  expect(screen.getAllByRole('button', { name: /^Withdraw/ })).toHaveLength(1);
  click(/^Withdraw/);
  await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: post.title })).toBeNull());
});

test('a notification about an applicant opens that job', async () => {
  const item = { id: 1, kind: 'applicant', title: 'New applicant', body: 'Asha applied.', link: 'postings/4', read: true, date: '2026-12-14T00:00:00Z' };
  open('/dashboard', { ...hiring, 'GET /api/notifications': ok({ items: [item], unread: 0, byEmail: false }) });
  await heading('Dashboard');
  click('Notifications');
  fireEvent.click(await screen.findByRole('button', { name: /New applicant/ }));
  await screen.findByText('3 of 3 applicants');
  expect(window.location.pathname).toBe('/postings/4');
});

test('writes pay and places the way people read them', () => {
  const pay = (pay_min, pay_max, pay_period = 'month') => hiringModel.pay({ pay_min, pay_max, pay_period });
  expect([pay(null, null), pay(0, null), pay(8000, null), pay(350000, 500000, 'year'), pay(20000, 20000)])
    .toEqual(['Pay not given', 'Unpaid', '₹8,000 a month', '₹3,50,000 to ₹5,00,000 a year', '₹20,000 a month']);
  expect(hiringModel.place({ workplace: 'hybrid', city: 'Pune' })).toBe('Hybrid, Pune');
  expect(hiringModel.place({ workplace: 'remote', city: null })).toBe('Remote');
});

test('recruiters can open the feedback page, even before adding a company', async () => {
  open('/feedback', { ...hiring, 'GET /api/company': ok({ company: null }) });
  await screen.findByRole('heading', { level: 1, name: 'Feedback' });
  expect(window.location.pathname).toBe('/feedback');
});

test('a job on SkillSetu can be checked for warning signs from its page', async () => {
  const server = open('/openings/4', { ...looking, 'GET /api/openings/4': ok(opening), 'POST /api/job-check': ok({ risk: 'none', signs: [], used_ai: true }) });
  fireEvent.click(await screen.findByRole('button', { name: 'Check for warning signs' }));
  await screen.findByRole('heading', { name: 'No warning signs found' });
  expect(window.location.pathname).toBe('/job-check');
  const { text } = server.sent('POST /api/job-check');
  for (const part of [post.title, company.name, description, about]) expect(text).toContain(part);
});
