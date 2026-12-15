import { useEffect, useRef, useState } from 'react';
import { dashboardModel } from '../models/dashboardModel';
import { profileModel } from '../models/profileModel';
import { recruiterModel } from '../models/recruiterModel';

const FOCUSABLE = 'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The profile panel that slides in from the right. Its numbers are loaded each time it opens,
 * so they are never out of date. Escape closes it, Tab stays inside it, and focus goes back to
 * the profile button afterwards.
 */
export function useProfilePanelController(recruiter) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const panel = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    const show = next => { if (live) setData(next); };
    // The profile is only for the "% complete" hint, so the numbers still show without it.
    if (recruiter) recruiterModel.dashboard().then(show, () => {});
    else Promise.all([dashboardModel.load(), profileModel.load().catch(() => null)]).then(([dashboard, profile]) => {
      show({ ...dashboardModel.summary(dashboard), complete: profile && profileModel.completeness(profile.user, profile.details) });
    }, () => {});

    const onKey = e => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    // The page behind stays still while the panel is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector(FOCUSABLE)?.focus();
    const back = opener.current;
    return () => {
      live = false;
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      back?.focus();
    };
  }, [open, recruiter]);

  return {
    open,
    show: () => setOpen(true),
    close: () => setOpen(false),
    summary: data,
    panel,
    opener,
  };
}
