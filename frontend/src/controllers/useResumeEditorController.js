import { useState } from 'react';
import { resumeModel } from '../models/resumeModel';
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
    await resumeModel.save(resume.id, parsed, confirmed);
    if (confirmed) go('openings');
    else onDone();
  });

  return { parsed, skills: parsed.skills, updateSkill, removeSkill, addSkill, getLines, setLines, save, busy, err };
}
