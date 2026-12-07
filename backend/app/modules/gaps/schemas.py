"""The agreed handover format between the two halves of the app (R19).

Changing this affects the roadmap and interview modules, so agree on it first.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict


class Gap(BaseModel):
    rank: int
    skill: str
    status: Literal["weak", "missing"]
    importance: Literal["required", "preferred"]
    reason: str


SAMPLE_GAPS = {
    "match_id": 31,
    "job_id": 12,
    "score": 60,
    "gaps": [
        {
            "rank": 1,
            "skill": "SQL",
            "status": "weak",
            "importance": "required",
            "reason": "Listed, but no project shows it.",
        },
        {
            "rank": 2,
            "skill": "Docker",
            "status": "missing",
            "importance": "preferred",
            "reason": "Not found in the resume.",
        },
    ],
}


class GapsResponse(BaseModel):
    model_config = ConfigDict(json_schema_extra={"example": SAMPLE_GAPS})

    match_id: int
    job_id: int
    score: float
    gaps: list[Gap]
