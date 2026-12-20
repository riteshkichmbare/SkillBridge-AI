// In-memory mock backend (same shapes as the agreed API).
import { createMockHiring } from './mockHiring';

const wait = ms => new Promise(r => setTimeout(r, ms));
const db = { users: {}, resumes: [], matches: [], roadmaps: [], interviews: [], badges: [], drafts: [], iv: 0, id: 100, byEmail: false, jobAlerts: true,
  // A sample, so the bell has something to show in mock mode.
  notes: [{ id: 1, kind: 'jobs', title: 'New jobs for you', body: '3 new Data analyst jobs were posted since yesterday. Match one with your resume.', link: 'match', read: false, date: new Date().toISOString() }] };
const minutesAgo = n => new Date(Date.now() - n * 60000).toISOString();
const PHONE = { device: 'Chrome on Android', ip: '198.51.100.24' };
const LAPTOP = { device: 'Chrome on Windows', ip: '203.0.113.7' };
const activity = {
  devices: [{ id: 3, ...LAPTOP, date: minutesAgo(1), current: true }, { id: 2, ...PHONE, date: minutesAgo(300), current: false }, { id: 1, device: 'Safari on iPad', ip: '2001:0db8:85a3:0000:0000:8a2e:0370:7334', date: minutesAgo(3000), current: false }],
  history: [['login_password', LAPTOP, 1], ['login_password', PHONE, 300], ['wrong_password', PHONE, 301], ['logout', LAPTOP, 1500], ['2fa_off', LAPTOP, 1510], ['login_code', LAPTOP, 2900], ['code_needed', LAPTOP, 2901], ['2fa_on', LAPTOP, 4000]]
    .map(([kind, from, ago], i) => ({ id: 100 - i, kind, ...from, date: minutesAgo(ago) })),
};
const mockLogOut = async ends => {
  await wait(300);
  activity.devices = activity.devices.filter(d => d.current || !ends(d));
  activity.history = [{ id: ++db.id, kind: 'device_out', ...LAPTOP, date: minutesAgo(0) }, ...activity.history];
  return { ...activity };
};
const EMPTY_RESUME = { name: '', headline: '', email: '', phone: '', city: '', linkedin: '', github: '', portfolio: '', summary: '', education: [], experience: [], projects: [], skills: [], certificates: [], languages: '', achievements: '' };
const SAMPLE_RESUME = { ...EMPTY_RESUME, name: 'Asha Verma', headline: 'Junior data analyst', email: 'asha@example.com', phone: '+91 98765 43210', city: 'Nadiad, Gujarat', linkedin: 'https://linkedin.com/in/asha-verma', github: 'https://github.com/asha-verma',
  summary: 'Final-year BCA student who turns messy spreadsheets into clear reports. Looking for a first role in data analysis.',
  education: [{ degree: 'Bachelor of Computer Applications (BCA)', school: 'Example University', start: '2024', end: '2027', note: 'CGPA 8.4' }],
  experience: [{ role: 'Data intern', org: 'Example Labs', start: 'Jun 2026', end: 'Aug 2026', details: 'Built weekly sales reports in Excel for 3 teams\nWrote SQL queries that replaced 2 hours of manual work' }],
  projects: [{ name: 'Attendance dashboard', tools: 'Python, SQL, Power BI', link: 'github.com/asha-verma/attendance', details: 'Made a dashboard that shows attendance for 120 students\nCleaned 6 months of data with Python' }, { name: 'Quiz app', tools: 'React, Node.js', link: '', details: 'Worked on a quiz app for first-year students' }],
  skills: ['SQL', 'Python', 'Excel', 'Power BI', 'React', 'Git'], certificates: [{ name: 'Data Analytics Basics', issuer: 'Example Academy', year: '2026' }], languages: 'English, Hindi, Gujarati' };
const unread = () => db.notes.filter(n => !n.read).length;
const SKILLS = { Python: 'languages', SQL: 'databases', React: 'frameworks', Docker: 'tools', Git: 'tools', FastAPI: 'frameworks', PostgreSQL: 'databases', AWS: 'tools', 'Node.js': 'frameworks', TypeScript: 'languages' };
const RES = { Python: 'https://docs.python.org/3/tutorial/', SQL: 'https://sqlbolt.com', Docker: 'https://docs.docker.com/get-started/', React: 'https://react.dev/learn' };
const rank = g => g.sort((a, b) => (a.importance === b.importance ? 0 : a.importance === 'required' ? -1 : 1) || (a.status === b.status ? 0 : a.status === 'missing' ? -1 : 1)).map((g, i) => ({ ...g, rank: i + 1 }));

// Without the correct options, like the real API.
const mockPublic = iv => iv && { ...iv, questions: iv.questions.map(({ correct, explanation, ...q }) => q) };
function mockReport(iv) {
  const items = iv.questions.map(q => ({ skill: q.skill, question: q.text, options: q.options, chosen: q.chosen, correct: q.correct, isCorrect: q.chosen === q.correct, explanation: q.explanation }));
  const correct = items.filter(i => i.isCorrect).length; const skills = [...new Set(items.map(i => i.skill))];
  const strong = s => { const mine = items.filter(i => i.skill === s); return mine.filter(i => i.isCorrect).length > mine.length / 2; };
  return { id: iv.id, title: iv.title, skill: iv.skill || null, date: iv.date, correct, total: items.length, percent: Math.round(correct / items.length * 100), items, strengths: skills.filter(strong), weak: skills.filter(s => !strong(s)) };
}
// Skill tests: 10 questions on one skill. 80% or more earns its badge.
const PASS = 80;
function mockSkillTest(skill) {
  const qs = Array.from({ length: 10 }, (_, i) => { const correct = (i * 3 + 1) % 4; const options = ['A common mistake', 'Something unrelated', 'An outdated idea'].map(o => `${o} about ${skill}`); options.splice(correct, 0, `The right answer about ${skill}`);
    return { id: ++db.id, skill, text: `${skill} question ${i + 1}: which statement is correct?`, options, chosen: null, correct, explanation: `Only one option describes ${skill} correctly.` }; });
  const iv = { id: ++db.iv, title: `${skill} skill test`, skill, pass_mark: PASS, date: new Date().toISOString().slice(0, 10), status: 'in_progress', ends_at: new Date(Date.now() + 15 * 60_000).toISOString(), questions: qs }; db.interviews.unshift(iv); return mockPublic(iv);
}
const mockPublicSettings = () => db.public || { enabled: false, slug: 'demo-student', show: ['about', 'goal', 'education', 'links', 'badges', 'roadmaps', 'tests'] };
function mockPublicPage(all = false) {
  const show = new Set(all ? ['photo', 'about', 'goal', 'education', 'city', 'links', 'badges', 'roadmaps', 'tests'] : mockPublicSettings().show); const page = { name: 'Demo Student', member_since: '2026', show: [...show] };
  if (show.has('photo')) page.photo = null;
  if (show.has('about')) page.about = 'BCA student who enjoys turning data into clear answers.';
  if (show.has('goal')) page.goal = 'Data Analyst';
  if (show.has('city')) page.city = 'Nadiad';
  if (show.has('education')) page.education = { college: 'DDU', course: 'BCA', graduation_year: 2027 };
  if (show.has('links')) page.links = [{ kind: 'linkedin', url: 'https://www.linkedin.com/in/demo' }, { kind: 'github', url: 'https://github.com/demo' }];
  if (show.has('badges')) page.badges = [...db.badges].sort((a, b) => b.percent - a.percent);
  if (show.has('roadmaps')) page.roadmaps = db.roadmaps.filter(r => r.items.length && r.items.every(i => i.done)).map(r => ({ id: r.id, title: r.title, topics: [...new Set(r.items.map(i => i.topic))].slice(0, 8), tasks: r.items.length, hours: r.items.reduce((a, i) => a + i.hours, 0), weeks: Math.max(...r.items.map(i => i.week)), finished: r.created }));
  if (show.has('tests')) { const best = new Map(); db.interviews.filter(i => i.status === 'completed' && !i.skill).forEach(i => { const r = mockReport(i); if (!best.has(i.title) || best.get(i.title).percent < r.percent) best.set(i.title, { title: i.title, percent: r.percent, date: i.date }); }); page.tests = [...best.values()].sort((a, b) => b.percent - a.percent).slice(0, 5); }
  return page;
}
const badgeOf = skill => db.badges.find(b => b.skill.toLowerCase() === skill.toLowerCase());

function score(resume, skills) {
  const details = skills.map(s => {
    const r = resume.parsed.skills.find(x => x.name.toLowerCase() === s.name.toLowerCase());
    const b = badgeOf(s.name); const base = { skill: s.name, importance: s.importance, weight: s.importance === 'required' ? 2 : 1 };
    if (b) return { ...base, value: r ? 1 : 0.5, verified: b.percent, evidence: r ? r.evidence || `Verified with a test (${b.percent}%)` : `Verified with a test (${b.percent}%), but not on the resume yet` };
    const value = !r ? 0 : r.evidence ? 1 : 0.5;
    return { ...base, value, evidence: r ? r.evidence || 'Only listed' : 'Not found in the resume' };
  });
  const tw = details.reduce((a, d) => a + d.weight, 0);
  return { details, score: tw ? Math.round(details.reduce((a, d) => a + d.weight * d.value, 0) / tw * 100) : 0 };
}

export const mockApi = {
  // In mock mode, an email that starts with "hr" opens the Recruiter portal.
  ...createMockHiring({ db, score, wait }),
  me: async () => ({ user: null }), resetPassword: async () => wait(300),
  signup: async (email, password, accountType = 'seeker') => { await wait(300); const u = { id: 1, email, accountType, preferences: { role: '', hours: 6 } }; db.users[email] = u; return { user: u }; },
  login: async (email) => { await wait(300); return { user: db.users[email] ||= { id: 1, email, accountType: /^hr/.test(email) ? 'recruiter' : /^new/.test(email) ? null : 'seeker', admin: /^admin/.test(email), preferences: { role: '', hours: 6 } } }; },
  chooseType: async accountType => { await wait(200); const u = Object.values(db.users)[0]; u.accountType = accountType; return { user: { ...u } }; },
  providers: async () => ({ google: false }), socialLogin: async () => ({ url: '/' }),
  exportData: async () => {
    await wait(300);
    return { date: new Date().toISOString(), sections: [
      { title: 'Account and profile', items: [{ title: 'Account', rows: [['Name', 'Asha Verma'], ['Email', 'asha@example.com'], ['Logs in with', ['Email and password']], ['Member since', { date: minutesAgo(90000) }]] }] },
      { title: 'Uploaded resumes', items: [{ title: 'Asha resume.pdf', rows: [['Uploaded', { date: minutesAgo(9000) }], ['Education', SAMPLE_RESUME.education.map(e => `${e.degree}, ${e.school}`)], ['Skills', SAMPLE_RESUME.skills]] }] },
      { title: 'Learning roadmaps', items: [{ title: 'Data analyst', rows: [['Hours a week', 6]], table: { columns: ['Week', 'Topic', 'Task', 'Hours', 'Done'], rows: Array.from({ length: 40 }, (_, i) => [i + 1, 'SQL', 'Practise joins and group by on a sample shop database', 3, i ? 'No' : { date: minutesAgo(500) }]) } }] },
      { title: 'Login history', items: [{ rows: [], table: { columns: ['Time', 'What', 'Device', 'IP address'], rows: activity.history.map(h => [{ date: h.date }, { activity: h.kind }, h.device, h.ip]) } }] },
    ] };
  },
  activity: async () => { await wait(200); return { ...activity }; },
  logOutDevice: id => mockLogOut(d => d.id === id), logOutOtherDevices: () => mockLogOut(() => true),
  verifyCode: async () => wait(300), verifyBackupCode: async () => wait(300), disableTwoFactor: async () => wait(300),
  enableTwoFactor: async () => { await wait(300); return { totpURI: 'otpauth://totp/SkillSetu:demo?secret=JBSWY3DPEHPK3PXP&issuer=SkillSetu', backupCodes: ['demo1-code1', 'demo2-code2'] }; },
  forgot: async () => wait(300), logout: async () => {}, deleteAccount: async () => { Object.assign(db, { resumes: [], matches: [], roadmaps: [], interviews: [] }); },
  savePrefs: async p => { await wait(150); return p; },
  saveProfile: async ({ name, image, details }) => {
    await wait(200); const u = Object.values(db.users)[0] || {};
    Object.assign(u, { name }, image !== undefined && { image });
    db.details = { ...db.details, ...details };
    return { user: u, details: db.details };
  },
  getProfile: async () => {
    await wait(150); const u = Object.values(db.users)[0] || {};
    return { user: u, details: db.details || {}, account: { memberSince: '2026-12-01', emailConfirmed: true, logins: ['email'] } };
  },
  listResumes: async () => [...db.resumes],
  uploadResume: async (file) => { await wait(900); const r = { id: ++db.id, filename: file.name, confirmed: false, parsed: { education: ['B.Tech Computer Science, 2026'], experience: ['Intern, Data team (Jun\u2013Aug 2025): built ETL scripts in Python'], projects: ['Portfolio site built with React'], skills: [
      { name: 'Python', category: 'languages', evidence: 'built ETL scripts in Python' }, { name: 'SQL', category: 'databases', evidence: null },
      { name: 'React', category: 'frameworks', evidence: 'Portfolio site built with React' }, { name: 'Git', category: 'tools', evidence: null }] } }; db.resumes.unshift(r); return r; },
  saveResume: async (id, body) => { const r = db.resumes.find(x => x.id === id); Object.assign(r, body); return r; },
  deleteResume: async id => { db.resumes = db.resumes.filter(r => r.id !== id); },
  // Resume builder: the same shapes as the real API.
  listDrafts: async () => structuredClone(db.drafts),
  getDraft: async id => { await wait(150); const d = db.drafts.find(x => x.id === id); if (!d) throw new Error('Resume not found.'); return structuredClone(d); },
  createDraft: async ({ from, id }) => { await wait(300); const old = db.drafts.find(x => x.id === id);
    const d = { id: ++db.id, name: old ? `Copy of ${old.name}` : 'My resume', template: old?.template || 'modern', accent: old?.accent || 'blue', content: structuredClone(old?.content || (from === 'profile' ? SAMPLE_RESUME : EMPTY_RESUME)), updated_at: new Date().toISOString() };
    db.drafts.unshift(d); return structuredClone(d); },
  saveDraft: async (id, body) => { await wait(200); const d = db.drafts.find(x => x.id === id); Object.assign(d, structuredClone(body), { updated_at: new Date().toISOString() }); return structuredClone(d); },
  deleteDraft: async id => { db.drafts = db.drafts.filter(d => d.id !== id); },
  useDraft: async id => { const { name, content } = db.drafts.find(d => d.id === id); if (!content.skills.length) throw new Error('Add at least one skill first. Job match compares your skills.');
    const text = [...content.experience, ...content.projects].map(x => `${x.tools || ''} ${x.details}`);
    const parsed = { education: content.education.map(e => `${e.degree}, ${e.school}`), experience: content.experience.map(e => `${e.role} at ${e.org}: ${e.details}`), projects: content.projects.map(p => `${p.name}: ${p.details}`), skills: content.skills.map(s => ({ name: s, category: SKILLS[s] || 'other', evidence: text.find(t => t.toLowerCase().includes(s.toLowerCase())) || null })) };
    const old = db.resumes.find(r => r.draft === id); if (old) Object.assign(old, { filename: name, parsed }); else db.resumes.unshift({ id: ++db.id, draft: id, filename: name, confirmed: true, parsed }); return { resume_id: (old || db.resumes[0]).id }; },
  draftSummary: async ({ headline, skills }) => { await wait(700); return { summary: `Student looking for a first job${headline ? ` as a ${headline.toLowerCase()}` : ''}. Comfortable with ${skills.slice(0, 3).join(', ') || 'learning new tools'}, shown in projects built from start to finish.` }; },
  draftPoints: async ({ details }) => { await wait(700); return { points: details.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).map(l => l.replace(/^(worked on|made|did|helped with)\s+/i, 'Built ')) }; },
  searchJobs: async q => { await wait(500); return [{ url: 'https://himalayas.app/', title: `Junior ${q}`, company: 'Example Labs', level: 'Entry-level', type: 'Full Time', date: '2026-12-01', description: 'Sample job. We need someone who knows Python, SQL and React. Docker and AWS are a plus. You will work with a small team.' }]; },
  addJob: async ({ text }) => { await wait(700); const found = Object.keys(SKILLS).filter(s => text.toLowerCase().includes(s.toLowerCase())); return { id: ++db.id, title: text.split('\n')[0].slice(0, 60), skills: found.map((name, i) => ({ name, importance: i < 3 ? 'required' : 'preferred' })) }; },
  match: async ({ resume_id, job_id, title, job_skills }) => { await wait(600); const r = db.resumes.find(x => x.id === resume_id); const s = score(r, job_skills);
    const gaps = rank(s.details.filter(d => d.value < 1).map(d => ({ skill: d.skill, status: d.value ? 'weak' : 'missing', importance: d.importance, reason: d.verified ? 'You passed the test, but it is not on your resume yet. Add it with a project that uses it.' : d.value ? 'Listed, but no project shows it.' : 'Not found in the resume.' })));
    const m = { match_id: ++db.id, resume_id, job_id, title, job_skills, date: new Date().toISOString().slice(0, 10), score: s.score, details: s.details, gaps, strong: s.details.filter(d => d.value === 1).map(d => d.skill) }; db.matches.unshift(m); return m; },
  // Public profile: off by default, like the real API.
  getPublicSettings: async () => ({ ...mockPublicSettings(), preview: mockPublicPage(true) }),
  savePublicSettings: async b => { await wait(300); const slug = b.slug.trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(slug) || slug.includes('--')) throw new Error('Use only letters, numbers and single hyphens, like shreya-darji.');
    db.public = { enabled: b.enabled, slug, show: b.show }; return { ...db.public, preview: mockPublicPage(true) }; },
  publicProfile: async slug => { await wait(300);
    // Opening /u/... reloads the page and empties the mock, so the demo link shows a sample.
    if (!db.public && slug === 'demo-student') return { ...mockPublicPage(true), photo: null, show: ['about', 'goal', 'education', 'links', 'badges', 'roadmaps', 'tests'],
      badges: [{ skill: 'Excel', percent: 100, interview_id: 1, date: '2026-12-09' }, { skill: 'SQL', percent: 90, interview_id: 2, date: '2026-12-10' }, { skill: 'Python', percent: 80, interview_id: 3, date: '2026-12-11' }],
      roadmaps: [{ id: 1, title: 'Junior Data Analyst', topics: ['SQL', 'Excel', 'Power BI', 'Statistics'], tasks: 8, hours: 24, weeks: 4, finished: '2026-12-08' }],
      tests: [{ title: 'Junior Data Analyst', percent: 90, date: '2026-12-10' }, { title: 'Business Analyst Trainee', percent: 70, date: '2026-12-04' }] };
    if (!db.public?.enabled || db.public.slug !== slug.toLowerCase()) throw new Error('This profile is private or does not exist.'); return mockPublicPage(); },
  recheckMatch: async id => { const old = db.matches.find(m => m.match_id === id); const skills = old.job_skills || old.details.map(d => ({ name: d.skill, importance: d.importance }));
    const m = await mockApi.match({ resume_id: old.resume_id, job_id: old.job_id, title: old.title, job_skills: skills }); return m; },
  startSkillTest: async skill => { await wait(700); return mockSkillTest(skill.trim()); },
  // Voice interview: the sample scores longer answers higher, like a real interviewer would.
  startVoice: async ({ role, match_id }) => { await wait(700); const title = role || db.matches.find(m => m.match_id === match_id)?.title || 'Your last match'; const skills = ['Teamwork', 'React', 'JavaScript', 'SQL', 'A project you built'];
    const v = { id: ++db.id, title, status: 'in_progress', score: null, date: new Date().toISOString().slice(0, 10), answers: [], questions: skills.map(skill => ({ skill, text: skill === 'Teamwork' ? 'Tell me about a time you worked in a team. What was your part?' : skill === 'A project you built' ? 'Describe a project you are proud of, and one problem you solved in it.' : `How would you explain ${skill} to a new teammate, with an example?` })) };
    (db.voice ||= []).unshift(v); return structuredClone(v); },
  answerVoice: async (id, index, answer) => { await wait(900); const v = db.voice.find(x => x.id === id); if (index !== v.answers.length) throw new Error('Answer the questions in order.'); const score = Math.min(10, 3 + Math.floor(answer.trim().split(/\s+/).length / 8));
    v.answers.push({ answer, score, feedback: score >= 7 ? 'Clear and specific. Add one number or result to make it stronger.' : 'A good start. Give a concrete example and say what you did yourself.', better: `In my final-year project I used ${v.questions[index].skill}. I first planned the parts, then built and tested each one, and we finished a week early.` });
    if (v.answers.length === v.questions.length) Object.assign(v, { status: 'completed', score: Math.round(v.answers.reduce((s, a) => s + a.score, 0) / v.answers.length * 10) }); return structuredClone(v); },
  listVoice: async () => (db.voice || []).map(({ id, title, score, status, date }) => ({ id, title, score, status, date })),
  getVoice: async id => structuredClone(db.voice.find(x => x.id === id)),
  listBadges: async () => { const m = db.matches[0]; const r = db.resumes.find(x => x.confirmed) || db.resumes[0];
    const names = [...(m ? m.details.filter(d => d.value < 1).map(d => d.skill) : []), ...(m ? m.details.map(d => d.skill) : []), ...(r ? r.parsed.skills.map(x => x.name) : [])];
    const fromJob = new Set((m?.details || []).map(d => d.skill.toLowerCase())); const seen = new Set(db.badges.map(b => b.skill.toLowerCase()));
    const suggestions = names.filter(n => { const k = n.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).map(skill => ({ skill, from: fromJob.has(skill.toLowerCase()) ? 'job' : 'resume' }));
    return { pass_mark: PASS, badges: [...db.badges].sort((a, b) => a.skill.localeCompare(b.skill)), suggestions }; },
  getMatch: async id => db.matches.find(m => m.match_id === id),
  // Sample answers in place of the AI, with [placeholders] where a real number is needed.
  rewriteLines: async id => { await wait(700); const m = db.matches.find(x => x.match_id === id); const r = db.resumes.find(x => x.id === m.resume_id);
    const lines = ['experience', 'projects'].flatMap(section => (r.parsed[section] || []).map((text, index) => ({ section, index, text })));
    return { suggestions: lines.filter(l => !/\d/.test(l.text) || /^(worked|helped|responsible)/i.test(l.text)).slice(0, 8).map(l => ({ section: l.section, index: l.index, original: l.text, better: `Built ${l.text.replace(/^(worked on|helped with|responsible for)\s*/i, '').replace(/^built\s*/i, '')}, used by [number of users] people`, why: 'Starts with an action verb and shows the result.' })) }; },
  tailorResume: async id => { await wait(700); const m = db.matches.find(x => x.match_id === id); const r = db.resumes.find(x => x.id === m.resume_id); const wanted = m.details.map(d => d.skill.toLowerCase());
    const skills = r.parsed.skills.map(s => ({ name: s.name, forJob: wanted.includes(s.name.toLowerCase()) })).sort((a, b) => b.forJob - a.forJob);
    return { summary: `Junior developer ready for ${m.title}, with hands-on ${m.strong.slice(0, 2).join(' and ') || 'project'} experience.`, skills, experience: r.parsed.experience, projects: r.parsed.projects, education: r.parsed.education }; },
  coverLetter: async id => { await wait(700); const m = db.matches.find(x => x.match_id === id);
    return { letter: `Dear Hiring Manager,\n\nI am writing to apply for the ${m.title} role. My projects with ${m.strong.join(', ') || 'web tools'} match what you are looking for.\n\nIn my internship I built ETL scripts in Python, and I enjoy turning data into clear answers. I am now learning ${m.gaps.map(g => g.skill).slice(0, 2).join(' and ') || 'more'} to grow further.\n\nI would welcome the chance to talk about how I can help your team.\n\nYours sincerely,\n[Your name]` }; },
  roadmap: async ({ match_id, hours, target_date, exclude = [] }) => { await wait(800); const m = db.matches.find(x => x.match_id === match_id); const gaps = m.gaps.filter(g => !exclude.includes(g.skill)); const per = Math.max(1, Math.floor(hours / 3));
    const items = gaps.map((g, i) => ({ id: ++db.id, week: Math.floor(i / 2) + 1, topic: g.skill, hours: Math.min(hours, per * 2), task: `Build a small project that uses ${g.skill}`, resource: RES[g.skill] || null, done: false }));
    const rm = { id: ++db.id, match_id, title: m.title, hours: +hours, created: new Date().toISOString().slice(0, 10), target: target_date, note: items.length > 8 ? 'Not everything fits before your target date; the highest-ranked gaps are covered first.' : '', items }; db.roadmaps.unshift(rm); return rm; },
  getRoadmaps: async () => [...db.roadmaps],
  checkJob: async text => {
    await wait(700);
    const fee = /[^.\n]*\b(fee|deposit|pay rs)\b[^.\n]*/i.exec(text)?.[0].trim();
    const signs = fee ? [{ sign: 'money', strong: true, title: 'It asks you for money', why: 'A real company never takes a fee for registration, training, a laptop or an interview, even if it promises to return it.', quotes: [fee] }] : [];
    return { risk: fee ? 'high' : 'none', signs, used_ai: true };
  },
  sendFeedback: async () => wait(400),
  askSupport: async question => { await wait(700); db.asked = (db.asked || 0) + 1; return { answer: `This is a sample answer to "${question}". With the backend running, the AI answers here in a few short sentences.`, left: Math.max(0, 10 - db.asked) }; },
  // Sample cards: the real ones come from YouTube with thumbnails, when YOUTUBE_API_KEY is set.
  videos: async (rid, iid) => { await wait(500); const topic = db.roadmaps.find(r => r.id === rid).items.find(i => i.id === iid).topic;
    return { search: `https://www.youtube.com/results?search_query=${encodeURIComponent(topic + ' full course for beginners')}`,
      videos: [['Full course for beginners', 'Sample Academy', '4:12:09'], ['Crash course in one video', 'Sample Tech', '1:28:44'], ['Projects for beginners', 'Sample Code Camp', '2:05:31']].map(([t, channel, duration], n) => ({ id: `sample${n}`, title: `${topic} ${t}`, channel, duration, thumbnail: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="${['#1f4fbf', '#0c1f4d', '#2f9e66'][n]}"/><stop offset="1" stop-color="${['#0c1f4d', '#1f4fbf', '#0c1f4d'][n]}"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><text x="24" y="104" font-family="sans-serif" font-size="34" font-weight="800" fill="#fff">${topic}</text></svg>`)}`, url: 'https://www.youtube.com/' })) }; },
  game: async (rid, iid) => { await wait(600); const topic = db.roadmaps.find(r => r.id === rid).items.find(i => i.id === iid).topic;
    const pairs = [['Variable', 'A named place that stores a value.'], ['Function', 'A reusable block of code that does one job.'], ['Loop', 'Repeats code while a condition holds.'], ['Array', 'An ordered list of values.'], ['Bug', 'A mistake that makes code behave wrongly.'], ['Debugger', 'A tool to run code step by step.']].map(([term, meaning]) => ({ term, meaning }));
    const questions = [1, 2, 3, 4, 5, 6].map(n => ({ question: `Sample question ${n} about ${topic}?`, options: ['The right answer', 'A wrong answer', 'Another wrong one', 'Also wrong'], answer: 0, explanation: `Sample explanation ${n}. The real game is written by the AI.` }));
    return { topic, pairs, questions }; },
  tick: async (rid, iid, done) => { db.roadmaps.find(r => r.id === rid).items.find(i => i.id === iid).done = done; },
  startInterview: async ({ match_id }) => { await wait(700); const m = db.matches.find(x => x.match_id === match_id); const t = [...m.gaps.map(g => g.skill).slice(0, 4), ...m.strong.slice(0, 1)];
    const qs = Array.from({ length: 10 }, (_, i) => { const s = t[i % t.length]; const correct = (i * 3 + 1) % 4; const options = ['A common mistake', 'Something unrelated', 'An outdated idea'].map(o => `${o} about ${s}`); options.splice(correct, 0, `The right answer about ${s}`);
      return { id: ++db.id, skill: s, text: `Which statement about ${s} is correct?`, options, chosen: null, correct, explanation: `Only one option describes ${s} correctly.` }; });
    const iv = { id: ++db.iv, title: m.title, date: new Date().toISOString().slice(0, 10), status: 'in_progress', ends_at: new Date(Date.now() + 15 * 60_000).toISOString(), questions: qs }; db.interviews.unshift(iv); return mockPublic(iv); },
  retryInterview: async id => { await wait(700); const was = db.interviews.find(i => i.id === id); if (was.skill) return mockSkillTest(was.skill); const old = mockReport(was); if (!old.weak.length) throw new Error('You got every skill right. There is nothing to practise again.');
    const qs = Array.from({ length: 10 }, (_, i) => { const s = old.weak[i % old.weak.length]; const correct = (i * 3 + 2) % 4; const options = ['A common mistake', 'Something unrelated', 'An outdated idea'].map(o => `${o} about ${s}`); options.splice(correct, 0, `The right answer about ${s}`);
      return { id: ++db.id, skill: s, text: `Practice: which statement about ${s} is correct?`, options, chosen: null, correct, explanation: `Only one option describes ${s} correctly.` }; });
    const iv = { id: ++db.iv, title: old.title, date: new Date().toISOString().slice(0, 10), status: 'in_progress', ends_at: new Date(Date.now() + 15 * 60_000).toISOString(), questions: qs }; db.interviews.unshift(iv); return mockPublic(iv); },
  getInterview: async id => mockPublic(db.interviews.find(i => i.id === id)),
  answer: async (id, qid, choice) => { await wait(200); db.interviews.find(i => i.id === id).questions.find(q => q.id === qid).chosen = choice; return { id: qid, chosen: choice }; },
  report: async id => { await wait(400); const iv = db.interviews.find(i => i.id === id); const first = iv.status !== 'completed'; iv.status = 'completed'; const r = mockReport(iv);
    if (iv.skill) { let change = {}; const old = badgeOf(iv.skill);
      if (first && r.percent >= PASS && (!old || old.percent < r.percent)) {
        const b = { skill: iv.skill, percent: r.percent, interview_id: id, date: iv.date }; db.badges = [...db.badges.filter(x => x !== old), b]; change = old ? { improved_now: true } : { earned_now: true };
        db.notes.unshift({ id: ++db.id, key: `badge:${id}`, kind: 'badge', title: old ? `New best on ${iv.skill}: ${r.percent}%` : `You earned the ${iv.skill} badge`, body: `You scored ${r.percent}% on the ${iv.skill} test, so ${iv.skill} is verified.`, link: 'profile', read: false, date: new Date().toISOString() });
      }
      const b = badgeOf(iv.skill); return { ...r, pass_mark: PASS, passed: r.percent >= PASS, badge: b ? { ...b, earned_now: false, improved_now: false, ...change } : null }; }
    if (!db.notes.some(n => n.key === `result:${id}`)) db.notes.unshift({ id: ++db.id, key: `result:${id}`, kind: 'result', title: 'Your test result is ready', body: `You scored ${r.percent}% on the ${iv.title} test. See which skills to practise next.`, link: 'results', read: false, date: new Date().toISOString() });
    return r; },
  notifications: async () => ({ items: db.notes.map(({ key, ...n }) => ({ ...n })), unread: unread(), byEmail: db.byEmail, jobAlerts: db.jobAlerts }),
  readNotifications: async ids => { db.notes.forEach(n => { if (!ids || ids.includes(n.id)) n.read = true; }); return { unread: unread() }; },
  notificationSettings: async changes => { await wait(150); Object.assign(db, changes); return { byEmail: db.byEmail, jobAlerts: db.jobAlerts }; },
  listResults: async () => db.interviews.filter(i => i.status === 'completed').map(i => { const { id, title, skill, date, correct, total, percent } = mockReport(i); return { id, title, skill, date, correct, total, percent }; }),
  addTopics: async ({ roadmap_id, topics }) => { const rm = db.roadmaps[0]; if (!rm) return; topics.filter(t => !rm.items.some(i => i.topic === t)).forEach(t => rm.items.push({ id: ++db.id, week: rm.items.length ? rm.items[rm.items.length - 1].week : 1, topic: t, hours: 2, task: `Practise ${t} interview questions`, resource: RES[t] || null, done: false })); },
  dashboard: async () => { const m = db.matches[0]; const items = db.roadmaps.flatMap(r => r.items);
    return { history: db.matches.map(x => ({ id: x.match_id, title: x.title, score: x.score, date: x.date })), skills: m ? { strong: m.strong.length, weak: m.gaps.filter(g => g.status === 'weak').length, missing: m.gaps.filter(g => g.status === 'missing').length, title: m.title } : null,
      progress: { percent: items.length ? Math.round(items.filter(i => i.done).length / items.length * 100) : 0, next: (items.find(i => !i.done) || {}).task || null,
        week: items.length ? 1 : null, weeks: Math.max(0, ...items.map(i => i.week)), due: items.filter(i => !i.done && i.week <= 1).length, dueHours: items.filter(i => !i.done && i.week <= 1).reduce((a, i) => a + i.hours, 0) },
      interviews: db.interviews.filter(i => i.status === 'completed').map(i => ({ id: i.id, title: i.title, percent: mockReport(i).percent, date: i.date })), resumes: db.resumes.length,
      // Sample data: a 3-day streak, and a readiness score from four parts.
      streak: { current: 3, best: 6, days: Array.from({ length: 28 }, (_, i) => ({ date: new Date(Date.now() - (27 - i) * 864e5).toLocaleDateString('en-CA'), practised: i >= 25 || [3, 4, 9, 10, 11, 12, 13, 14, 18].includes(i) })) },
      readiness: { score: 61, parts: [{ key: 'resume', label: 'Resume', got: 21, max: 25, tip: 'Add proof, like a project or a number, to the skills that are only listed.' }, { key: 'skills', label: 'Skills proven', got: 13, max: 25, tip: 'Prove the missing must-have skills of your last match, or pass their skill tests.' }, { key: 'practice', label: 'Practice', got: 18, max: 25, tip: 'Score higher in a mock interview, skill test or voice interview.' }, { key: 'roadmap', label: 'Roadmap', got: 9, max: 25, tip: 'Tick off the next tasks on your roadmap.' }] } }; },
};
