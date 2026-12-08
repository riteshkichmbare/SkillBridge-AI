import { api } from './api';

export const roadmapModel = {
  list: () => api.getRoadmaps(),

  generate: (match, hours, targetDate) =>
    api.roadmap({ match_id: match.match_id, hours: +hours, target_date: targetDate, exclude: match.exclude || [] }),

  setItemDone: (roadmapId, itemId, done) => api.tick(roadmapId, itemId, done),

  addTopics: topics => api.addTopics({ roadmap_id: null, topics }),

  percentDone({ items }) {
    return items.length ? Math.round((items.filter(i => i.done).length / items.length) * 100) : 0;
  },

  groupByWeek({ items }) {
    const weeks = [...new Set(items.map(i => i.week))];
    return weeks.map(week => ({ week, items: items.filter(i => i.week === week) }));
  },
};
