"""Accounts and profile (S1-S5). Owner: Shreya."""

from fastapi import APIRouter

from app.core.errors import not_implemented

router = APIRouter(prefix="/auth", tags=["accounts"])


@router.post("/login")
def login():
    raise not_implemented("S2")
