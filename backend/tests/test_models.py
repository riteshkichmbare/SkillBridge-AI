from app.models import Base


def test_all_tables_are_registered():
    assert set(Base.metadata.tables) == {
        "users",
        "resumes",
        "skills",
        "resume_skills",
        "jobs",
        "job_skills",
        "match_results",
        "resources",
        "roadmaps",
        "roadmap_items",
        "interviews",
        "interview_answers",
    }
