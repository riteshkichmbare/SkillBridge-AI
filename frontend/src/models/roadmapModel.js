import { api } from './api';

const DAY = 24 * 60 * 60 * 1000;
const at = date => new Date(`${date}T00:00`);
const icsDate = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
// Calendar files need \ ; and , escaped, and new lines written as \n.
const icsText = text => text.replace(/[\\;,]/g, m => `\\${m}`).replace(/\n/g, '\\n');

const inDays = days => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const roadmapModel = {
  // The backend accepts dates from tomorrow up to a year ahead.
  targetDateLimits: () => ({ min: inDays(1), max: inDays(365) }),

  list: () => api.getRoadmaps(),

  generate: (match, hours, targetDate) =>
    api.roadmap({ match_id: match.match_id, hours: +hours, target_date: targetDate, exclude: match.exclude || [] }),

  setItemDone: (roadmapId, itemId, done) => api.tick(roadmapId, itemId, done),

  /**
   * Something to read for a task: the checked learning link for its topic, or else a search for
   * beginner tutorials, so every task has one. `checked` says which it is.
   */
  readingLink: ({ topic, resource }) => (resource
    ? { url: resource, checked: true }
    : { url: `https://www.google.com/search?${new URLSearchParams({ q: `${topic} tutorial for beginners` })}`, checked: false }),

  /** Video lectures for a task, with thumbnails: { videos, search }. `videos` is empty without a YouTube key. */
  loadVideos: (roadmapId, itemId) => api.videos(roadmapId, itemId),

  /** Video lectures for a topic: a YouTube search for full beginner courses, so every topic has fresh results. */
  videoLink: topic => `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${topic} full course for beginners` })}`,

  addTopics: topics => api.addTopics({ roadmap_id: null, topics }),

  percentDone({ items }) {
    return items.length ? Math.round((items.filter(i => i.done).length / items.length) * 100) : 0;
  },

  /**
   * Where the user should be today: the roadmap's week (from the day it was made),
   * and the open tasks of this week and earlier ones.
   */
  thisWeek({ items, created }, now = new Date()) {
    const weeks = Math.max(0, ...items.map(i => i.week));
    if (!created || !weeks) return null;
    const week = Math.min(weeks, Math.max(1, Math.floor((now - at(created)) / (7 * DAY)) + 1));
    const due = items.filter(i => !i.done && i.week <= week);
    return { week, weeks, due: due.length, dueHours: due.reduce((sum, i) => sum + i.hours, 0) };
  },

  /**
   * A calendar file with a weekly study reminder until the target date. Calendar apps
   * (Google, Outlook, Apple) open it and remind the user 15 minutes before.
   * `day` is 0 (Sunday) to 6, `time` is "18:00".
   */
  calendarFile({ id, title, hours, target }, day, time, now = new Date()) {
    const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((day - now.getDay() + 7) % 7 || 7));
    const [h, m] = time.split(':').map(Number);
    const start = `${icsDate(first)}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
    const length = Math.min(Math.max(Math.round((hours || 2) / 2), 1), 4);
    const end = `${icsDate(first)}T${String(Math.min(h + length, 23)).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
    const stamp = new Date(now).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SkillBridge AI//Roadmap//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:roadmap-${id}-${stamp}@skillbridge.ai`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${end}`,
      `RRULE:FREQ=WEEKLY${target ? `;UNTIL=${target.replace(/-/g, '')}T235959` : ''}`,
      `SUMMARY:${icsText(`Study time: ${title}`)}`,
      `DESCRIPTION:${icsText(`Your SkillBridge AI roadmap plans ${hours || 'a few'} hours a week. Open the app and tick off this week's tasks.`)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Study time', 'TRIGGER:-PT15M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', '',
    ].join('\r\n');
  },

  groupByWeek({ items }) {
    const weeks = [...new Set(items.map(i => i.week))];
    return weeks.map(week => ({ week, items: items.filter(i => i.week === week) }));
  },
};
