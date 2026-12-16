import { api } from './api';

const UNTITLED = 'Untitled job';

export const matchModel = {
  get: id => api.getMatch(id),
  // Scores the same resume and job again, with the skills verified since. Returns a new match.
  recheck: id => api.recheckMatch(id),

  // Every match as { id, title, score, date }, newest first.
  history: async () => (await api.dashboard()).history || [],

  // The newest match, or null. The dashboard lists matches newest first.
  async latest() {
    const { history } = await api.dashboard();
    return history?.length ? api.getMatch(history[0].id) : null;
  },

  // Returns an error message, or '' when the text is long enough.
  validateJobText: text =>
    (text.trim().length < 80 ? 'Paste the full job description (at least a few sentences).' : ''),

  // The AI uses UNTITLED when the text has no title. Then the job takes the title from the
  // search: the job that was picked, or the role that was typed.
  async extractJob(text, knownTitle = '') {
    const job = await api.addJob({ text });
    return job.title === UNTITLED && knownTitle ? { ...job, title: knownTitle } : job;
  },

  calculate: (resumeId, job) =>
    api.match({
      resume_id: +resumeId,
      job_id: job.id,
      title: job.title.trim(),
      job_skills: job.skills.filter(s => s.name.trim()),
    }),

  newSkill: () => ({ name: '', importance: 'required' }),
};
