"""Learning roadmap (S6-S10). Owner: Shreya."""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented

router = APIRouter(prefix="/roadmaps", tags=["roadmaps"])


@router.post("")
def create_roadmap(user_id: CurrentUserId):
    raise not_implemented("S6-S8")
