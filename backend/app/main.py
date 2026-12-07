from fastapi import APIRouter, FastAPI

from app.modules.accounts.router import router as accounts
from app.modules.dashboard.router import router as dashboard
from app.modules.gaps.router import router as gaps
from app.modules.interviews.router import router as interviews
from app.modules.matching.router import router as matching
from app.modules.resumes.router import router as resumes
from app.modules.roadmaps.router import router as roadmaps

app = FastAPI(title="SkillBridge AI")

api = APIRouter(prefix="/api")
for router in (accounts, resumes, matching, gaps, roadmaps, interviews, dashboard):
    api.include_router(router)


@api.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(api)
