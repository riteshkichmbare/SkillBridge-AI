"""Resume upload and parsing (R1-R5). Owner: Ritesh."""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.post("")
def upload_resume(user_id: CurrentUserId):
    raise not_implemented("R1-R3")


@router.put("/{resume_id}")
def confirm_resume(resume_id: int, user_id: CurrentUserId):
    raise not_implemented("R4")
