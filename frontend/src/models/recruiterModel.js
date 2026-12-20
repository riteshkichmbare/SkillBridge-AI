import { api } from './api';
import { hiringModel, REPLIES } from './hiringModel';

const LOGO_SIZE = 160;
// The server saves a logo of at most this many characters.
const MAX_LOGO = 60_000;
export const MAX_COMPARE = 3;

// The same rules as the server, so the form can say what is wrong next to the field before anything is sent.
const CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/;
const FEE = /\b(?:registration|security|training|joining|processing|application|interview|placement|kit)\s+(?:fees?|deposit|charges?|amount)\b|\bpay\s+(?:a\s+|the\s+)?(?:fee|deposit)\b|\brefundable\s+(?:fee|deposit|amount)\b/i;
const LOWEST_PAY = { month: 1000, year: 12000 };
const twice = list => new Set(list.map(text => text.trim().toLowerCase())).size < list.length;
const localDay = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

/** What is wrong with a job form, as { field: message }. Empty when it can be posted. */
export function postProblems(form, skills) {
  const problems = {};
  const title = form.title.trim();
  const text = form.description.trim();
  if (!title) problems.title = 'Enter the job title.';
  else if (title.length < 3 || !/\p{L}/u.test(title)) problems.title = 'Enter a real job title, like Junior web developer.';
  else if (CONTACT.test(title)) problems.title = 'Remove the phone number or email from the title.';
  if (text.length < 80) problems.description = `Write at least 80 characters about the work (${text.length} so far).`;
  else if (CONTACT.test(text)) problems.description = 'Remove the phone number or email. Applicants reach you through SkillSetu, and you see their details when you shortlist them.';
  else if (FEE.test(`${title} ${text}`)) problems.description = 'Remove the request for money. Jobs on SkillSetu never ask applicants to pay a fee or deposit.';

  if (!skills.length) problems.skills = 'Add at least one skill, so applicants can be matched.';
  else if (!skills.some(s => s.importance === 'required')) problems.skills = 'Mark at least one skill as a must-have.';
  else if (twice(skills.map(s => s.name))) problems.skills = 'A skill is in the list twice. Remove one of them.';

  if (form.workplace !== 'remote' && !form.city.trim()) problems.city = 'Enter the city of the office.';
  const [min, max] = [form.pay_min, form.pay_max].map(v => (String(v).trim() === '' ? null : Number(v)));
  if ([min, max].some(v => v !== null && (!Number.isInteger(v) || v < 0))) problems.pay = 'Enter the pay in whole rupees, without commas.';
  else if (max !== null && min === null) problems.pay = 'Enter the lowest pay too.';
  else if (max !== null && max < min) problems.pay = 'The highest pay must not be below the lowest.';
  else if ([min, max].some(v => v && v < LOWEST_PAY[form.pay_period])) problems.pay = `That pay looks too low. Enter it in rupees, like ${form.pay_period === 'year' ? '300000 a year' : '15000 a month'}.`;
  else if (form.pay_period === 'month' && [min, max].some(v => v > 1_000_000)) problems.pay = 'That is more than ₹10 lakh a month. Did you mean a year?';

  const openings = Number(form.openings);
  if (!Number.isInteger(openings) || openings < 1 || openings > 1000) problems.openings = 'Enter a number of openings from 1 to 1000.';
  if (!form.last_date) problems.last_date = 'Choose the last date to apply.';
  else if (form.last_date < localDay(Date.now())) problems.last_date = 'This date has passed. Choose a later one.';
  else if (form.last_date > localDay(Date.now() + 365 * DAY)) problems.last_date = 'Choose a last date within a year.';

  const questions = form.questions.map(q => q.text);
  if (questions.some(q => !q.trim())) problems.questions = 'Write each question, or remove the empty one.';
  else if (twice(questions)) problems.questions = 'A question is asked twice. Remove one of them.';
  return problems;
}

const EMPTY_COMPANY = {
  contact_name: '', contact_title: '', contact_email: '', contact_phone: '',
  name: '', website: '', industry: '', size: '1-10', city: '', about: '', logo: null,
};

const day = moment => new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const DAY = 24 * 60 * 60 * 1000;
// Several skills typed as one, like "HTML/CSS" or "React, SQL".
const SEPARATORS = /\s*[/,;|]\s*|\s+(?:and|&|\+)\s+/i;
// "React.js" and "react js" are the same, like on the server.
const spelling = name => name.toLowerCase().replace(/[\s._-]+/g, '') || name.toLowerCase();
const findOption = (options, name) => options.find(o => [o.name, ...o.also].some(n => spelling(n) === spelling(name)));

/** The standard messages. A recruiter can save their own instead. */
const TEMPLATES = {
  interview: 'Hello {name}, we would like to meet you about the {job} job. It takes about 30 minutes. Please bring your ID and a copy of your resume.\n\nPlace or link: ',
  selected: 'Hello {name},\n\nCongratulations! We would like you to join {company} as {job}. We will contact you this week about the starting date and the papers we need.',
  rejected: 'Hello {name},\n\nThank you for applying for {job} at {company}. We have decided to go on with other applicants this time. We wish you all the best, and you are welcome to apply again.',
};
const PLACES = ['name', 'job', 'company'];

// The job that the next "Post a job" form starts from.
let copying = null;

// Excel runs a cell that starts with one of these as a formula.
const isFormula = text => /^[=+\-@\t\r]/.test(text);
const cell = value => {
  const text = String(value ?? '');
  return `"${(isFormula(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

/** A number typed in a form, or null when the field is empty. */
export const number = value => (value == null || String(value).trim() === '' ? null : Number(value));

export const recruiterModel = {
  /** The company, or null until the recruiter has filled it in. */
  company: async () => (await api.getCompany()).company,
  companyForm: (company, user) => {
    const form = { ...EMPTY_COMPANY, contact_email: user.email };
    for (const key of Object.keys(form)) if (company?.[key]) form[key] = company[key];
    return form;
  },
  saveCompany: async form => (await api.saveCompany(form)).company,
  /** Sends a code to the work email. Returns { verified, sent_to }. */
  verifyCompany: () => api.verifyCompany(),
  confirmCompany: code => api.confirmCompany(code.trim()),

  /** Shrinks a logo to fit inside a white square. Nothing is cut off. */
  async logoFromFile(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP logo.');
    if (file.size > 10 * 1024 * 1024) throw new Error('That logo is over 10 MB. Choose a smaller one.');
    const picture = await createImageBitmap(file);
    const scale = LOGO_SIZE / Math.max(picture.width, picture.height);
    const [width, height] = [picture.width * scale, picture.height * scale];
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = LOGO_SIZE;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, LOGO_SIZE, LOGO_SIZE);
    pen.drawImage(picture, (LOGO_SIZE - width) / 2, (LOGO_SIZE - height) / 2, width, height);
    picture.close?.();
    const png = canvas.toDataURL('image/png');
    return png.length <= MAX_LOGO ? png : canvas.toDataURL('image/jpeg', 0.85);
  },

  dashboard: () => api.recruiterDashboard(),

  postings: () => api.listPostings(),
  /** One job with its applicants, the best match first. */
  posting: id => api.getPosting(id),
  setStatus: (id, status) => api.setPostingStatus(id, status),
  removePosting: id => api.deletePosting(id),
  findSkills: async text => (await api.findPostingSkills(text)).skills,

  /** The common skills as [{ name, also }], to choose from. Without them, every skill can still be typed. */
  skillOptions: () => api.skillOptions().catch(() => []),
  /** At most six skills that contain the text, or that have another spelling with it. Those that start with it are first. */
  suggest(options, text, chosen) {
    const typed = spelling(text.trim());
    if (!typed) return [];
    const taken = new Set(chosen.map(s => spelling(s.name)));
    const rank = o => Math.min(...[o.name, ...o.also].map(n => { const at = spelling(n).indexOf(typed); return at < 0 ? 9 : spelling(n) === typed ? 0 : at ? 2 : 1; }));
    return options.filter(o => rank(o) < 9 && !taken.has(spelling(o.name))).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
  },
  /** The skills with one more, or with several when common skills were typed together, like "HTML/CSS/JavaScript". */
  withSkill(skills, text, options, importance = 'required') {
    const typed = text.trim();
    if (!typed) return skills;
    const parts = typed.split(SEPARATORS).filter(Boolean);
    const split = !findOption(options, typed) && parts.length > 1 && (/[,;]/.test(typed) || parts.every(p => findOption(options, p)));
    const known = new Set(skills.map(s => spelling(s.name)));
    const added = [];
    for (const part of split ? parts : [typed]) {
      const name = findOption(options, part)?.name || part;
      if (known.has(spelling(name))) continue;
      known.add(spelling(name));
      added.push({ name, importance });
    }
    return [...skills, ...added];
  },

  startCopy: id => { copying = id; },
  takeCopy: () => { const id = copying; copying = null; return id; },

  /** The form to post a job, or to edit one. Numbers are text while they are typed. */
  postForm: post => ({
    title: post?.title ?? '',
    description: post?.description ?? '',
    type: post?.type ?? 'job',
    workplace: post?.workplace ?? 'office',
    city: post?.city ?? '',
    pay_min: String(post?.pay_min ?? ''),
    pay_max: String(post?.pay_max ?? ''),
    pay_period: post?.pay_period ?? 'month',
    openings: String(post?.openings ?? 1),
    last_date: post?.last_date ?? day(new Date(Date.now() + 30 * DAY)),
    education: post?.education ?? '',
    experience: post?.experience ?? 'fresher',
    skills: post?.skills ?? [],
    questions: post?.questions ?? [],
    has_test: post?.has_test ?? false,
  }),
  /** The same job again, with a new last date. */
  copyForm: post => recruiterModel.postForm({ ...post, last_date: null }),
  savePost(id, form) {
    const body = {
      ...form,
      pay_min: number(form.pay_min),
      pay_max: number(form.pay_max),
      openings: number(form.openings),
      skills: form.skills.filter(({ name }) => name.trim()),
      questions: form.questions.filter(({ text }) => text.trim()),
    };
    return id ? api.savePosting(id, body) : api.addPosting(body);
  },

  applicant: id => api.getApplicant(id),
  resumeUrl: id => api.applicantResumeUrl(id),
  saveNote: (id, note) => api.saveApplicantNote(id, note),
  /** `form` is { at, text, reason }. `at` is the date and time from the form, by the recruiter's clock. */
  setStage(id, stage, { at, text, reason } = {}) {
    if (stage === 'interview') {
      if (!at) throw new Error('Choose the date and time of the interview.');
      return api.setStage(id, { stage, interview_at: new Date(at).toISOString(), interview_info: text });
    }
    if (stage === 'rejected') {
      if (!reason) throw new Error('Choose a reason.');
      return api.setStage(id, { stage, reason, message: text });
    }
    return api.setStage(id, stage === 'selected' ? { stage, message: text } : { stage });
  },
  /** The recruiter's own message for this step, else the standard one, with `values` { name, job, company } filled in. */
  message: (kind, templates, values) => PLACES.reduce((text, key) => text.replaceAll(`{${key}}`, values[key]), templates?.[kind] || TEMPLATES[kind]),
  /** Saves a message for next time. This applicant's name, the job and the company become places to fill in. */
  async saveMessage(kind, text, values) {
    const template = [...PLACES].reverse().reduce((t, key) => (values[key]?.length > 2 ? t.replaceAll(values[key], `{${key}}`) : t), text);
    return (await api.saveTemplate(kind, template)).templates;
  },

  /** { accepting, candidates: [{ code, score, details, invitation }] }. They have no names. */
  candidates: id => api.getCandidates(id),
  invite: (id, code, message) => api.inviteCandidate(id, code, message),

  /** The applicants as a file that Excel opens. Contact details are only in it for the people who were shortlisted. */
  csv(post, applicants) {
    const skills = (a, test) => a.details.filter(test).map(d => d.skill).join(', ');
    const rows = [
      ['Name', 'Match %', 'Stage', 'Applied on', 'Has', 'Missing', 'Verified', ...(post.has_test ? ['Skill test %'] : []), ...post.questions.map(q => q.text), 'Education', 'Interview', 'Interview reply', 'Email', 'Phone'],
      ...applicants.map(a => [
        a.name, a.score, hiringModel.stage(a.stage), a.applied, skills(a, d => d.value > 0), skills(a, d => !d.value), skills(a, d => d.verified),
        ...(post.has_test ? [a.test?.percent] : []), ...post.questions.map(q => a.answers.find(x => x.question === q.text)?.answer),
        a.education.join('; '), a.stage === 'interview' ? hiringModel.time(a.interview_at) : '', REPLIES[a.interview_reply]?.[1],
        // Excel would read "+91 98765 43210" as a sum.
        a.contact?.email, a.contact?.phone?.replace(/^\+(\d{1,3})\b/, '(+$1)'),
      ]),
    ];
    // The first character tells Excel that the file is UTF-8, so names in every script are right.
    return `\uFEFF${rows.map(row => row.map(cell).join(',')).join('\r\n')}`;
  },
  download(post, applicants) {
    const url = URL.createObjectURL(new Blob([recruiterModel.csv(post, applicants)], { type: 'text/csv;charset=utf-8' }));
    const name = post.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'job';
    Object.assign(document.createElement('a'), { href: url, download: `applicants-${name}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  /** A saved moment as the date and time box needs it, like "2026-12-21T11:00". */
  timeForForm(iso) {
    if (!iso) return '';
    const moment = new Date(iso);
    return new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  },

  /** The applicants that fit the filters, sorted by score or with the newest first. */
  filter(applicants, { stage, skill, score, verified, sort }) {
    const shown = applicants.filter(a =>
      (!stage || a.stage === stage)
      && a.score >= score
      && (!skill || a.details.some(d => d.skill === skill && d.value > 0))
      && (!verified || a.details.some(d => d.verified)));
    if (sort === 'newest') return shown.sort((a, b) => b.id - a.id);
    return sort === 'test' ? shown.sort((a, b) => (b.test?.percent ?? -1) - (a.test?.percent ?? -1)) : shown;
  },
};
