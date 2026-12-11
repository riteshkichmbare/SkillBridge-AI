import { api } from './api';
import { interviewModel } from './interviewModel';

// Like the server: "Node.js", "node js" and "NodeJS" are the same skill.
const key = name => name.toLowerCase().replace(/[\s._-]+/g, '') || name.toLowerCase();

/** Skill badges: a skill test passed with 80% or more makes the skill "Verified". */
export const badgeModel = {
  /** `{ pass_mark, badges: [{ skill, percent, date, interview_id }], suggestions: [{ skill, from }] }` */
  load: () => api.listBadges(),

  /** Starts a skill test and keeps it open across a page refresh. Then go to the Interview page. */
  async startTest(skill) {
    const test = await interviewModel.startSkill(skill);
    interviewModel.saveProgress(test.id);
    return test;
  },

  find: (badges, skill) => (badges || []).find(b => key(b.skill) === key(skill)) || null,

  /** Skills in a match that were verified after it was scored, so a new score would be higher. */
  newSince: (match, badges) =>
    (match?.details || []).filter(d => !d.verified && d.value < 1 && badgeModel.find(badges, d.skill)).map(d => d.skill),

  /** A word for the score on a badge. */
  level: percent => (percent >= 100 ? 'Perfect score' : percent >= 90 ? 'Excellent' : 'Passed'),

  /** "Earned 10 Dec 2026" */
  earned: date => `Earned ${new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
};
