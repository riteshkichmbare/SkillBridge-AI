import { useId } from 'react';
import { useProfileController } from '../../controllers/useProfileController';
import { displayName } from '../../models/authModel';
import { PROFILE_SECTIONS, profileModel } from '../../models/profileModel';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import PublicSettings from '../components/PublicSettings';
import { VerifiedSkills } from '../components/SkillBadges';
import { Err, Field, Progress, ProgressBar } from '../components/ui';

const longDate = iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const notAdded = <span className="mute">Not added</span>;

/* Your profile: personal details, education, contact, links, goal and account. */
export default function ProfileView({ user, setUser, go }) {
  const c = useProfileController({ user, setUser });
  const role = user.preferences?.role?.trim();

  return (
    <div className="pf">
      <header className="pf-hero">
        <Avatar user={c.editing ? { ...user, name: c.name, image: c.shownPhoto } : user} className="avatar-xl" />
        <div className="pf-who">
          <p className="pf-eyebrow">Your profile</p>
          <h1>{displayName(user)}</h1>
          {role && <p className="pf-goal"><Icon name="target" size={16} />Aiming for {role}</p>}
          <p className="pf-mail">{user.email}</p>
        </div>
        {c.profile && !c.editing && (
          <div className="pf-side">
            <p className="pf-complete">Profile {c.complete}% complete</p>
            <ProgressBar percent={c.complete} />
            <button className="btn pf-edit" onClick={c.edit}><Icon name="pen" size={16} />Edit profile</button>
          </div>
        )}
      </header>

      <p className="pf-msg" role="status">{c.msg}</p>
      <Err m={c.loadErr} />
      <Progress on={c.loading} />

      {c.profile && (c.editing ? <EditForm c={c} /> : <Details profile={c.profile} user={user} go={go} />)}
    </div>
  );
}

function Details({ profile, user, go }) {
  const { details, account } = profile;
  const value = (key, type) => {
    const v = details[key];
    if (v == null || v === '') return notAdded;
    if (type === 'url') return <a href={v} target="_blank" rel="noopener noreferrer">{profileModel.shortLink(v)}</a>;
    if (type === 'tel') return <a href={`tel:${v.replace(/[^\d+]/g, '')}`}>{v}</a>;
    return v;
  };

  return (
    <div className="pf-grid">
      <section className="card pf-card pf-wide pf-badges" aria-labelledby="pf-badges-title">
        <h2 className="card-title" id="pf-badges-title"><Icon name="badge" />Verified skills</h2>
        <VerifiedSkills onStarted={() => go('interview')} headingLevel={3} />
      </section>

      <PublicSettings />

      {PROFILE_SECTIONS.map(section => (
        <section key={section.title} className={`card pf-card${section.fields.length === 1 ? ' pf-wide' : ''}`}>
          <h2 className="card-title"><Icon name={section.icon} />{section.title}</h2>
          {section.fields.length === 1 ? (
            <p className="pf-about">{value(section.fields[0][0])}</p>
          ) : (
            <dl className="pf-facts">
              {section.title === 'Contact details' && <div><dt>Email</dt><dd>{user.email}</dd></div>}
              {section.fields.map(([key, label, type]) => <div key={key}><dt>{label}</dt><dd>{value(key, type)}</dd></div>)}
            </dl>
          )}
        </section>
      ))}

      <section className="card pf-card">
        <h2 className="card-title"><Icon name="target" />Career goal</h2>
        <dl className="pf-facts">
          <div><dt>Target job</dt><dd>{user.preferences?.role || notAdded}</dd></div>
          <div><dt>Study time</dt><dd>{user.preferences?.hours} hours a week</dd></div>
        </dl>
      </section>

      <section className="card pf-card">
        <h2 className="card-title"><Icon name="lock" />Account</h2>
        <dl className="pf-facts">
          <div><dt>Member since</dt><dd>{longDate(account.memberSince)}</dd></div>
          <div><dt>Logs in with</dt><dd>{profileModel.loginNames(account.logins)}</dd></div>
          <div><dt>Email</dt><dd>{account.emailConfirmed ? 'Confirmed' : 'Not confirmed yet'}</dd></div>
          <div><dt>Two-step verification</dt><dd>{user.twoFactor ? 'On' : 'Off'}</dd></div>
        </dl>
        <button className="link pf-change" onClick={() => go('settings')}>Security settings</button>
      </section>
    </div>
  );
}

function EditForm({ c }) {
  const onFile = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) c.pickPhoto(file);
  };

  return (
    <form className="pf-form" noValidate onSubmit={e => { e.preventDefault(); c.save(); }}>
      <section className="card">
        <h2 className="card-title"><Icon name="user" />Name and photo</h2>
        <div className="profile-edit">
          <div className="photo-col">
            <label className="btn ghost small-btn">
              <Icon name="upload" size={16} />{c.shownPhoto ? 'Change photo' : 'Add photo'}
              <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile photo" onChange={onFile} />
            </label>
            {c.shownPhoto && <button type="button" className="link" onClick={c.removePhoto}>Remove photo</button>}
          </div>
          <div className="grow">
            <Field label="Your name" value={c.name} maxLength={100} required onChange={e => c.setName(e.target.value)} />
            <p className="mute small">Shown on your home page, dashboard and menu.</p>
          </div>
        </div>
      </section>

      {PROFILE_SECTIONS.map(section => (
        <section key={section.title} className="card">
          <h2 className="card-title"><Icon name={section.icon} />{section.title}</h2>
          <div className="pf-fields">
            {section.fields.map(([key, label, type, example]) => (
              type === 'textarea'
                ? <TextArea key={key} label={label} value={c.form[key]} maxLength={500} placeholder={example} onChange={e => c.setField(key, e.target.value)} />
                : (
                  <div key={key}>
                    <Field
                      label={label}
                      value={c.form[key]}
                      placeholder={example}
                      type={type === 'year' ? 'text' : type}
                      inputMode={type === 'year' ? 'numeric' : undefined}
                      maxLength={type === 'year' ? 4 : type === 'url' ? 300 : type === 'tel' ? 20 : 200}
                      autoComplete={key === 'phone' ? 'tel' : key === 'city' ? 'address-level2' : 'off'}
                      onChange={e => c.setField(key, e.target.value)}
                    />
                  </div>
                )
            ))}
          </div>
        </section>
      ))}

      <section className="card">
        <h2 className="card-title"><Icon name="target" />Career goal</h2>
        <div className="pf-fields">
          <div><Field label="Target job" value={c.goal.role} maxLength={200} placeholder="Data Analyst" onChange={e => c.setGoal('role', e.target.value)} /></div>
          <div><Field label="Study time (hours a week)" type="number" min="1" max="60" step="1" inputMode="numeric" value={c.goal.hours} onChange={e => c.setGoal('hours', e.target.value)} /></div>
        </div>
        <p className="mute small">The Jobs page, your roadmap and the tests use this goal.</p>
      </section>

      <div className="pf-actions">
        <Err m={c.err} />
        <Progress on={c.busy} />
        <div className="row">
          <button className="btn" disabled={c.busy}>Save profile</button>
          <button type="button" className="btn ghost" disabled={c.busy} onClick={c.cancel}>Cancel</button>
        </div>
      </div>
    </form>
  );
}

function TextArea({ label, ...props }) {
  const id = useId();
  return <div className="pf-full"><label htmlFor={id}>{label}</label><textarea id={id} rows={3} {...props} /></div>;
}
