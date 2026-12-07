"""Skill gap analysis (R16-R20). Owner: Ritesh."""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented
from app.modules.gaps.schemas import GapsResponse

router = APIRouter(tags=["gaps"])


@router.get("/matches/{match_id}/gaps", response_model=GapsResponse)
def get_gaps(match_id: int, user_id: CurrentUserId):
    raise not_implemented("R16-R19")
