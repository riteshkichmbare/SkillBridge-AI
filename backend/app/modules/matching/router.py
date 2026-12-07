"""Job description matching (R11-R15). Owner: Ritesh."""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented

router = APIRouter(tags=["matching"])


@router.post("/jobs")
def add_job(user_id: CurrentUserId):
    raise not_implemented("R11-R12")


@router.post("/matches")
def create_match(user_id: CurrentUserId):
    raise not_implemented("R13-R14")
