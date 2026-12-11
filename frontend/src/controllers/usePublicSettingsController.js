import { useEffect, useState } from 'react';
import { publicProfileModel } from '../models/publicProfileModel';
import { useTask } from './useTask';

const same = (a, b) => !!a && !!b && a.slug === b.slug && a.show.length === b.show.length && a.show.every(p => b.show.includes(p));

// The public page settings on the profile. The switch saves at once; the link and the parts need Save.
export function usePublicSettingsController() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [preview, setPreview] = useState(null);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useTask();
  const saving = useTask();

  const take = data => {
    const settings = { enabled: data.enabled, slug: data.slug, show: data.show };
    setSaved(settings);
    setForm(settings);
    setPreview(data.preview);
  };

  useEffect(() => { load.run(async () => take(await publicProfileModel.load())); }, []);

  const slugErr = form ? publicProfileModel.validateSlug(form.slug) : '';

  const save = (next, done) => {
    if (publicProfileModel.validateSlug(next.slug)) { saving.setErr(publicProfileModel.validateSlug(next.slug)); return; }
    setMsg('');
    saving.run(async () => {
      take(await publicProfileModel.save(next));
      setMsg(done);
    });
  };

  return {
    form, saved, preview, msg, copied, slugErr,
    loading: load.busy, loadErr: load.err, busy: saving.busy, err: saving.err,
    dirty: !!form && !same(form, saved),
    url: saved ? publicProfileModel.url(saved.slug) : '',
    setSlug: text => setForm(f => ({ ...f, slug: publicProfileModel.tidySlug(text) })),
    togglePart: (key, on) => setForm(f => ({ ...f, show: on ? [...f.show, key] : f.show.filter(p => p !== key) })),
    setEnabled: enabled => save({ ...form, enabled }, enabled ? 'Your page is public. Anyone with the link can see it.' : 'Your page is private again. The link no longer works.'),
    save: () => save(form, 'Saved.'),
    reset: () => { setForm(saved); saving.setErr(''); },
    copy: async () => {
      await navigator.clipboard?.writeText(publicProfileModel.url(saved.slug));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    },
  };
}
