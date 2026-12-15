import { api } from './api';

// A role to search, from the footer or a notification. The Jobs page runs it when it opens.
let pending = '';
// A job chosen in the list of jobs. The "Match a job" page matches it when it opens.
let pendingJob = null;

const slug = text => text.trim().toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || [];

export const jobSearchModel = {
  setPending: role => { pending = role.trim(); },
  takePending() {
    const taken = pending;
    pending = '';
    return taken;
  },

  setPendingJob: job => { pendingJob = job; },
  takePendingJob() {
    const taken = pendingJob;
    pendingJob = null;
    return taken;
  },

  search: (role, beginner) => api.searchJobs(role.trim(), beginner),

  // The text that the match is made from.
  // A job posted here has a company with more than a name.
  toText: ({ title, company, description }) => `${title}\n${company.name ?? company}\n${description}`,

  // Places people often pick, offered as suggestions in the location boxes.
  PLACES: ['Remote', 'Bengaluru', 'Hyderabad', 'Pune', 'Chennai', 'Mumbai', 'Delhi NCR', 'Noida', 'Gurugram', 'Kolkata', 'Ahmedabad', 'Kochi'],

  // Empty means anywhere in India. "Remote", "WFH" and "work from home" mean remote work.
  isRemote: place => /^(remote|wfh|work from home|anywhere)$/i.test(place.trim()),

  // These sites do not let other apps show their jobs, so link to their own search pages, for the
  // place typed (anywhere in India when it is empty).
  siteLinks(role, place = '') {
    const remote = jobSearchModel.isRemote(place);
    const city = place.trim() && !remote ? place.trim() : '';
    const linkedIn = { keywords: role.trim(), location: city || 'India' };
    if (remote) linkedIn.f_WT = '2';
    const naukri = [...(remote ? ['work', 'from', 'home'] : []), ...slug(role), 'jobs', ...(city ? ['in', ...slug(city)] : [])];
    return [
      { name: 'LinkedIn', url: `https://www.linkedin.com/jobs/search/?${new URLSearchParams(linkedIn)}` },
      { name: 'Naukri', url: `https://www.naukri.com/${encodeURIComponent(naukri.join('-'))}` },
    ];
  },
};
