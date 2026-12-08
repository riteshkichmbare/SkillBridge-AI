import { api } from './api';

export const matchModel = {
  get: id => api.getMatch(id),

  // Returns an error message, or '' when the text is long enough.
  validateJobText: text =>
    (text.trim().length < 80 ? 'Paste the full job description (at least a few sentences).' : ''),

  extractJob: text => api.addJob({ text }),

  calculate: (resumeId, job) =>
    api.match({
      resume_id: +resumeId,
      job_id: job.id,
      title: job.title,
      job_skills: job.skills.filter(s => s.name.trim()),
    }),

  newSkill: () => ({ name: '', importance: 'required' }),
};
