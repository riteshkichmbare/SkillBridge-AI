// The words and small rules that both sides of hiring share.

// [value, text] for the lists in the forms.
export const TYPES = [['job', 'Job'], ['internship', 'Internship']];
export const WORKPLACES = [['office', 'At the office'], ['hybrid', 'Hybrid'], ['remote', 'Remote']];
export const EXPERIENCE = [['fresher', 'No experience needed'], ['up-to-1', 'Up to 1 year'], ['1-to-3', '1 to 3 years'], ['3-plus', '3 years or more']];
export const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+'].map(size => [size, `${size.replace('-', ' to ')} people`]);
export const STAGES = [['applied', 'Applied'], ['shortlisted', 'Shortlisted'], ['interview', 'Interview'], ['selected', 'Selected'], ['rejected', 'Rejected']];

/** What the recruiter chooses, and what the applicant then reads. The server has the same list. */
export const REJECT_REASONS = [
  ['skills', 'A must-have skill is missing', 'A must-have skill was missing.'],
  ['experience', 'Not enough experience', 'They looked for more experience.'],
  ['others', 'Other applicants fit better', 'Other applicants fitted the job better.'],
  ['filled', 'The job is filled', 'The job has been filled.'],
  ['place', 'Place or starting date does not fit', 'The place or the starting date did not fit.'],
  ['other', 'Another reason', ''],
];
/** Why a job seeker reports a job. */
export const REPORT_REASONS = [
  ['money', 'It asks for money, an OTP or bank details'],
  ['fake', 'The company or job looks fake'],
  ['contact', 'It asks me to apply on WhatsApp, Telegram or another site'],
  ['wrong', 'The details are wrong, or it is not a real job'],
  ['other', 'Something else'],
];
export const REPLIES = { accept: ['good', 'Confirmed'], change: ['warn', 'Asks for another time'] };

const textOf = (list, value) => list.find(([key]) => key === value)?.[1] || '';
const rupees = amount => `₹${amount.toLocaleString('en-IN')}`;

export const hiringModel = {
  stage: value => textOf(STAGES, value),
  type: value => textOf(TYPES, value),
  workplace: value => textOf(WORKPLACES, value),
  experience: value => textOf(EXPERIENCE, value),
  size: value => textOf(SIZES, value),

  /** The colour of a stage: good, warn, bad or none. The text always goes with it. */
  stageTone: stage => ({ shortlisted: 'good', interview: 'warn', selected: 'good', rejected: 'bad' })[stage] || '',

  /** "Remote", "Ahmedabad" or "Hybrid, Ahmedabad". */
  place: ({ workplace, city }) => (workplace === 'remote' || !city ? textOf(WORKPLACES, workplace) : workplace === 'hybrid' ? `Hybrid, ${city}` : city),

  /** "₹20,000 to ₹30,000 a month", "Unpaid" or "Pay not given". */
  pay({ pay_min: min, pay_max: max, pay_period: period }) {
    if (min === null) return 'Pay not given';
    if (!min && !max) return 'Unpaid';
    return `${max && max !== min ? `${rupees(min)} to ${rupees(max)}` : rupees(min)} a ${period}`;
  },

  /** "21 Dec 2026", for a date like "2026-12-21". */
  date: day => new Date(`${day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),

  /** "Mon, 21 Dec, 11:00 am", by the clock of the person reading it. */
  time: iso => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),

  /** How a skill of the job is covered: [colour, text]. A badge for a skill that the resume leaves out counts half. */
  skillState: ({ value, verified }) => (value === 1 ? ['good', 'Proven'] : !value ? ['bad', 'Missing'] : verified ? ['warn', 'Not on resume'] : ['warn', 'Only listed']),
};
