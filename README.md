# SkillBridge AI

Upload a resume, compare it with a job, see your skill gaps, follow a learning
roadmap and practise with an AI interviewer.

**Status:** structure only. Endpoints return "Not built yet" (501) and pages are placeholders.

## Run with Docker

```
docker compose up --build
```

- App: http://localhost:5173
- API docs: http://localhost:8000/docs

## Run without Docker (Windows PowerShell)

Copy `.env.example` to `.env` first.

Backend:

```powershell
cd backend
py -3.14 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --reload
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Features that use the database also need PostgreSQL on port 5432
(`docker compose up db`), then `.venv\Scripts\python -m alembic upgrade head`.

### "An Application Control policy has blocked this file"

Windows Smart App Control can block SQLAlchemy's compiled files. Keep it on, and
install SQLAlchemy's official pure-Python build instead (repeat after recreating `.venv`):

```powershell
cd backend
.venv\Scripts\python -m pip download --no-deps --only-binary=:all: --platform any --dest $env:TEMP\wheels SQLAlchemy==2.1.10
.venv\Scripts\python -m pip install --force-reinstall --no-deps $env:TEMP\wheels\sqlalchemy-2.1.10-py3-none-any.whl
```

## Tests

```powershell
cd backend; .venv\Scripts\python -m pytest
cd frontend; npm test
```

## Modules

Each module has a folder in `backend/app/modules/` and `frontend/src/modules/`.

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

Shared backend code is in `backend/app/core/`: settings, database, current user and the LLM wrapper.
The agreed gap format is in `backend/app/modules/gaps/schemas.py`.

## Changing a table

Edit the module's `models.py`, then with the database running:

```powershell
cd backend
.venv\Scripts\python -m alembic revision --autogenerate -m "describe the change"
.venv\Scripts\python -m alembic upgrade head
```

Read the generated file before committing it. Import new tables in `app/models.py`.
