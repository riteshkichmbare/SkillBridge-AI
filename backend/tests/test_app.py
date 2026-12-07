import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.modules.gaps.schemas import SAMPLE_GAPS, GapsResponse

client = TestClient(app)

PROTECTED = [
    ("POST", "/api/resumes"),
    ("PUT", "/api/resumes/1"),
    ("POST", "/api/jobs"),
    ("POST", "/api/matches"),
    ("GET", "/api/matches/1/gaps"),
    ("POST", "/api/roadmaps"),
    ("POST", "/api/interviews"),
    ("POST", "/api/interviews/1/answers"),
    ("GET", "/api/dashboard"),
]


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize(("method", "path"), PROTECTED)
def test_protected_endpoints_refuse_logged_out_users(monkeypatch, method, path):
    monkeypatch.setattr(settings, "use_test_user", False)
    assert client.request(method, path).status_code == 401


def test_sample_gaps_follow_the_agreed_format():
    assert GapsResponse.model_validate(SAMPLE_GAPS).model_dump() == SAMPLE_GAPS
