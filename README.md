# SkillSetu

Upload a resume, compare it with a job, see your skill gaps, follow a learning
roadmap and practise with an AI interviewer. Recruiters post jobs and see how well each applicant fits.

Built with React (`frontend/`), Node.js with Express (`backend/`) and MySQL.

**Status:** accounts (sign-up with email confirmation, login, two-step verification, Google and GitHub login,
password reset, preferences, deleting an account), resume upload, job match,
skill gaps, roadmap, interview, dashboard, notifications (the bell, and optional emails) and the Recruiter portal work.

## Run with Docker

```
docker compose up --build
```

Then open http://localhost:5173.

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
  changed. It is empty only for someone new from Google or GitHub, who is asked first.
- Logins are run by [Better Auth](https://better-auth.com), set up in `backend/src/core/auth.js`.
  The accounts module keeps the app's own addresses (`/api/auth/signup`, `/login`, `/logout`, `/me`,
  `/forgot-password`, `/reset-password`), and Better Auth answers the rest of `/api/auth`
  (two-step verification, Google and GitHub, email links).
- `BETTER_AUTH_SECRET` in `.env` must be set and must never change: it encrypts the 2FA secrets.
- New accounts must confirm their email before logging in.
- Two-step verification works with any authenticator app (Profile page), with 10 backup codes.
- "Continue with Google/GitHub" appears once their keys are in `.env` (see `.env.example`).
- Logins last 7 days and are stored in the `sessions` table. The browser holds an HttpOnly cookie.
- Confirmation and password reset emails are sent through SMTP (for example Gmail with an app password).
  Fill in the `SMTP_` lines in `.env`; `.env.example` explains how. Without them the links are printed in the
  backend terminal, and in production sign-up is turned off until they are set.
- When hosting the app, set `NODE_ENV=production` so the cookie is only sent over HTTPS and
  the database connection is encrypted (the MySQL server must support TLS), and
  set Express's `trust proxy` to match the host so login attempts are limited per visitor.

## Resumes

- Upload a PDF or Word (.docx) file. The AI sorts it into skills, education, experience
  and projects, and the user corrects and confirms it.
  Other modules must only use resumes with `confirmed: true`.
- Files are saved in `backend/uploads/`, which Git ignores. The same file is not sent to the AI twice.
- The name, email, phone number and links are removed before the AI sees the text. This is a best
  effort and does not find postal addresses. Scanned resumes are not supported.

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

## Recruiter portal

- A recruiter fills in the company, posts jobs and moves applicants from Applied to Shortlisted, Interview, and Selected
  or Rejected. Job seekers find these jobs on the Jobs page. The code is in `backend/src/modules/hiring/`
  (`recruiter.js` and `seeker.js`) and `frontend/src/views/recruiter/`.
- The score is the same arithmetic as in Job match. It only sorts the applicants: nobody is rejected automatically.
- **Contact details:** the email, phone number and resume file leave the server only for the stages in
  `CONTACT_STAGES` (`hiring/schemas.js`). Before that they are also taken out of the resume text and the message.
  Keep every new endpoint on `applicantToJson`, which does this.
- A new company shows "Not verified". There is no admin page yet, so after checking a company, set `verified` to 1 in
  the `companies` table (for example with `npx prisma studio`). Changing the company's name or website turns it off again.
- To see it with sample data, set `VITE_USE_MOCK=true` and log in with an email that starts with `hr`.

## Roadmaps

- A roadmap is planned from `match_results.gaps`, which must be a list of `Gap` (see `backend/src/modules/gaps/schemas.js`).
- The AI only suggests tasks and hours. `backend/src/modules/roadmaps/plan.js` puts them into weeks, and adds a
  note about the gaps that do not fit before the target date.
- Learning links come from the `resources` table, never from the AI. To add one, check it, add it to
  `backend/scripts/add-resources.js` and run `npm run db:resources`.

## Interviews

- An interview is a multiple-choice test of 10 questions with 4 options each: mostly about the biggest
  gaps of a match, and some about strong skills.
- The AI writes the questions, the options and an explanation once, when the test starts. The server
  shuffles the options and keeps the correct ones to itself until the test is finished.
- Answers can be changed until the end. The score, strengths and weak topics are plain arithmetic in
  `backend/src/modules/interviews/scoring.js`. A question without an answer counts as wrong.
- The Results page lists every finished test, and each one can be opened again.

## AI

All AI calls go through `generate` in `backend/src/core/llm.js`. Every model has its own free limit,
so each task starts with a different one. If that fails, the other models are tried in turn.

| Task | First choice | Key in `.env` |
|---|---|---|
| `resume` | gpt-oss-120b | `GROQ_API_KEY` |
| `job` | gpt-oss-20b | `GROQ_API_KEY` |
| `roadmap` | qwen3.8-27b | `GROQ_API_KEY` |
| `interview` | gemini-3.5-flash-lite | `GEMINI_API_KEY` |
| (first backup) | gpt-oss-120b on Cloudflare | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |
| (last backup) | nemotron-3.5-super-vl | `OPENROUTER_API_KEY` |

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
