import { useState } from 'react';
import { resumeModel } from '../models/resumeModel';
import { toast } from './toast';
import { useTask } from './useTask';

export function useResumeEditorController({ resume, onDone, go }) {
  const [parsed, setParsed] = useState(resume.parsed);
  const { busy, err, run } = useTask();

  const setSkills = skills => setParsed({ ...parsed, skills });
  const updateSkill = (index, patch) => setSkills(parsed.skills.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const removeSkill = index => setSkills(parsed.skills.filter((_, i) => i !== index));
  const addSkill = () => setSkills([...parsed.skills, resumeModel.newSkill()]);

  // Education, experience and projects are edited as one entry per line.
  const getLines = key => (parsed[key] || []).join('\n');
  const setLines = (key, value) => setParsed({ ...parsed, [key]: value.split('\n') });

  const save = confirmed => run(async () => {
    const saved = await resumeModel.save(resume.id, parsed, confirmed);
    // Skills typed in that the file does not name count only as listed, never as proven.
    const extra = saved?.not_in_file || [];
    if (extra.length) toast(`Saved. ${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} not in your resume file, so ${extra.length === 1 ? 'it counts' : 'they count'} only as listed. Add ${extra.length === 1 ? 'it' : 'them'} to the file, or pass a skill test.`);
    if (confirmed) go('openings');
    else onDone();
  });

  return { parsed, skills: parsed.skills, updateSkill, removeSkill, addSkill, getLines, setLines, save, busy, err };
}
