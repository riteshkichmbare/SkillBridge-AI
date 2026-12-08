import { useEffect, useState } from 'react';
import { roadmapModel } from '../models/roadmapModel';
import { useTask } from './useTask';

export function useRoadmapController({ match, prefs }) {
  const [hours, setHours] = useState(prefs?.hours || 6);
  const [date, setDate] = useState('');
  const [list, setList] = useState([]);
  const { busy, err, run } = useTask();

  useEffect(() => { run(async () => setList(await roadmapModel.list())); }, []);

  const generate = () => run(async () => {
    const roadmap = await roadmapModel.generate(match, hours, date);
    setList([roadmap, ...list]);
  });

  const toggleItem = (roadmapId, item) => run(async () => {
    const done = !item.done;
    await roadmapModel.setItemDone(roadmapId, item.id, done);
    setList(list.map(r => (r.id !== roadmapId ? r : {
      ...r,
      items: r.items.map(i => (i.id === item.id ? { ...i, done } : i)),
    })));
  });

  const roadmaps = list.map(r => ({
    ...r,
    percent: roadmapModel.percentDone(r),
    weeks: roadmapModel.groupByWeek(r),
  }));

  return { hours, setHours, date, setDate, dateLimits: roadmapModel.targetDateLimits(), roadmaps, busy, err, generate, toggleItem };
}
