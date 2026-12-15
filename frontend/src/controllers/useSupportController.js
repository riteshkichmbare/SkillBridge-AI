import { useEffect, useRef, useState } from 'react';
import { speechModel } from '../models/speechModel';
import { supportModel } from '../models/supportModel';

/** The support chat. The messages stay while the user moves between pages, and are never saved. */
export function useSupportController() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [left, setLeft] = useState(null);
  const [listening, setListening] = useState(false);
  // The id of the answer being read aloud.
  const [speaking, setSpeaking] = useState(null);
  const stopMic = useRef(null);
  const stopVoice = useRef(null);
  const nextId = useRef(1);

  const stopListening = () => { stopMic.current?.(); stopMic.current = null; setListening(false); };
  const stopSpeaking = () => { stopVoice.current?.(); stopVoice.current = null; setSpeaking(null); };
  // Logging out removes the chat: turn the mic and the voice off too.
  useEffect(() => () => { stopMic.current?.(); stopVoice.current?.(); }, []);

  const close = () => { stopListening(); stopSpeaking(); setOpen(false); };

  const ask = async (question = text) => {
    const q = question.trim();
    if (!q || busy) return;
    stopListening();
    stopSpeaking();
    const mine = { id: nextId.current++, from: 'user', text: q };
    setMessages(m => [...m, mine]);
    setText('');
    setErr('');
    setBusy(true);
    try {
      const reply = await supportModel.ask(q, messages);
      setMessages(m => [...m, { id: nextId.current++, from: 'support', text: reply.answer }]);
      setLeft(reply.left);
    } catch (e) {
      // Put the question back in the box, so it can be sent again.
      setMessages(m => m.filter(({ id }) => id !== mine.id));
      setText(now => now || q);
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  // The words go in the box first, so a misheard question can be corrected before it counts.
  const toggleMic = () => {
    if (listening) return stopListening();
    setErr('');
    if (!speechModel.canListen()) return setErr('This browser cannot listen. Use Chrome or Edge to speak, or type your question.');
    stopSpeaking();
    const before = text.trim();
    try {
      stopMic.current = speechModel.listen({
        onText: words => setText(before ? `${before} ${words}` : words),
        onError: setErr,
        onEnd: () => { stopMic.current = null; setListening(false); },
      });
      setListening(true);
    } catch {
      setErr('Speaking is not available right now. Please type your question.');
    }
  };

  const toggleVoice = ({ id, text: answer }) => {
    if (speaking === id) return stopSpeaking();
    stopSpeaking();
    stopListening();
    stopVoice.current = speechModel.speak(answer, () => { stopVoice.current = null; setSpeaking(null); });
    setSpeaking(id);
  };

  return { open, setOpen, close, messages, text, setText, busy, err, left, ask, listening, toggleMic, speaking, toggleVoice, canSpeak: speechModel.canSpeak() };
}
