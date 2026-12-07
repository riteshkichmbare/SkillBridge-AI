# SkillBridge AI: Frontend (React + Vite)

Account module frontend for stories S1 to S5:

| Story | Page | Route |
|---|---|---|
| S1 Sign up | `pages/Signup.jsx` | `/signup` |
| S2 Log in / log out, protected pages | `pages/Login.jsx`, `ProtectedRoute.jsx`, `Layout.jsx` | `/login`, all other pages |
| S3 Reset password | `pages/ForgotPassword.jsx`, `pages/ResetPassword.jsx` | `/forgot-password`, `/reset-password?token=...` |
| S4 Delete account | `pages/Settings.jsx` (Delete account section) | `/settings` |
| S5 Save preferences | `pages/Settings.jsx`, pre-fill in `pages/Roadmap.jsx` | `/settings`, `/roadmap` |

## Run it

```bash
npm install
cp .env.example .env      # on Windows PowerShell: copy .env.example .env
npm run dev
```

Open http://localhost:5173. Set `VITE_API_URL` in `.env` to your FastAPI backend.

## Backend contract this frontend expects

| Method and path | Body | Success | Errors the UI handles |
|---|---|---|---|
| `POST /auth/signup` | `{email, password}` | 201 | 409 duplicate email, 422 weak password |
| `POST /auth/login` | `{email, password}` | 200, sets httpOnly cookie | 401 invalid credentials |
| `POST /auth/logout` | none | 200 | |
| `GET /auth/me` | none | `{id, email}` | 401 when logged out |
| `POST /auth/forgot-password` | `{email}` | 200 (same reply for unknown emails) | 429 rate limit |
| `POST /auth/reset-password` | `{token, new_password}` | 200 | 400/404/410 used or expired token |
| `DELETE /account` | `{password}` | 200/204 | 401/403 wrong password |
| `GET /me/preferences` | none | `{target_role, weekly_study_hours, experience_level}` | |
| `PUT /me/preferences` | same fields | 200 | 422 invalid hours |
| `POST /roadmaps` | `{target_role, weekly_study_hours}` | `{weeks: [{week, title, topics: []}]}` | |

Backend requirements:
- Authentication cookie must be `HttpOnly`, `Secure` in production and `SameSite=Lax` (or `None` with `Secure` if the frontend and backend are on different sites).
- CORS must allow your frontend origin and set `allow_credentials=True`. A wildcard origin does not work with cookies.
- Error bodies should use FastAPI's `{"detail": "..."}` format.

## Project structure

```
src/
  api/client.js          fetch wrapper, all endpoints in one place
  context/AuthContext    current user, login, logout, session restore
  components/            ProtectedRoute, Layout, PasswordField, Alert
  pages/                 Signup, Login, ForgotPassword, ResetPassword,
                         Dashboard, Roadmap, Settings
  utils/validators.js    email, password and hours rules
  styles.css
```

## Notes
- Frontend validation is for quick feedback only. The backend must enforce the same rules.
- Login errors show one generic message, and the forgot-password page always shows the same success message, so email addresses cannot be discovered.
- Dashboard cards marked "Coming soon" are placeholders for the resume, matching, gap and interview modules.
