import { useCompanyFormController, useVerifyController } from '../../controllers/useCompanyController';
import { SIZES } from '../../models/hiringModel';
import { CompanyCheck, CompanyLogo } from '../components/Hiring';
import Icon from '../components/Icon';
import { CompanyPreview } from './Previews';
import { Err, Field, PageHeader, Progress, SelectField, TextField } from '../components/ui';

/* The recruiter's own details and the company's. It is the first page a new recruiter sees. */
export default function CompanyView({ company, user, onSaved }) {
  const { form, setField, chooseLogo, save, busy, err } = useCompanyFormController({ company, user, onSaved });
  const field = name => ({ value: form[name], onChange: e => setField(name, e.target.value) });

  return (
    <form onSubmit={e => { e.preventDefault(); save(); }}>
      <PageHeader
        icon="building"
        title={company ? 'Company' : 'Tell us about your company'}
        sub={company ? 'Applicants see the company details on each of your jobs.' : 'Applicants see this on every job you post. You can change it later.'}
      />
      <div className="pf-layout">
        <div>
          {company && !company.verified && <VerifyCard company={company} onVerified={onSaved} />}
          <div className="card">
            <h2 className="card-title"><Icon name="user" />Your details</h2>
            <p className="mute small">Only an applicant you shortlist sees your name, job title and work email. Nobody sees your phone number.</p>
            <div className="pf-fields">
              <div><Field label="Your name" autoComplete="name" required maxLength={100} {...field('contact_name')} /></div>
              <div><Field label="Your job title" autoComplete="organization-title" required maxLength={100} placeholder="HR manager" {...field('contact_title')} /></div>
              <div><Field label="Work email" type="email" autoComplete="email" required maxLength={320} {...field('contact_email')} /></div>
              <div><Field label="Phone (optional)" type="tel" autoComplete="tel" maxLength={20} {...field('contact_phone')} /></div>
            </div>
          </div>
          <div className="card">
            <h2 className="card-title"><Icon name="building" />The company {company && <CompanyCheck verified={company.verified} />}</h2>
            <div className="logo-row">
              <CompanyLogo name={form.name} logo={form.logo} />
              <label className="btn ghost small-btn file-btn">
                {form.logo ? 'Change the logo' : 'Add a logo (optional)'}
                <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { chooseLogo(e.target.files[0]); e.target.value = ''; }} />
              </label>
              {form.logo && <button type="button" className="link" onClick={() => setField('logo', null)}>Remove</button>}
            </div>
            <div className="pf-fields">
              <div><Field label="Company name" autoComplete="organization" required maxLength={150} {...field('name')} /></div>
              <div><Field label="Website (optional)" inputMode="url" maxLength={290} placeholder="example.com" {...field('website')} /></div>
              <div><Field label="Industry" required maxLength={100} placeholder="Software" {...field('industry')} /></div>
              <div><SelectField label="Company size" options={SIZES} {...field('size')} /></div>
              <div><Field label="City" autoComplete="address-level2" required maxLength={100} {...field('city')} /></div>
              <div className="pf-full"><TextField label="About the company" rows={4} required minLength={30} maxLength={1500} hint="What you do and who you work with, in two or three sentences." {...field('about')} /></div>
            </div>
            {company?.verified && <p className="note">If you change the name, the website or your work email, you have to verify the company again.</p>}
          </div>
          <Err m={err} />
          <Progress on={busy} />
          <button className="btn big" disabled={busy}>{company ? 'Save changes' : 'Save and continue'}</button>
        </div>
        <CompanyPreview form={form} />
      </div>
    </form>
  );
}

/** A code to the work email proves the company: the email must be on the company website's own address. */
function VerifyCard({ company, onVerified }) {
  const v = useVerifyController({ company, onVerified });
  return (
    <section className="card verify-card" aria-label="Verify your company">
      <h2 className="card-title"><Icon name="shield" />Verify your company</h2>
      <p>Job seekers trust a <b>Verified company</b> more, and you can have up to 50 open jobs instead of 3. We send a code to your work email, which must end with your website&apos;s address, like <i>you@yourcompany.com</i>.</p>
      {v.sentTo ? (
        // Not a form: this card is inside the form of the company details, and Enter must not save those.
        <div className="verify-row" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); v.confirm(); } }}>
          <Field label={`Code sent to ${v.sentTo}`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={v.code} onChange={e => v.setCode(e.target.value)} />
          <button type="button" className="btn" disabled={v.busy} onClick={v.confirm}>Verify</button>
          <button type="button" className="link" disabled={v.busy} onClick={v.send}>Send a new code</button>
        </div>
      ) : (
        <button type="button" className="btn ghost" disabled={v.busy} onClick={v.send}><Icon name="send" size={18} />Send a code to {company.contact_email}</button>
      )}
      <Err m={v.err} />
    </section>
  );
}
