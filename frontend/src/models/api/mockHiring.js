// Sample data for hiring in mock mode, with the same shapes as the real API.
const DAY = 24 * 60 * 60 * 1000;
const day = days => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const STAGES = ['applied', 'shortlisted', 'interview', 'selected', 'rejected'];
const SHARED = ['shortlisted', 'interview', 'selected'];

const ACME = { name: 'Acme Software', website: 'https://example.com', industry: 'Software', size: '11-50', city: 'Ahmedabad', about: 'We build billing software for small shops in Gujarat. Twelve of us work together from one office near the river.', logo: null, verified: false };
const NORTH = { name: 'Northwind Analytics', website: 'https://example.org', industry: 'Data and analytics', size: '51-200', city: 'Pune', about: 'We help stores understand what sells and why, with clear weekly reports.', logo: null, verified: true };
const skills = (required, preferred) => [...required.map(name => ({ name, importance: 'required' })), ...preferred.map(name => ({ name, importance: 'preferred' }))];

const POSTS = [
  { id: 3, has_test: true, questions: [{ text: 'Can you work in Ahmedabad from Monday to Friday?', type: 'yesno', wanted: 'yes' }, { text: 'When can you start?', type: 'text', wanted: null }], title: 'Junior web developer', type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, openings: 2, education: 'BCA, BSc IT or similar', experience: 'fresher', posted: day(-4), last_date: day(26), skills: skills(['React', 'SQL'], ['Docker', 'Git']),
    description: 'You will build screens for our billing software with React, and store their data in a SQL database.\n\nYou will work with two senior developers who review your code every day. We care about clear code and about asking questions early.' },
  { id: 2, title: 'Data intern', type: 'internship', workplace: 'hybrid', city: 'Ahmedabad', pay_min: 8000, pay_max: null, openings: 1, education: null, experience: 'fresher', posted: day(-9), last_date: day(12), skills: skills(['Python', 'SQL'], ['Excel']),
    description: 'Help us turn sales data into weekly reports. You will clean data with Python, write SQL queries and present what you find to the team on Fridays.' },
  { id: 1, title: 'Remote reporting analyst', type: 'job', workplace: 'remote', city: null, pay_min: 350000, pay_max: 500000, pay_period: 'year', openings: 3, education: 'Any degree', experience: 'up-to-1', posted: day(-12), last_date: day(5), company: NORTH, skills: skills(['SQL', 'Excel', 'Power BI'], ['Python']),
    description: 'Build weekly reports for our clients in Power BI, and explain them in plain words. You will own three clients after the first two months.' },
].map(post => ({ pay_period: 'month', status: 'open', company: ACME, questions: [], has_test: false, ...post }));

const REASONS = { skills: 'A must-have skill was missing.', experience: 'They looked for more experience.', others: 'Other applicants fitted the job better.', filled: 'The job has been filled.', place: 'The place or the starting date did not fit.', other: null };
const OPTIONS = [['JavaScript', 'JS', 'ES6'], ['Java', 'Core Java'], ['HTML', 'HTML5'], ['CSS', 'CSS3'], ['React', 'React JS'], ['React Native'], ['Node.js', 'Node'], ['Python'], ['SQL', 'Structured Query Language'], ['MySQL'], ['Excel', 'Microsoft Excel'], ['Power BI'], ['Docker'], ['Git', 'Version control'], ['UI/UX Design', 'UI/UX'], ['CI/CD']].map(([name, ...also]) => ({ name, also }));
// [what the applicant of post 3 answers and how the test went]
const EXTRA = { 'Asha Verma': { answers: ['yes', 'From 5 January'], test: { percent: 80, correct: 8, total: 10, leaves: 0 } }, 'Rohan Mehta': { answers: ['no', 'After my exams in March'], test: { percent: 50, correct: 5, total: 10, leaves: 3 } }, 'Fatima Khan': { answers: ['yes', 'Any day'], interview_reply: 'change', interview_reply_note: 'I have an exam that morning. After 2 pm, or any time the next day, suits me.' } };
const answersTo = (post, answers) => post.questions.map((q, i) => ({ question: q.text, type: q.type, answer: answers[i], fits: q.wanted ? answers[i] === q.wanted : null }));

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
    const home = posts.find(p => p.id === post_id); const { answers, ...extra } = (post_id === 3 && EXTRA[name]) || {};
    return {
      interview_reply: null, interview_reply_note: null, decision: { reason: null, message: null }, reached: stage, test: null, invited: false, messages: [], ...extra, answers: answers ? answersTo(home, answers) : [],
      id: i + 1, post_id, name, stage, applied: day(-i), interview_at: stage === 'interview' ? new Date(Date.now() + 2 * DAY).toISOString() : null, interview_info: stage === 'interview' ? 'Google Meet. The link comes by email.' : null,
      note: null, message: i % 2 ? null : 'I enjoy building things people use every day, and I can start in January.', education, experience, projects, skills: mine.map(s => s.name), badges: badges.map(([skill, percent]) => ({ skill, percent })),
      ...badgeScore(posts.find(p => p.id === post_id), mine, badges), email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: '+91 98765 43210',
    };
  });
  const unreadFor = (a, recruiter) => a.messages.filter(m => m.recruiter !== recruiter && !m.read).length;
  const applicant = ({ email, phone, mine, messages, reached, ...a }) => ({ ...structuredClone(a), test: a.test?.questions ? null : structuredClone(a.test), unread: SHARED.includes(a.stage) ? unreadFor({ messages }, true) : 0, resume_file: `${a.name}.pdf`, contact: SHARED.includes(a.stage) ? { email, phone } : null });
  const ownPosts = () => posts.filter(p => p.company !== NORTH && p.company.name !== NORTH.name);
  const accepting = p => p.status === 'open' && p.last_date >= day(0);
  const post = ({ company: c, ...p }) => structuredClone({ ...p, accepting: accepting(p) });
  const counts = id => { const mine = people.filter(a => a.post_id === id); return { ...Object.fromEntries(STAGES.map(s => [s, mine.filter(a => a.stage === s).length])), total: mine.length }; };
  const find = (list, id, what) => { const item = list.find(x => x.id === id); if (!item) throw new Error(`${what} not found.`); return item; };
  const row = a => ({ id: a.id, name: a.name, score: a.score, job: find(posts, a.post_id, 'Job').title, applied: a.applied, interview_at: a.interview_at, interview_reply: a.interview_reply });
  const page = a => { const p = find(posts, a.post_id, 'Job'); return { ...applicant(a), job: p.title, required_education: p.education, has_test: p.has_test }; };
  const publicPost = p => ({ ...post(p), questions: p.questions.map(({ text, type }) => ({ text, type })) });

  const myResume = id => db.resumes.find(r => r.confirmed && (!id || r.id === id));
  const matchFor = (p, id) => { const r = myResume(id); return r ? { resume_id: r.id, ...score(r, p.skills) } : null; };
  const mine = () => people.filter(a => a.mine);
  const application = a => { const p = find(posts, a.post_id, 'Job');
    return { id: a.id, post_id: p.id, title: p.title, company: p.company.name, logo: p.company.logo, accepting: accepting(p), score: a.score, stage: a.stage, applied: a.applied, updated: a.applied, interview_at: a.interview_at, interview_info: a.interview_info, interview_reply: a.interview_reply, interview_reply_note: a.interview_reply_note, decision: a.decision, missing: a.details.filter(d => d.value < 1).map(d => d.skill), unread: unreadFor(a, false), chat: SHARED.includes(a.stage) || a.messages.length > 0,
      test: a.test ? { state: a.test.questions ? 'started' : 'done', percent: a.test.percent ?? null } : p.has_test && a.stage !== 'selected' && a.stage !== 'rejected' ? { state: 'waiting', percent: null } : null, contact: SHARED.includes(a.stage) ? { name: 'Ravi Shah', title: 'HR manager', email: 'ravi@example.com' } : null }; };

  // One person who fits each job and has not applied. The sample job seeker can be found too, if they turned it on.
  let open = false;
  const invites = [{ id: 1, post_id: 1, message: 'Your SQL and Excel skills fit our team. We would like to hear from you.', date: day(-1) }];
  const crowd = new Map();
  const candidates = id => { if (!crowd.has(id)) { const p = find(posts, id, 'Job'); const make = (code, mine) => ({ code, ...badgeScore(p, mine, []), invitation: null });
    crowd.set(id, [make('a1', p.skills.slice(0, 3).map(s => ({ name: s.name, evidence: 'x' }))), make('b2', p.skills.slice(0, 2).map((s, i) => ({ name: s.name, evidence: i ? null : 'x' })))]); } return crowd.get(id); };
  const chat = (side, id) => { const a = find(people, id, 'Application'); const recruiter = side === 'applicants'; return { a, recruiter, shape: m => ({ id: m.id, text: m.text, date: m.date, mine: m.recruiter === recruiter }) }; };
  const testOf = id => { const a = find(people, id, 'Application'); const p = find(posts, a.post_id, 'Job'); const t = a.test; const done = t && !t.questions;
    return { title: p.title, minutes: 15, started: Boolean(t), result: done ? { percent: t.percent, correct: t.correct, total: t.total } : null, ...(t && !done && { seconds_left: Math.max(0, Math.round((t.ends - Date.now()) / 1000)), questions: t.questions.map(({ skill, text, options }) => ({ skill, text, options })), chosen: t.chosen, leaves: t.leaves }) }; };

  return {
    skillOptions: async () => OPTIONS,
    saveTemplate: async (kind, text) => { await wait(150); company.templates = { ...company.templates, [kind]: text }; return { templates: company.templates }; },
    getCandidates: async id => { await wait(250); return { accepting: accepting(find(posts, id, 'Job')), candidates: structuredClone(candidates(id)).map(c => ({ ...c, details: c.details.map(({ evidence, ...d }) => d) })) }; },
    inviteCandidate: async (id, code) => { await wait(250); candidates(id).find(c => c.code === code).invitation = 'sent'; return { invitation: 'sent' }; },
    getMessages: async (side, id) => { await wait(120); const { a, recruiter, shape } = chat(side, id); const isOpen = SHARED.includes(a.stage); if (recruiter && !isOpen) return { open: false, messages: [] }; a.messages.forEach(m => { if (m.recruiter !== recruiter) m.read = true; }); return { open: isOpen, messages: a.messages.map(shape) }; },
    sendMessage: async (side, id, text) => { await wait(150); const { a, recruiter, shape } = chat(side, id); const m = { id: ++db.id, recruiter, text: text.trim(), date: new Date().toISOString(), read: false }; a.messages.push(m); return shape(m); },
    replyInterview: async (id, { reply, note }) => { await wait(200); const a = find(people, id, 'Application'); Object.assign(a, { interview_reply: reply, interview_reply_note: reply === 'change' ? note : null }); return application(a); },
    jobTestInfo: async id => { await wait(120); const { title, minutes, started, result } = testOf(id); return { title, minutes, started, result }; },
    startJobTest: async id => { await wait(700); const a = find(people, id, 'Application'); if (!a.test) { const asked = find(posts, a.post_id, 'Job').skills.filter(s => s.importance === 'required');
      a.test = { leaves: 0, ends: Date.now() + 15 * 60_000, chosen: Array(10).fill(null), questions: Array.from({ length: 10 }, (_, i) => { const { name } = asked[i % asked.length]; const correct = (i * 3 + 1) % 4; const options = ['A common mistake', 'Something unrelated', 'An outdated idea'].map(o => `${o} about ${name}`); options.splice(correct, 0, `The right answer about ${name}`); return { skill: name, text: `${name} question ${i + 1}: which statement is correct?`, options, correct }; }) }; } return testOf(id); },
    saveJobTest: async (id, { chosen, leaves, finish }) => { await wait(80); const a = find(people, id, 'Application'); const t = a.test; if (t.questions) { Object.assign(t, { chosen, leaves }); if (finish) { const correct = t.questions.filter((q, i) => q.correct === chosen[i]).length; a.test = { percent: correct * 10, correct, total: 10, leaves }; } } return { result: testOf(id).result }; },
    listInvitations: async () => { await wait(120); return invites.filter(i => !mine().some(a => a.post_id === i.post_id)).map(({ post_id, ...i }) => { const p = find(posts, post_id, 'Job'); return { ...i, job: { ...publicPost(p), company: p.company } }; }); },
    declineInvitation: async id => { invites.splice(invites.findIndex(i => i.id === id), 1); },
    getVisibility: async () => { await wait(80); return { open }; }, setVisibility: async on => { await wait(150); open = on; return { open }; },
    getCompany: async () => { await wait(150); return { company }; },
    verifyCompany: async () => { await wait(300); return { verified: false, sent_to: company.contact_email }; },
    confirmCompany: async code => { await wait(300); if (code !== '123456') throw new Error('That code is wrong or has expired. Ask for a new one. (The demo code is 123456.)'); company.verified = true; return { verified: true }; },
    saveCompany: async body => { await wait(250); company = { verified: false, templates: {}, ...company, ...body, website: body.website && !/^http/.test(body.website) ? `https://${body.website}` : body.website }; me().name = body.contact_name; return { company }; },
    recruiterDashboard: async () => { await wait(150); const all = people.filter(a => ownPosts().some(p => p.id === a.post_id));
      return { jobs: ownPosts().length, open_jobs: ownPosts().filter(accepting).length, stages: Object.fromEntries(STAGES.map(s => [s, all.filter(a => a.stage === s).length])), new_applicants: all.filter(a => a.stage === 'applied').slice(0, 5).map(row), interviews: all.filter(a => a.stage === 'interview').map(row),
        charts: { reached: STAGES.slice(0, 4).map((stage, i) => ({ stage, count: all.filter(a => STAGES.indexOf(a.reached) >= i).length })),
          jobs: ownPosts().map(p => ({ id: p.id, title: p.title, applicants: counts(p.id).total })).filter(j => j.applicants).sort((a, b) => b.applicants - a.applicants).slice(0, 6),
          gaps: [...new Set(all.flatMap(a => a.details.map(d => d.skill)))].map(skill => { const asked = all.flatMap(a => a.details.filter(d => d.skill === skill)); return { skill, asked: asked.length, missing: asked.filter(d => !d.value).length }; }).filter(g => g.missing).sort((a, b) => b.missing - a.missing).slice(0, 6),
          days: Array.from({ length: 14 }, (_, i) => day(i - 13)).map(d => ({ day: d, count: all.filter(a => a.applied === d).length })),
          scores: [['good', 70, 101], ['warn', 40, 70], ['bad', 0, 40]].map(([band, from, to]) => ({ band, count: all.filter(a => a.score >= from && a.score < to).length })) } }; },
    listPostings: async () => { await wait(150); return ownPosts().map(p => ({ ...post(p), applicants: counts(p.id) })); },
    getPosting: async id => { await wait(150); const p = find(ownPosts(), id, 'Job'); return { ...post(p), applicants: people.filter(a => a.post_id === id).sort((a, b) => b.score - a.score).map(applicant) }; },
    addPosting: async body => { await wait(250); const p = { ...structuredClone(body), id: ++db.id, status: 'open', posted: day(0), company: company || ACME }; posts.unshift(p); return post(p); },
    savePosting: async (id, body) => { await wait(250); const p = find(posts, id, 'Job'); Object.assign(p, structuredClone(body)); return post(p); },
    setPostingStatus: async (id, status) => { await wait(150); const p = find(posts, id, 'Job'); p.status = status; return post(p); },
    deletePosting: async id => { posts.splice(posts.indexOf(find(posts, id, 'Job')), 1); },
    findPostingSkills: async text => { await wait(700); return { skills: ['React', 'SQL', 'Python', 'Docker', 'Git', 'Excel'].filter(s => text.toLowerCase().includes(s.toLowerCase())).map((name, i) => ({ name, importance: i < 2 ? 'required' : 'preferred' })) }; },
    getApplicant: async id => { await wait(150); return page(find(people, id, 'Applicant')); },
    setStage: async (id, { stage, interview_at = null, interview_info = null, reason, message = null }) => { await wait(200); const a = find(people, id, 'Applicant'); a.stage = stage;
      if (STAGES.indexOf(stage) < 4 && STAGES.indexOf(stage) > STAGES.indexOf(a.reached)) a.reached = stage;
      a.decision = { reason: stage === 'rejected' ? REASONS[reason] || null : null, message: stage === 'selected' || stage === 'rejected' ? message : null };
      if (stage !== 'selected' && stage !== 'rejected') Object.assign(a, { interview_reply: null, interview_reply_note: null });
      if (stage === 'interview') Object.assign(a, { interview_at, interview_info }); else if (stage === 'applied' || stage === 'shortlisted') Object.assign(a, { interview_at: null, interview_info: null });
      return page(a); },
    saveApplicantNote: async (id, note) => { await wait(150); find(people, id, 'Applicant').note = note; return { note }; },
    applicantResumeUrl: () => 'data:text/plain,Sample%20resume',

    listOpenings: async query => { await wait(200); const q = new URLSearchParams(query); const word = (q.get('q') || '').toLowerCase();
      const jobs = posts.filter(p => accepting(p) && (!q.get('type') || p.type === q.get('type')) && (!q.get('workplace') || p.workplace === q.get('workplace')) && `${p.title} ${p.city || ''} ${p.company.name} ${p.skills.map(s => s.name)}`.toLowerCase().includes(word));
      return { has_resume: Boolean(myResume()), jobs: jobs.map(p => ({ ...publicPost(p), company: p.company, score: matchFor(p)?.score ?? null, stage: mine().find(a => a.post_id === p.id)?.stage ?? null })) }; },
    getOpening: async (id, resumeId) => { await wait(150); const p = find(posts, id, 'Job'); const a = mine().find(x => x.post_id === id); return { ...publicPost(p), company: p.company, match: matchFor(p, resumeId), application: a ? application(a) : null }; },
    applyTo: async (id, body) => { await wait(300); const p = find(posts, id, 'Job'); const r = myResume(body.resume_id); const { details, score: percent } = matchFor(p, body.resume_id);
      const a = { interview_reply: null, interview_reply_note: null, decision: { reason: null, message: null }, reached: 'applied', test: null, invited: invites.some(i => i.post_id === id), messages: [], answers: answersTo(p, body.answers || []), id: ++db.id, mine: true, post_id: id, name: body.name, stage: 'applied', applied: day(0), interview_at: null, interview_info: null, note: null, message: body.message, details, score: percent, education: r.parsed.education, experience: r.parsed.experience, projects: r.parsed.projects, skills: r.parsed.skills.map(s => s.name), badges: [], email: me().email, phone: body.phone };
      people.push(a); return application(a); },
    reportOpening: async () => { await wait(250); return { detail: 'Thank you. We will check this job.' }; },
    listApplications: async () => { await wait(150); return mine().map(application).reverse(); },
    withdraw: async id => { people.splice(people.indexOf(find(people, id, 'Application')), 1); },

    // Payments: no Razorpay in the demo. "mock" orders are paid straight away.
    getPayments: async () => { await wait(150); const premium = Boolean(me().premium); const lim = (used, free, paid) => ({ used, limit: premium ? paid : free });
      return { enabled: true, plans: { premium: { amount: 99, days: 30, title: 'SkillSetu Premium, 30 days', for: 'seeker' }, featured: { amount: 199, days: 30, title: 'Featured job, 30 days', for: 'recruiter' } },
        payments: db.payments || [], usage: me().accountType === 'seeker' ? { premium, premium_until: premium ? new Date(Date.now() + 30 * 864e5).toISOString() : null, limits: { interview: lim(1, 3, 30), voice: lim(0, 2, 20), improve: lim(2, 3, 30), cover: lim(0, 3, 30) } } : null }; },
    createOrder: async (plan, postId) => { await wait(300); db.order = { plan, postId }; return { key_id: 'mock', order_id: `order_mock${++db.id}`, amount: plan === 'premium' ? 9900 : 19900, currency: 'INR', title: plan === 'premium' ? 'SkillSetu Premium, 30 days' : 'Featured job, 30 days' }; },
    verifyPayment: async () => { await wait(300); const { plan, postId } = db.order; if (plan === 'premium') me().premium = true; else find(posts, postId, 'Job').featured = true;
      const payment = { id: ++db.id, plan, title: plan === 'premium' ? 'SkillSetu Premium, 30 days' : 'Featured job, 30 days', job: postId ? find(posts, postId, 'Job').title : null, amount: plan === 'premium' ? 99 : 199, status: 'paid', date: new Date().toISOString() };
      (db.payments ||= []).unshift(payment); return { payment, already: false }; },

    // The Admin panel, with sample data.
    adminOverview: async () => { await wait(200); return { users: { seekers: 128, recruiters: 14, blocked: 1, premium: 9 }, jobs: { open: 23, paused: 2, closed: 11, review: 1 }, companies: { verified: 8, unverified: 6 }, applications: 312, revenue: { rupees: 2487, payments: 13 }, reported_jobs: 1, feedback: { count: 21, average: 4.3 }, signups: Array.from({ length: 14 }, (_, i) => ({ day: day(i - 13), count: [2, 4, 3, 6, 5, 8, 4, 7, 9, 6, 11, 8, 10, 12][i] })) }; },
    adminReports: async () => { await wait(150); return (db.adminReports ||= [{ id: 901, title: 'Work from home data entry', description: 'Earn daily from home. Contact on the number given after selection. Limited seats.', status: 'review', company: { name: 'QuickJobs Hub', verified: false, website: null, email: 'hr.quickjobs@example.com' }, reports: [['money', 'They asked for a ₹1500 kit fee on the phone.'], ['fake', null], ['contact', 'Told me to message on WhatsApp.']].map(([reason, note], i) => ({ reason, note, by: `seeker${i + 1}@example.com`, date: day(-i) })) }]).filter(r => r.reports.length); },
    adminJob: async (id, action) => { await wait(200); const r = db.adminReports.find(x => x.id === id); r.status = action === 'restore' ? 'open' : 'closed'; if (action === 'restore') r.reports = []; return { status: r.status }; },
    adminCompanies: async () => { await wait(150); return (db.adminCompanies ||= [['Acme Software', true], ['QuickJobs Hub', false], ['Bright Retail', false]].map(([name, verified], i) => ({ id: i + 1, name, website: verified ? 'https://acme.example.com' : null, industry: 'Software', city: 'Ahmedabad', contact_email: `hr@${name.split(' ')[0].toLowerCase()}.example.com`, account_email: `hr${i}@example.com`, blocked: false, verified, jobs: 3 - i, created: day(-10 * i) }))); },
    adminVerify: async (id, verified) => { await wait(150); db.adminCompanies.find(c => c.id === id).verified = verified; return { verified }; },
    adminUsers: async () => { await wait(150); return (db.adminUsers ||= [['asha@example.com', 'seeker'], ['hr@acme.example', 'recruiter'], ['ravi@example.com', 'seeker'], ['hr.quickjobs@example.com', 'recruiter']].map(([email, type], i) => ({ id: i + 1, email, name: email.split('@')[0], type, confirmed: true, blocked: false, premium: i === 0, admin: false, applications: type === 'seeker' ? 4 - i : 0, created: day(-3 * i) }))); },
    adminBlock: async (id, blocked) => { await wait(150); db.adminUsers.find(u => u.id === id).blocked = blocked; return { blocked }; },
    adminPayments: async () => { await wait(150); return [{ id: 1, plan: 'premium', amount: 99, status: 'paid', order_id: 'order_demo1', payment_id: 'pay_demo1', email: 'asha@example.com', job: null, date: new Date().toISOString() }, { id: 2, plan: 'featured', amount: 199, status: 'paid', order_id: 'order_demo2', payment_id: 'pay_demo2', email: 'hr@acme.example', job: 'Junior web developer', date: new Date(Date.now() - 864e5).toISOString() }]; },
    adminFeedback: async () => { await wait(150); return [{ id: 1, rating: 5, topic: 'like', message: 'The roadmap helped me plan my weeks.', email: 'asha@example.com', date: day(0) }, { id: 2, rating: 3, topic: 'idea', message: 'Please add more mock interview topics.', email: 'ravi@example.com', date: day(-2) }]; },
  };
}
