from fastapi import HTTPException, status


def not_implemented(requirement: str) -> HTTPException:
    """Placeholder error for endpoints that are not built yet."""
    return HTTPException(status.HTTP_501_NOT_IMPLEMENTED, f"Not built yet ({requirement}).")
