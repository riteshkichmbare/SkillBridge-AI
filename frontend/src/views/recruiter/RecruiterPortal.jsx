import { useCompanyController } from '../../controllers/useCompanyController';
import Layout from '../components/Layout';
import { Err, Progress } from '../components/ui';
import { lazyPage } from '../components/lazyPage';

// Each page's code is downloaded when it is first opened.
const FeedbackView = lazyPage(() => import('../pages/FeedbackView'));
const AdminView = lazyPage(() => import('../pages/AdminView'));
const PlansView = lazyPage(() => import('../pages/PlansView'));
const LegalView = lazyPage(() => import('../pages/LegalView'));
const MyDataView = lazyPage(() => import('../pages/MyDataView'));
const SettingsView = lazyPage(() => import('../pages/SettingsView'));
const ApplicantView = lazyPage(() => import('./ApplicantView'));
const CompanyView = lazyPage(() => import('./CompanyView'));
const PostFormView = lazyPage(() => import('./PostFormView'));
const PostingsView = lazyPage(() => import('./PostingsView'));
const PostingView = lazyPage(() => import('./PostingView'));
const RecruiterDashboardView = lazyPage(() => import('./RecruiterDashboardView'));

/** The pages for recruiters. Until the company details are saved, every page about hiring asks for them first. */
export default function RecruiterPortal({ user, setUser, page, openId, go, onLogout, onOut }) {
  const { data, setData, busy, err } = useCompanyController();
  const company = data?.company;

  const onSaved = saved => {
    const first = !company;
    setData({ company: saved });
    setUser({ ...user, name: saved.contact_name });
    if (first) go('dashboard');
  };

  const hiring = () => {
    if (!data) return <><h1>Recruiter portal</h1><Err m={err} /><Progress on={busy} /></>;
    if (!company || page === 'company') return <CompanyView key={company ? 'edit' : 'first'} company={company} user={user} onSaved={onSaved} />;
    if (page === 'postings') return openId ? <PostingView key={openId} id={openId} go={go} /> : <PostingsView go={go} />;
    if (page === 'postjob') return <PostFormView key={openId || 'new'} id={openId} company={company} go={go} />;
    if (page === 'applicants') return <ApplicantView key={openId} id={openId} company={company} onTemplates={templates => setData({ company: { ...company, templates } })} go={go} />;
    return <RecruiterDashboardView user={user} company={company} go={go} />;
  };

  return (
    <Layout page={page} openId={openId} go={go} onLogout={onLogout} user={user}>
      {page === 'settings' ? <SettingsView user={user} setUser={setUser} go={go} onOut={onOut} />
        : page === 'mydata' ? <MyDataView go={go} />
        : page === 'feedback' ? <FeedbackView go={go} />
        : page === 'admin' ? <AdminView />
        : page === 'plans' && data?.company ? <PlansView user={user} setUser={setUser} go={go} />
          : page === 'terms' || page === 'privacy' ? <LegalView doc={page} onSwitch={go} />
            : hiring()}
    </Layout>
  );
}
