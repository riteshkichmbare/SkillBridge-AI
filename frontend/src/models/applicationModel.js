import { api } from './api';

/** The board's columns, in order, with the button that moves a card on to the next one. */
export const STATUSES = [
  { key: 'saved', label: 'Saved', icon: 'download', next: 'applied', nextLabel: 'I applied' },
  { key: 'applied', label: 'Applied', icon: 'mail', next: 'interview', nextLabel: 'Got an interview' },
  { key: 'interview', label: 'Interview', icon: 'chat', next: 'offer', nextLabel: 'Got an offer' },
  { key: 'offer', label: 'Offer', icon: 'trophy' },
  { key: 'rejected', label: 'Rejected', icon: 'x' },
];
export const statusOf = key => STATUSES.find(s => s.key === key) || STATUSES[0];

const DAY = 24 * 60 * 60 * 1000;
const dayStart = date => new Date(`${date}T00:00:00`);
const today = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate());

// When a job is matched from its card, the new match is linked to that card.
let linkNext = null;

export const applicationModel = {
  list: () => api.listApplications(),
  add: body => api.addApplication(body),
  update: (id, body) => api.updateApplication(id, body),
  remove: id => api.deleteApplication(id),
  ad: id => api.applicationAd(id),

  /** A job from the search, saved as a card. */
  saveFromSearch: job => api.addApplication({
    title: job.title, company: job.company || null, url: job.url || null,
    location: job.location || null, description: job.description || null,
  }),

  /** Track a job match: the card shows its score and opens its roadmap. */
  trackMatch: match => api.addApplication({ title: match.title, match_id: match.match_id }),

  linkAfterMatch: id => { linkNext = id; },
  /** Links the card waiting for a match to this one, if any. */
  async linkMatch(match) {
    const id = linkNext;
    linkNext = null;
    if (id) await api.updateApplication(id, { match_id: match.match_id });
  },

  /**
   * The cards of each column. A column lists the nearest deadline first, then the most recently
   * changed, so what needs doing next is at the top.
   */
  columns(list) {
    const order = (a, b) =>
      (a.deadline || '9999').localeCompare(b.deadline || '9999') || (b.updated_at || '').localeCompare(a.updated_at || '');
    return STATUSES.map(s => ({ ...s, cards: list.filter(a => a.status === s.key).sort(order) }));
  },

  /** "Due today", "Due in 3 days", "3 days late", or the date. `tone` is "bad", "warn" or "". */
  deadline(date, status, now = new Date()) {
    if (!date) return null;
    const days = Math.round((dayStart(date) - today(now)) / DAY);
    const shown = dayStart(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    // An offer or a rejection has nothing left to do by a date.
    if (['offer', 'rejected'].includes(status)) return { text: shown, tone: '' };
    if (days < 0) return { text: `${-days} ${days === -1 ? 'day' : 'days'} late`, tone: 'bad' };
    if (days === 0) return { text: 'Due today', tone: 'bad' };
    if (days === 1) return { text: 'Due tomorrow', tone: 'warn' };
    if (days <= 3) return { text: `Due in ${days} days`, tone: 'warn' };
    return { text: `Due ${shown}`, tone: '' };
  },

  /** Numbers for the strip above the board, and the next deadline still to meet. */
  summary(list, now = new Date()) {
    const count = key => list.filter(a => a.status === key).length;
    const sent = list.filter(a => ['applied', 'interview', 'offer'].includes(a.status) || (a.status === 'rejected' && a.applied_at)).length;
    const upcoming = list
      .filter(a => a.deadline && !['offer', 'rejected'].includes(a.status) && dayStart(a.deadline) >= today(now))
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0] || null;
    return { total: list.length, saved: count('saved'), sent, interviews: count('interview') + count('offer'), offers: count('offer'), next: upcoming };
  },

  /** Checks the form of a card. Returns an error message, or ''. */
  validate(form) {
    if (!form.title.trim()) return 'Enter the job title.';
    if (form.url.trim() && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(form.url.trim())) return 'Enter the job link, like https://example.com/jobs/1.';
    return '';
  },

  emptyForm: () => ({ title: '', company: '', location: '', url: '', status: 'saved', deadline: '', notes: '', match_id: '' }),
  toForm: a => ({
    title: a.title, company: a.company || '', location: a.location || '', url: a.url || '',
    status: a.status, deadline: a.deadline || '', notes: a.notes || '', match_id: a.match ? String(a.match.id) : '',
  }),
  fromForm: f => ({ ...f, match_id: f.match_id ? Number(f.match_id) : null }),
};
