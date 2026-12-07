"""Imports every table so SQLAlchemy and Alembic can see them all."""

from app.core.database import Base
from app.modules.accounts.models import User
from app.modules.interviews.models import Interview, InterviewAnswer
from app.modules.matching.models import Job, JobSkill, MatchResult
from app.modules.resumes.models import Resume
from app.modules.roadmaps.models import Resource, Roadmap, RoadmapItem
from app.modules.skills.models import ResumeSkill, Skill

__all__ = [
    "Base",
    "Interview",
    "InterviewAnswer",
    "Job",
    "JobSkill",
    "MatchResult",
    "Resource",
    "Resume",
    "ResumeSkill",
    "Roadmap",
    "RoadmapItem",
    "Skill",
    "User",
]
