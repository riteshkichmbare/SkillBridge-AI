import { useEffect, useState } from 'react';
import { applicationModel } from '../models/applicationModel';
import { dashboardModel } from '../models/dashboardModel';
import { jobSearchModel } from '../models/jobSearchModel';
import { matchModel } from '../models/matchModel';
import { useTask } from './useTask';

// The Applications board: the cards, moving them between columns, and the drawer that edits one.
export function useApplicationsController({ go, setMatch }) {
  const [list, setList] = useState(null);
  const { busy, err, run, setErr } = useTask();
  useEffect(() => { run(async () => setList(await applicationModel.list())); }, []);

  const put = card => setList(l => [card, ...l.filter(a => a.id !== card.id)]);

  // Moves straight away, and moves back if the server says no.
  const move = (card, status) => {
    if (card.status === status) return;
    const before = list;
    setList(l => l.map(a => (a.id === card.id ? { ...a, status } : a)));
    run(async () => {
      try {
        put(await applicationModel.update(card.id, { status }));
      } catch (e) {
        setList(before);
        throw e;
      }
    });
  };

  // Dragging a card onto another column.
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const drop = status => {
    const card = list.find(a => a.id === dragging);
    setDragging(null);
    setOver(null);
    if (card) move(card, status);
  };

  // The drawer: { card } to edit one, or { card: null } to add a job by hand.
  const [drawer, setDrawer] = useState(null);
  const [form, setForm] = useState(applicationModel.emptyForm());
  const [matches, setMatches] = useState(null);
  const saving = useTask();
  const open = (card = null) => {
    setDrawer({ card });
    setForm(card ? applicationModel.toForm(card) : applicationModel.emptyForm());
    saving.setErr('');
    if (!matches) dashboardModel.load().then(d => setMatches(d.history), () => setMatches([]));
  };
  const close = () => setDrawer(null);
  const setField = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const save = () => saving.run(async () => {
    const problem = applicationModel.validate(form);
    if (problem) throw new Error(problem);
    const body = applicationModel.fromForm(form);
    put(drawer.card ? await applicationModel.update(drawer.card.id, body) : await applicationModel.add(body));
    close();
  });
  const remove = card => {
    if (!window.confirm(`Delete "${card.title}" from your applications?`)) return;
    saving.run(async () => {
      await applicationModel.remove(card.id);
      setList(l => l.filter(a => a.id !== card.id));
      close();
    });
  };

  // From a card to the rest of the app.
  const matchResume = card => run(async () => {
    if (card.has_description) jobSearchModel.setPick({ ...(await applicationModel.ad(card.id)), url: card.url });
    applicationModel.linkAfterMatch(card.id);
    go('match');
  });
  const openRoadmap = card => run(async () => {
    setMatch(await matchModel.get(card.match.id));
    go('roadmap');
  });
  const openReport = card => go('match', card.match.id);

  return {
    list, busy, err, setErr,
    columns: list ? applicationModel.columns(list) : [],
    summary: list ? applicationModel.summary(list) : null,
    move, dragging, setDragging, over, setOver, drop,
    drawer, form, setField, matches, open, close, save, remove, saving,
    matchResume, openRoadmap, openReport,
  };
}
