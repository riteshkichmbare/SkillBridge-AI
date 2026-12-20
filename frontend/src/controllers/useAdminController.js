import { useEffect, useState } from 'react';
import { adminModel } from '../models/adminModel';
import { toast } from './toast';
import { useTask } from './useTask';

const LOADERS = {
  overview: () => adminModel.overview(),
  reports: () => adminModel.reports(),
  companies: ({ q, filter }) => adminModel.companies(q, filter),
  users: ({ q, filter }) => adminModel.users(q, filter),
  payments: () => adminModel.payments(),
  feedback: () => adminModel.feedback(),
};

/** The Admin panel: one tab at a time, loaded when it opens, with a search for companies and users. */
export function useAdminController() {
  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState({ q: '', filter: '' });
  const [rows, setRows] = useState(null);
  const { busy, err, run } = useTask(true);

  const load = (which = tab, s = search) => run(async () => setRows(await LOADERS[which](s)));
  useEffect(() => { setRows(null); load(tab, { q: '', filter: '' }); setSearch({ q: '', filter: '' }); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = (action, done) => run(async () => {
    await action();
    toast(done);
    setRows(await LOADERS[tab](search));
  });

  return {
    tab, setTab, rows, busy, err, search,
    setSearch: (changes) => setSearch(s => ({ ...s, ...changes })),
    find: () => load(),
    decide: (job, action) => window.confirm(action === 'remove' ? `Remove “${job.title}”? It closes for good, and the recruiter is told.` : `Show “${job.title}” again and clear its reports?`)
      && act(() => adminModel.decide(job.id, action), action === 'remove' ? 'Job removed.' : 'Job is visible again.'),
    verify: (company, verified) => act(() => adminModel.verify(company.id, verified), verified ? `${company.name} is verified.` : `${company.name} is no longer verified.`),
    block: (user, blocked) => (!blocked || window.confirm(`Block ${user.email}? They are logged out everywhere${user.type === 'recruiter' ? ', and their open jobs close' : ''}.`))
      && act(() => adminModel.block(user.id, blocked), blocked ? `${user.email} is blocked.` : `${user.email} is unblocked.`),
  };
}
