import { api } from './api';

const PROGRESS_KEY = 'iv';
const DRAFT_KEY = 'draft';

export const interviewModel = {
  start: matchId => api.startInterview({ match_id: matchId }),
  get: id => api.getInterview(id),
  submitAnswer: (id, questionId, text) => api.answer(id, questionId, text),
  getReport: id => api.report(id),

  // Progress and the draft answer survive a page refresh.
  loadProgress: () => JSON.parse(sessionStorage.getItem(PROGRESS_KEY) || 'null'),
  saveProgress: (id, idx) => sessionStorage.setItem(PROGRESS_KEY, JSON.stringify({ id, idx })),
  clearProgress: () => sessionStorage.removeItem(PROGRESS_KEY),
  loadDraft: () => sessionStorage.getItem(DRAFT_KEY) || '',
  saveDraft: text => sessionStorage.setItem(DRAFT_KEY, text),
  clearDraft: () => sessionStorage.removeItem(DRAFT_KEY),
};
