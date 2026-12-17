import { useActivityController } from '../../controllers/useActivityController';
import { activityModel } from '../../models/activityModel';
import Icon from './Icon';
import { Err, Progress } from './ui';

const Place = ({ ip, date }) => (
  <span className="mute small">{ip ? `IP address ${ip}` : 'IP address not known'} · <time dateTime={date}>{activityModel.time(date)}</time></span>
);

/* Where the account is logged in, and the login history */
export default function LoginActivityCard({ twoFactor }) {
  const { data, busy, err, history, hidden, showAll, logOutDevice, logOutOthers } = useActivityController();
  const others = data?.devices.length > 1;

  return (
    <div className="card">
      <h2 className="card-title"><Icon name="monitor" />Login activity</h2>
      <p>
        See a device or login that was not you? Log that device out, then change your password: log out and choose “Forgot password” on the login page.
        {!twoFactor && ' Turn on two-step verification above too.'}
      </p>
      {data && (
        <>
          <h3>Logged in now</h3>
          <ul className="activity">
            {data.devices.map(d => (
              <li key={d.id}>
                <span className="activity-icon"><Icon name={activityModel.isPhone(d.device) ? 'phone' : 'monitor'} /></span>
                <div>
                  <b>{d.device}</b>{d.current && <> <span className="pill good small">This device</span></>}
                  <Place {...d} />
                </div>
                {!d.current && <button className="btn ghost small-btn" disabled={busy} aria-label={`Log out device: ${d.device}, IP address ${d.ip ?? 'not known'}`} onClick={() => logOutDevice(d.id)}>Log out device</button>}
              </li>
            ))}
          </ul>
          {others && <button className="btn ghost" disabled={busy} onClick={logOutOthers}>Log out all other devices</button>}
        </>
      )}
      <Err m={err} />
      <Progress on={busy} />
      {data && (
        <>
          <h3>History</h3>
          {history.length === 0 && <p className="mute">Nothing yet. Your next login will show here.</p>}
          <ul className="activity">
            {history.map(h => {
              const { text, icon, warn } = activityModel.describe(h.kind);
              return (
                <li key={h.id} className={warn ? 'warn' : undefined}>
                  <span className="activity-icon"><Icon name={icon} /></span>
                  <div><b>{text}</b><span>{h.device}</span><Place {...h} /></div>
                </li>
              );
            })}
          </ul>
          {hidden > 0 && <button className="btn ghost" onClick={showAll}>Show {hidden} more</button>}
          <p className="mute small">We keep this history for 90 days. Only you can see it here.</p>
        </>
      )}
    </div>
  );
}
