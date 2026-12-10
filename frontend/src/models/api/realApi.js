import { http } from './httpClient';

export const realApi = {
  me: () => http('GET', '/auth/me'),
  signup: (e, p) => http('POST', '/auth/signup', { email: e, password: p }), login: (e, p) => http('POST', '/auth/login', { email: e, password: p }),
  forgot: e => http('POST', '/auth/forgot-password', { email: e }),
  resetPassword: (token, p) => http('POST', '/auth/reset-password', { token, new_password: p }),
  providers: () => http('GET', '/auth/providers'),
  // Better Auth sends the browser to Google or GitHub, which send it back to the app.
  socialLogin: provider => http('POST', '/auth/sign-in/social', { provider, callbackURL: '/', errorCallbackURL: '/', disableRedirect: true }),
  verifyCode: code => http('POST', '/auth/two-factor/verify-totp', { code }),
  verifyBackupCode: code => http('POST', '/auth/two-factor/verify-backup-code', { code }),
  enableTwoFactor: password => http('POST', '/auth/two-factor/enable', password ? { password } : {}),
  disableTwoFactor: password => http('POST', '/auth/two-factor/disable', password ? { password } : {}),
  logout: () => http('POST', '/auth/logout'), deleteAccount: () => http('DELETE', '/users/me'),
  savePrefs: p => http('PUT', '/users/me/preferences', p), saveProfile: b => http('PUT', '/users/me/profile', b),
  getProfile: () => http('GET', '/users/me/profile'),
  listResumes: () => http('GET', '/resumes'), uploadResume: f => { const d = new FormData(); d.append('file', f); return http('POST', '/resumes', d); },
  saveResume: (id, b) => http('PUT', `/resumes/${id}`, b), deleteResume: id => http('DELETE', `/resumes/${id}`),
  searchJobs: (q, beginner) => http('GET', `/job-search?${new URLSearchParams({ q, ...(beginner && { beginner: true }) })}`),
  addJob: b => http('POST', '/jobs', b), match: b => http('POST', '/matches', b), getMatch: id => http('GET', `/matches/${id}/gaps`),
  roadmap: b => http('POST', '/roadmaps', b), getRoadmaps: () => http('GET', '/roadmaps'), tick: (rid, iid, done) => http('PATCH', `/roadmaps/${rid}/items/${iid}`, { done }),
  startInterview: b => http('POST', '/interviews', b), getInterview: id => http('GET', `/interviews/${id}`),
  answer: (id, qid, choice) => http('POST', `/interviews/${id}/answers`, { question_id: qid, choice }), report: id => http('GET', `/interviews/${id}/report`),
  listResults: () => http('GET', '/interviews'), retryInterview: id => http('POST', `/interviews/${id}/retry`),
  addTopics: b => http('POST', '/roadmaps/topics', b), dashboard: () => http('GET', '/dashboard'),
  notifications: () => http('GET', '/notifications'), readNotifications: ids => http('POST', '/notifications/read', ids ? { ids } : {}),
  notificationSettings: byEmail => http('PUT', '/notifications/settings', { byEmail }),
};
