import { useEffect } from 'react';
import Icon from '../components/Icon';

const UPDATED = '16 December 2026';

// The team's support email, shown in the footer and on the Terms and Privacy pages. Empty hides the contact links.
export const SUPPORT_EMAIL = 'skillsetu32@gmail.com';
export const CONTACT_URL = SUPPORT_EMAIL ? `mailto:${SUPPORT_EMAIL}` : '';

function Contact() {
  return CONTACT_URL
    ? <a href={CONTACT_URL}>contact the SkillSetu team</a>
    : <>contact the team that runs this website</>;
}

// Each document is a list of [heading, paragraphs or lists]. Keep them true to what the app does.
const TERMS = [
  ['About these terms', <>
    <p>These terms apply when you use SkillSetu, a website that compares your resume with job descriptions, shows your skill gaps, plans what to learn and lets you practise with mock interview tests. Companies can also post jobs on it, and job seekers can apply to them. By creating an account or using the site, you agree to these terms and to the <a href="#privacy" data-doc="privacy">Privacy Policy</a>.</p>
  </>],
  ['Who can use it', <>
    <p>You must be at least 18 years old, or have permission from a parent or guardian to use SkillSetu. You are responsible for keeping your password, authenticator app and backup codes safe, and for everything done with your account.</p>
  </>],
  ['Your content', <>
    <p>You keep every right to the resumes, job descriptions and other text you add. You give us permission to store and process it only to run the features you use, as the Privacy Policy explains.</p>
    <p>Only upload resumes that are yours or that you are allowed to use, and job descriptions that you are allowed to copy.</p>
  </>],
  ['Scores and AI are guidance only', <>
    <p>The match score, resume strength, skill gaps, roadmaps and practice questions are made with the help of AI and simple rules. They can be wrong or incomplete. They are guidance to help you learn, not a hiring decision, career advice from a professional, or a promise that you will get a job.</p>
    <p>SkillSetu is not a recruitment agency. Jobs found in the search come from other websites, and jobs on the Jobs page are posted by companies. Check them yourself before you apply, and never pay anyone to get a job.</p>
  </>],
  ['Applying for jobs', <>
    <p>When you apply, the details shown on the application form are shared with that company, as the Privacy Policy explains. Give true information and apply only for yourself. The company decides whom to contact and hire; SkillSetu takes no part in that decision and does not promise a reply.</p>
    <p>Some jobs have a skill test with one try. Take it yourself and without help. The company sees the result and how often you left the page.</p>
    <p>“Verified company” means that the recruiter confirmed a work email on the company’s own website. A company marked “Not verified” has not done that yet, and can only have 3 open jobs. Neither means that we guarantee its jobs. Job posts that ask for money, OTPs or a chat app are refused. You can report a job from its page: when several people report it, it is hidden until we check it.</p>
  </>],
  ['Rules for recruiters', <>
    <ul>
      <li>Post only real and current jobs, with true details, for a company you are allowed to represent.</li>
      <li>Never ask applicants for money, bank details, passwords or OTPs.</li>
      <li>Use applicants' details only to hire for the job they applied to. Do not sell, publish or pass them on, and delete your copies when you no longer need them.</li>
      <li>Choose people fairly and follow the law. Do not reject anyone because of religion, caste, gender, disability or another reason that has nothing to do with the work.</li>
      <li>The match score compares skills only. Read the application before you decide; do not reject people on the score, an answer or a test result alone.</li>
      <li>Ask only questions that matter for the work. Do not ask about religion, caste, family plans, health or other private matters.</li>
      <li>Keep chats, messages and invitations polite and about the job. Keep a downloaded list of applicants safe, and delete it when you no longer need it.</li>
    </ul>
    <p>We may remove jobs and accounts that break these rules.</p>
  </>],
  ['Fair use', <>
    <p>Do not misuse the site. That includes trying to get into other people's accounts, sending harmful files, overloading the service on purpose, scraping it, or using it to break the law. We limit how often some features can be used so the service stays available for everyone.</p>
  </>],
  ['Premium, payments and refunds', <>
    <p>Using SkillSetu is free. Premium (₹99 for 30 days) gives more AI use each day, and a featured job (₹199 for 30 days) shows a recruiter's job first in the list. Prices include any taxes and are shown before paying.</p>
    <p>Payments are handled by Razorpay. Plans do not renew by themselves. Premium starts as soon as the payment is confirmed, so it is not refunded once started, unless the payment was taken twice or the plan did not start: then write to us within 7 days and the money goes back to the same account within 5 to 7 working days. Featuring a job never guarantees applicants, and a featured job that breaks these terms is removed without a refund.</p>
  </>],
  ['Links to other websites', <>
    <p>Learning resources and job listings link to other websites, such as course pages and job boards. We do not control them and are not responsible for their content or their terms.</p>
  </>],
  ['Availability and changes', <>
    <p>SkillSetu is offered free of charge and as it is. We try to keep it working, but it may be unavailable at times, and features can change or stop. We may update these terms; the date at the top shows the latest version, and using the site after a change means you accept it.</p>
  </>],
  ['Ending your account', <>
    <p>You can delete your account at any time from <b>Settings → Delete account</b>. This removes your files and records. We may suspend accounts that break these terms.</p>
  </>],
  ['Liability', <>
    <p>As far as the law allows, SkillSetu is not liable for decisions you make based on its scores or suggestions, or for losses caused by the service being unavailable.</p>
  </>],
  ['Law', <>
    <p>These terms are governed by the laws of India. For questions about them, <Contact />.</p>
  </>],
];

const PRIVACY = [
  ['What we collect', <>
    <ul>
      <li><b>Account:</b> your email, name, optional photo, and your password, stored only as a secure hash. If you log in with Google, we receive your email, name and profile picture from it.</li>
      <li><b>Security:</b> whether two-step verification is on, its secret and backup codes, and your login history: the time, browser and IP address of logins, wrong passwords and security changes. It helps you notice someone else in your account. You can see it in Settings.</li>
      <li><b>Resumes:</b> the files you upload, and the education, experience, projects and skills read from them. Also the resumes you write in the resume builder, with the contact details you put on them.</li>
      <li><b>Your activity:</b> job descriptions you paste, match scores and skill gaps, roadmaps and ticked tasks, practice test questions and answers, and your goals (target role and weekly hours).</li>
      <li><b>Job applications:</b> the name, phone number and message you send, a copy of the education, experience, projects and skills from the resume you chose, your answers to the company's questions, the match score, the stage of your application, your replies to interviews, and your chat with the company. If the job has a skill test: your answers, the result, and how often you left the page during it.</li>
      <li><b>Recruiters:</b> your name, job title, work email and phone number, your company's details and logo, the jobs you post, your notes about applicants, and the messages and invitations you send.</li>
      <li><b>Feedback:</b> the stars, topic and message you send on the Feedback page. We save it with your account and email it to our team with your email address.</li>
    </ul>
  </>],
  ['What companies see', <>
    <p>A company learns who you are only if you apply to one of its jobs, and each application is for one company.</p>
    <ul>
      <li><b>When you apply:</b> your name, match score, skills, education, experience, projects, Verified badges, message and answers to the company's questions. If the job has a skill test, also its result and how often you left the page. We hide email addresses, phone numbers and links in these texts. This is a best effort and may miss some.</li>
      <li><b>When you apply:</b> the resume file you choose. It contains whatever you wrote on it, such as your email and phone number.</li>
      <li><b>Only after the company shortlists you:</b> your account's email and the phone number you gave. You can then also chat. If it rejects you later, these and the chat are hidden from it again, but the company may have saved them.</li>
      <li><b>Only if you turn on “Let companies find me”:</b> recruiters can see how your skills fit a job you have not applied to, and whether a skill has a Verified badge. They do not see your name, contact details, resume or any other text. They can invite you to apply, and learn only that the invitation was sent or declined. It is off until you turn it on, and you can turn it off at any time.</li>
      <li><b>Never:</b> your practice test scores, other job matches, roadmaps or other applications.</li>
    </ul>
    <p>You can withdraw an application until the company rejects it. That deletes the application and its chat, and the company no longer sees it on SkillSetu. We keep the result of a job's skill test, because each person has one try, and the company sees it again only if you apply to that job again. Deleting your account does the same for all of them.</p>
    <p>Job seekers see a company's public details on its jobs. The recruiter's name, job title and work email are shown only to applicants they shortlist. The phone number and notes are not shown to anyone.</p>
  </>],
  ['How AI is used', <>
    <p>To read your resume and job descriptions and to write practice questions, text is sent to an AI service (Groq). Before a resume is sent, we remove email addresses, phone numbers, web links and the name on the first line. This is a best effort: it may miss details such as a postal address, so leave out anything you do not want processed. In the resume builder, text is sent only when you ask the AI for a summary or better wording, without the name and contact details at the top of your resume.</p>
    <p>Questions you type in the support chat are also sent to the AI service, after email addresses, phone numbers and links are removed. We do not save the chat.</p>
    <p>Text you paste in the fake job detector is sent to the AI service too, after email addresses, phone numbers and links are removed. We do not save it. The result is a guide: it can miss a scam or be wrong about an honest job.</p>
    <p>When a recruiter asks for it, the AI also finds the skills in their job description. The AI writes the questions of a job's skill test from the job title and its skills. Applications, answers and chats are not sent to the AI: the match score is simple arithmetic, and no one is rejected automatically.</p>
    <p>Resume text and AI replies are never written to our logs. The AI service is used only to run the feature you asked for.</p>
  </>],
  ['Other services', <>
    <ul>
      <li><b>Job search:</b> the role you type, or the role in your goal when you open the Jobs page, is sent to Himalayas to find remote jobs. Your resume is not sent.</li>
      <li><b>Payments:</b> if you buy a plan, Razorpay handles the payment. We keep the order and payment IDs, plan, amount and date, and never see your card, UPI PIN or bank details.</li>
      <li><b>Microphone:</b> only if you press the mic in the support chat or the voice interview. Your browser turns your speech into text, and may send the sound to its maker (such as Google or Microsoft) to do so. We only receive the text.</li>
      <li><b>Google:</b> only if you choose to log in with it.</li>
      <li><b>Email:</b> to send the code that confirms your email, password reset links, interview reminders, a weekly email about new jobs that match your skills (you can turn it off in Settings), and other notifications if you turn them on.</li>
    </ul>
    <p>We do not sell your data, show ads, or share it for marketing. Companies get your details only when you apply to them.</p>
  </>],
  ['Cookies', <>
    <p>We use one login cookie so you stay logged in, for up to 7 days. It is needed for the site to work. We do not use advertising or tracking cookies.</p>
  </>],
  ['How long we keep data', <>
    <p>We keep your data while your account exists. You can delete a resume at any time, and deleting your account removes your uploaded files and everything linked to your account. Login history is deleted after 90 days. Feedback you sent is also in our email inbox: ask us if you want it deleted there too.</p>
  </>],
  ['Your choices and rights', <>
    <ul>
      <li>See and correct what was read from your resume on the Resumes page.</li>
      <li>Change your name, photo and goals in Settings.</li>
      <li>See everything we have saved about you and download it as a PDF: choose “Download your data” in Settings.</li>
      <li>Delete resumes, or your whole account, at any time.</li>
    </ul>
    <p>For any other request about your personal data, <Contact />.</p>
  </>],
  ['Security', <>
    <p>Passwords are hashed, login cookies are protected, reset links expire, and you can turn on two-step verification. No system is perfectly secure, so use a strong password that you do not use anywhere else.</p>
  </>],
  ['Changes', <>
    <p>We may update this policy. The date at the top shows the latest version.</p>
  </>],
];

const DOCS = {
  terms: { title: 'Terms and Conditions', intro: 'The rules for using SkillSetu, in plain words.', sections: TERMS },
  privacy: { title: 'Privacy Policy', intro: 'What we collect, why, and how you stay in control.', sections: PRIVACY },
};

const slug = text => text.toLowerCase().replace(/[^a-z]+/g, '-');

/** The Terms and Conditions or the Privacy Policy, with a contents list. */
export default function LegalView({ doc, onBack, onSwitch }) {
  const { title, intro, sections } = DOCS[doc];
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [doc]);

  // The link to the other document inside the text.
  const onClick = e => {
    const other = e.target.closest('[data-doc]')?.dataset.doc;
    if (other) { e.preventDefault(); onSwitch(other); }
  };

  return (
    <div className="legal" onClick={onClick}>
      {onBack && <button className="link back-link" onClick={onBack}>← Back</button>}
      <header className="page-head">
        <div className="grow">
          <p className="eyebrow">Legal</p>
          <h1>{title}</h1>
          <p className="mute">{intro} Last updated {UPDATED}.</p>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={() => onSwitch(doc === 'terms' ? 'privacy' : 'terms')}>
            <Icon name={doc === 'terms' ? 'lock' : 'book'} size={18} />{doc === 'terms' ? 'Privacy Policy' : 'Terms and Conditions'}
          </button>
        </div>
      </header>
      <div className="legal-grid">
        <nav className="legal-toc" aria-label="Contents">
          <p className="stat-label">Contents</p>
          <ol>{sections.map(([heading]) => <li key={heading}><a href={`#${slug(heading)}`}>{heading}</a></li>)}</ol>
        </nav>
        <article className="card legal-body">
          {sections.map(([heading, body], i) => (
            <section key={heading} id={slug(heading)}>
              <h2><span className="legal-num">{i + 1}</span>{heading}</h2>
              {body}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
