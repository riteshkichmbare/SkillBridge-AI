import { useState } from 'react';
import { postProblems, recruiterModel } from '../models/recruiterModel';
import { toast } from './toast';
import { useLoad } from './useLoad';

const DONE = { open: 'is open for applications.', paused: 'is paused. Nobody can apply until you open it again.', closed: 'is closed.' };

// Manage jobs: the list of job posts, and changing their status.
export function usePostingsController() {
  const { data, setData, busy, err, run } = useLoad(recruiterModel.postings);

  const setStatus = (post, status) => run(async () => {
    const saved = await recruiterModel.setStatus(post.id, status);
    setData(list => list.map(p => (p.id === post.id ? { ...p, ...saved } : p)));
    toast(`“${post.title}” ${DONE[status]}`);
  });
  const remove = post => run(async () => {
    await recruiterModel.removePosting(post.id);
    setData(list => list.filter(p => p.id !== post.id));
    toast(`“${post.title}” deleted.`);
  });

  return { posts: data, busy, err, setStatus, remove };
}

// Posting a job, or editing one when `id` is given.
export function usePostFormController({ id, go }) {
  // "Copy" in Manage jobs starts a new job from an old one.
  const [copyId] = useState(() => (id ? null : recruiterModel.takeCopy()));
  const [options, setOptions] = useState([]);
  const { data: form, setData: setForm, busy, err, run } = useLoad(async () => {
    recruiterModel.skillOptions().then(setOptions);
    if (copyId) return recruiterModel.copyForm(await recruiterModel.posting(copyId));
    return recruiterModel.postForm(id ? await recruiterModel.posting(id) : null);
  });
  // The skill that is being typed.
  const [typed, setTyped] = useState('');
  // What the AI did, or what it could not find.
  const [found, setFound] = useState('');
  // Problems show only after the first try to post, then they update while the recruiter fixes them.
  const [tried, setTried] = useState(false);

  const setField = (name, value) => setForm(f => ({ ...f, [name]: value }));
  const setSkills = change => setForm(f => ({ ...f, skills: change(f.skills) }));

  const findSkills = () => run(async () => {
    setFound('');
    const skills = await recruiterModel.findSkills(form.description);
    const known = new Set(form.skills.map(s => s.name.trim().toLowerCase()));
    const added = skills.filter(s => !known.has(s.name.toLowerCase()));
    setSkills(list => [...list.filter(s => s.name.trim()), ...added]);
    setFound(added.length ? `The AI added ${added.length} ${added.length === 1 ? 'skill' : 'skills'}. Check them before you post.` : 'The AI found no other skills in the description.');
  });

  const addSkill = name => { setSkills(list => recruiterModel.withSkill(list, name, options)); setTyped(''); };

  // A skill that was typed but not added yet counts too.
  const skills = form ? recruiterModel.withSkill(form.skills, typed, options) : [];
  const problems = form ? postProblems(form, skills) : {};

  /** Posts the job, or returns the first field with a problem. */
  const save = () => {
    setTried(true);
    const first = Object.keys(problems)[0];
    if (first) return first;
    run(async () => {
      const post = await recruiterModel.savePost(id, { ...form, skills });
      toast(id ? 'Job saved.' : `“${post.title}” is open for applications.`);
      go('postings', post.id);
    });
    return null;
  };

  return {
    form, setField, found, findSkills, save, busy, err, copied: Boolean(copyId), problems: tried ? problems : {},
    typed, setTyped, addSkill, suggestions: form ? recruiterModel.suggest(options, typed, form.skills) : [],
    changeSkill: (at, change) => setSkills(list => list.map((s, i) => (i === at ? { ...s, ...change } : s))),
    removeSkill: at => setSkills(list => list.filter((_, i) => i !== at)),
  };
}
