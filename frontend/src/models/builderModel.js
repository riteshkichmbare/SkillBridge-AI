import { api } from './api';
import { lineProblems } from './improverModel';

// A square photo of this many dots is sharp on the printed page. The server saves at most MAX_PHOTO characters.
const PHOTO_SIZE = 360;
const MAX_PHOTO = 50_000;

const TWO_COLUMNS = 'Two columns. Good for email, but use another one on job sites that scan resumes.';

// One column is the safest for automatic job filters (ATS). The ones with two say so.
// "design" templates have colour panels, shapes and icons, like the CV templates of design apps.
export const TEMPLATES = [
  { id: 'modern', name: 'Modern' },
  { id: 'classic', name: 'Classic' },
  { id: 'margin', name: 'Side titles' },
  { id: 'banner', name: 'Banner' },
  { id: 'sidebar', name: 'Sidebar', note: TWO_COLUMNS },
  { id: 'timeline', name: 'Timeline' },
  { id: 'elegant', name: 'Elegant' },
  { id: 'shaded', name: 'Shaded' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'studio', name: 'Soft sidebar', design: true, note: TWO_COLUMNS },
  { id: 'bold', name: 'Bold header', design: true, note: TWO_COLUMNS },
  { id: 'cards', name: 'Cards', design: true },
  { id: 'corner', name: 'Corner', design: true },
  { id: 'dark', name: 'Dark sidebar', design: true, note: TWO_COLUMNS },
  { id: 'pastel', name: 'Pastel', design: true },
  { id: 'arch', name: 'Arch photo', design: true, note: TWO_COLUMNS },
  { id: 'serif', name: 'Elegant columns', design: true, note: TWO_COLUMNS },
  { id: 'angled', name: 'Angled header', design: true },
  { id: 'ribbon', name: 'Ribbon titles', design: true },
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

  // The photo stays out: the AI does not need it.
  suggestSummary: ({ photo, ...content }) => api.draftSummary(content).then(r => r.summary),
  suggestPoints: (title, details) => api.draftPoints({ title, details }).then(r => r.points.join('\n')),

  /** Cuts the middle square out of a photo and shrinks it, so it fits in the saved resume. */
  async photoFromFile(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP photo.');
    if (file.size > 10 * 1024 * 1024) throw new Error('That photo is over 10 MB. Choose a smaller one.');
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    canvas.getContext('2d').drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    picture.close?.();
    for (const quality of [0.85, 0.7, 0.5]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (jpeg.length <= MAX_PHOTO) return jpeg;
    }
    throw new Error('Could not make that photo small enough. Try another one.');
  },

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

  /** The name of the PDF: "Asha-Verma-Resume". */
  fileName: c => [...c.name.trim().split(/\s+/).filter(Boolean), 'Resume'].join('-'),

  editedOn: date => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
};
