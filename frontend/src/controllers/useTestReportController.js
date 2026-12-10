import { useState } from 'react';
import { interviewModel } from '../models/interviewModel';
import { roadmapModel } from '../models/roadmapModel';
import { useTask } from './useTask';

// Adding the weak topics of a test to the roadmap, or practising them in a new test.
// `onRetry` gets the new test. Without it, the Interview page opens it.
export function useTestReportController(report, { onRetry, go } = {}) {
  const [picked, setPicked] = useState(report.weak);
  const [added, setAdded] = useState(false);
  const { busy, err, run } = useTask();

  const togglePick = (topic, on) => setPicked(on ? [...picked, topic] : picked.filter(t => t !== topic));

  const addToRoadmap = () => run(async () => {
    await roadmapModel.addTopics(picked);
    setAdded(true);
  });

  const retry = () => run(async () => {
    const created = await interviewModel.retry(report.id);
    interviewModel.saveProgress(created.id);
    if (onRetry) onRetry(created);
    else go('interview');
  });

  return { picked, added, busy, err, togglePick, addToRoadmap, retry };
}
