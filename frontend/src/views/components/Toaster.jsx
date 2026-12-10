import { useEffect, useState } from 'react';
import { onToast } from '../../controllers/toast';
import Icon from './Icon';

/** Shows each toast() message for a few seconds. */
export default function Toaster() {
  const [list, setList] = useState([]);
  useEffect(() => onToast(item => {
    setList(l => [...l.slice(-2), item]);
    setTimeout(() => setList(l => l.filter(x => x.id !== item.id)), 3200);
  }), []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map(t => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span><Icon name={t.kind === 'party' ? 'trophy' : 'check'} size={16} /></span>{t.text}
        </div>
      ))}
    </div>
  );
}
