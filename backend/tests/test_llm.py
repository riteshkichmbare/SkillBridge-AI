import pytest
from pydantic import BaseModel

from app.core import llm


class Reply(BaseModel):
    skills: list[str]


def fake_provider(monkeypatch, replies):
    remaining = iter(replies)
    monkeypatch.setattr(llm, "call_provider", lambda *args: next(remaining))


def test_retries_until_the_output_is_valid(monkeypatch):
    fake_provider(monkeypatch, ["not json", '{"skills": ["Python"]}'])
    assert llm.generate("Extract skills", "resume text", Reply).skills == ["Python"]


def test_reports_failure_without_leaking_the_output(monkeypatch):
    fake_provider(monkeypatch, ["private text"] * llm.MAX_ATTEMPTS)
    with pytest.raises(llm.LLMError) as error:
        llm.generate("Extract skills", "resume text", Reply)
    assert "private text" not in str(error.value)
    assert error.value.__context__ is None
