# SkillSetu

SkillSetu helps students and freshers get ready for a job. Upload or write a resume, compare it
with a job, see the missing skills, follow a weekly learning plan and take practice tests. Recruiters post jobs and see how well each applicant fits.

Built with React (`frontend/`), Node.js with Express (`backend/`) and MySQL.

## Features

- **Resumes:** upload a PDF or Word file, check the skills the AI found, and get a strength score out of 100.
- **Resume builder:** write a resume step by step with a live preview, 9 templates and a PDF download.
- **Resume improver:** an ATS-style check, better wording, a tailored resume and a cover letter for one job.
- **Jobs:** jobs from recruiters and remote jobs open to India in one list. Match any job, or a pasted one, with a resume, and see a score that can be checked line by line.
- **Recruiter portal:** post jobs with questions and a skill test, see applicants sorted by match, invite suggested
  candidates, shortlist, chat, set interviews, and download the list for Excel. Charts show where applicants get to.
- **Fake job detector:** paste a job post or message and see its scam warning signs, with the exact words.
- **Roadmap:** a week-by-week plan for the missing skills, with reading links, videos and a learning game.
- **Practice tests:** 10-question tests on a job's skills, with every result saved.
- **Voice interview:** 5 open questions read out loud, answered by speaking or typing, each scored out of 10 with a tip.
- **LaTeX export:** the resume builder also downloads a `.tex` file for Overleaf.
- **Streak and readiness:** the dashboard shows the days in a row with practice and a job readiness score out of 100.
- **Premium:** ₹99 for 30 days gives more AI use each day; recruiters can feature a job for ₹199. Paid with Razorpay.
- **Admin panel:** reported jobs, company checks, blocking users, payments and feedback, for the emails in `ADMIN_EMAILS`.
- **Skill badges:** pass a test on one skill with 80% or more to get a Verified badge.
- **Public profile:** an optional page at `/u/your-name` that shows only what the user chooses.
- **Support chat:** answers questions about the app, with a mic and read-aloud.
- **Feedback:** a star rating and a message from any logged-in user, saved and emailed to the team.
- **Dashboard and notifications:** progress over time, and reminders in the bell or by email.
- **Accounts:** email confirmation, two-step verification, Google login, and account deletion.
- **Login activity:** the devices that are logged in now, and a history with device, IP address and time.
- **Your data:** everything saved about a user on one page, which they can save as a PDF.

## Run with Docker

```
docker compose up --build
```

Then open http://localhost:5173.

This is for development. The backend only gets the settings listed in `docker-compose.yml`, which leave out
the `SMTP_` lines and `YOUTUBE_API_KEY`: emails are printed in its log, and roadmaps link to a YouTube search.

## Run without Docker (Windows PowerShell)

You need Node.js 24 and MySQL 8.4 on port 3306.

First time only, in the project folder. The `mysql.exe` line asks for your MySQL root password:

```powershell
Copy-Item .env.example .env
cd backend
npm install
& "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u root -p -e "source prisma/setup.sql"
npm run db:migrate
npm run db:resources
cd ../frontend
npm install
```

Then fill in `.env`. `BETTER_AUTH_SECRET` is needed for logins and `GROQ_API_KEY` for the AI. The rest is
optional, and `.env.example` says where to get each key. Restart the backend after every change to `.env`.

Every time, start the backend:

```powershell
cd backend
npm run dev
```

and the frontend, in a second terminal:

```powershell
cd frontend
npm run dev
```

Then open http://localhost:5173.

After pulling new code, run `npm install` in both folders and `npm run db:migrate` in `backend`, so your
database gets any new tables. "Address already in use" means that a backend is already running.

## Tests

```powershell
cd backend; npm test
cd frontend; npm test
```

The backend tests start their own temporary MySQL servers, so yours does not need to be running.
Tests delete data: `backend/vitest.config.js` keeps the real settings in `.env` away from them.
The first run takes longer because it downloads MySQL.

## Login

- A new endpoint takes `requireSeeker` (job seekers) or `requireRecruiter` before its handler, or `requireUser`
  when both may use it. The handler then reads `req.user.id`.
- An account is for a job seeker or a recruiter (`users.account_type`). It is chosen when signing up and cannot be
  changed. It is empty only for someone new from Google, who is asked first.
- Logins are run by [Better Auth](https://better-auth.com), set up in `backend/src/core/auth.js`.
  The accounts module keeps the app's own addresses (`/api/auth/signup`, `/login`, `/logout`, `/me`,
  `/forgot-password`, `/reset-password`), and Better Auth answers the rest of `/api/auth`
  (two-step verification, Google login, email links).
- `BETTER_AUTH_SECRET` in `.env` must be set and must never change: it encrypts the 2FA secrets.
- New accounts must confirm their email before logging in.
- Two-step verification works with any authenticator app (turned on in Settings), with 10 backup codes.
- "Continue with Google" appears once its keys are in `.env` (see `.env.example`).
- Logins last 7 days and are stored in the `sessions` table. The browser holds an HttpOnly cookie.
- Login activity (Settings) lists those sessions and the `activity` table, which is kept for 90 days. The code is in
  `backend/src/modules/activity/`. Call `record(userId, kind)` to add a line, and give the new kind its text in
  `frontend/src/models/activityModel.js`.
- "Download your data" (Settings) shows what `backend/src/modules/export/service.js` collects. **When a new table holds
  user data, add it there:** a test fails until you do. The browser makes the PDF, like the other reports.
- Behind another proxy, set `TRUST_PROXY` to its address, or every login shows the proxy's IP address.
- New accounts confirm their email with a 6-digit code. It works for 15 minutes and 5 tries, and is saved only as a hash.
- Confirmation and password reset emails are sent through SMTP (for example Gmail with an app password).
  Fill in the `SMTP_` lines in `.env`; `.env.example` explains how. Without them the links are printed in the
  backend terminal, and in production sign-up is turned off until they are set.
- When hosting the app, set `NODE_ENV=production` so the cookie is only sent over HTTPS and
  the database connection is encrypted (the MySQL server must support TLS), and
  set `TRUST_PROXY` to match the host so login attempts are limited per visitor.

## Resumes

- Upload a PDF or Word (.docx) file. The AI sorts it into skills, education, experience
  and projects, and the user corrects and confirms it.
  Other modules must only use resumes with `confirmed: true`.
- Files are saved in `backend/uploads/`, which Git ignores. The same file is not sent to the AI twice.
- The name, email, phone number and links are removed before the AI sees the text. This is a best
  effort and does not find postal addresses. Scanned resumes are not supported.
- Files are read in a separate process with limited memory and time, so a harmful file cannot stop the server.

## Resume builder and improver

- Builder resumes are saved in `resume_drafts` while the user types. "Match it with a job" also saves one as a
  confirmed resume, so the other modules can use it.
- The PDF is made by the browser's print window, so it holds real text that job sites can read.
- The AI must not add facts. In the builder, a suggestion with a new number or a new common skill is not used.
- The improver needs a job match.

## Job match

- Job match is part of the Jobs page: "Match with my resume" on a job, or the "Match a job" tab for pasted text.
- "Find jobs" shows remote jobs open to people in India from [Himalayas](https://himalayas.app/api), which
  works without a key. A free key in `HIMALAYAS_API_KEY` gives a higher limit. Their terms ask for a visible link to them and for their own "Apply" links.
  LinkedIn and Naukri have no open API for job listings, so the app only links to their search pages.
- The Jobs page shows the jobs from Himalayas in one list with the jobs that recruiters post. If Himalayas is down, the recruiters' jobs still show.
- The AI only lists the job's skills, and the user corrects them. The score is plain arithmetic in
  `backend/src/modules/matching/score.js`: required skills weigh 2 and preferred skills 1. A skill
  counts fully if the resume proves it, half if it is only listed, and not at all if it is missing.
- Gaps are ranked in `backend/src/modules/gaps/rank.js`: required before preferred, then missing before weak.
- "React", "ReactJS" and "React.js" are one skill. Add other spellings to `backend/src/modules/skills/standard.js`.

## Fake job detector

- `backend/src/modules/safety/signs.js` has the list of signs and the rules that find the common ones. The AI adds signs
  written in other words or in Hindi. What it finds is only used if its quote is really in the text.
- One serious sign, or three others, is a high risk. The result never says that a job is safe.
- Without the AI, the rules still work and the page says so. Nothing is saved.

## Recruiter portal

- A recruiter fills in the company, posts jobs and moves applicants from Applied to Shortlisted, Interview, and Selected
  or Rejected. Job seekers find these jobs on the Jobs page. The code is in `backend/src/modules/hiring/`
  (`recruiter.js` and `seeker.js`) and `frontend/src/views/recruiter/`.
- The score is the same arithmetic as in Job match. It only sorts the applicants: nobody is rejected automatically.
- **Resume file:** the recruiter can download it as soon as someone applies (`GET /api/applicants/:id/resume`), until
  they withdraw or delete that resume. On a job's page, "Upload my resume" uploads a file, checks its skills and applies.
- **Contact details:** the email and phone number leave the server only for the stages in
  `CONTACT_STAGES` (`hiring/schemas.js`). Before that they are also taken out of the resume text and the message.
  Keep every new endpoint on `applicantToJson`, which does this.
- **Verified company** (`hiring/verify.js`): the recruiter gets a 6-digit code at a work email that ends with the
  company website's address (not Gmail and the like). Until then the company shows "Not verified" and can have 3 open
  jobs instead of 50. Changing the name, website or work email turns it off again.
- **Scam check on posting** (`scamProblem` in `safety/signs.js`): a job, the company description, an interview note, a
  message template or an invitation that asks for money, an OTP, paid online tasks, a chat app or a short link is refused.
  The same job twice (title, type and city) is refused too.
- **Fair changes:** once someone applied, a job's title, type, place and pay period cannot change, and the pay cannot
  go down. The recruiter closes it and posts a new one.
- **Reports:** a job seeker reports a job from its page (`job_reports`). After 3 reports from different people it
  becomes `review`: hidden, nobody can apply, and the recruiter cannot open it again. To clear one after checking it, set
  its `status` back to `open` and delete its rows in `job_reports` (for example with `npx prisma studio`).
- **Resume claims:** when a resume with a file is confirmed, a skill that the file does not name is saved without proof,
  so it counts only as listed (half) in every match. The reply lists those skills as `not_in_file`.
- **Suggested candidates** (`hiring/candidates.js`) are only job seekers who turned on "Let companies find me". The
  recruiter gets a code, the score and the skills of the job, never a name, an id or text from the resume. The code is
  different for every job. Applying is the only way to become known.
- **Skill test of a job** (`hiring/tests.js`): one row in `job_tests` for each person and job, so applying again gives no
  second try. The server keeps the time and never sends the correct options.
- **Chat** (`hiring/messages.js`) is open in the same stages as the contact details. The page asks for new messages every
  10 seconds while it is open.
- The reasons for a rejection are in `REJECT_REASONS`, in both `hiring/schemas.js` and `frontend/src/models/hiringModel.js`.
- To see it with sample data, set `VITE_USE_MOCK=true` and log in with an email that starts with `hr`.

## Roadmaps

- A roadmap is planned from `match_results.gaps`, which must be a list of `Gap` (see `backend/src/modules/gaps/schemas.js`).
- The AI only suggests tasks and hours. `backend/src/modules/roadmaps/plan.js` puts them into weeks, and adds a
  note about the gaps that do not fit before the target date.
- Learning links come from the `resources` table, never from the AI. To add one, check it, add it to
  `backend/scripts/add-resources.js` and run `npm run db:resources`.

- Video lectures come from the YouTube Data API when `YOUTUBE_API_KEY` is set (free, about 100 searches a day).
  Without it, each task links to a YouTube search.
- Skill Quest is a short game for each task: match key terms, then answer quick questions.

## Interviews and badges

- An interview is a multiple-choice test of 10 questions with 4 options each: mostly about the biggest
  gaps of a match, and some about strong skills.
- The AI writes the questions, the options and an explanation once, when the test starts. The server
  shuffles the options and keeps the correct ones to itself until the test is finished.
- Answers can be changed until the end. The score, strengths and weak topics are plain arithmetic in
  `backend/src/modules/interviews/scoring.js`. A question without an answer counts as wrong.
- The Results page lists every finished test, and each one can be opened again.
- A skill test has 10 questions on one skill and 15 minutes (the server refuses later answers), and each skill can
  be tested 3 times a week. With 80% or more the skill is Verified, and it counts as proven in new matches. Only a
  skill from the standard list (`skills/standard.js`) can become a badge.

## Public profile

- It is off until the user turns it on, and they choose the link and what it shows.
- Email, phone number and resumes are never shown.

## Support chat

- The round button on every logged-in page. It answers only from `backend/src/modules/support/help.js`:
  **when a feature changes, change that text too.**
- Each user can ask 10 questions in 15 minutes. Chats are not saved.
- The mic and read-aloud use the browser's own speech tools, so they need no key.

## Feedback

- The Feedback page saves to the `feedback` table and emails a copy to the app's own address (`EMAIL_FROM`, or
  `SMTP_USER` when that is empty). Without SMTP the copy is printed in the backend terminal.
- Admins read it in the Admin panel.

## Premium and payments

- Everything stays free, with a daily limit on AI use (`LIMITS` in `backend/src/modules/payments/usage.js`): 3 mock
  interviews or skill tests, 2 voice interviews, 3 resume rewrites and 3 cover letters a day; Premium gives 10 times
  more. The day starts at midnight, India time.
- Plans are in `PLANS` in `payments/router.js`: Premium (₹99, 30 days, job seekers) and a featured job (₹199, 30
  days, recruiters; featured jobs come first in the job list). Plans do not renew by themselves.
- Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from the Razorpay dashboard (use **test mode** keys for the demo).
  Without them the Plans page says payments are off.
- The server makes the order and fixes the price, so the browser cannot change it. A payment is switched on only
  after its Razorpay signature is checked, and only once. If someone pays and closes the tab, the payment is found
  at Razorpay the next time they open the Plans page.

## Admin panel

- Put the admin emails in `.env`: `ADMIN_EMAILS=you@example.com,friend@example.com`, then restart the backend. The
  account must have a confirmed email. To everyone else the page and its API do not exist (404).
- Tabs: overview numbers and sign-ups, reported jobs (show again or remove), companies (mark verified or not),
  users (block or unblock: a blocked user is logged out everywhere and their open jobs close), payments and feedback.
- An admin cannot block themself or another admin. Every change is written to the backend log.

## Voice interview

- On the Interview page. The browser reads each question aloud and writes down the spoken answer (Chrome and Edge),
  or the answer can be typed. The AI scores each answer out of 10 with a tip and a better sample answer.
- Saved in `voice_interviews`; the mic needs no key because it uses the browser's own speech tools.

## Notifications

- The backend looks for new jobs and sends study reminders while it runs. Emails for them can be turned off in Settings.

## AI

All AI calls go through `generate` in `backend/src/core/llm.js`. Every model has its own free limit,
so each big task starts with a different one. If that fails, the other models are tried in turn.

| Task | First choice | Key in `.env` |
|---|---|---|
| `resume` | gpt-oss-120b | `GROQ_API_KEY` |
| `job` | gpt-oss-20b | `GROQ_API_KEY` |
| `roadmap` | qwen3.8-27b | `GROQ_API_KEY` |
| `interview` (practice and skill tests) | gemini-3.5-flash-lite | `GEMINI_API_KEY` |
| `improve` (improver and builder) | gpt-oss-120b on Cloudflare | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |
| `game` (Skill Quest) | nemotron-3.5-super-vl | `OPENROUTER_API_KEY` |
| `support` | gpt-oss-120b | `GROQ_API_KEY` |
| `safety` (fake job detector) | gpt-oss-120b | `GROQ_API_KEY` |

Use your own keys. More keys from the same account do not raise its limits. Test them with:

```powershell
cd backend
npm run check:ai
```

- In schemas for the AI, use `.nullable()` instead of `.optional()`: Groq needs every field to be present.
- Free limits are small, so save results in the database instead of asking twice.
- Remove names and contact details before sending a resume.
- Use made-up resumes while testing: the free plans of Gemini and OpenRouter may train on what you send.
  For that reason they and Cloudflare are switched off when `NODE_ENV=production`.

## Modules

Each module has a folder in `backend/src/modules/`.

| Folder | Requirements | Owner |
|---|---|---|
| `resumes` | R1-R5 | Ritesh |
| `skills` | R6-R10 | Ritesh |
| `matching` | R11-R15 | Ritesh |
| `gaps` | R16-R20 | Ritesh |
| `accounts` | S1-S5 | Shreya |
| `roadmaps` | S6-S10 | Shreya |
| `interviews` | S11-S15 | Shreya |
| `dashboard` | S16-S20 | Shreya |
| `hiring` | Recruiter portal | Shreya |
| `builder` | added later | Shreya |
| `improver` | added later | Shreya |
| `badges` | added later | Shreya |
| `public` | added later | Shreya |
| `notifications` | added later | Ritesh |
| `support` | added later | Ritesh |
| `safety` | added later | Ritesh |
| `activity` | added later | Ritesh |
| `export` | added later | Ritesh |

Shared backend code is in `backend/src/core/`: settings, database, login check, errors and the LLM wrapper.
The agreed gap format is in `backend/src/modules/gaps/schemas.js`.

## Frontend

In `frontend/src/`, `views/` is what the user sees, `controllers/` holds each page's state and actions,
and `models/` holds the rules for the data and the calls to the backend (`models/api/`).

To work on the design without a backend, copy `frontend/.env.example` to `frontend/.env` and set
`VITE_USE_MOCK=true`. The app then shows sample data and saves nothing.

## Changing a table

Edit `backend/prisma/schema.prisma`, then with the database running:

```powershell
cd backend
npm run db:change -- --name describe_the_change
npx prisma generate
```

Give long text fields `@db.Text`: a plain `String` holds only 191 characters in MySQL.
Read the generated file in `backend/prisma/migrations/` before committing it.
