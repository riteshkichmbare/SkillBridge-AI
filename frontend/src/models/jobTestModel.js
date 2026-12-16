import { api } from './api';

// The skill test of a job. The id is the one of the application.
export const jobTestModel = {
  /** { title, minutes, started, result }. `result` is { percent, correct, total } once it is done. */
  info: id => api.jobTestInfo(id),
  /** Starts it, or goes on with it: also { questions, chosen, leaves, seconds_left } while it is not done. */
  start: id => api.startJobTest(id),
  save: (id, { chosen, leaves, finish = false }) => api.saveJobTest(id, { chosen, leaves, finish }),

  /** Seconds as "9:05". */
  clock: seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
};
