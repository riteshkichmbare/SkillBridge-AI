import { api } from './api';

// A search started on the home page, for the Job match page to run when it opens.
let pending = null;

export const jobSearchModel = {
  setPending: (role, beginner = true) => { pending = { role: role.trim(), beginner }; },
  takePending() {
    const taken = pending;
    pending = null;
    return taken;
  },

  search: (role, beginner) => api.searchJobs(role.trim(), beginner),

  // The text that the match is made from.
  toText: ({ title, company, description }) => `${title}\n${company}\n${description}`,

  // These sites do not let other apps show their jobs, so link to their own search pages.
  siteLinks(role) {
    const words = role.trim().toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || [];
    return [
      { name: 'LinkedIn', url: `https://www.linkedin.com/jobs/search/?${new URLSearchParams({ keywords: role.trim(), location: 'India' })}` },
      { name: 'Naukri', url: `https://www.naukri.com/${encodeURIComponent([...words, 'jobs'].join('-'))}` },
    ];
  },
};
