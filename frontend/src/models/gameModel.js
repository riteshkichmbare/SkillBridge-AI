import { api } from './api';

// Points: a right match, a right answer, and a bonus for each right answer in a row after the first.
export const POINTS = { match: 10, miss: -2, answer: 20, streak: 5 };
export const LIVES = 3;
export const SECONDS = 20;

const BEST_KEY = 'skillbridge-quest-best';

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function readBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; }
}

export const gameModel = {
  /** Skill Quest about one roadmap task: { topic, pairs, questions }. */
  load: (roadmapId, itemId) => api.game(roadmapId, itemId),

  /** The "Match it" round: terms and meanings, each in its own random order. */
  matchBoard: pairs => ({
    terms: shuffle(pairs.map((p, i) => ({ id: i, text: p.term }))),
    meanings: shuffle(pairs.map((p, i) => ({ id: i, text: p.meaning }))),
  }),

  /** The "Quick fire" round, in a new order each time. */
  quizOrder: questions => shuffle(questions),

  /** Points for a right answer: more for a streak of right answers. `streak` counts this one. */
  answerPoints: streak => POINTS.answer + POINTS.streak * Math.max(0, streak - 1),

  /** The best score that can be reached with this many pairs and questions, for the stars. */
  maxScore: (pairs, questions) =>
    pairs * POINTS.match + Array.from({ length: questions }, (_, i) => POINTS.answer + POINTS.streak * i).reduce((a, b) => a + b, 0),

  /** 1 to 3 stars for a score out of `max`. */
  stars: (score, max) => (score >= max * 0.8 ? 3 : score >= max * 0.5 ? 2 : 1),

  /** The best score for a topic on this computer. */
  best: topic => readBest()[topic.toLowerCase()] ?? null,

  /** Saves the score if it beats the best. Returns true for a new best. */
  saveBest(topic, score) {
    const all = readBest();
    const key = topic.toLowerCase();
    if (all[key] != null && all[key] >= score) return false;
    all[key] = score;
    try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch { /* Private mode: just not saved. */ }
    return true;
  },
};
