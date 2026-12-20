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
  skills: [{ name: 'React', importance: 'required' }, { name: 'SQL', importance: 'required' }], questions: [], has_test: false,
};
const fit = (react, sql, verified) => [
  { skill: 'React', importance: 'required', weight: 2, value: react, evidence: react === 1 ? 'Quiz app in React' : 'Only listed' },
  { skill: 'SQL', importance: 'required', weight: 2, value: sql, evidence: 'Not found in the resume', ...(verified && { verified }) },
];
const person = (id, name, score, details, more) => ({
  id, post_id: 4, name, score, stage: 'applied', applied: '2026-12-11', interview_at: null, interview_info: null, note: null, message: null, details,
  education: ['BCA'], experience: [], projects: ['Quiz app'], skills: ['React'], badges: [], contact: null,
  answers: [], test: null, invited: false, unread: 0, interview_reply: null, interview_reply_note: null, decision: { reason: null, message: null }, has_test: false, ...more,
});
const asha = person(7, 'Asha Verma', 100, fit(1, 1, 90), { badges: [{ skill: 'SQL', percent: 90 }] });
const rohan = person(8, 'Rohan Mehta', 50, fit(1, 0));
const karan = person(9, 'Karan Patel', 25, fit(0.5, 0), { stage: 'rejected' });
const counts = { applied: 2, shortlisted: 0, interview: 0, selected: 0, rejected: 1, total: 3 };
const dashboard = { jobs: 1, open_jobs: 1, stages: counts, new_applicants: [{ id: 7, name: 'Asha Verma', score: 100, job: post.title, applied: '2026-12-11', interview_at: null }], interviews: [],
  charts: { reached: [['applied', 3], ['shortlisted', 1], ['interview', 0], ['selected', 0]].map(([stage, count]) => ({ stage, count })), jobs: [{ id: 4, title: post.title, applicants: 3 }], gaps: [{ skill: 'SQL', missing: 2, asked: 3 }],
    days: Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, count: i === 10 ? 3 : 0 })), scores: [{ band: 'good', count: 1 }, { band: 'warn', count: 1 }, { band: 'bad', count: 1 }] } };

const notes = ok({ items: [], unread: 0, byEmail: false });
const hiring = {
  'GET /api/auth/me': ok({ user: recruiter }), 'GET /api/notifications': notes, 'GET /api/company': ok({ company }),
  'GET /api/recruiter/dashboard': ok(dashboard), 'GET /api/postings': ok([{ ...post, applicants: counts }]), 'GET /api/postings/4': ok({ ...post, applicants: [asha, rohan, karan] }),
  'GET /api/skill-options': ok([{ name: 'JavaScript', also: ['JS'] }, { name: 'Java', also: [] }, { name: 'HTML', also: [] }, { name: 'CSS', also: [] }, { name: 'React', also: ['React JS'] }]),
};

const match = { resume_id: 5, score: 50, details: fit(1, 0) };
const opening = { ...post, company, match, application: null };
const resume = { id: 5, filename: 'asha.pdf', confirmed: true, parsed: { education: [], experience: [], projects: [], skills: [] } };
const application = { id: 3, post_id: 4, title: post.title, company: company.name, logo: null, accepting: true, score: 50, stage: 'applied', applied: '2026-12-14', updated: '2026-12-14', interview_at: null, interview_info: null, contact: null,
  interview_reply: null, interview_reply_note: null, decision: { reason: null, message: null }, missing: ['SQL'], test: null, unread: 0, chat: false };
const looking = {
  'GET /api/auth/me': ok({ user: seeker }), 'GET /api/notifications': notes, 'GET /api/resumes': ok([resume, { ...resume, id: 6, filename: 'asha-new.pdf' }]),
  'GET /api/users/me/profile': ok({ user: seeker, details: { phone: '+91 98765 43210' }, account: {} }),
  'GET /api/dashboard': ok({ resumes: 0, history: [], skills: null, progress: { percent: 0, next: null }, interviews: [] }),
  'GET /api/openings': ok({ has_resume: true, jobs: [{ ...post, company, score: 50, stage: null }, { ...post, id: 5, title: 'Data intern', type: 'internship', company, score: 80, stage: 'applied' }] }),
  'GET /api/job-search?q=Developer&beginner=true': ok([]),
  'GET /api/openings/4': ok(opening), 'GET /api/applications': ok([application]),
  'GET /api/invitations': ok([]), 'GET /api/users/me/visibility': ok({ open: false }),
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
// The recruiter dashboard greets by the time of day.
const desk = () => heading(/^Good (morning|afternoon|evening), /);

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
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Manage jobs' }));
  screen.getByRole('heading', { level: 1, name: 'Tell us about your company' });
  type('Your name', 'Ravi Shah');
  type('Your job title', 'HR manager');
  type('Company name', 'Acme Software');
  type('Industry', 'Software');
  type('City', 'Ahmedabad');
  type('About the company', about);
  click('Save and continue');
  await heading(/^Good (morning|afternoon|evening), Ravi$/);
  screen.getByText('Acme Software', { selector: '.desk-co' });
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
  await desk();
  expect(window.location.pathname).toBe('/dashboard');
  const menu = within(screen.getByRole('navigation', { name: 'Main' }));
  expect(menu.getAllByRole('button').map(b => b.textContent)).toEqual(['Dashboard', 'Manage jobs', 'Post a job']);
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
  type('Add a skill', 'react');
  click('Add');
  click('Find skills in the description');
  await screen.findByText(/The AI added 1 skill\./);
  fireEvent.click(screen.getByRole('radio', { name: /^Internship/ }));
  type('Lowest stipend in ₹ (optional)', '8000');
  // Only the city is missing now.
  screen.getByRole('heading', { name: '3 of 4 done' });
  type('City', 'Ahmedabad');
  screen.getByRole('heading', { name: 'Ready to post' });
  click('Post this job');
  await screen.findByRole('heading', { name: 'No applicants yet' });
  expect(window.location.pathname).toBe('/postings/4');
  expect(server.sent('POST /api/postings')).toMatchObject({
    title: post.title, type: 'internship', pay_min: 8000, pay_max: null, openings: 1, city: 'Ahmedabad',
    skills: [{ name: 'React', importance: 'required' }, { name: 'Docker', importance: 'preferred' }],
  });
});

test('says what is wrong with a job next to each field, and sends nothing until it is fixed', async () => {
  const server = open('/postjob', { ...hiring, 'POST /api/postings': ok(post), 'GET /api/postings/4': ok({ ...post, applicants: [] }) });
  await screen.findByLabelText('Job title');
  click('Post this job');
  expect((await screen.findByRole('alert')).textContent).toBe('Fix the 4 problems marked in red, then post the job.');
  expect(screen.getByLabelText('Job title').getAttribute('aria-invalid')).toBe('true');
  screen.getByText('Enter the job title.');
  screen.getByText('Add at least one skill, so applicants can be matched.');
  screen.getByText('Enter the city of the office.');

  type('Job title', post.title);
  type('Description', `${description} WhatsApp 98765 43210 for details.`);
  type('Add a skill', 'React');
  click('Add');
  type('City', 'Ahmedabad');
  type('Lowest salary in ₹ (optional)', '15');
  screen.getByText(/^Remove the phone number or email\./);
  screen.getByText('That pay looks too low. Enter it in rupees, like 15000 a month.');
  type('Description', `${description} A registration fee of ₹500 is needed.`);
  screen.getByText(/^Remove the request for money\./);
  click('Post this job');
  expect(server.calls('POST /api/postings')).toBe(0);

  type('Description', description);
  type('Lowest salary in ₹ (optional)', '15000');
  expect(screen.queryByRole('alert')).toBeNull();
  click('Post this job');
  await screen.findByRole('heading', { name: 'No applicants yet' });
  expect(server.sent('POST /api/postings')).toMatchObject({ title: post.title, pay_min: 15000, city: 'Ahmedabad' });
});

test('pauses and closes a job, and says why a job cannot be opened again', async () => {
  vi.stubGlobal('confirm', () => true);
  const replies = { ...hiring, 'PATCH /api/postings/4/status': ok({ ...post, status: 'paused', accepting: false }) };
  const server = open('/postings', replies);
  fireEvent.click(await screen.findByRole('button', { name: /^Pause/ }));
  await screen.findByText('Paused', { selector: '.tag' });
  // A tab now shows the paused jobs.
  screen.getByRole('button', { name: 'Paused 1' });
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
  const shown = () => within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map(h => h.querySelector('button')?.textContent).filter(Boolean);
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
  const contact = { email: 'asha@example.com', phone: '+91 98765 43210' };
  const replies = { ...hiring, 'GET /api/applicants/7': ok({ ...single, resume_file: 'asha.pdf' }), 'PATCH /api/applicants/7/stage': ok({ ...single, stage: 'shortlisted', contact }), 'PUT /api/applicants/7/note': ok({ note: 'Call on Monday' }) };
  const server = open('/applicants/7', replies);
  await heading('Asha Verma');
  screen.getByText(/^Shortlist Asha Verma to see/);
  expect(screen.queryByRole('link', { name: /asha@/ })).toBeNull();
  // The file comes with the application, before shortlisting.
  expect(screen.getByRole('link', { name: 'Download asha.pdf' }).getAttribute('href')).toBe('/api/applicants/7/resume');

  click('Shortlist');
  expect((await screen.findByRole('link', { name: contact.email })).getAttribute('href')).toBe('mailto:asha@example.com');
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

  // A "no" is never sent by one wrong click, and needs a reason. The message is ready, and can be kept for next time.
  const before = server.calls('PATCH /api/applicants/7/stage');
  click('Reject');
  const message = screen.getByLabelText('Message to them (optional)');
  expect(message.value).toMatch(/^Hello Asha Verma,\n\nThank you for applying for Junior web developer at Acme Software/);
  click('Reject and tell them');
  fireEvent.submit(message.form);
  await screen.findByText('Choose a reason.');
  expect(server.calls('PATCH /api/applicants/7/stage')).toBe(before);
  type('Reason', 'skills');
  type('Message to them (optional)', 'Dear Asha Verma, sorry. Acme Software');
  replies['PUT /api/company/templates'] = ok({ templates: { rejected: 'Dear {name}, sorry. {company}' } });
  click('Keep this text for next time');
  await screen.findByText(/Your next message starts with this text/);
  expect(server.sent('PUT /api/company/templates')).toEqual({ kind: 'rejected', text: 'Dear {name}, sorry. {company}' });
  replies['PATCH /api/applicants/7/stage'] = ok({ ...single, stage: 'rejected', decision: { reason: 'A must-have skill was missing.', message: 'Dear Asha Verma, sorry.' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Reject and tell them' }).disabled).toBe(false));
  click('Reject and tell them');
  await screen.findByText('What Asha Verma was told');
  expect(server.sent('PATCH /api/applicants/7/stage')).toEqual({ stage: 'rejected', reason: 'skills', message: 'Dear Asha Verma, sorry. Acme Software' });
});

test('finds jobs, sorts them by match and searches', async () => {
  const replies = { ...looking, 'GET /api/openings?q=cobol': ok({ has_resume: true, jobs: [] }), 'GET /api/job-search?q=cobol&beginner=true': ok([]) };
  open('/openings', replies);
  await screen.findByText('2 jobs');
  const titles = () => within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map(h => h.textContent);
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
  const titles = () => within(screen.getByRole('main')).queryAllByRole('heading', { level: 2 }).map(h => h.textContent);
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
  await waitFor(() => expect(scrolled.mock.contexts.at(-1)?.id).toBe('apply'));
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
  fireEvent.click(screen.getByRole('button', { name: /Report this job/ }));
  screen.getByLabelText('What is wrong?');
  screen.getByText(/does not see who reported it/);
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
  expect(server.sent('POST /api/openings/4/apply')).toEqual({ resume_id: 6, name: 'Asha Verma', phone: '+91 98765 43210', message: '', agree: true, answers: [] });
  expect(screen.queryByRole('button', { name: /^Apply with/ })).toBeNull();
});

test('without a resume, a job asks for one first', async () => {
  open('/openings/4', { ...looking, 'GET /api/resumes': ok([]), 'GET /api/openings/4': ok({ ...opening, match: null }) });
  await screen.findByRole('heading', { name: 'Add a resume to apply' });
  expect(screen.queryByLabelText('Full name')).toBeNull();
});

test('uploads a resume on the job page, checks its skills and applies with it', async () => {
  const uploaded = { id: 9, filename: 'new-cv.pdf', confirmed: false, parsed: { education: ['BCA'], experience: [], projects: ['Shop app'], skills: [{ name: 'React', category: 'frameworks', evidence: 'Shop app' }, { name: 'Pyton', category: 'languages', evidence: null }] } };
  const replies = {
    ...looking, 'GET /api/resumes': ok([]), 'GET /api/openings/4': ok({ ...opening, match: null }),
    'POST /api/resumes': ok(uploaded), 'PUT /api/resumes/9': ok({ ...uploaded, confirmed: true }),
    'GET /api/openings/4?resume_id=9': ok({ ...opening, match: { ...match, resume_id: 9, score: 80 } }), 'POST /api/openings/4/apply': ok(application),
  };
  const server = open('/openings/4', replies);
  await screen.findByRole('heading', { name: 'Add a resume to apply' });
  const file = screen.getByLabelText('Resume file to upload');
  expect(file.disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /AI service reads my resume/ }));
  fireEvent.change(file, { target: { files: [new File(['%PDF'], 'new-cv.pdf', { type: 'application/pdf' })] } });

  await screen.findByRole('heading', { name: 'Check the skills in new-cv.pdf' });
  fireEvent.change(screen.getAllByLabelText('Skill name')[1], { target: { value: 'Python' } });
  replies['GET /api/resumes'] = ok([{ ...uploaded, confirmed: true }]);
  click('Confirm skills and see my match');
  await screen.findByRole('button', { name: 'Apply with a 80% match' });
  expect(server.sent('PUT /api/resumes/9')).toMatchObject({ confirmed: true, parsed: { skills: [{ name: 'React' }, { name: 'Python' }] } });
  screen.getByText(/can download the resume file you choose/);

  type('Full name', 'Asha Verma');
  fireEvent.click(screen.getByLabelText(/I agree to share/));
  click('Apply with a 80% match');
  await screen.findByRole('heading', { name: /^You applied on/ });
  expect(server.sent('POST /api/openings/4/apply')).toMatchObject({ resume_id: 9 });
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
  await desk();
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

test('skills are picked from a list, by any spelling, and several at once', async () => {
  open('/postjob', hiring);
  const box = await screen.findByRole('combobox', { name: 'Add a skill' });
  fireEvent.focus(box);
  type('Add a skill', 'js');
  await screen.findByRole('option', { name: /^JavaScript/ });
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  fireEvent.keyDown(box, { key: 'Enter' });
  const picked = () => screen.getAllByRole('button', { name: /^Remove / }).map(b => b.getAttribute('aria-label').slice(7));
  expect(picked()).toEqual(['JavaScript']);
  type('Add a skill', 'HTML/CSS/JavaScript');
  click('Add');
  // Unknown names stay whole.
  type('Add a skill', 'CI/CD');
  click('Add');
  expect(picked()).toEqual(['JavaScript', 'HTML', 'CSS', 'CI/CD']);
  const level = within(screen.getByRole('group', { name: 'How important is CSS' }));
  fireEvent.click(level.getByRole('button', { name: 'Nice to have' }));
  expect(level.getByRole('button', { name: 'Nice to have' }).getAttribute('aria-pressed')).toBe('true');
});

test('copies a job with its questions, skill test and a new last date', async () => {
  const questions = [{ text: 'Can you work in Ahmedabad?', type: 'yesno', wanted: 'yes' }];
  const server = open('/postings', { ...hiring, 'GET /api/postings/4': ok({ ...post, last_date: '2020-01-01', questions, has_test: true, applicants: [] }), 'POST /api/postings': ok(post) });
  fireEvent.click(await screen.findByRole('button', { name: /^Copy/ }));
  await screen.findByText(/This is a copy/);
  click('When can you start?');
  click('Post this job');
  await screen.findByRole('heading', { name: 'No applicants yet' });
  const sent = server.sent('POST /api/postings');
  expect(sent).toMatchObject({ title: post.title, has_test: true, skills: post.skills, questions: [questions[0], { text: 'When can you start?', type: 'text', wanted: null }] });
  expect(sent.last_date > '2026').toBe(true);
});

test('invites a candidate who has no name', async () => {
  const details = fit(1, 0).map(({ evidence, ...d }) => d);
  const server = open('/postings/4', {
    ...hiring, 'GET /api/postings/4/candidates': ok({ accepting: true, candidates: [{ code: 'ab12', score: 50, details, invitation: null }, { code: 'cd34', score: 45, details, invitation: 'declined' }] }),
    'POST /api/postings/4/candidates/ab12/invite': ok({ invitation: 'sent' }),
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Suggested candidates' }));
  await screen.findByRole('heading', { name: 'Candidate 1' });
  screen.getByText('Not interested');
  expect(screen.getAllByRole('button', { name: /^Invite/ })).toHaveLength(1);
  click(/^Invite/);
  type('Message (optional)', 'We like your skills.');
  click('Send the invitation');
  await screen.findByText('Invited');
  expect(server.sent('POST /api/postings/4/candidates/ab12/invite')).toEqual({ message: 'We like your skills.' });
});

test('the Excel file has contact details only after shortlisting, and no formulas', () => {
  const people = [
    person(7, 'Asha "A" Verma', 90, fit(1, 1), { stage: 'shortlisted', contact: { email: 'asha@example.com', phone: '+91 98765 43210' }, test: { percent: 80 }, answers: [{ question: 'Start?', answer: '=1+1' }] }),
    person(8, 'Rohan', 50, fit(1, 0)),
  ];
  const rows = recruiterModel.csv({ ...post, has_test: true, questions: [{ text: 'Start?' }] }, people).split('\r\n');
  expect(rows).toHaveLength(3);
  expect(rows[0].startsWith('﻿"Name","Match %"')).toBe(true);
  expect(rows[1]).toContain('"Asha ""A"" Verma","90","Shortlisted"');
  expect(rows[1]).toContain(`"80","'=1+1"`);
  expect(rows[1]).toMatch(/"asha@example.com","\(\+91\) 98765 43210"$/);
  expect(rows[2]).toMatch(/"",""$/);
});

test('recruiters have their own footer, with the rules for hiring', async () => {
  open('/dashboard', hiring);
  await desk();
  const foot = within(screen.getByRole('contentinfo'));
  expect(foot.queryByText('Find jobs by skill')).toBeNull();
  foot.getByText('How hiring works');
  fireEvent.click(foot.getByRole('button', { name: 'Company details' }));
  await heading('Company');
  const scrolled = Element.prototype.scrollIntoView = vi.fn();
  fireEvent.click(foot.getByRole('button', { name: 'Rules for recruiters' }));
  await screen.findByRole('heading', { level: 2, name: /Rules for recruiters/ });
  expect(window.location.pathname).toBe('/terms');
  await waitFor(() => expect(scrolled).toHaveBeenCalled());
});

test('the dashboard shows the charts as text too', async () => {
  open('/dashboard', hiring);
  const pipeline = within(await screen.findByRole('region', { name: 'Where applicants got to' }));
  expect(pipeline.getAllByRole('listitem').map(li => li.textContent)).toEqual(['3Applied', '1Shortlisted', '0Interview', '0Selected']);
  const charts = within(screen.getByRole('region', { name: 'Hiring in numbers' }));
  charts.getByRole('listitem', { name: '11 Dec: 3 applications' });
  charts.getByRole('img', { name: 'Match scores: Strong fit 1, Getting close 1, Room to grow 1' });
  charts.getByText('Junior web developer');
  charts.getByText('2 of 3');
  screen.getByText(/^2 people are waiting for your reply\./);
});

test("answers the company's questions when applying", async () => {
  const questions = [{ text: 'Can you work in Ahmedabad?', type: 'yesno' }, { text: 'When can you start?', type: 'text' }];
  const server = open('/openings/4', { ...looking, 'GET /api/openings/4': ok({ ...opening, questions, has_test: true }), 'POST /api/openings/4/apply': ok({ ...application, test: { state: 'waiting', percent: null } }) });
  await screen.findByText(/This job has a skill test/);
  type('Full name', 'Asha Verma');
  fireEvent.click(screen.getByLabelText(/I agree to share/));
  fireEvent.submit(document.getElementById('apply'));
  await screen.findByText("Answer all of the company's questions.");
  fireEvent.click(within(screen.getByRole('group', { name: questions[0].text })).getByLabelText('Yes'));
  type('When can you start?', 'In January');
  click('Apply with a 50% match');
  await screen.findByRole('button', { name: /^Take the test/ });
  expect(server.sent('POST /api/openings/4/apply').answers).toEqual(['yes', 'In January']);
});

test('replies to an interview, reads the reason for a no, and plans what to learn', async () => {
  const at = '2099-01-05T05:30:00.000Z';
  const interview = { ...application, stage: 'interview', interview_at: at };
  const no = { ...application, id: 2, title: 'Data intern', stage: 'rejected', decision: { reason: 'A must-have skill was missing.', message: 'Try again next year.' }, missing: ['SQL'] };
  const replies = { ...looking, 'POST /api/jobs': ok({ id: 5, title: post.title, skills: [] }), 'GET /api/applications': ok([interview, no]), 'POST /api/applications/3/interview-reply': ok({ ...interview, interview_reply: 'change', interview_reply_note: 'After 2 pm' }) };
  const server = open('/applications', replies);
  fireEvent.click(await screen.findByRole('button', { name: /^Ask for another time/ }));
  type('Which days and times suit you?', 'After 2 pm');
  click('Send');
  await screen.findByText('Asks for another time');
  expect(server.sent('POST /api/applications/3/interview-reply')).toEqual({ reply: 'change', note: 'After 2 pm' });
  replies['POST /api/applications/3/interview-reply'] = ok({ ...interview, interview_reply: 'accept' });
  click(/^I will be there/);
  await screen.findByText('Confirmed');
  screen.getByText('A must-have skill was missing.');
  screen.getByText('Try again next year.');
  click(/^Plan what to learn/);
  await screen.findByText('Skills in this job');
  expect(window.location.pathname).toBe('/match');
});

test('is found by companies only after turning it on, and answers an invitation', async () => {
  const server = open('/applications', { ...looking, 'GET /api/invitations': ok([{ id: 6, message: 'Join us', date: '2026-12-14', job: { ...post, company } }]), 'POST /api/invitations/6/decline': ok({}), 'PUT /api/users/me/visibility': ok({ open: true }) });
  // While it is off, My applications points to the switch in Settings.
  await screen.findByText(/does not know who you are/);
  click(/^Not interested/);
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Invitations for you' })).toBeNull());
  fireEvent.click(await screen.findByRole('button', { name: 'Open Settings' }));
  const toggle = await screen.findByRole('switch', { name: /Let companies find me/ });
  expect(toggle.checked).toBe(false);
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle.checked).toBe(true));
  expect(server.sent('PUT /api/users/me/visibility')).toEqual({ open: true });

  cleanup();
  open('/applications', { ...looking, 'GET /api/users/me/visibility': ok({ open: true }) });
  await screen.findByRole('heading', { level: 2, name: post.title });
  expect(screen.queryByRole('button', { name: 'Open Settings' })).toBeNull();
});

test('chats after shortlisting', async () => {
  const chat = { open: true, messages: [{ id: 1, mine: false, text: 'Can you join on Monday?', date: '2026-12-14T05:00:00Z' }] };
  const server = open('/applications', { ...looking, 'GET /api/applications': ok([{ ...application, stage: 'shortlisted', chat: true, unread: 1 }]), 'GET /api/applications/3/messages': ok(chat), 'POST /api/applications/3/messages': ok({ id: 2, mine: true, text: 'Yes', date: '2026-12-14T05:01:00Z' }) });
  fireEvent.click(await screen.findByRole('button', { name: /^Chat.*1 new/ }));
  await screen.findByText('Can you join on Monday?');
  type('Your message', 'Yes');
  fireEvent.keyDown(screen.getByLabelText('Your message'), { key: 'Enter' });
  await screen.findByText('Yes');
  expect(server.sent('POST /api/applications/3/messages')).toEqual({ text: 'Yes' });
  expect(screen.getByLabelText('Your message').value).toBe('');
  click('Close');
  expect(screen.queryByText('1 new')).toBeNull();
});

test('takes the skill test of a job, which counts leaving the page', async () => {
  const questions = Array.from({ length: 10 }, (_, i) => ({ skill: 'React', text: `Question text ${i + 1}`, options: ['A1', 'B2', 'C3', 'D4'] }));
  const info = { title: post.title, minutes: 15, started: false, result: null };
  const replies = { ...looking, 'GET /api/applications/3/test': ok(info), 'POST /api/applications/3/test': ok({ ...info, started: true, seconds_left: 900, questions, chosen: Array(10).fill(null), leaves: 0 }), 'PUT /api/applications/3/test': ok({ result: null }) };
  const server = open('/jobtest/3', replies);
  fireEvent.click(await screen.findByRole('button', { name: 'Start the test' }));
  await heading('Question 1 of 10');
  expect(screen.getByRole('timer').textContent).toBe('15:00');
  fireEvent.click(screen.getByRole('radio', { name: /B2/ }));
  await waitFor(() => expect(server.calls('PUT /api/applications/3/test')).toBe(1));
  expect(server.sent('PUT /api/applications/3/test')).toEqual({ chosen: [1, ...Array(9).fill(null)], leaves: 0, finish: false });

  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  await screen.findByText('You left this page once.');
  vi.restoreAllMocks();

  const asked = vi.fn(() => true);
  vi.stubGlobal('confirm', asked);
  click('Question 10, no answer yet');
  replies['PUT /api/applications/3/test'] = ok({ result: { percent: 10, correct: 1, total: 10 } });
  click('Finish the test');
  await screen.findByRole('heading', { name: '1 of 10 right' });
  expect(asked).toHaveBeenCalledWith(expect.stringContaining('9 questions have no answer'));
  expect(server.sent('PUT /api/applications/3/test')).toMatchObject({ leaves: 1, finish: true });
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
