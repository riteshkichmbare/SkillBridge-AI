import { useEffect, useState } from 'react';
import { interviewModel } from '../models/interviewModel';
import { roadmapModel } from '../models/roadmapModel';
import { useTask } from './useTask';

export function useInterviewController({ match }) {
  const [saved] = useState(interviewModel.loadProgress);
  const [interview, setInterview] = useState(null);
  const [idx, setIdx] = useState(saved?.idx || 0);
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [report, setReport] = useState(null);
  const [picked, setPicked] = useState([]);
  const [added, setAdded] = useState(false);
  const { busy, err, run } = useTask();

  // Resume an unfinished interview.
  useEffect(() => {
    if (!saved?.id) return;
    run(async () => {
      const found = await interviewModel.get(saved.id);
      if (found) setInterview(found);
      setText(interviewModel.loadDraft());
    });
  }, []);

  const question = interview?.questions[idx];
  const total = interview?.questions.length || 0;
  const isLast = idx + 1 >= total;

  const start = () => run(async () => {
    const created = await interviewModel.start(match.match_id);
    setInterview(created);
    setIdx(0);
    setText('');
    interviewModel.saveProgress(created.id, 0);
  });

  const changeAnswer = value => {
    setText(value);
    interviewModel.saveDraft(value);
  };

  const submit = () => run(async () => setFeedback(await interviewModel.submitAnswer(interview.id, question.id, text)));

  const finish = () => run(async () => {
    const result = await interviewModel.getReport(interview.id);
    interviewModel.clearProgress();
    setReport(result);
    setPicked(result.weak);
  });

  const next = () => {
    interviewModel.clearDraft();
    setText('');
    setFeedback(null);
    if (isLast) { finish(); return; }
    setIdx(idx + 1);
    interviewModel.saveProgress(interview.id, idx + 1);
  };

  const togglePick = (topic, on) => setPicked(on ? [...picked, topic] : picked.filter(t => t !== topic));

  const addToRoadmap = () => run(async () => {
    await roadmapModel.addTopics(picked);
    setAdded(true);
  });

  const close = () => {
    setReport(null);
    setInterview(null);
  };

  return {
    interview, question, idx, total, isLast, text, feedback, report, picked, added, busy, err,
    start, changeAnswer, submit, next, togglePick, addToRoadmap, close,
  };
}
