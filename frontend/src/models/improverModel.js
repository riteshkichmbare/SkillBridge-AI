import { api } from './api';
import { resumeModel } from './resumeModel';

const WEAK_START = /^(worked on|working on|work on|responsible for|helped|helping|assisted|did|done|was|were|i |my |participated|involved in|part of|tasks? included|duties)/i;
// Placeholders the AI writes where the resume did not give a number or detail, like [number of users].
const PLACEHOLDER = /\[[^\]\n]{1,40}\]/;

const words = text => text.trim().split(/\s+/).filter(Boolean).length;

/** What makes one resume line weak for an automatic job filter (ATS) and a recruiter. */
export function lineProblems(text) {
  const problems = [];
  if (WEAK_START.test(text.trim())) problems.push('Starts with a weak phrase. Start with an action verb, like Built, Designed or Led.');
  if (words(text) < 6) problems.push('Too short to show what you did and how.');
  if (words(text) > 35) problems.push('Too long. Keep it to one line.');
  if (!/\d/.test(text)) problems.push('No number. Add a result, like how many users or how much time it saved.');
  return problems;
}

export const improverModel = {
  /**
   * The ATS check: how well a resume gets through automatic job filters for this job, from 0 to 100.
   * `details` are the match's skills, with `value` 1 (shown), 0.5 (only listed) or 0 (not found).
   */
  check(parsed, details = []) {
    const filled = key => (parsed?.[key] || []).filter(line => String(line).trim());
    const sections = [
      { name: 'Education', ok: filled('education').length > 0 },
      { name: 'Experience', ok: filled('experience').length > 0 },
      { name: 'Projects', ok: filled('projects').length > 0 },
      { name: 'Skills', ok: (parsed?.skills || []).some(s => s.name?.trim()) },
    ];
    const lines = ['experience', 'projects'].flatMap(section =>
      (parsed?.[section] || []).map((text, index) => ({ section, index, text: String(text) })).filter(l => l.text.trim()),
    ).map(l => ({ ...l, problems: lineProblems(l.text) }));
    const weight = d => (d.importance === 'required' ? 2 : 1);
    const total = details.reduce((sum, d) => sum + weight(d), 0);
    const keywords = {
      found: details.filter(d => d.value === 1).map(d => d.skill),
      listed: details.filter(d => d.value > 0 && d.value < 1).map(d => d.skill),
      missing: details.filter(d => !d.value).sort((a, b) => weight(b) - weight(a)).map(d => ({ skill: d.skill, importance: d.importance })),
    };
    const lineScore = lines.length
      ? lines.reduce((sum, l) => sum + (l.problems.length === 0 ? 1 : l.problems.length === 1 ? 0.5 : 0), 0) / lines.length
      : 0;
    const parts = [
      { label: 'Sections', got: sections.filter(s => s.ok).length * 5, max: 20 },
      { label: 'Keywords from the job', got: total ? Math.round((details.reduce((sum, d) => sum + weight(d) * d.value, 0) / total) * 40) : 0, max: 40 },
      { label: 'Strong lines', got: Math.round(lineScore * 40), max: 40 },
    ];
    return { percent: parts.reduce((sum, p) => sum + p.got, 0), parts, sections, keywords, lines, weak: lines.filter(l => l.problems.length) };
  },

  rewrite: matchId => api.rewriteLines(matchId).then(r => r.suggestions),
  tailor: matchId => api.tailorResume(matchId),
  coverLetter: matchId => api.coverLetter(matchId).then(r => r.letter),

  hasPlaceholder: text => PLACEHOLDER.test(text),

  /** Saves one improved line into the resume. Returns the saved resume. */
  async saveLine(resume, { section, index }, text) {
    const clean = text.trim();
    if (!clean) throw new Error('Write the line first.');
    if (PLACEHOLDER.test(clean)) throw new Error('Replace the parts in [brackets] with your real details, or remove them.');
    const lines = [...(resume.parsed[section] || [])];
    lines[index] = clean;
    return resumeModel.save(resume.id, { ...resume.parsed, [section]: lines }, resume.confirmed);
  },

  /** The cover letter with the user's name at the end, if they have one. */
  signLetter: (letter, name) => (name ? letter.replace(/\[Your name\]/gi, name) : letter),

  /** The tailored resume as plain text, to paste into a document or a job site. */
  asText(t, name = '') {
    const block = (title, list) => (list.length ? `${title.toUpperCase()}\n${list.map(l => `- ${l}`).join('\n')}` : '');
    return [
      name,
      t.summary,
      t.skills.length ? `SKILLS\n${t.skills.map(s => s.name).join(', ')}` : '',
      block('Experience', t.experience),
      block('Projects', t.projects),
      block('Education', t.education),
    ].filter(Boolean).join('\n\n');
  },
};
