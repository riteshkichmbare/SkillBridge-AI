import { useEffect, useRef, useState } from 'react';
import { speechModel } from '../models/speechModel';
import { voiceModel } from '../models/voiceModel';
import { useTask } from './useTask';

/** One voice interview: reads each question aloud, listens to the answer (or takes it typed), and shows its score. */
export function useVoiceController({ match }) {
  const [interview, setInterview] = useState(null);
  const [role, setRole] = useState('');
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micErr, setMicErr] = useState('');
  // The question on screen. It stays on the one just answered until "Next", so its score can be read.
  const [index, setIndex] = useState(0);
  const stop = useRef(null);
  const { busy, err, run } = useTask();

  const canListen = speechModel.canListen();
  const canSpeak = speechModel.canSpeak();
  const question = interview?.questions[index];
  const result = interview?.answers[index] || null;
  const done = interview?.status === 'completed';

  const quiet = () => { stop.current?.(); stop.current = null; setListening(false); setSpeaking(false); };
  // Stop the mic and the voice when the page closes.
  useEffect(() => quiet, []);

  const read = (words = question?.text) => {
    if (!canSpeak || !words) return;
    quiet();
    setSpeaking(true);
    stop.current = speechModel.speak(words, () => setSpeaking(false));
  };

  const show = (found, at) => {
    setInterview(found);
    setIndex(at);
    setText('');
    setMicErr('');
    read(found.questions[at]?.text);
  };

  const start = useMatch => run(async () => show(await voiceModel.start(useMatch ? { matchId: match.match_id } : { role }), 0));

  const listen = () => {
    if (listening) return quiet();
    quiet();
    setMicErr('');
    setListening(true);
    const before = text ? `${text} ` : '';
    stop.current = speechModel.listen({ onText: words => setText(before + words), onError: setMicErr, onEnd: () => setListening(false) });
  };

  const submit = () => run(async () => {
    quiet();
    setInterview(await voiceModel.answer(interview.id, index, text));
  });

  const next = () => show(interview, index + 1);
  const reset = () => { quiet(); setInterview(null); setText(''); };

  return {
    interview, question, index, result, done, role, setRole, text, setText, listening, speaking, micErr,
    canListen, canSpeak, busy, err, start, read, listen, submit, next, reset,
  };
}
