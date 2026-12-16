import { api } from './api';

// The chat between a recruiter and an applicant. `side` is 'applicants' for the recruiter and 'applications' for the job seeker.
export const chatModel = {
  /** { open, messages: [{ id, mine, text, date }] }. `open` is false when nobody can write any more. */
  load: (side, id) => api.getMessages(side, id),
  send: (side, id, text) => api.sendMessage(side, id, text),

  /** The messages under the day they were sent, like [{ day: 'Today', messages: [...] }]. */
  byDay(messages, now = new Date()) {
    const days = [];
    for (const message of messages) {
      const date = new Date(message.date);
      const day = date.toDateString() === now.toDateString() ? 'Today' : date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      if (days.at(-1)?.day !== day) days.push({ day, messages: [] });
      days.at(-1).messages.push(message);
    }
    return days;
  },
  time: iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
};
