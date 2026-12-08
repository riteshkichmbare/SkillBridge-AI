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
};
