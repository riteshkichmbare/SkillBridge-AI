/** How scores changed over time, for the "your match went from 40% to 70%" lines. */
export const progressModel = {
  /**
   * `scores` oldest first. Returns null with fewer than 2 scores,
   * or { from, to, change, count } comparing the first and the newest.
   */
  change(scores) {
    if (scores.length < 2) return null;
    const from = scores[0];
    const to = scores[scores.length - 1];
    return { from, to, change: to - from, count: scores.length };
  },

  // "went up from 40% to 70%" or "went down from…" or "stayed at…".
  describe({ from, to }) {
    if (from === to) return `stayed at ${to}%`;
    return `went ${to > from ? 'up' : 'down'} from ${from}% to ${to}%`;
  },
};
