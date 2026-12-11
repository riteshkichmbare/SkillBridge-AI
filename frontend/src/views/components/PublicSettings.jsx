import { usePublicSettingsController } from '../../controllers/usePublicSettingsController';
import { PUBLIC_PARTS, publicProfileModel } from '../../models/publicProfileModel';
import Icon from './Icon';
import { Err, Progress } from './ui';

/* On the profile page: turn the public page on or off, choose its link and what it shows. */
export default function PublicSettings() {
  const c = usePublicSettingsController();
  const live = !!c.saved?.enabled;
  const host = window.location.host;

  return (
    <section className="card pf-card pf-wide pub" aria-labelledby="pub-title">
      <div className="pub-head">
        <h2 className="card-title" id="pub-title"><Icon name="link" />Public profile</h2>
        {c.saved && <span className={`pub-status ${live ? 'is-live' : ''}`}><i aria-hidden="true" />{live ? 'Public' : 'Private'}</span>}
      </div>
      <p className="lede-small">
        A page you can put on LinkedIn or your CV, with your verified skills and progress. Only what you tick is shown.
        Your email, phone number and resumes are never shown.
      </p>
      <Err m={c.loadErr} />
      <Progress on={c.loading} />

      {c.form && (
        <>
          <label className="pub-switch">
            <input type="checkbox" role="switch" checked={c.form.enabled} disabled={c.busy} onChange={e => c.setEnabled(e.target.checked)} />
            <span className="switch" aria-hidden="true"><i /></span>
            <span>
              <b>Make my page public</b>
              <small>{live ? 'Anyone with the link can see it. Turn it off any time.' : 'Off now. Nobody can see your page until you turn this on.'}</small>
            </span>
          </label>

          <div className="pub-link">
            <label htmlFor="pub-slug">Your link</label>
            <div className={`pub-url ${c.slugErr ? 'is-bad' : ''}`}>
              <span className="pub-host" aria-hidden="true">{host}/u/</span>
              <input
                id="pub-slug" value={c.form.slug} maxLength={30} spellCheck={false} autoCapitalize="off" autoComplete="off"
                aria-describedby="pub-slug-help" aria-invalid={!!c.slugErr} onChange={e => c.setSlug(e.target.value)}
              />
            </div>
            <p className={`small ${c.slugErr ? 'err-text' : 'mute'}`} id="pub-slug-help">{c.slugErr || 'Letters, numbers and hyphens, like shreya-darji.'}</p>
          </div>

          {live && !c.dirty && (
            <div className="pub-share">
              <a className="btn" href={c.url} target="_blank" rel="noopener noreferrer"><Icon name="arrow" size={18} />View my page<span className="sr-only"> (opens in a new tab)</span></a>
              <button className="btn ghost" onClick={c.copy}><Icon name={c.copied ? 'check' : 'link'} size={18} />{c.copied ? 'Link copied' : 'Copy link'}</button>
              <a className="btn ghost" href={publicProfileModel.linkedInShare(c.url)} target="_blank" rel="noopener noreferrer"><Icon name="user" size={18} />Share on LinkedIn<span className="sr-only"> (opens in a new tab)</span></a>
            </div>
          )}

          <fieldset className="pub-parts">
            <legend>What to show</legend>
            <div className="pub-grid">
              <div className="pub-part is-locked">
                <Icon name="lock" size={18} />
                <span><b>Your name</b><small>Always shown: {c.preview?.name}</small></span>
              </div>
              {PUBLIC_PARTS.map(p => {
                const on = c.form.show.includes(p.key);
                return (
                  <label key={p.key} className={`pub-part ${on ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={e => c.togglePart(p.key, e.target.checked)} />
                    <Icon name={p.icon} size={18} />
                    <span><b>{p.label}</b><small>{p.hint}</small><em className="pub-count">{publicProfileModel.count(p.key, c.preview)}</em></span>
                  </label>
                );
              })}
            </div>
            <p className="mute small">Your name comes from Edit profile. Change it there if you want a different name on the page.</p>
          </fieldset>

          <div className="row pub-actions">
            <button className="btn" disabled={c.busy || !c.dirty || !!c.slugErr} onClick={c.save}>Save changes</button>
            {c.dirty && <button className="btn ghost" disabled={c.busy} onClick={c.reset}>Undo</button>}
            <p className="pub-msg" role="status">{c.msg}</p>
          </div>
          <Err m={c.err} />
          <Progress on={c.busy} />
        </>
      )}
    </section>
  );
}
