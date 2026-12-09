import { http } from './httpClient';

export const realApi = {
  me: () => http('GET', '/auth/me'),
  signup: (e, p) => http('POST', '/auth/signup', { email: e, password: p }), login: (e, p) => http('POST', '/auth/login', { email: e, password: p }),
  forgot: e => http('POST', '/auth/forgot-password', { email: e }),
  resetPassword: (token, p) => http('POST', '/auth/reset-password', { token, new_password: p }),
  logout: () => http('POST', '/auth/logout'), deleteAccount: () => http('DELETE', '/users/me'),
  savePrefs: p => http('PUT', '/users/me/preferences', p),
  listResumes: () => http('GET', '/resumes'), uploadResume: f => { const d = new FormData(); d.append('file', f); return http('POST', '/resumes', d); },
  saveResume: (id, b) => http('PUT', `/resumes/${id}`, b), deleteResume: id => http('DELETE', `/resumes/${id}`),
  searchJobs: (q, beginner) => http('GET', `/job-search?${new URLSearchParams({ q, ...(beginner && { beginner: true }) })}`),
  addJob: b => http('POST', '/jobs', b), match: b => http('POST', '/matches', b), getMatch: id => http('GET', `/matches/${id}/gaps`),
  roadmap: b => http('POST', '/roadmaps', b), getRoadmaps: () => http('GET', '/roadmaps'), tick: (rid, iid, done) => http('PATCH', `/roadmaps/${rid}/items/${iid}`, { done }),
  startInterview: b => http('POST', '/interviews', b), getInterview: id => http('GET', `/interviews/${id}`),
  answer: (id, qid, choice) => http('POST', `/interviews/${id}/answers`, { question_id: qid, choice }), report: id => http('GET', `/interviews/${id}/report`),
  listResults: () => http('GET', '/interviews'),
  addTopics: b => http('POST', '/roadmaps/topics', b), dashboard: () => http('GET', '/dashboard'),
};
