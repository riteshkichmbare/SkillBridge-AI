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
  const shown = recruiterModel.filter(applicants, filters);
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
    shown, download: () => { recruiterModel.download(post, shown); toast('The list is in your downloads.'); },
    picked, toggle, full: picked.length === MAX_COMPARE,
    comparing, setComparing, compared: picked.map(x => applicants.find(a => a.id === x)),
  };
}

// The page of one applicant: the hiring stage, the interview and a private note.
export function useApplicantController({ id, company, onTemplates }) {
  const { data: applicant, setData: setApplicant, busy, err, run } = useLoad(() => recruiterModel.applicant(id));
  // The step that is being written to the applicant: { kind, at, reason, text } while its form is open.
  const [step, setStep] = useState(null);
  const [chatting, setChatting] = useState(false);
  // null until the note is changed.
  const [draft, setDraft] = useState(null);

  const move = (stage, form) => run(async () => {
    setApplicant(await recruiterModel.setStage(id, stage, form));
    setStep(null);
    toast(`${applicant.name} ${MOVED[stage]}`);
  });
  const saveNote = () => run(async () => {
    const { note } = await recruiterModel.saveNote(id, draft);
    setApplicant(a => ({ ...a, note }));
    setDraft(null);
    toast('Note saved.');
  });

  // The message starts with the recruiter's own text if they saved one. The details of an interview start empty without it.
  const values = { name: applicant?.name, job: applicant?.job, company: company.name };
  const ready = kind => recruiterModel.message(kind, company.templates, values);
  const openStep = kind => setStep({
    kind, reason: '', at: kind === 'interview' ? recruiterModel.timeForForm(applicant.interview_at) : '',
    text: kind === 'interview' ? applicant.interview_info || (company.templates?.interview ? ready(kind) : '') : ready(kind),
  });
  const saveMessage = () => run(async () => {
    onTemplates(await recruiterModel.saveMessage(step.kind, step.text, values));
    toast('Saved. Your next message starts with this text.');
  });

  return {
    applicant, busy, err, move, saveNote,
    step, openStep, closeStep: () => setStep(null), saveMessage,
    setStepField: (name, value) => setStep(s => ({ ...s, [name]: value })),
    fillReady: () => setStep(s => ({ ...s, text: ready(s.kind) })), isReady: Boolean(step) && step.text === ready(step.kind),
    chatting, openChat: () => { setChatting(true); setApplicant(a => ({ ...a, unread: 0 })); }, closeChat: () => setChatting(false),
    note: draft ?? applicant?.note ?? '', setNote: setDraft, noteChanged: draft !== null,
    resumeUrl: recruiterModel.resumeUrl(id),
  };
}

// People who fit a job and have not applied. They have no names here.
export function useCandidatesController(postId) {
  const { data, setData, busy, err, run } = useLoad(() => recruiterModel.candidates(postId));
  // The invitation that is being written: { candidate, message }.
  const [inviting, setInviting] = useState(null);
  const invite = () => run(async () => {
    const { code } = inviting.candidate;
    await recruiterModel.invite(postId, code, inviting.message);
    setData(d => ({ ...d, candidates: d.candidates.map(c => (c.code === code ? { ...c, invitation: 'sent' } : c)) }));
    setInviting(null);
    toast('Invitation sent. If they apply, they show up under Applicants.');
  });
  return { ...data, busy, err, inviting, setInviting, invite };
}
