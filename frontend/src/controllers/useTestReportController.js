import { useState } from 'react';
import { roadmapModel } from '../models/roadmapModel';
import { useTask } from './useTask';

// Adding the weak topics of a test to the roadmap.
export function useTestReportController(report) {
  const [picked, setPicked] = useState(report.weak);
  const [added, setAdded] = useState(false);
  const { busy, err, run } = useTask();

  const togglePick = (topic, on) => setPicked(on ? [...picked, topic] : picked.filter(t => t !== topic));

  const addToRoadmap = () => run(async () => {
    await roadmapModel.addTopics(picked);
    setAdded(true);
  });

  return { picked, added, busy, err, togglePick, addToRoadmap };
}
