import { REJECT_REASONS } from '../../models/hiringModel';
import Drawer from '../components/Drawer';
import Icon from '../components/Icon';
import { Err, Field, SelectField, TextField } from '../components/ui';

const STEPS = {
  interview: { title: name => `Interview with ${name}`, save: 'Save and tell them', label: 'Where or how (optional)', max: 500, placeholder: 'Google Meet link, or the office address and who to ask for' },
  selected: { title: name => `Select ${name}`, save: 'Select and tell them', label: 'Message to them (optional)', max: 1000 },
  rejected: { title: name => `Reject ${name}`, save: 'Reject and tell them', label: 'Message to them (optional)', max: 1000, danger: true },
};

/** Setting an interview, selecting or rejecting: what the applicant is told, with a message that can be kept for next time. */
export default function StageDrawer({ c }) {
  const { applicant, step, setStepField, busy } = c;
  const { title, save, label, max, placeholder, danger } = STEPS[step.kind];
  const reason = REJECT_REASONS.find(([value]) => value === step.reason);

  return (
    <Drawer
      title={title(applicant.name)}
      onClose={c.closeStep}
      footer={<><button className={`btn${danger ? ' danger' : ''}`} form="step-form" disabled={busy}>{save}</button><button type="button" className="btn ghost" onClick={c.closeStep}>Cancel</button></>}
    >
      <form id="step-form" onSubmit={e => { e.preventDefault(); c.move(step.kind, step); }}>
        {step.kind === 'interview' && <Field label="Date and time" type="datetime-local" required value={step.at} onChange={e => setStepField('at', e.target.value)} />}
        {step.kind === 'rejected' && (
          <>
            <SelectField label="Reason" required options={[['', 'Choose a reason'], ...REJECT_REASONS.map(([value, text]) => [value, text])]} value={step.reason} onChange={e => setStepField('reason', e.target.value)} />
            {reason && <p className="mute small">{reason[2] ? <>They read: “{reason[2]}”</> : 'They see no reason, only your message.'}</p>}
          </>
        )}
        <TextField label={label} rows={step.kind === 'interview' ? 6 : 9} maxLength={max} placeholder={placeholder} value={step.text} onChange={e => setStepField('text', e.target.value)} />
        <div className="row">
          {!c.isReady && <button type="button" className="btn soft small-btn" onClick={c.fillReady}><Icon name="spark" size={18} />Use the ready message</button>}
          {step.text.trim() && !c.isReady && <button type="button" className="btn ghost small-btn" disabled={busy} onClick={c.saveMessage}>Keep this text for next time</button>}
        </div>
        <p className="mute small">
          {step.kind === 'rejected' ? `${applicant.name} also sees which skills to learn, with a link to plan them.` : `${applicant.name} gets a notification and sees this under My applications.`}
          {' '}If you keep a text, the name and the job change by themselves next time.
        </p>
        <Err m={c.err} />
      </form>
    </Drawer>
  );
}
