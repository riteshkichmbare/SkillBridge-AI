"""Dashboard (S16-S20). Owner: Shreya.

Has no tables: calculate everything from the other modules' data.
"""

from fastapi import APIRouter

from app.core.auth import CurrentUserId
from app.core.errors import not_implemented

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("")
def get_dashboard(user_id: CurrentUserId):
    raise not_implemented("S16-S19")
