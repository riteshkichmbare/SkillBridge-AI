"""AI mock interview (S11-S15). Owner: Shreya."""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented

router = APIRouter(prefix="/interviews", tags=["interviews"])


@router.post("")
def start_interview(user_id: CurrentUserId):
    raise not_implemented("S11")


@router.post("/{interview_id}/answers")
def submit_answer(interview_id: int, user_id: CurrentUserId):
    raise not_implemented("S12-S13")
