import { useState } from 'react';
import { MAX_COMPARE, recruiterModel } from '../models/recruiterModel';
import { toast } from './toast';
import { useLoad } from './useLoad';

const ALL = { stage: '', skill: '', score: 0, verified: false, sort: 'score' };
const MOVED = { applied: 'is back in Applied.', shortlisted: 'is shortlisted. You can see their contact details now.', interview: 'has an interview.', selected: 'is selected.', rejected: 'is rejected.' };

// One job with its applicants: filtering, shortlisting and comparing them.
export function useApplicantsController(id) {
  const { data: post, setData: setPost, busy, err, run } = useLoad(() => recruiterModel.posting(id));
  const [filters, setFilters] = useState(ALL);
  const [picked, setPicked] = useState([]);
  const [comparing, setComparing] = useState(false);

  const applicants = post?.applicants || [];
  const toggle = applicant => setPicked(ids => (ids.includes(applicant.id) ? ids.filter(x => x !== applicant.id) : [...ids, applicant.id].slice(0, MAX_COMPARE)));
  const shortlist = applicant => run(async () => {
    const saved = await recruiterModel.setStage(applicant.id, 'shortlisted');
    setPost(p => ({ ...p, applicants: p.applicants.map(a => (a.id === saved.id ? saved : a)) }));
    toast(`${applicant.name} ${MOVED.shortlisted}`);
  });

  return {
    post, busy, err, filters, shortlist,
    setFilter: (name, value) => setFilters(f => ({ ...f, [name]: value })),
    clear: () => setFilters(ALL),
    shown: recruiterModel.filter(applicants, filters),
    picked, toggle, full: picked.length === MAX_COMPARE,
    comparing, setComparing, compared: picked.map(x => applicants.find(a => a.id === x)),
  };
}

// The page of one applicant: the hiring stage, the interview and a private note.
export function useApplicantController(id) {
  const { data: applicant, setData: setApplicant, busy, err, run } = useLoad(() => recruiterModel.applicant(id));
  // The interview form: { at, info } while it is open.
  const [interview, setInterview] = useState(null);
  // null until the note is changed.
  const [draft, setDraft] = useState(null);

  const move = (stage, form) => run(async () => {
    setApplicant(await recruiterModel.setStage(id, stage, form?.at, form?.info));
    setInterview(null);
    toast(`${applicant.name} ${MOVED[stage]}`);
  });
  const saveNote = () => run(async () => {
    const { note } = await recruiterModel.saveNote(id, draft);
    setApplicant(a => ({ ...a, note }));
    setDraft(null);
    toast('Note saved.');
  });

  return {
    applicant, busy, err, move, saveNote,
    note: draft ?? applicant?.note ?? '', setNote: setDraft, noteChanged: draft !== null,
    interview, setInterview,
    openInterview: () => setInterview({ at: recruiterModel.timeForForm(applicant.interview_at), info: applicant.interview_info || '' }),
    resumeUrl: recruiterModel.resumeUrl(id),
  };
}
