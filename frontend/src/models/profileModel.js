import { api } from './api';

/**
 * The sections of the profile page and their fields: [key, label, input type, example].
 * The email is shown with the contact details but is not edited here.
 */
export const PROFILE_SECTIONS = [
  { title: 'About me', icon: 'pen', fields: [['about', 'About me', 'textarea', 'A line or two about you and the job you are working towards.']] },
  {
    title: 'Education details', icon: 'book', fields: [
      ['college', 'College or university', 'text', 'Dharmsinh Desai University'],
      ['course', 'Course', 'text', 'BCA'],
      ['semester', 'Current year or semester', 'text', 'Semester 5'],
      ['graduationYear', 'Graduating in', 'year', '2027'],
    ],
  },
  {
    title: 'Contact details', icon: 'chat', fields: [
      ['phone', 'Mobile number', 'tel', '+91 98765 43210'],
      ['city', 'City', 'text', 'Nadiad, Gujarat'],
    ],
  },
  {
    title: 'Online profiles', icon: 'link', fields: [
      ['linkedin', 'LinkedIn', 'url', 'linkedin.com/in/your-name'],
      ['github', 'GitHub', 'url', 'github.com/your-name'],
      ['portfolio', 'Portfolio or website', 'url', 'your-site.com'],
    ],
  },
];

const KEYS = PROFILE_SECTIONS.flatMap(s => s.fields.map(([key]) => key));

const LOGIN_NAMES = { email: 'Email and password', google: 'Google', github: 'GitHub' };

export const profileModel = {
  /** { user, details, account } for the profile page. */
  load: () => api.getProfile(),

  /** The details as strings for the form; empty when not added. */
  toForm: details => Object.fromEntries(KEYS.map(key => [key, details?.[key] == null ? '' : String(details[key])])),

  /**
   * Saves the name, the photo (undefined keeps it, null removes it), the details from the form
   * and the career goal ({ role, hours } as typed). The goal is only sent when it changed.
   * Returns { user, details } with the goal in user.preferences.
   */
  async save(name, image, form, goal, savedGoal) {
    if (!name.trim()) throw new Error('Enter your name.');
    const year = form.graduationYear.trim();
    if (year && !/^\d{4}$/.test(year)) throw new Error('Enter the year you graduate, like 2027.');
    const hours = Number(goal.hours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 60) throw new Error('Enter study time from 1 to 60 hours a week.');
    const preferences = { role: goal.role.trim(), hours };

    const details = { ...form, graduationYear: year ? Number(year) : null };
    const saved = await api.saveProfile({ name: name.trim(), ...(image !== undefined && { image }), details });
    const changed = preferences.role !== (savedGoal?.role || '') || preferences.hours !== savedGoal?.hours;
    if (changed) await api.savePrefs(preferences);
    return { ...saved, user: { ...saved.user, preferences: changed ? preferences : saved.user.preferences } };
  },

  /** How much of the profile is filled in, counting the photo and every detail. */
  completeness(user, details) {
    const filled = KEYS.filter(key => details?.[key] != null && details[key] !== '').length + (user?.image ? 1 : 0);
    return Math.round((filled / (KEYS.length + 1)) * 100);
  },

  /** "Email and password, Google". */
  loginNames: logins => logins.map(l => LOGIN_NAMES[l] || l).join(', '),

  /** A link shown without https:// and a slash at the end: "github.com/asha". */
  shortLink: url => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
};
