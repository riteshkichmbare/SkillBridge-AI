import { useEffect, useRef, useState } from 'react';
import { jobSearchModel } from '../models/jobSearchModel';
import { openingModel } from '../models/openingModel';
import { resumeModel } from '../models/resumeModel';
import { toast } from './toast';
import { useLoad } from './useLoad';
import { useTask } from './useTask';

const NONE = { q: '', type: '', workplace: '' };
const NO_VIEW = { place: '', source: '' };

// Jobs posted on SkillSetu together with jobs from other websites: searching and sorting them.
export function useOpeningsController({ prefs, go }) {
  // A search from the footer or a notification fills in the role and runs straight away.
  const [start] = useState(() => ({ ...NONE, q: jobSearchModel.takePending() }));
  const [filters, setFilters] = useState(start);
  // These only change what is shown, so they need no new search.
  const [view, setView] = useState(NO_VIEW);
  const [sort, setSort] = useState('newest');
  const [beginner, setBeginnerOnly] = useState(true);
  const { data, setData, busy, err, run } = useLoad(() => openingModel.search(start));
  // What the list on screen was searched with, for the message when nothing was found.
  const [searched, setSearched] = useState(Boolean(start.q));

  const turns = useRef(0);

  // Jobs from Himalayas load on their own: if it is slow or down, the jobs posted here still show.
  const [web, setWeb] = useState({ jobs: [], query: '' });
  const webTask = useTask(true);
  const webTurns = useRef(0);
  const searchWeb = (q, onlyBeginner = beginner) => {
    const query = openingModel.webQuery(q, prefs);
    const turn = ++webTurns.current;
    return webTask.run(async () => {
      let jobs = [];
      try {
        jobs = await jobSearchModel.search(query, onlyBeginner);
      } catch (e) {
        if (turn === webTurns.current) { setWeb({ jobs: [], query }); throw e; }
      }
      if (turn === webTurns.current) setWeb({ jobs, query });
    });
  };
  useEffect(() => { searchWeb(start.q); }, []);

  // Only the answer to the last search is shown, even if an older one comes back later.
  const search = next => run(async () => {
    const turn = ++turns.current;
    const found = await openingModel.search(next);
    if (turn !== turns.current) return;
    setData(found);
    setSearched(Object.values(next).some(Boolean));
  });
  // The lists search at once; the text box waits for Enter or the button.
  const setFilter = (name, value) => {
    const next = { ...filters, [name]: value };
    setFilters(next);
    if (name !== 'q') search(next);
  };
  const setBeginner = only => { setBeginnerOnly(only); searchWeb(filters.q, only); };

  return {
    list: data && openingModel.combine(data.jobs, web.jobs, { ...filters, ...view, sort }),
    hasResume: data?.has_resume, busy: busy || webTask.busy, err, webErr: webTask.err, webQuery: web.query,
    filters, setFilter, view, setView: (name, value) => setView(v => ({ ...v, [name]: value })),
    beginner, setBeginner, searched: searched || Object.values(view).some(Boolean), sort, setSort,
    siteLinks: jobSearchModel.siteLinks(openingModel.webQuery(filters.q, prefs), view.place),
    search: () => { search(filters); searchWeb(filters.q); },
    clear: () => { setFilters(NONE); setView(NO_VIEW); search(NONE); searchWeb(''); },
    match: job => { jobSearchModel.setPendingJob(job); go('match'); },
    apply: job => { openingModel.startApplying(job.id); go('openings', job.id); },
  };
}

// One job: how well a resume fits it, and applying.
export function useOpeningController({ id, user }) {
  const { data: job, setData: setJob, busy, err, run } = useLoad(() => openingModel.get(id));
  const [resumes, setResumes] = useState([]);
  const [form, setForm] = useState({ name: openingModel.startName(user), phone: '', message: '', agree: false });
  const asked = useRef(0);

  const setField = (name, value) => setForm(f => ({ ...f, [name]: value }));
  const toForm = () => document.getElementById('apply')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  const ready = Boolean(job);
  useEffect(() => { if (ready && openingModel.isApplying(id)) toForm(); }, [ready]);
  useEffect(() => {
    let live = true;
    resumeModel.listConfirmed().then(list => { if (live) setResumes(list); }, () => {});
    // Only a start: it never replaces a number that was typed meanwhile.
    openingModel.startPhone().then(phone => { if (live) setForm(f => (f.phone ? f : { ...f, phone })); }, () => {});
    return () => { live = false; };
  }, []);

  // Another resume has another score. Only the answer for the last one chosen is shown.
  const chooseResume = resumeId => run(async () => {
    const turn = ++asked.current;
    const { match } = await openingModel.get(id, resumeId);
    if (turn === asked.current) setJob(j => ({ ...j, match }));
  });
  const apply = () => run(async () => {
    const application = await openingModel.apply(id, { ...form, resumeId: job.match.resume_id });
    setJob(j => ({ ...j, application }));
    toast('Application sent. Good luck!', 'party');
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  });

  return { job, resumes, form, setField, chooseResume, apply, toForm, busy, err };
}

// My applications.
export function useApplicationsController() {
  const { data: applications, setData, busy, err, run } = useLoad(openingModel.applications);
  const withdraw = application => run(async () => {
    await openingModel.withdraw(application.id);
    setData(list => list.filter(a => a.id !== application.id));
    toast(`You withdrew from “${application.title}”.`);
  });
  return { applications, busy, err, withdraw };
}
