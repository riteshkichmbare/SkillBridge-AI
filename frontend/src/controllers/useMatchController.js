import { useEffect, useState } from 'react';
import { badgeModel } from '../models/badgeModel';
import { jobSearchModel } from '../models/jobSearchModel';
import { matchModel } from '../models/matchModel';
import { resumeModel } from '../models/resumeModel';
import { useTask } from './useTask';

// `role` is the role in the user's goal. It names a pasted job that has no title.
export function useMatchController({ go, openId, setMatch, role = '' }) {
  const [resumes, setResumes] = useState([]);
  const [resumeId, setResumeId] = useState('');
  const [text, setText] = useState('');
  const [job, setJob] = useState(null);
  const [result, setResult] = useState(null);
  // A job chosen from the search.
  const [picked, setPicked] = useState(null);
  const [known, setKnown] = useState([]);
  const { busy, err, run, setErr } = useTask();

  const showResult = match => {
    setResult(match);
    setMatch(match);
  };

  useEffect(() => {
    let confirmed = [];
    run(async () => {
      confirmed = await resumeModel.listConfirmed();
      setResumes(confirmed);
      if (confirmed[0]) setResumeId(confirmed[0].id);
      if (openId) showResult(await matchModel.get(openId));
    }).then(() => {
      // Without a resume it waits until one is confirmed.
      const chosen = !openId && confirmed[0] && jobSearchModel.takePendingJob();
      if (chosen) pickJob(chosen);
    });
  }, []);

  // A recruiter's job comes with its own skills, so they are used instead of the ones the AI finds.
  const extract = (jobText, knownTitle, skills) => {
    const problem = matchModel.validateJobText(jobText);
    if (problem) { setErr(problem); return; }
    run(async () => {
      const found = await matchModel.extractJob(jobText, knownTitle);
      setJob(skills ? { ...found, title: knownTitle, skills } : found);
    });
  };
  const extractJob = () => extract(text, role.trim());

  const pickJob = found => {
    const jobText = jobSearchModel.toText(found);
    setPicked(found);
    setText(jobText);
    window.scrollTo(0, 0);
    extract(jobText, found.title, found.skills);
  };

  const setSkills = skills => setJob({ ...job, skills });
  const updateSkill = (index, patch) => setSkills(job.skills.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const removeSkill = index => setSkills(job.skills.filter((_, i) => i !== index));
  const addSkill = () => setSkills([...job.skills, matchModel.newSkill()]);

  const calculate = () => run(async () => {
    const match = await matchModel.calculate(resumeId, job);
    showResult(match);
  });

  const markKnown = skill => setKnown([...known, skill]);

  // Badges mark verified skills, and tell when a new score would be higher. Not needed to show the report.
  const [badges, setBadges] = useState([]);
  const matchId = result?.match_id;
  useEffect(() => {
    if (matchId) badgeModel.load().then(data => setBadges(data.badges), () => {});
  }, [matchId]);

  // A 10-question test on one gap. Passing it verifies the skill.
  const verify = skill => run(async () => {
    await badgeModel.startTest(skill);
    go('interview');
  });

  // Scores the job again with the skills verified since. The old score stays in the history.
  const [rechecked, setRechecked] = useState(null);
  const recheck = () => run(async () => {
    const before = result.score;
    const match = await matchModel.recheck(result.match_id);
    showResult(match);
    setKnown([]);
    setRechecked({ from: before, to: match.score });
  });

  const buildRoadmap = () => {
    setMatch({ ...result, exclude: known });
    go('roadmap');
  };

  const practiseInterview = () => {
    setMatch(result);
    go('interview');
  };

  const improveResume = () => {
    setMatch(result);
    go('improve');
  };

  const writeLetter = () => {
    setMatch(result);
    go('letter');
  };

  const reset = () => {
    setResult(null);
    setJob(null);
    setText('');
    setKnown([]);
    setPicked(null);
    setRechecked(null);
    setErr('');
  };

  return {
    resumes, resumeId, setResumeId, text, setText, job, picked, result, known, busy, err,
    gaps: result ? result.gaps.filter(g => !known.includes(g.skill)) : [],
    canCalculate: !busy && !!job?.skills.some(s => s.name.trim()),
    extractJob, pickJob, updateSkill, removeSkill, addSkill, calculate,
    markKnown, buildRoadmap, practiseInterview, improveResume, writeLetter, reset,
    badges, newBadges: badgeModel.newSince(result, badges), verify, recheck, rechecked,
  };
}
