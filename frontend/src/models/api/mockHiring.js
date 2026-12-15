// Sample data for hiring in mock mode, with the same shapes as the real API.
const DAY = 24 * 60 * 60 * 1000;
const day = days => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const STAGES = ['applied', 'shortlisted', 'interview', 'selected', 'rejected'];
const SHARED = ['shortlisted', 'interview', 'selected'];

const ACME = { name: 'Acme Software', website: 'https://example.com', industry: 'Software', size: '11-50', city: 'Ahmedabad', about: 'We build billing software for small shops in Gujarat. Twelve of us work together from one office near the river.', logo: null, verified: false };
const NORTH = { name: 'Northwind Analytics', website: 'https://example.org', industry: 'Data and analytics', size: '51-200', city: 'Pune', about: 'We help stores understand what sells and why, with clear weekly reports.', logo: null, verified: true };
const skills = (required, preferred) => [...required.map(name => ({ name, importance: 'required' })), ...preferred.map(name => ({ name, importance: 'preferred' }))];

const POSTS = [
  { id: 3, title: 'Junior web developer', type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, openings: 2, education: 'BCA, BSc IT or similar', experience: 'fresher', posted: day(-4), last_date: day(26), skills: skills(['React', 'SQL'], ['Docker', 'Git']),
    description: 'You will build screens for our billing software with React, and store their data in a SQL database.\n\nYou will work with two senior developers who review your code every day. We care about clear code and about asking questions early.' },
  { id: 2, title: 'Data intern', type: 'internship', workplace: 'hybrid', city: 'Ahmedabad', pay_min: 8000, pay_max: null, openings: 1, education: null, experience: 'fresher', posted: day(-9), last_date: day(12), skills: skills(['Python', 'SQL'], ['Excel']),
    description: 'Help us turn sales data into weekly reports. You will clean data with Python, write SQL queries and present what you find to the team on Fridays.' },
  { id: 1, title: 'Remote reporting analyst', type: 'job', workplace: 'remote', city: null, pay_min: 350000, pay_max: 500000, pay_period: 'year', openings: 3, education: 'Any degree', experience: 'up-to-1', posted: day(-12), last_date: day(5), company: NORTH, skills: skills(['SQL', 'Excel', 'Power BI'], ['Python']),
    description: 'Build weekly reports for our clients in Power BI, and explain them in plain words. You will own three clients after the first two months.' },
].map(post => ({ pay_period: 'month', status: 'open', company: ACME, ...post }));

// [post, name, stage, skills with their proof, education, experience, projects, badges]
const PEOPLE = [
  [3, 'Asha Verma', 'applied', { React: 'Quiz app in React with 300 users', SQL: 'Attendance reports with SQL', Git: 'Team project on Git' }, ['BCA, Dharmsinh Desai University, 2027'], ['Web intern, Example Labs (Jun to Aug 2026): built 6 screens in React'], ['Quiz app: React and Node.js, used by 300 students', 'Attendance dashboard: SQL and Power BI'], [['SQL', 90], ['React', 80]]],
  [3, 'Rohan Mehta', 'shortlisted', { React: 'Portfolio site built with React', SQL: null }, ['BSc IT, Gujarat University, 2026'], [], ['Portfolio site: React', 'Weather app: JavaScript'], []],
  [3, 'Fatima Khan', 'interview', { React: 'Shop page in React', SQL: 'Stock database in SQL', Docker: null }, ['BCA, Example University, 2026'], ['Freelance web work for two local shops'], ['Online shop: React, SQL'], [['React', 100]]],
  [3, 'Karan Patel', 'applied', { Git: null }, ['BCom, 2025'], [], ['Static website for a college club'], []],
  [2, 'Meera Iyer', 'applied', { Python: 'Cleaned 6 months of sales data in Python', SQL: null, Excel: 'Monthly reports in Excel' }, ['BSc Statistics, 2027'], [], ['Sales dashboard: Python and Excel'], [['Python', 90]]],
];

export function createMockHiring({ db, score, wait }) {
  const posts = POSTS.map(post => structuredClone(post));
  let company = null;
  const me = () => Object.values(db.users)[0] || { email: 'asha@example.com' };
  const badgeScore = (post, mine, badges) => {
    const result = score({ parsed: { skills: mine } }, post.skills);
    const details = result.details.map(d => {
      const verified = badges.find(([name]) => name === d.skill)?.[1];
      return verified ? { ...d, value: 1, verified } : d;
    });
    const total = details.reduce((sum, d) => sum + d.weight, 0);
    return { details, score: Math.round(details.reduce((sum, d) => sum + d.weight * d.value, 0) / total * 100) };
  };
  const people = PEOPLE.map(([post_id, name, stage, proof, education, experience, projects, badges], i) => {
    const mine = Object.entries(proof).map(([skill, evidence]) => ({ name: skill, evidence }));
    return {
      id: i + 1, post_id, name, stage, applied: day(-i), interview_at: stage === 'interview' ? new Date(Date.now() + 2 * DAY).toISOString() : null, interview_info: stage === 'interview' ? 'Google Meet. The link comes by email.' : null,
      note: null, message: i % 2 ? null : 'I enjoy building things people use every day, and I can start in January.', education, experience, projects, skills: mine.map(s => s.name), badges: badges.map(([skill, percent]) => ({ skill, percent })),
      ...badgeScore(posts.find(p => p.id === post_id), mine, badges), email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: '+91 98765 43210',
    };
  });
  const applicant = ({ email, phone, mine, ...a }) => ({ ...structuredClone(a), contact: SHARED.includes(a.stage) ? { email, phone, resume_file: `${a.name}.pdf` } : null });
  const ownPosts = () => posts.filter(p => p.company !== NORTH && p.company.name !== NORTH.name);
  const accepting = p => p.status === 'open' && p.last_date >= day(0);
  const post = ({ company: c, ...p }) => structuredClone({ ...p, accepting: accepting(p) });
  const counts = id => { const mine = people.filter(a => a.post_id === id); return { ...Object.fromEntries(STAGES.map(s => [s, mine.filter(a => a.stage === s).length])), total: mine.length }; };
  const find = (list, id, what) => { const item = list.find(x => x.id === id); if (!item) throw new Error(`${what} not found.`); return item; };
  const row = a => ({ id: a.id, name: a.name, score: a.score, job: find(posts, a.post_id, 'Job').title, applied: a.applied, interview_at: a.interview_at });

  const myResume = id => db.resumes.find(r => r.confirmed && (!id || r.id === id));
  const matchFor = (p, id) => { const r = myResume(id); return r ? { resume_id: r.id, ...score(r, p.skills) } : null; };
  const mine = () => people.filter(a => a.mine);
  const application = a => { const p = find(posts, a.post_id, 'Job');
    return { id: a.id, post_id: p.id, title: p.title, company: p.company.name, logo: p.company.logo, accepting: accepting(p), score: a.score, stage: a.stage, applied: a.applied, updated: a.applied, interview_at: a.interview_at, interview_info: a.interview_info, contact: SHARED.includes(a.stage) ? { name: 'Ravi Shah', title: 'HR manager', email: 'ravi@example.com' } : null }; };

  return {
    getCompany: async () => { await wait(150); return { company }; },
    saveCompany: async body => { await wait(250); company = { verified: false, ...body, website: body.website && !/^http/.test(body.website) ? `https://${body.website}` : body.website }; me().name = body.contact_name; return { company }; },
    recruiterDashboard: async () => { await wait(150); const all = people.filter(a => ownPosts().some(p => p.id === a.post_id));
      return { jobs: ownPosts().length, open_jobs: ownPosts().filter(accepting).length, stages: Object.fromEntries(STAGES.map(s => [s, all.filter(a => a.stage === s).length])), new_applicants: all.filter(a => a.stage === 'applied').slice(0, 5).map(row), interviews: all.filter(a => a.stage === 'interview').map(row) }; },
    listPostings: async () => { await wait(150); return ownPosts().map(p => ({ ...post(p), applicants: counts(p.id) })); },
    getPosting: async id => { await wait(150); const p = find(ownPosts(), id, 'Job'); return { ...post(p), applicants: people.filter(a => a.post_id === id).sort((a, b) => b.score - a.score).map(applicant) }; },
    addPosting: async body => { await wait(250); const p = { ...structuredClone(body), id: ++db.id, status: 'open', posted: day(0), company: company || ACME }; posts.unshift(p); return post(p); },
    savePosting: async (id, body) => { await wait(250); const p = find(posts, id, 'Job'); Object.assign(p, structuredClone(body)); return post(p); },
    setPostingStatus: async (id, status) => { await wait(150); const p = find(posts, id, 'Job'); p.status = status; return post(p); },
    deletePosting: async id => { posts.splice(posts.indexOf(find(posts, id, 'Job')), 1); },
    findPostingSkills: async text => { await wait(700); return { skills: ['React', 'SQL', 'Python', 'Docker', 'Git', 'Excel'].filter(s => text.toLowerCase().includes(s.toLowerCase())).map((name, i) => ({ name, importance: i < 2 ? 'required' : 'preferred' })) }; },
    getApplicant: async id => { await wait(150); const a = find(people, id, 'Applicant'); const p = find(posts, a.post_id, 'Job'); return { ...applicant(a), job: p.title, required_education: p.education }; },
    setStage: async (id, { stage, interview_at = null, interview_info = null }) => { await wait(200); const a = find(people, id, 'Applicant'); a.stage = stage;
      if (stage === 'interview') Object.assign(a, { interview_at, interview_info }); else if (stage === 'applied' || stage === 'shortlisted') Object.assign(a, { interview_at: null, interview_info: null });
      const p = find(posts, a.post_id, 'Job'); return { ...applicant(a), job: p.title, required_education: p.education }; },
    saveApplicantNote: async (id, note) => { await wait(150); find(people, id, 'Applicant').note = note; return { note }; },
    applicantResumeUrl: () => 'data:text/plain,Sample%20resume',

    listOpenings: async query => { await wait(200); const q = new URLSearchParams(query); const word = (q.get('q') || '').toLowerCase();
      const jobs = posts.filter(p => accepting(p) && (!q.get('type') || p.type === q.get('type')) && (!q.get('workplace') || p.workplace === q.get('workplace')) && `${p.title} ${p.city || ''} ${p.company.name} ${p.skills.map(s => s.name)}`.toLowerCase().includes(word));
      return { has_resume: Boolean(myResume()), jobs: jobs.map(p => ({ ...post(p), company: p.company, score: matchFor(p)?.score ?? null, stage: mine().find(a => a.post_id === p.id)?.stage ?? null })) }; },
    getOpening: async (id, resumeId) => { await wait(150); const p = find(posts, id, 'Job'); const a = mine().find(x => x.post_id === id); return { ...post(p), company: p.company, match: matchFor(p, resumeId), application: a ? application(a) : null }; },
    applyTo: async (id, body) => { await wait(300); const p = find(posts, id, 'Job'); const r = myResume(body.resume_id); const { details, score: percent } = matchFor(p, body.resume_id);
      const a = { id: ++db.id, mine: true, post_id: id, name: body.name, stage: 'applied', applied: day(0), interview_at: null, interview_info: null, note: null, message: body.message, details, score: percent, education: r.parsed.education, experience: r.parsed.experience, projects: r.parsed.projects, skills: r.parsed.skills.map(s => s.name), badges: [], email: me().email, phone: body.phone };
      people.push(a); return application(a); },
    listApplications: async () => { await wait(150); return mine().map(application).reverse(); },
    withdraw: async id => { people.splice(people.indexOf(find(people, id, 'Application')), 1); },
  };
}
