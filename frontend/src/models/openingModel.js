import { api } from './api';
import { jobSearchModel } from './jobSearchModel';

const byDate = (a, b) => b.date.localeCompare(a.date);
// Jobs from other websites have no score, so they come after the ones that do.
const byScore = (a, b) => (b.job.score ?? -1) - (a.job.score ?? -1);

// The job whose "Apply" button was pressed in the list. Its page opens at the form.
let applyingTo = null;

// Jobs posted on SkillSetu, for job seekers.
export const openingModel = {
  /** { jobs, has_resume }. Filters that are empty are left out. */
  search: filters => api.listOpenings(new URLSearchParams(Object.entries(filters).filter(([, value]) => value.trim())).toString()),
  /** What to look for on other websites, which need a word: the search, else the user's goal. */
  webQuery: (q, prefs) => q.trim() || prefs?.role?.trim() || 'Developer',

  /**
   * Jobs posted here and jobs from Himalayas in one list of { source, key, date, job }.
   * Jobs from Himalayas are all remote.
   */
  combine(posted, web, { type, workplace, place, source, sort }) {
    const remote = jobSearchModel.isRemote(place);
    const city = place.trim().toLowerCase();
    const near = job => !city || job.workplace === 'remote' || (!remote && (job.city || '').toLowerCase().includes(city));
    const list = [
      ...posted.filter(near).map(job => ({ source: 'skillsetu', key: `s${job.id}`, date: job.posted, job })),
      ...web
        .filter(job => (!workplace || workplace === 'remote') && (!type || (type === 'internship') === /intern/i.test(job.type)))
        .map(job => ({ source: 'himalayas', key: job.url, date: job.date, job })),
    ].filter(item => !source || item.source === source).sort(byDate);
    return sort === 'match' ? list.sort(byScore) : list;
  },

  startApplying: id => { applyingTo = id; },
  isApplying(id) {
    const yes = applyingTo === id;
    applyingTo = null;
    return yes;
  },

  get: (id, resumeId) => api.getOpening(id, resumeId),

  /** A name to start with. New accounts are named after their email, which is not a name to send to a company. */
  startName: ({ name, email }) => (!name || name.includes('@') || name === email?.split('@')[0] ? '' : name),
  startPhone: async () => (await api.getProfile()).details?.phone || '',

  apply(id, { resumeId, name, phone, message, agree, answers }) {
    if (answers.some(a => !a?.trim())) throw new Error("Answer all of the company's questions.");
    if (!name.trim()) throw new Error('Enter your full name.');
    if (!agree) throw new Error('Tick the box to agree to share these details.');
    return api.applyTo(id, { resume_id: Number(resumeId), name, phone, message, agree, answers });
  },

  /** Tells SkillSetu that a job looks fake. Reports from several people hide it until it is checked. */
  report: (id, reason, note) => api.reportOpening(id, { reason, note }),

  applications: () => api.listApplications(),
  withdraw: id => api.withdraw(id),
  /** `reply` is accept, or change with the times that suit them. */
  replyInterview: (id, reply, note = '') => api.replyInterview(id, { reply, note }),

  invitations: () => api.listInvitations(),
  decline: id => api.declineInvitation(id),
  /** May companies find this job seeker, without a name? */
  visible: async () => (await api.getVisibility()).open,
  setVisible: async open => (await api.setVisibility(open)).open,
};
