import { api } from './api';

const query = (q, filter) => new URLSearchParams({ q: q.trim(), filter }).toString();

// The Admin panel. The server allows it only for the emails in ADMIN_EMAILS.
export const adminModel = {
  overview: () => api.adminOverview(),
  reports: () => api.adminReports(),
  /** `action` is restore (the job is fine) or remove (it breaks the rules). */
  decide: (id, action) => api.adminJob(id, action),
  companies: (q = '', filter = '') => api.adminCompanies(query(q, filter)),
  verify: (id, verified) => api.adminVerify(id, verified),
  users: (q = '', filter = '') => api.adminUsers(query(q, filter)),
  block: (id, blocked) => api.adminBlock(id, blocked),
  payments: () => api.adminPayments(),
  feedback: () => api.adminFeedback(),
};

export const REPORT_REASON_TEXT = {
  money: 'Asks for money, an OTP or bank details',
  fake: 'Company or job looks fake',
  contact: 'Sends people to WhatsApp or another site',
  wrong: 'Wrong details, or not a real job',
  other: 'Something else',
};
