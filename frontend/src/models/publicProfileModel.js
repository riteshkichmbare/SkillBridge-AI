import { api } from './api';

/** What a public page can show, in the order it is shown. The name is always shown. */
export const PUBLIC_PARTS = [
  { key: 'badges', label: 'Verified skills', icon: 'badge', hint: 'Skill badges from passed tests' },
  { key: 'roadmaps', label: 'Finished roadmaps', icon: 'map', hint: 'Roadmaps with every task done' },
  { key: 'tests', label: 'Best test scores', icon: 'trophy', hint: 'Your best practice interview per job' },
  { key: 'goal', label: 'Career goal', icon: 'target', hint: 'The job you are aiming for' },
  { key: 'education', label: 'Education', icon: 'book', hint: 'College, course and graduation year' },
  { key: 'about', label: 'About me', icon: 'pen', hint: 'The few lines about you' },
  { key: 'links', label: 'Links', icon: 'link', hint: 'LinkedIn, GitHub and portfolio' },
  { key: 'photo', label: 'Photo', icon: 'user', hint: 'Your profile photo' },
  { key: 'city', label: 'City', icon: 'compass', hint: 'Where you live' },
];

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const LINK_NAMES = { linkedin: 'LinkedIn', github: 'GitHub', portfolio: 'Portfolio' };

export const publicProfileModel = {
  load: () => api.getPublicSettings(),
  save: ({ enabled, slug, show }) => api.savePublicSettings({ enabled, slug: slug.trim().toLowerCase(), show }),
  /** The page anyone can open, or an error if it is private or unknown. */
  get: slug => api.publicProfile(slug),

  /** The same rules as the server, so mistakes show while typing. */
  validateSlug(slug) {
    const s = slug.trim().toLowerCase();
    if (s.length < 3 || s.length > 30) return 'Use 3 to 30 characters for your link.';
    if (!SLUG.test(s) || s.includes('--')) return 'Use only letters, numbers and single hyphens, like shreya-darji.';
    return '';
  },
  /** Typing "Shreya Darji" gives "shreya-darji". */
  tidySlug: text => text.toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 30),

  url: slug => `${window.location.origin}/u/${slug}`,
  /** LinkedIn's share box, with the page's address filled in. */
  linkedInShare: url => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  linkName: kind => LINK_NAMES[kind] || 'Link',
  /** "BCA · DDU · Class of 2027" */
  educationLine: e => [e?.course, e?.college, e?.graduation_year && `Class of ${e.graduation_year}`].filter(Boolean).join(' · '),
  longDate: iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),

  /** A short count for each part, like "3 skills", from the preview the server sends. */
  count(part, preview) {
    if (!preview) return '';
    const n = (list, one, many) => (list?.length ? `${list.length} ${list.length === 1 ? one : many}` : 'Nothing yet');
    if (part === 'badges') return n(preview.badges, 'skill', 'skills');
    if (part === 'roadmaps') return n(preview.roadmaps, 'roadmap', 'roadmaps');
    if (part === 'tests') return preview.tests?.length ? `Best ${preview.tests[0].percent}%` : 'Nothing yet';
    if (part === 'links') return n(preview.links, 'link', 'links');
    if (part === 'goal') return preview.goal || 'Not added';
    if (part === 'education') return preview.education ? publicProfileModel.educationLine(preview.education) : 'Not added';
    if (part === 'about') return preview.about ? 'Added' : 'Not added';
    if (part === 'photo') return preview.photo ? 'Added' : 'No photo';
    if (part === 'city') return preview.city || 'Not added';
    return '';
  },
};
