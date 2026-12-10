import { useState } from 'react';
import { authModel, displayName } from '../models/authModel';
import { useTask } from './useTask';

// Changing the name and photo shown in the app.
export function useProfileController({ user, setUser }) {
  const [name, setName] = useState(displayName(user));
  // undefined keeps the saved photo, null removes it, a data address is a new one.
  const [photo, setPhoto] = useState(undefined);
  const [msg, setMsg] = useState('');
  const { busy, err, run } = useTask();

  const shown = photo === undefined ? user.image : photo;

  const pickPhoto = file => run(async () => {
    setMsg('');
    setPhoto(await authModel.photoFromFile(file));
  });

  const removePhoto = () => { setMsg(''); setPhoto(null); };

  const save = () => run(async () => {
    const saved = await authModel.saveProfile(name, photo);
    setUser({ ...user, name: saved.name, image: saved.image });
    setPhoto(undefined);
    setMsg('Profile saved.');
  });

  return { name, setName: v => { setMsg(''); setName(v); }, shown, changed: photo !== undefined || name.trim() !== displayName(user), pickPhoto, removePhoto, save, msg, busy, err };
}
