import { api } from './api';

// The voice mock interview: 5 open questions, answered by speaking or typing, each scored by the AI.
export const voiceModel = {
  /** For the last job match, or for a role that the user types. */
  start: ({ matchId, role }) => api.startVoice(matchId ? { match_id: matchId } : { role: role.trim() }),
  answer: (id, index, text) => api.answerVoice(id, index, text.trim()),
  list: () => api.listVoice(),

  /** The tone of a score out of 10, for its colour. */
  tone: score => (score >= 7 ? 'good' : score >= 4 ? 'warn' : 'bad'),
};
