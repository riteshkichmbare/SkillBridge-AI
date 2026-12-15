import { api } from './api';

export const MAX_QUESTION = 500;
const MAX_HISTORY = 6;

export const supportModel = {
  // Shown as buttons before the first question.
  EXAMPLES: ['How do I start?', 'How is my match score worked out?', 'How do I get a Verified badge?'],
  RECRUITER_EXAMPLES: ['How do I post a job?', 'How are applicants sorted?', 'When can I see an email or phone number?'],

  // The last few messages go along, so "how do I do that?" makes sense. Returns { answer, left }.
  ask: (question, messages) => api.askSupport(question, messages.slice(-MAX_HISTORY).map(({ from, text }) => ({ from, text }))),
};
