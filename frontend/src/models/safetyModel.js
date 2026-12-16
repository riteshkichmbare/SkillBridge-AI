import { api } from './api';

// A job whose "Check this job" button was pressed. The detector checks it when it opens.
let pending = '';

export const safetyModel = {
  MAX_TEXT: 15000,

  // [icon, title, what to do] for each risk.
  VERDICTS: {
    high: ['bolt', 'High risk: this looks like a scam', 'Do not pay, and do not share documents, an OTP or bank details. Stop replying until you have checked the company yourself.'],
    some: ['flag', 'Be careful: there are warning signs', 'Some honest jobs have one of these too. Check the company yourself before you share anything.'],
    none: ['search', 'No warning signs found', 'This does not prove that the job is real. Do the checks below before you share your details.'],
  },

  CHECKS: [
    'Find the company’s own website with a search, not through a link in the message.',
    'Look for the same job on that website, or call the number shown there and ask.',
    'Check that the recruiter’s email ends with the company’s website address.',
    'Search the company’s name together with “scam” or “fraud”.',
    'Never pay, and never share an OTP, for any job.',
  ],

  setPending: text => { pending = text; },
  takePending() {
    const taken = pending;
    pending = '';
    return taken;
  },

  // Returns { risk, signs, used_ai }.
  async check(text) {
    if (text.trim().length < 30) throw new Error('Paste the whole job post or message, at least a sentence or two.');
    return api.checkJob(text);
  },
};
