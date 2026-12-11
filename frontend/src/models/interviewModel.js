import { api } from './api';

const PROGRESS_KEY = 'iv';

export const interviewModel = {
  start: matchId => api.startInterview({ match_id: matchId }),
  // 10 questions on one skill. 80% or more earns its badge.
  startSkill: skill => api.startSkillTest(skill),
  get: id => api.getInterview(id),
  choose: (id, questionId, choice) => api.answer(id, questionId, choice),
  // Asking for the report finishes the test.
  getReport: id => api.report(id),
  listResults: () => api.listResults(),
  // A new test on the skills that were wrong in a finished one.
  retry: id => api.retryInterview(id),

  // Where to go on after a page refresh: the first question without an answer.
  firstUnanswered: ({ questions }) => {
    const i = questions.findIndex(q => q.chosen === null);
    return i < 0 ? questions.length - 1 : i;
  },

  // The open test survives a page refresh.
  loadProgress: () => JSON.parse(sessionStorage.getItem(PROGRESS_KEY) || 'null')?.id ?? null,
  saveProgress: id => sessionStorage.setItem(PROGRESS_KEY, JSON.stringify({ id })),
  clearProgress: () => sessionStorage.removeItem(PROGRESS_KEY),
};
