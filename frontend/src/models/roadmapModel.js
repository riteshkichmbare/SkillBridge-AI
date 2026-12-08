import { api } from './api';

const inDays = days => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const roadmapModel = {
  // The backend accepts dates from tomorrow up to a year ahead.
  targetDateLimits: () => ({ min: inDays(1), max: inDays(365) }),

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
