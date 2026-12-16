import { useEffect, useMemo, useState } from 'react';
import { displayName } from '../models/authModel';
import { improverModel } from '../models/improverModel';
import { matchModel } from '../models/matchModel';
import { resumeModel } from '../models/resumeModel';
import { useTask } from './useTask';

export const TABS = [
  ['ats', 'ATS check'],
  ['rewrite', 'Better wording'],
  ['tailor', 'Tailored resume'],
  ['letter', 'Cover letter'],
];

const keyOf = s => `${s.section}-${s.index}`;

// The resume improver for one job match: the ATS check, better wording, a tailored resume and a cover letter.
export function useImproverController({ match, setMatch, user, startTab }) {
  const [tab, setTab] = useState(startTab);
  const [job, setJob] = useState(null);
  const [resume, setResume] = useState(null);
  const loading = useTask();

  // The match from the app may be an older copy, so read it again with its resume.
  useEffect(() => {
    if (!match?.match_id) return;
    loading.run(async () => {
      const full = match.resume_id && match.details ? match : await matchModel.get(match.match_id);
      const found = (await resumeModel.list()).find(r => r.id === full.resume_id);
      if (!found) throw new Error('The resume for this match was deleted. Match another resume first.');
      setJob(full);
      setResume(found);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.match_id]);

  const ats = useMemo(() => (resume && job ? improverModel.check(resume.parsed, job.details) : null), [resume, job]);

  // Better wording: the AI's suggestions, the user's edits to them, and which are saved or skipped.
  const writing = useTask();
  const [suggestions, setSuggestions] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [done, setDone] = useState({});
  const [lineErr, setLineErr] = useState({});
  const suggest = () => writing.run(async () => {
    const list = await improverModel.rewrite(job.match_id);
    setSuggestions(list);
    setDrafts(Object.fromEntries(list.map(s => [keyOf(s), s.better])));
    setDone({});
    setLineErr({});
  });
  const setDraft = (s, text) => setDrafts(d => ({ ...d, [keyOf(s)]: text }));
  const saving = useTask();
  const saveLine = s => saving.run(async () => {
    setLineErr(e => ({ ...e, [keyOf(s)]: '' }));
    try {
      setResume(await improverModel.saveLine(resume, s, drafts[keyOf(s)]));
      setDone(d => ({ ...d, [keyOf(s)]: 'saved' }));
    } catch (e) {
      setLineErr(errs => ({ ...errs, [keyOf(s)]: e.message }));
    }
  });
  const skipLine = s => setDone(d => ({ ...d, [keyOf(s)]: 'skipped' }));

  // The tailored resume and the cover letter.
  const tailoring = useTask();
  const [tailored, setTailored] = useState(null);
  const tailor = () => tailoring.run(async () => setTailored(await improverModel.tailor(job.match_id)));

  const lettering = useTask();
  const [letter, setLetter] = useState('');
  const writeLetter = () => lettering.run(async () => setLetter(improverModel.signLetter(await improverModel.coverLetter(job.match_id), displayName(user))));

  // The other jobs the user matched. Without the list, the page still works for this job.
  const [jobs, setJobs] = useState([]);
  useEffect(() => { matchModel.history().then(setJobs, () => {}); }, []);
  const pickJob = id => {
    if (letter && !window.confirm('Change the job? Your cover letter on this page will be cleared.')) return;
    loading.run(async () => {
      const next = await matchModel.get(id);
      // What was written for the old job does not fit the new one.
      setSuggestions(null);
      setTailored(null);
      setLetter('');
      setCopied('');
      setMatch(next);
    });
  };

  const [copied, setCopied] = useState('');
  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied('');
      window.alert('Could not copy. Select the text and copy it yourself.');
    }
  };

  return {
    tab, setTab, jobs, pickJob, picking: loading.busy || writing.busy || tailoring.busy || lettering.busy, job, resume, ats, loading,
    keyOf, suggestions, drafts, done, lineErr, suggest, setDraft, saveLine, skipLine, writing, saving,
    tailored, tailor, tailoring, letter, setLetter, writeLetter, lettering,
    copied, copy,
  };
}
