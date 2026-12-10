import { useCallback, useEffect, useRef, useState } from 'react';
import { notificationModel } from '../models/notificationModel';

// How often the bell asks for new notifications while the app is open.
const REFRESH_MS = 60 * 1000;

/**
 * The bell in the top bar. It loads the notifications when the app opens, every minute, when the
 * user comes back to the tab and when the menu opens. A failed load keeps what is shown.
 * `onOpen(notification)` opens the page that a notification links to.
 */
export function useNotificationsController({ onOpen }) {
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const opener = useRef(null);

  const refresh = useCallback(() => {
    notificationModel.load().then(next => setData(next), () => {});
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  // Escape or a click outside closes the menu.
  useEffect(() => {
    if (!open) return undefined;
    refresh();
    const onKey = e => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      opener.current?.focus();
    };
    const onClick = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open, refresh]);

  const markRead = ids => {
    // Shown as read straight away; the server's count comes back after.
    setData(d => {
      const items = d.items.map(n => (!ids || ids.includes(n.id) ? { ...n, read: true } : n));
      return { ...d, items, unread: ids ? Math.max(0, d.unread - d.items.filter(n => ids.includes(n.id) && !n.read).length) : 0 };
    });
    notificationModel.markRead(ids).then(({ unread }) => setData(d => ({ ...d, unread })), () => {});
  };

  const pick = item => {
    setOpen(false);
    if (!item.read) markRead([item.id]);
    if (item.link) onOpen(item);
  };

  return {
    items: data.items,
    unread: data.unread,
    open,
    toggle: () => setOpen(o => !o),
    close: () => setOpen(false),
    markAll: () => markRead(),
    pick,
    box,
    opener,
  };
}
