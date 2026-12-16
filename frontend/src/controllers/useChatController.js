import { useEffect, useRef, useState } from 'react';
import { chatModel } from '../models/chatModel';
import { useTask } from './useTask';

const REFRESH_MS = 10_000;

// One chat. It looks for new messages every few seconds while it is open on the screen.
export function useChatController({ side, id }) {
  const [chat, setChat] = useState(null);
  const [text, setText] = useState('');
  const { busy, err, run } = useTask(true);
  const end = useRef(null);

  useEffect(() => {
    let live = true;
    const load = async () => { const next = await chatModel.load(side, id); if (live) setChat(next); };
    run(load);
    // A failed refresh is tried again at the next one, so it shows no error.
    const timer = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, REFRESH_MS);
    return () => { live = false; clearInterval(timer); };
  }, [side, id]);

  const count = chat?.messages.length;
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }); }, [count]);

  const send = () => text.trim() && !busy && run(async () => {
    const message = await chatModel.send(side, id, text);
    // The refresh may have brought it already.
    setChat(c => (c.messages.some(m => m.id === message.id) ? c : { ...c, messages: [...c.messages, message] }));
    setText('');
  });

  return { chat, text, setText, send, busy, err, end };
}
