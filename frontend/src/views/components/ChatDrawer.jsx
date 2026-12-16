import { useChatController } from '../../controllers/useChatController';
import { chatModel } from '../../models/chatModel';
import Drawer from './Drawer';
import Icon from './Icon';
import { Empty, Err, Progress } from './ui';

/** The chat between a recruiter and an applicant. Both sides use it; `side` says which one this is. */
export default function ChatDrawer({ side, id, name, about, onClose }) {
  const { chat, text, setText, send, busy, err, end } = useChatController({ side, id });

  return (
    <Drawer
      title={`Chat with ${name}`}
      onClose={onClose}
      footer={chat?.open && (
        <form className="chat-form" onSubmit={e => { e.preventDefault(); send(); }}>
          <textarea
            aria-label="Your message" rows={2} maxLength={2000} placeholder="Write a message" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          />
          <button className="btn" disabled={busy || !text.trim()}><Icon name="send" size={18} />Send</button>
        </form>
      )}
    >
      <p className="mute small">{about}</p>
      <div className="chat" role="log" aria-label="Messages" tabIndex={0}>
        {chat && !chat.messages.length && chat.open && (
          <Empty icon="chat"><p className="mute">No messages yet. Say hello, or agree on the next step.</p></Empty>
        )}
        {chatModel.byDay(chat?.messages || []).map(({ day, messages }) => (
          <div key={day}>
            <p className="chat-day"><span>{day}</span></p>
            {messages.map(m => (
              <div key={m.id} className={`chat-msg${m.mine ? ' mine' : ''}`}>
                <span className="sr-only">{m.mine ? 'You' : name}: </span>
                <p>{m.text}</p>
                <small>{chatModel.time(m.date)}</small>
              </div>
            ))}
          </div>
        ))}
        {chat && !chat.open && <p className="note">This chat is closed, because the application was decided.</p>}
        <span ref={end} />
      </div>
      <Err m={err} />
      <Progress on={busy && !chat} />
    </Drawer>
  );
}

/** The button that opens a chat, with the number of new messages. */
export const ChatButton = ({ unread, onClick, label = '', small = true }) => (
  <button type="button" className={`btn ghost${small ? ' small-btn' : ''}`} onClick={onClick}>
    <Icon name="chat" size={18} />Chat{label && <span className="sr-only"> {label}</span>}
    {unread > 0 && <span className="count">{unread} new</span>}
  </button>
);
