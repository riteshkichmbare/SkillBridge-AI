# SkillSetu

SkillSetu helps students and freshers get ready for a job. Upload or write a resume, compare it
with a job, see the missing skills, follow a weekly learning plan and take practice tests.

Built with React (`frontend/`), Node.js with Express (`backend/`) and MySQL.

## Features

- **Resumes:** upload a PDF or Word file, check the skills the AI found, and get a strength score out of 100.
- **Resume builder:** write a resume step by step with a live preview, 9 templates and a PDF download.
- **Resume improver:** an ATS-style check, better wording, a tailored resume and a cover letter for one job.
- **Job match:** paste a job or search remote jobs open to India, and see a score that can be checked line by line.
- **Roadmap:** a week-by-week plan for the missing skills, with reading links, videos and a learning game.
- **Practice tests:** 10-question tests on a job's skills, with every result saved.
- **Skill badges:** pass a test on one skill with 80% or more to get a Verified badge.
- **Public profile:** an optional page at `/u/your-name` that shows only what the user chooses.
- **Support chat:** answers questions about the app, with a mic and read-aloud.
- **Dashboard and notifications:** progress over time, and reminders in the bell or by email.
- **Accounts:** email confirmation, two-step verification, Google and GitHub login, and account deletion.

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

- A new endpoint that needs a logged-in user takes `requireUser` before its handler,
  which then reads `req.user.id`.
- Logins are run by [Better Auth](https://better-auth.com), set up in `backend/src/core/auth.js`.
  The accounts module keeps the app's own addresses (`/api/auth/signup`, `/login`, `/logout`, `/me`,
  `/forgot-password`, `/reset-password`), and Better Auth answers the rest of `/api/auth`
  (two-step verification, Google and GitHub, email links).
- `BETTER_AUTH_SECRET` in `.env` must be set and must never change: it encrypts the 2FA secrets.
- New accounts must confirm their email before logging in.
- Two-step verification works with any authenticator app (turned on in Settings), with 10 backup codes.
- "Continue with Google/GitHub" appears once their keys are in `.env` (see `.env.example`).
- Logins last 7 days and are stored in the `sessions` table. The browser holds an HttpOnly cookie.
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

- "Find jobs" shows remote jobs open to people in India from [Himalayas](https://himalayas.app/api), which
  works without a key. A free key in `HIMALAYAS_API_KEY` gives a higher limit. Their terms ask for a visible link to them and for their own "Apply" links.
  LinkedIn and Naukri have no open API for job listings, so the app only links to their search pages.
- The AI only lists the job's skills, and the user corrects them. The score is plain arithmetic in
  `backend/src/modules/matching/score.js`: required skills weigh 2 and preferred skills 1. A skill
  counts fully if the resume proves it, half if it is only listed, and not at all if it is missing.
- Gaps are ranked in `backend/src/modules/gaps/rank.js`: required before preferred, then missing before weak.
- "React", "ReactJS" and "React.js" are one skill. Add other spellings to `backend/src/modules/skills/standard.js`.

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
- A skill test has 10 questions on one skill. With 80% or more the skill is Verified, and it counts as proven
  in new matches.

## Public profile

- It is off until the user turns it on, and they choose the link and what it shows.
- Email, phone number and resumes are never shown.

## Support chat

- The round button on every logged-in page. It answers only from `backend/src/modules/support/help.js`:
  **when a feature changes, change that text too.**
- Each user can ask 10 questions in 15 minutes. Chats are not saved.
- The mic and read-aloud use the browser's own speech tools, so they need no key.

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
| `builder` | added later | Shreya |
| `improver` | added later | Shreya |
| `badges` | added later | Shreya |
| `public` | added later | Shreya |
| `notifications` | added later | Ritesh |
| `support` | added later | Ritesh |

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
