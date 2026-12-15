import { api } from './api';

export const dashboardModel = {
  load: () => api.dashboard(),

  /** The one thing that moves the user forward now: { text, action, page, icon }. */
  nextStep(data) {
    if (!data.resumes) return { text: 'Upload your resume to see how well you fit a job.', action: 'Upload your resume', page: 'resumes', icon: 'upload' };
    if (!data.history.length) return { text: 'Match your resume with a real job to see your score and your skill gaps.', action: 'Start a job match', page: 'openings', icon: 'target' };
    if (data.progress.next) return { text: `Next on your roadmap: ${data.progress.next}`, action: 'Continue my roadmap', page: 'roadmap', icon: 'map' };
    if (!data.progress.percent) return { text: 'Turn your skill gaps into a week-by-week learning plan.', action: 'Plan my learning', page: 'roadmap', icon: 'map' };
    return { text: 'Check what you have learned with a 10-question practice test.', action: 'Take a practice test', page: 'interview', icon: 'chat' };
  },

  /** Short numbers for the profile panel. Missing ones are null. */
  summary(data) {
    const best = list => (list.length ? Math.max(...list) : null);
    return {
      resumes: data.resumes,
      matches: data.history.length,
      bestMatch: best(data.history.map(h => h.score)),
      tests: data.interviews.length,
      bestTest: best(data.interviews.map(i => i.percent)),
      roadmap: data.progress.percent,
    };
  },
};
