import { api } from './api';

// A search started on the home page, for the Job match page to run when it opens.
let pending = null;
// A saved job opened from the Applications board, for the Job match page to match straight away.
let pick = null;

const slug = text => text.trim().toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || [];

export const jobSearchModel = {
  setPending: (role, beginner = true, place = '') => { pending = { role: role.trim(), beginner, place: place.trim() }; },
  setPick: job => { pick = job; },
  takePick() {
    const taken = pick;
    pick = null;
    return taken;
  },
  takePending() {
    const taken = pending;
    pending = null;
    return taken;
  },

  search: (role, beginner) => api.searchJobs(role.trim(), beginner),

  // The text that the match is made from.
  toText: ({ title, company, description }) => `${title}\n${company}\n${description}`,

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
