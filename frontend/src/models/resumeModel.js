import { api } from './api';

export const CATEGORIES = ['languages', 'frameworks', 'databases', 'tools', 'other'];
const MAX_SIZE = 5 * 1024 * 1024;

export const resumeModel = {
  list: () => api.listResumes(),

  async listConfirmed() {
    return (await api.listResumes()).filter(r => r.confirmed);
  },

  // Returns an error message, or '' when the file is acceptable.
  validateFile(file) {
    if (!/\.(pdf|docx)$/i.test(file.name)) return 'Only PDF or DOCX resumes are accepted.';
    if (file.size > MAX_SIZE) return 'That file is over 5 MB. Upload a smaller one.';
    return '';
  },

  async upload(file) {
    const resume = await api.uploadResume(file);
    if (!resume.parsed?.skills?.length && !resume.parsed?.experience?.length) {
      throw new Error('No readable text found. Scanned resumes are not supported yet.');
    }
    return resume;
  },

  save: (id, parsed, confirmed) =>
    api.saveResume(id, { parsed: { ...parsed, skills: parsed.skills.filter(s => s.name.trim()) }, confirmed }),

  remove: id => api.deleteResume(id),

  newSkill: () => ({ name: '', category: 'other', evidence: null }),

  /**
   * How complete and convincing a resume is, from 0 to 100.
   * Five parts add up to 100, and each part says how to earn the points it is missing.
   */
  strength(parsed) {
    const filled = key => (parsed?.[key] || []).filter(line => String(line).trim());
    const skills = (parsed?.skills || []).filter(s => s.name?.trim());
    const backed = skills.filter(s => s.evidence).length;
    const entries = n => (n >= 2 ? 20 : n === 1 ? 12 : 0);
    const parts = [
      { label: 'Skills listed', got: Math.round(Math.min(skills.length, 10) * 2.5), max: 25,
        tip: `List at least 10 skills. You have ${skills.length}.` },
      { label: 'Skills backed by proof', got: skills.length ? Math.round((backed / skills.length) * 25) : 0, max: 25,
        tip: 'Show where you used each skill, in a project or a job.' },
      { label: 'Work experience', got: entries(filled('experience').length), max: 20,
        tip: 'Add internships, part-time jobs or volunteer work. Two entries earn full points.' },
      { label: 'Projects', got: entries(filled('projects').length), max: 20,
        tip: 'Add projects you built. Two entries earn full points.' },
      { label: 'Education', got: filled('education').length ? 10 : 0, max: 10,
        tip: 'Add your degree or course.' },
    ];
    return { percent: parts.reduce((sum, p) => sum + p.got, 0), parts };
  },
};
