// In-memory mock backend (same shapes as the agreed API).
const wait = ms => new Promise(r => setTimeout(r, ms));
const db = { users: {}, resumes: [], matches: [], roadmaps: [], interviews: [], iv: 0, id: 100 };
const SKILLS = { Python: 'languages', SQL: 'databases', React: 'frameworks', Docker: 'tools', Git: 'tools', FastAPI: 'frameworks', PostgreSQL: 'databases', AWS: 'tools', 'Node.js': 'frameworks', TypeScript: 'languages' };
const RES = { Python: 'https://docs.python.org/3/tutorial/', SQL: 'https://sqlbolt.com', Docker: 'https://docs.docker.com/get-started/', React: 'https://react.dev/learn' };
const rank = g => g.sort((a, b) => (a.importance === b.importance ? 0 : a.importance === 'required' ? -1 : 1) || (a.status === b.status ? 0 : a.status === 'missing' ? -1 : 1)).map((g, i) => ({ ...g, rank: i + 1 }));

function score(resume, skills) {
  const details = skills.map(s => {
    const r = resume.parsed.skills.find(x => x.name.toLowerCase() === s.name.toLowerCase());
    const value = !r ? 0 : r.evidence ? 1 : 0.5;
    return { skill: s.name, importance: s.importance, weight: s.importance === 'required' ? 2 : 1, value, evidence: r ? r.evidence || 'Only listed' : 'Not found in the resume' };
  });
  const tw = details.reduce((a, d) => a + d.weight, 0);
  return { details, score: tw ? Math.round(details.reduce((a, d) => a + d.weight * d.value, 0) / tw * 100) : 0 };
}

export const mockApi = {
  me: async () => ({ user: null }), resetPassword: async () => wait(300),
  signup: async (email) => { await wait(300); const u = { id: 1, email, preferences: { role: '', hours: 6 } }; db.users[email] = u; return { user: u }; },
  login: async (email) => { await wait(300); return { user: db.users[email] || { id: 1, email, preferences: { role: '', hours: 6 } } }; },
  forgot: async () => wait(300), logout: async () => {}, deleteAccount: async () => { Object.assign(db, { resumes: [], matches: [], roadmaps: [], interviews: [] }); },
  savePrefs: async p => { await wait(150); return p; },
  listResumes: async () => db.resumes,
  uploadResume: async (file) => { await wait(900); const r = { id: ++db.id, filename: file.name, confirmed: false, parsed: { education: ['B.Tech Computer Science, 2026'], experience: ['Intern, Data team (Jun\u2013Aug 2025): built ETL scripts in Python'], projects: ['Portfolio site built with React'], skills: [
      { name: 'Python', category: 'languages', evidence: 'built ETL scripts in Python' }, { name: 'SQL', category: 'databases', evidence: null },
      { name: 'React', category: 'frameworks', evidence: 'Portfolio site built with React' }, { name: 'Git', category: 'tools', evidence: null }] } }; db.resumes.unshift(r); return r; },
  saveResume: async (id, body) => { const r = db.resumes.find(x => x.id === id); Object.assign(r, body); return r; },
  deleteResume: async id => { db.resumes = db.resumes.filter(r => r.id !== id); },
  searchJobs: async q => { await wait(500); return [{ url: 'https://himalayas.app/', title: `Junior ${q}`, company: 'Example Labs', level: 'Entry-level', type: 'Full Time', date: '2026-12-01', description: 'Sample job. We need someone who knows Python, SQL and React. Docker and AWS are a plus. You will work with a small team.' }]; },
  addJob: async ({ text }) => { await wait(700); const found = Object.keys(SKILLS).filter(s => text.toLowerCase().includes(s.toLowerCase())); return { id: ++db.id, title: text.split('\n')[0].slice(0, 60), skills: found.map((name, i) => ({ name, importance: i < 3 ? 'required' : 'preferred' })) }; },
  match: async ({ resume_id, job_id, title, job_skills }) => { await wait(600); const r = db.resumes.find(x => x.id === resume_id); const s = score(r, job_skills);
    const gaps = rank(s.details.filter(d => d.value < 1).map(d => ({ skill: d.skill, status: d.value ? 'weak' : 'missing', importance: d.importance, reason: d.value ? 'Listed, but no project shows it.' : 'Not found in the resume.' })));
    const m = { match_id: ++db.id, job_id, title, date: new Date().toISOString().slice(0, 10), score: s.score, details: s.details, gaps, strong: s.details.filter(d => d.value === 1).map(d => d.skill) }; db.matches.unshift(m); return m; },
  getMatch: async id => db.matches.find(m => m.match_id === id),
  roadmap: async ({ match_id, hours, exclude = [] }) => { await wait(800); const m = db.matches.find(x => x.match_id === match_id); const gaps = m.gaps.filter(g => !exclude.includes(g.skill)); const per = Math.max(1, Math.floor(hours / 3));
    const items = gaps.map((g, i) => ({ id: ++db.id, week: Math.floor(i / 2) + 1, topic: g.skill, hours: Math.min(hours, per * 2), task: `Build a small project that uses ${g.skill}`, resource: RES[g.skill] || null, done: false }));
    const rm = { id: ++db.id, match_id, title: m.title, note: items.length > 8 ? 'Not everything fits before your target date; the highest-ranked gaps are covered first.' : '', items }; db.roadmaps.unshift(rm); return rm; },
  getRoadmaps: async () => db.roadmaps,
  tick: async (rid, iid, done) => { db.roadmaps.find(r => r.id === rid).items.find(i => i.id === iid).done = done; },
  startInterview: async ({ match_id }) => { await wait(700); const m = db.matches.find(x => x.match_id === match_id); const t = m.gaps.length ? m.gaps.map(g => g.skill) : m.strong; const qs = [...t.slice(0, 4), ...m.strong.slice(0, 1)].map((s, i) => ({ id: i + 1, skill: s, text: `Explain how you have used ${s}, and one problem you solved with it.` }));
    const iv = { id: ++db.iv, match_id, title: m.title, status: 'open', questions: qs, answers: {} }; db.interviews.unshift(iv); return iv; },
  getInterview: async id => db.interviews.find(i => i.id === id),
  answer: async (id, qid, text) => { await wait(500); const iv = db.interviews.find(i => i.id === id); const n = text.trim().split(/\s+/).filter(Boolean).length;
    iv.answers[qid] = n ? { text, correctness: Math.min(5, 1 + Math.floor(n / 25)), depth: Math.min(5, 1 + Math.floor(n / 35)), clarity: Math.min(5, 2 + Math.floor(n / 50)), reason: n < 25 ? 'Too brief to show real experience.' : 'Covers the topic with some detail.' } : { text: '', notAnswered: true };
    return iv.answers[qid]; },
  report: async id => { await wait(400); const iv = db.interviews.find(i => i.id === id); iv.status = 'done';
    const items = iv.questions.map(q => { const a = iv.answers[q.id] || { notAnswered: true }; const avg = a.notAnswered ? 0 : (a.correctness + a.depth + a.clarity) / 3; return { skill: q.skill, question: q.text, answer: a.text, avg: +avg.toFixed(1), notAnswered: !!a.notAnswered, reason: a.reason || 'No answer was given.', sample: `A strong answer names a concrete ${q.skill} project, your role, and the result.` }; });
    const done = items.filter(i => !i.notAnswered); iv.average = done.length ? +(done.reduce((a, i) => a + i.avg, 0) / done.length).toFixed(1) : 0;
    return { average: iv.average, items, strengths: items.filter(i => i.avg >= 3.5).map(i => i.skill), weak: items.filter(i => i.avg < 3.5).map(i => i.skill) }; },
  addTopics: async ({ roadmap_id, topics }) => { const rm = db.roadmaps[0]; if (!rm) return; topics.filter(t => !rm.items.some(i => i.topic === t)).forEach(t => rm.items.push({ id: ++db.id, week: rm.items.length ? rm.items[rm.items.length - 1].week : 1, topic: t, hours: 2, task: `Practise ${t} interview questions`, resource: RES[t] || null, done: false })); },
  dashboard: async () => { const m = db.matches[0]; const items = db.roadmaps.flatMap(r => r.items);
    return { history: db.matches.map(x => ({ id: x.match_id, title: x.title, score: x.score, date: x.date })), skills: m ? { strong: m.strong.length, weak: m.gaps.filter(g => g.status === 'weak').length, missing: m.gaps.filter(g => g.status === 'missing').length, title: m.title } : null,
      progress: { percent: items.length ? Math.round(items.filter(i => i.done).length / items.length * 100) : 0, next: (items.find(i => !i.done) || {}).task || null },
      interviews: db.interviews.filter(i => i.status === 'done').map(i => ({ id: i.id, title: i.title, average: i.average })), resumes: db.resumes.length }; },
};
