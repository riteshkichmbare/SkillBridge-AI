import { useEffect, useRef, useState } from 'react';
import { gameModel, LIVES, POINTS, SECONDS } from '../models/gameModel';

/**
 * Skill Quest. Phases: loading, error, match ("Match it"), between, quiz ("Quick fire") and done.
 * The game is loaded once; "Play again" reshuffles it without asking the AI again.
 */
export function useGameController({ roadmapId, item }) {
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState('loading');
  const [score, setScore] = useState(0);

  // Match it
  const [board, setBoard] = useState(null);
  const [matched, setMatched] = useState([]);
  const [term, setTerm] = useState(null);
  const [miss, setMiss] = useState(null);
  const [misses, setMisses] = useState(0);

  // Quick fire
  const [quiz, setQuiz] = useState([]);
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [lives, setLives] = useState(LIVES);
  const [streak, setStreak] = useState(0);
  const [right, setRight] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS);
  const [result, setResult] = useState(null);
  const missTimer = useRef(null);

  const start = data => {
    setBoard(gameModel.matchBoard(data.pairs));
    setQuiz(gameModel.quizOrder(data.questions));
    setMatched([]); setTerm(null); setMiss(null); setMisses(0);
    setAt(0); setChosen(null); setLives(LIVES); setStreak(0); setRight(0); setTimeLeft(SECONDS);
    setScore(0); setResult(null);
    setPhase('match');
  };

  useEffect(() => {
    let live = true;
    gameModel.load(roadmapId, item.id).then(
      data => { if (live) { setGame(data); start(data); } },
      e => { if (live) { setError(e.message || 'Could not make the game. Try again.'); setPhase('error'); } },
    );
    return () => { live = false; clearTimeout(missTimer.current); };
  }, [roadmapId, item.id]);

  // The clock of each Quick fire question. Running out counts as a wrong answer.
  useEffect(() => {
    if (phase !== 'quiz' || chosen !== null) return undefined;
    if (timeLeft <= 0) {
      setChosen('timeout');
      setLives(l => l - 1);
      setStreak(0);
      return undefined;
    }
    const tick = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(tick);
  }, [phase, chosen, timeLeft]);

  const pickTerm = id => { if (!matched.includes(id)) setTerm(id); };

  const pickMeaning = id => {
    if (term === null || matched.includes(id)) return;
    if (id === term) {
      const next = [...matched, id];
      setMatched(next);
      setScore(s => s + POINTS.match);
      setTerm(null);
      if (next.length === game.pairs.length) setPhase('between');
    } else {
      setScore(s => Math.max(0, s + POINTS.miss));
      setMisses(m => m + 1);
      setMiss({ term, meaning: id });
      clearTimeout(missTimer.current);
      missTimer.current = setTimeout(() => setMiss(null), 700);
    }
  };

  const answer = index => {
    if (chosen !== null) return;
    setChosen(index);
    if (index === quiz[at].answer) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setRight(r => r + 1);
      setScore(s => s + gameModel.answerPoints(nextStreak));
    } else {
      setStreak(0);
      setLives(l => l - 1);
    }
  };

  const finish = () => {
    const max = gameModel.maxScore(game.pairs.length, quiz.length);
    setResult({ stars: gameModel.stars(score, max), max, newBest: gameModel.saveBest(game.topic, score), best: gameModel.best(game.topic) });
    setPhase('done');
  };

  const next = () => {
    if (lives <= 0 || at + 1 >= quiz.length) { finish(); return; }
    setAt(a => a + 1);
    setChosen(null);
    setTimeLeft(SECONDS);
  };

  return {
    phase, error, topic: game?.topic ?? item.topic, score,
    board, matched, term, miss, misses, pickTerm, pickMeaning,
    startQuiz: () => { setTimeLeft(SECONDS); setPhase('quiz'); },
    question: quiz[at], at, total: quiz.length, chosen, lives, streak, right, timeLeft, answer, next,
    result, best: game ? gameModel.best(game.topic) : null,
    playAgain: () => start(game),
  };
}
