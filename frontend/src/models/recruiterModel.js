import { api } from './api';

const LOGO_SIZE = 160;
// The server saves a logo of at most this many characters.
const MAX_LOGO = 60_000;
export const MAX_COMPARE = 3;

const EMPTY_COMPANY = {
  contact_name: '', contact_title: '', contact_email: '', contact_phone: '',
  name: '', website: '', industry: '', size: '1-10', city: '', about: '', logo: null,
};

const day = moment => new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const DAY = 24 * 60 * 60 * 1000;
const number = text => (String(text).trim() === '' ? null : Number(text));

export const recruiterModel = {
  /** The company, or null until the recruiter has filled it in. */
  company: async () => (await api.getCompany()).company,
  companyForm: (company, user) => {
    const form = { ...EMPTY_COMPANY, contact_email: user.email };
    for (const key of Object.keys(form)) if (company?.[key]) form[key] = company[key];
    return form;
  },
  saveCompany: async form => (await api.saveCompany(form)).company,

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
  }),
  savePost(id, form) {
    const body = {
      ...form,
      pay_min: number(form.pay_min),
      pay_max: number(form.pay_max),
      openings: number(form.openings),
      skills: form.skills.filter(({ name }) => name.trim()),
    };
    return id ? api.savePosting(id, body) : api.addPosting(body);
  },

  applicant: id => api.getApplicant(id),
  resumeUrl: id => api.applicantResumeUrl(id),
  saveNote: (id, note) => api.saveApplicantNote(id, note),
  /** `at` is the date and time from the form, by the recruiter's clock. */
  setStage(id, stage, at, info) {
    if (stage === 'interview' && !at) throw new Error('Choose the date and time of the interview.');
    return api.setStage(id, { stage, ...(stage === 'interview' && { interview_at: new Date(at).toISOString(), interview_info: info }) });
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
    return sort === 'newest' ? shown.sort((a, b) => b.id - a.id) : shown;
  },
};
