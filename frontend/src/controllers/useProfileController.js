import { useEffect, useState } from 'react';
import { authModel, DEFAULT_PREFERENCES, displayName } from '../models/authModel';
import { profileModel } from '../models/profileModel';
import { useTask } from './useTask';

// The profile page: shows the user's details, and edits them with the name, photo and career goal.
export function useProfileController({ user, setUser }) {
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [form, setForm] = useState({});
  const [goal, setGoal] = useState(DEFAULT_PREFERENCES);
  // undefined keeps the saved photo, null removes it, a data address is a new one.
  const [photo, setPhoto] = useState(undefined);
  const [msg, setMsg] = useState('');
  const load = useTask();
  const saving = useTask();

  useEffect(() => { load.run(async () => setProfile(await profileModel.load())); }, []);

  const edit = () => {
    setName(displayName(user));
    setForm(profileModel.toForm(profile?.details));
    const saved = user.preferences || DEFAULT_PREFERENCES;
    setGoal({ role: saved.role, hours: String(saved.hours) });
    setPhoto(undefined);
    setMsg('');
    saving.setErr('');
    setEditing(true);
  };

  const cancel = () => setEditing(false);

  const setField = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const pickPhoto = file => saving.run(async () => setPhoto(await authModel.photoFromFile(file)));

  const save = () => saving.run(async () => {
    const saved = await profileModel.save(name, photo, form, goal, user.preferences);
    setUser({ ...user, name: saved.user.name, image: saved.user.image, preferences: saved.user.preferences });
    setProfile(p => ({ ...p, user: saved.user, details: saved.details }));
    setEditing(false);
    setMsg('Profile saved.');
  });

  return {
    profile,
    loading: load.busy,
    loadErr: load.err,
    editing,
    edit,
    cancel,
    name,
    setName,
    form,
    setField,
    goal,
    setGoal: (key, value) => setGoal(g => ({ ...g, [key]: value })),
    shownPhoto: photo === undefined ? user.image : photo,
    pickPhoto,
    removePhoto: () => setPhoto(null),
    save,
    busy: saving.busy,
    err: saving.err,
    msg,
    complete: profile ? profileModel.completeness(user, profile.details) : 0,
  };
}
