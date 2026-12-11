import { useEffect, useState } from 'react';
import { interviewModel } from '../models/interviewModel';
import { useTask } from './useTask';

export function useInterviewController({ match }) {
  const [interview, setInterview] = useState(null);
  const [idx, setIdx] = useState(0);
  // The option picked for the question on screen, before it is saved.
  const [choice, setChoice] = useState(null);
  const [report, setReport] = useState(null);
  const { busy, err, run } = useTask();

  const show = (test, i) => {
    setInterview(test);
    setIdx(i);
    setChoice(test.questions[i].chosen);
  };

  // Go on with an unfinished test after a refresh.
  useEffect(() => {
    const id = interviewModel.loadProgress();
    if (!id) return;
    run(async () => {
      const found = await interviewModel.get(id);
      if (found?.status === 'in_progress') show(found, interviewModel.firstUnanswered(found));
      else interviewModel.clearProgress();
    });
  }, []);

  const question = interview?.questions[idx];
  const total = interview?.questions.length || 0;
  const isLast = idx + 1 >= total;

  const start = () => run(async () => {
    const created = await interviewModel.start(match.match_id);
    interviewModel.saveProgress(created.id);
    show(created, 0);
  });

  // Saves the picked option if it changed, then shows another question or the score.
  const moveTo = target => run(async () => {
    let test = interview;
    if (choice !== null && choice !== question.chosen) {
      await interviewModel.choose(test.id, question.id, choice);
      test = { ...test, questions: test.questions.map(q => (q.id === question.id ? { ...q, chosen: choice } : q)) };
    }
    if (target < total) return show(test, target);
    const result = await interviewModel.getReport(test.id);
    interviewModel.clearProgress();
    setReport(result);
  });

  // A skill test started on this page.
  const begin = created => {
    setReport(null);
    show(created, 0);
  };

  // "Practise these again" on the score page: show the new test straight away.
  const retry = created => {
    setReport(null);
    show(created, 0);
  };

  const close = () => {
    setReport(null);
    setInterview(null);
  };

  return {
    interview, question, idx, total, isLast, choice, report, busy, err,
    start, begin, retry, setChoice, next: () => moveTo(idx + 1), back: () => moveTo(idx - 1), close,
  };
}
