import { useEffect, useRef } from 'react';
import { useSupportController } from '../../controllers/useSupportController';
import { MAX_QUESTION, supportModel } from '../../models/supportModel';
import { CONTACT_URL } from '../pages/LegalView';
import Icon from './Icon';

/** The round button at the bottom right and the support chat it opens. The page stays usable while the window is open. */
export default function SupportChat({ recruiter }) {
  const c = useSupportController();
  const button = useRef(null);
  const box = useRef(null);
  const list = useRef(null);

  useEffect(() => { if (c.open) box.current?.focus(); }, [c.open]);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [c.open, c.messages, c.busy, c.err]);

  const close = () => { c.close(); setTimeout(() => button.current?.focus()); };
  const send = e => { e.preventDefault(); c.ask(); box.current?.focus(); };
  const onKey = e => {
    // Enter sends, Shift+Enter starts a new line. While choosing a word on a keyboard like Hindi, Enter picks it.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  };

  if (!c.open) {
    return <button ref={button} className="fab no-print" aria-label="Support" title="Support chat" onClick={() => c.setOpen(true)}><Icon name="chat" size={24} /></button>;
  }
  return (
    <section className="sup no-print" role="dialog" aria-labelledby="sup-title" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <header className="sup-head">
        <div>
          <h2 id="sup-title">Support</h2>
          <p>AI assistant. It can make mistakes.</p>
        </div>
        <button type="button" className="sup-x" aria-label="Close support" onClick={close}><Icon name="x" size={20} /></button>
      </header>

      <div className="sup-list" ref={list} role="log" aria-label="Messages" tabIndex={0}>
        <p className="sup-msg support">Hi! Ask me anything about using SkillSetu. You can type, or press the mic and speak.</p>
        {!c.messages.length && !c.busy && (
          <div className="sup-examples">
            {(recruiter ? supportModel.RECRUITER_EXAMPLES : supportModel.EXAMPLES).map(q => <button type="button" key={q} onClick={() => c.ask(q)}>{q}</button>)}
          </div>
        )}
        {c.messages.map(m => (
          <div key={m.id} className={`sup-msg ${m.from}`}>
            <span className="sr-only">{m.from === 'user' ? 'You: ' : 'Support: '}</span>{m.text}
            {m.from === 'support' && c.canSpeak && (
              <button type="button" className="sup-voice" onClick={() => c.toggleVoice(m)}>
                <Icon name={c.speaking === m.id ? 'stop' : 'volume'} size={15} />{c.speaking === m.id ? 'Stop' : 'Read aloud'}
              </button>
            )}
          </div>
        ))}
        {c.busy && <p className="sup-msg support sup-wait"><span className="sr-only">Writing an answer</span><i /><i /><i /></p>}
      </div>

      {c.err && <p className="sup-err" role="alert">{c.err}</p>}
      <form className="sup-form" onSubmit={send}>
        <button type="button" className={`sup-mic${c.listening ? ' on' : ''}`} aria-label={c.listening ? 'Stop listening' : 'Speak your question'} title={c.listening ? 'Stop listening' : 'Speak your question'} disabled={c.busy} onClick={c.toggleMic}>
          <Icon name={c.listening ? 'stop' : 'mic'} size={20} />
        </button>
        <textarea ref={box} rows={2} maxLength={MAX_QUESTION} aria-label="Your question" placeholder={c.listening ? 'Listening… speak now' : 'Type your question'} value={c.text} onChange={e => c.setText(e.target.value)} onKeyDown={onKey} />
        <button className="sup-send" aria-label="Send" title="Send" disabled={c.busy || !c.text.trim()}><Icon name="send" size={19} /></button>
      </form>
      <p className="sup-foot">
        <span>{c.left === null ? '10 questions every 15 minutes' : `${c.left} of 10 questions left`}</span>
        {CONTACT_URL && <a href={CONTACT_URL}>Email a person</a>}
      </p>
    </section>
  );
}
