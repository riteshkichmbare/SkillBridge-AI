"""The handover from the accounts module: who is making this request?"""

from typing import Annotated

from fastapi import Depends, HTTPException, status

from app.core.config import settings

TEST_USER_ID = 1


def get_current_user_id() -> int:
    # TODO (S2): read the user from the login session or token.
    if settings.use_test_user:
        return TEST_USER_ID
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Please log in.")


CurrentUserId = Annotated[int, Depends(get_current_user_id)]
