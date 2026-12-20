import { api } from './api';
import { lineProblems } from './improverModel';
import { toLatex } from './latex';

// One column is the safest for automatic job filters (ATS). The one with two says so.
export const TEMPLATES = [
  { id: 'modern', name: 'Modern' },
  { id: 'classic', name: 'Classic' },
  { id: 'margin', name: 'Side titles' },
  { id: 'banner', name: 'Banner' },
  { id: 'sidebar', name: 'Sidebar', note: 'Two columns. Good for email, but use another one on job sites that scan resumes.' },
  { id: 'timeline', name: 'Timeline' },
  { id: 'elegant', name: 'Elegant' },
  { id: 'shaded', name: 'Shaded' },
  { id: 'minimal', name: 'Minimal' },
];

export const ACCENTS = [
  { id: 'blue', name: 'Blue', color: '#1f4fbf' },
  { id: 'navy', name: 'Navy', color: '#1f3566' },
  { id: 'ink', name: 'Black', color: '#1c2333' },
  { id: 'teal', name: 'Teal', color: '#0f6573' },
  { id: 'green', name: 'Green', color: '#1d6b4a' },
  { id: 'rust', name: 'Rust', color: '#9c4319' },
  { id: 'maroon', name: 'Maroon', color: '#8c2f39' },
  { id: 'plum', name: 'Plum', color: '#6a3d8f' },
];

export const STEPS = [
  { key: 'contact', label: 'Contact', icon: 'user' },
  { key: 'summary', label: 'Summary', icon: 'pen' },
  { key: 'education', label: 'Education', icon: 'book' },
  { key: 'experience', label: 'Experience', icon: 'dashboard' },
  { key: 'projects', label: 'Projects', icon: 'bolt' },
  { key: 'skills', label: 'Skills', icon: 'spark' },
  { key: 'extras', label: 'Extras', icon: 'trophy' },
  { key: 'finish', label: 'Finish', icon: 'download' },
];

const NEW_ITEMS = {
  education: { degree: '', school: '', start: '', end: '', note: '' },
  experience: { role: '', org: '', start: '', end: '', details: '' },
  projects: { name: '', tools: '', link: '', details: '' },
  certificates: { name: '', issuer: '', year: '' },
};

export const hasText = value => String(value || '').trim() !== '';

/** "One point per line" text as a list, without the "-" people type in front. */
export const points = details => (details || '').split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);

const isWeak = line => lineProblems(line).some(p => p.startsWith('Starts with a weak phrase'));

export const builderModel = {
  list: () => api.listDrafts(),
  get: id => api.getDraft(id),
  // `from` is 'profile', 'blank' or 'copy' (with the id to copy).
  create: (from, id) => api.createDraft({ from, ...(id && { id }) }),
  save: ({ id, name, template, accent, content }) => api.saveDraft(id, { name, template, accent, content }),
  remove: id => api.deleteDraft(id),
  // Adds the resume to the Resumes page, for Job match.
  useForMatch: id => api.useDraft(id),

  suggestSummary: content => api.draftSummary(content).then(r => r.summary),
  suggestPoints: (title, details) => api.draftPoints({ title, details }).then(r => r.points.join('\n')),

  newItem: section => ({ ...NEW_ITEMS[section] }),
  isEmptyItem: item => !Object.values(item).some(hasText),

  /** Adds typed skills, split at commas. Skills that are already there are left out. */
  addSkills(skills, typed) {
    const out = [...skills];
    for (const name of typed.split(/[,\n]/).map(s => s.trim().slice(0, 100)).filter(Boolean)) {
      if (!out.some(s => s.toLowerCase() === name.toLowerCase())) out.push(name);
    }
    return out.slice(0, 60);
  },

  /** The address of a typed link. Always http or https, so a link can never run script. */
  href(link) {
    const text = link.trim();
    return /^https?:\/\//i.test(text) ? text : `https://${text}`;
  },
  shortLink: link => link.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''),
  dates: (start, end) => [start, end].filter(hasText).join(' – '),

  /** True when a step of the form has something in it. */
  isFilled(step, c) {
    if (step === 'contact') return hasText(c.name) && hasText(c.email);
    if (step === 'summary') return hasText(c.summary);
    if (step === 'skills') return c.skills.length > 0;
    if (step === 'extras') return c.certificates.some(x => !builderModel.isEmptyItem(x)) || hasText(c.achievements) || hasText(c.languages);
    if (step === 'finish') return false;
    return c[step].some(item => !builderModel.isEmptyItem(item));
  },

  /** What to look at before sending the resume: [{ ok, label, tip, step }]. */
  checks(c, pages) {
    const entries = [...c.experience, ...c.projects];
    const lines = entries.flatMap(e => points(e.details));
    const weak = lines.find(isWeak);
    const weakInJob = c.experience.some(e => points(e.details).some(isWeak));
    return [
      { label: 'Name, email and phone number', ok: hasText(c.name) && hasText(c.phone) && /\S+@\S+\.\S+/.test(c.email), step: 'contact', tip: 'Add all three, so they can call you.' },
      { label: 'A short summary', ok: hasText(c.summary), step: 'summary', tip: 'Write two lines on who you are and the work you want.' },
      { label: 'Your education', ok: builderModel.isFilled('education', c), step: 'education', tip: 'Add your degree or course.' },
      { label: 'A job or project with two points', ok: entries.some(e => points(e.details).length >= 2), step: 'projects', tip: 'Say what you made and how, in at least two points.' },
      { label: 'Points start with an action', ok: lines.length > 0 && !weak, step: weakInJob ? 'experience' : 'projects', tip: weak ? `Start “${weak.split(' ').slice(0, 4).join(' ')}…” with a word like Built or Designed instead.` : 'Start each point with a word like Built or Designed.' },
      { label: 'A number in your points', ok: lines.some(l => /\d/.test(l)), step: 'projects', tip: 'Say how many users, pages or hours, if you know.' },
      { label: 'Six skills or more', ok: c.skills.length >= 6, step: 'skills', tip: `You have ${c.skills.length}. Add tools you have really used.` },
      { label: 'Fits on one page', ok: pages <= 1, step: c.experience.length ? 'experience' : 'projects', tip: 'Cut older or weaker points. One page is best for a first job.' },
    ];
  },

  /** The resume as one LaTeX file, for Overleaf. */
  toLatex,

  /** The name of the PDF: "Asha-Verma-Resume". */
  fileName: c => [...c.name.trim().split(/\s+/).filter(Boolean), 'Resume'].join('-'),

  editedOn: date => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
};
