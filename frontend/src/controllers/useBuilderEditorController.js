import { useEffect, useRef, useState } from 'react';
import { builderModel, STEPS } from '../models/builderModel';
import { toast } from './toast';
import { useTask } from './useTask';

const SAVE_AFTER_MS = 900;

// Editing one resume. Changes save by themselves shortly after the user stops typing.
export function useBuilderEditorController({ id, go }) {
  const [draft, setDraft] = useState(null);
  const [step, setStep] = useState('contact');
  const [pages, setPages] = useState(1);
  const loading = useTask();

  // 'saved', 'saving' or 'failed'. `work` holds what the timer and the last save need, always up to date.
  const [status, setStatus] = useState('saved');
  const [saveErr, setSaveErr] = useState('');
  const work = useRef({ draft: null, dirty: false, timer: 0, queue: Promise.resolve(true) });

  useEffect(() => {
    loading.run(async () => {
      const found = await builderModel.get(id);
      work.current.draft = found;
      setDraft(found);
    });
  }, [id]);

  /** Saves now if something changed. Saves run one after another, so an old one never wins. Gives true when saved. */
  const save = () => {
    const w = work.current;
    clearTimeout(w.timer);
    w.queue = w.queue.then(async () => {
      if (!w.dirty) return true;
      w.dirty = false;
      setStatus('saving');
      try {
        await builderModel.save(w.draft);
        setSaveErr('');
        if (!w.dirty) setStatus('saved');
        return true;
      } catch (e) {
        w.dirty = true;
        setStatus('failed');
        setSaveErr(e.message);
        return false;
      }
    });
    return w.queue;
  };

  const change = patch => {
    const w = work.current;
    w.draft = { ...w.draft, ...patch };
    w.dirty = true;
    setDraft(w.draft);
    setStatus('saving');
    clearTimeout(w.timer);
    w.timer = setTimeout(save, SAVE_AFTER_MS);
  };

  // Leaving the page saves what is left. Closing the tab asks first if something is not saved yet.
  useEffect(() => {
    const warn = e => {
      if (!work.current.dirty) return;
      save();
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      save();
    };
  }, []);

  // These read `work`, so two changes in a row build on each other.
  const set = patch => change({ content: { ...work.current.draft.content, ...patch } });
  const items = section => work.current.draft.content[section];

  // The AI's suggestion waits beside the field until the user takes or leaves it.
  const asking = useTask();
  const [suggestion, setSuggestion] = useState('');
  const [askedFor, setAskedFor] = useState('');
  const turn = useRef(0);
  const dismiss = () => {
    turn.current += 1;
    setSuggestion('');
    setAskedFor('');
    asking.setErr('');
  };
  const ask = (key, question) => {
    turn.current += 1;
    const mine = turn.current;
    setSuggestion('');
    setAskedFor(key);
    asking.run(async () => {
      const text = await question();
      // Ignored when the entry was moved or removed, or the step changed, while the AI was writing.
      if (mine === turn.current) setSuggestion(text);
    });
  };
  const suggestSummary = () => ask('summary', () => builderModel.suggestSummary(work.current.draft.content));
  const suggestPoints = (section, index) => {
    const item = items(section)[index];
    const title = section === 'projects' ? `${item.name} ${item.tools}` : `${item.role} ${item.org}`;
    ask(`${section}-${index}`, () => builderModel.suggestPoints(title.trim(), item.details));
  };

  const setItem = (section, index, patch) => set({ [section]: items(section).map((x, i) => (i === index ? { ...x, ...patch } : x)) });
  const addItem = section => set({ [section]: [...items(section), builderModel.newItem(section)] });
  const removeItem = (section, index) => {
    dismiss();
    set({ [section]: items(section).filter((_, i) => i !== index) });
  };
  const moveItem = (section, index, by) => {
    dismiss();
    const list = [...items(section)];
    list.splice(index + by, 0, ...list.splice(index, 1));
    set({ [section]: list });
  };

  const openStep = key => {
    dismiss();
    setStep(key);
  };
  const at = STEPS.findIndex(s => s.key === step);

  // The browser's print window makes the PDF, with real text that job filters can read.
  const download = () => {
    const before = document.title;
    document.title = builderModel.fileName(work.current.draft.content);
    window.print();
    document.title = before;
  };

  // The same resume as a .tex file, named after the draft.
  const downloadLatex = () => {
    const { name, content: c } = work.current.draft;
    const url = URL.createObjectURL(new Blob([builderModel.toLatex(c)], { type: 'application/x-tex' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${(name || builderModel.fileName(c)).replace(/[\\/:*?"<>|]+/g, '-').trim() || 'resume'}.tex` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const using = useTask();
  const useForMatch = () => using.run(async () => {
    if (!(await save())) throw new Error('Your last change is not saved yet. Fix that first, then try again.');
    await builderModel.useForMatch(id);
    toast('Added to your resumes. Now choose a job.');
    go('openings');
  });

  const content = draft?.content;
  return {
    draft, content, loading, status, saveErr, save, change, set,
    setItem, addItem, removeItem, moveItem,
    step, openStep, back: STEPS[at - 1], next: STEPS[at + 1],
    pages, setPages, checks: content ? builderModel.checks(content, pages) : [],
    asking, askedFor, suggestion, suggestSummary, suggestPoints, dismiss,
    download, downloadLatex, useForMatch, using,
  };
}
