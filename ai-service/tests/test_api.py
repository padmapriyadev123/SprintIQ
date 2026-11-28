import pytest
from fastapi.testclient import TestClient

from app.main import app

H = {"X-Internal-Token": "test-token-test-token-test-token-0123456789"}
client = TestClient(app)


def t(id, status="TODO", pts=3, assignee=None, **kw):
    return {"id": str(id), "title": f"Task {id}", "status": status, "storyPoints": pts, "assignee": assignee, "sprintId": "S1", **kw}


SPRINT = {"id": "S1", "name": "Sprint 1", "startDate": "2026-11-01", "endDate": "2026-11-14", "status": "ACTIVE"}


# ---------------- security
@pytest.mark.parametrize("path", ["/v1/sprint/delay-risk", "/v1/project/risks", "/v1/assistant/query", "/v1/task/estimate"])
def test_endpoints_require_service_token(path):
    assert client.post(path, json={}).status_code == 401
    assert client.post(path, json={}, headers={"X-Internal-Token": "wrong"}).status_code == 401


def test_docs_and_openapi_not_exposed():
    for p in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(p).status_code == 404


def test_health_is_open():
    assert client.get("/health").json() == {"status": "UP"}


def test_refuses_to_start_without_token(monkeypatch):
    from app.security import load_token
    monkeypatch.setenv("AI_SERVICE_TOKEN", "short")
    with pytest.raises(RuntimeError):
        load_token()


# ---------------- sprint delay
def test_delay_high_when_far_behind():
    body = {"sprint": SPRINT, "today": "2026-11-12", "tasks": [t(1, "DONE", 3), t(2, "TODO", 8), t(3, "TODO", 8), t(4, "IN_PROGRESS", 5)]}
    r = client.post("/v1/sprint/delay-risk", json=body, headers=H).json()
    assert r["riskLevel"] == "HIGH"
    assert r["remainingPoints"] == 21 and r["daysLeft"] == 2
    assert {f["factor"] for f in r["factors"]} >= {"projected_overrun"}
    assert "not a trained model" in r["message"]


def test_delay_low_when_on_track():
    body = {"sprint": SPRINT, "today": "2026-11-07", "tasks": [t(1, "DONE", 5), t(2, "DONE", 5), t(3, "IN_PROGRESS", 3)]}
    r = client.post("/v1/sprint/delay-risk", json=body, headers=H).json()
    assert r["riskLevel"] == "LOW"


def test_delay_all_done():
    r = client.post("/v1/sprint/delay-risk", json={"sprint": SPRINT, "today": "2026-11-05", "tasks": [t(1, "DONE", 5)]}, headers=H).json()
    assert r["riskLevel"] == "LOW" and r["remainingPoints"] == 0


def test_delay_past_deadline_is_high():
    r = client.post("/v1/sprint/delay-risk", json={"sprint": SPRINT, "today": "2026-11-20", "tasks": [t(1, "TODO", 5)]}, headers=H).json()
    assert r["riskLevel"] == "HIGH" and r["factors"][0]["factor"] == "past_deadline"


def test_delay_refuses_to_guess_without_data():
    r = client.post("/v1/sprint/delay-risk", json={"sprint": {"id": "S1", "name": "x"}, "tasks": [t(1)]}, headers=H).json()
    assert r["riskLevel"] == "UNKNOWN" and r["riskScore"] is None
    r = client.post("/v1/sprint/delay-risk", json={"sprint": SPRINT, "tasks": []}, headers=H).json()
    assert r["riskLevel"] == "UNKNOWN"


# ---------------- estimation / evaluation
def test_estimate_needs_enough_history():
    r = client.post("/v1/task/estimate", json={"storyPoints": 5, "history": [{"storyPoints": 5, "cycleDays": 2}]}, headers=H).json()
    assert r["estimateDays"] is None and "Not enough" in r["message"]


def test_estimate_uses_median_of_similar_tasks():
    hist = [{"storyPoints": 5, "cycleDays": d} for d in (2, 4, 6, 8)] + [{"storyPoints": 1, "cycleDays": 1}]
    r = client.post("/v1/task/estimate", json={"storyPoints": 5, "history": hist}, headers=H).json()
    assert r["estimateDays"] == 5.0 and r["sampleSize"] == 4 and len(r["rangeDays"]) == 2


def test_evaluation_reports_real_error_or_refuses():
    few = client.post("/v1/evaluate/velocity-forecast", json={"history": [{"plannedPoints": 10, "completedPoints": 8}] * 3}, headers=H).json()
    assert few["meanAbsoluteError"] is None
    hist = [{"plannedPoints": 20, "completedPoints": c} for c in (10, 14, 12, 16, 18)]
    r = client.post("/v1/evaluate/velocity-forecast", json={"history": hist}, headers=H).json()
    # forecasts: mean(10,14,12)=12 vs 16 -> 4 ; mean(10,14,12,16)=13 vs 18 -> 5  => MAE 4.5
    assert r["sprintsEvaluated"] == 2 and r["meanAbsoluteError"] == 4.5


# ---------------- risks / workload / priorities
def test_risks_detect_overdue_unassigned_blocked():
    tasks = [t(1, pts=3, dueDate="2026-11-01"), t(2, pts=3, blocked=True, assignee="A"), t(3, pts=None)]
    r = client.post("/v1/project/risks", json={"tasks": tasks, "today": "2026-11-10"}, headers=H).json()
    types = {x["type"] for x in r["risks"]}
    assert {"OVERDUE_TASKS", "BLOCKED_TASKS", "UNASSIGNED_WORK"} <= types
    assert r["healthScore"] < 100


def test_healthy_project_scores_100():
    r = client.post("/v1/project/risks", json={"tasks": [t(1, assignee="A", dueDate="2026-12-30")], "today": "2026-11-10"}, headers=H).json()
    assert r["healthScore"] == 100 and r["risks"] == []


def test_workload_flags_overloaded():
    tasks = [t(i, pts=5, assignee="Alice") for i in range(1, 5)] + [t(10, pts=2, assignee="Bob"), t(11, pts=2, assignee="Cara")]
    r = client.post("/v1/project/workload", json={"tasks": tasks}, headers=H).json()
    assert any(f["assignee"] == "Alice" and f["type"] == "OVERLOADED" for f in r["flags"])


def test_workload_needs_two_people():
    r = client.post("/v1/project/workload", json={"tasks": [t(1, assignee="Alice")]}, headers=H).json()
    assert r["flags"] == [] and "two assigned" in r["message"]


def test_priorities_rank_overdue_critical_first():
    tasks = [t(1, priority="LOW"), t(2, priority="HIGH", dueDate="2026-11-01"), t(3, priority="MEDIUM"), t(4, "DONE", priority="CRITICAL")]
    r = client.post("/v1/project/priorities", json={"tasks": tasks, "today": "2026-11-10"}, headers=H).json()
    ids = [x["taskId"] for x in r["recommendations"]]
    assert ids[0] == "2"
    assert "4" not in ids


# ---------------- summary / assistant
def test_summary_is_deterministic_and_honest():
    body = {"sprint": SPRINT, "today": "2026-11-07", "tasks": [t(1, "DONE", 5), t(2, "TODO", 5)]}
    a = client.post("/v1/sprint/summary", json=body, headers=H).json()
    b = client.post("/v1/sprint/summary", json=body, headers=H).json()
    assert a == b and "5 of 10 story points completed" in a["summary"] and "no language model" in a["message"]


def test_assistant_intents():
    tasks = [t(1, pts=3, dueDate="2026-11-01"), t(2, "DONE")]
    q = lambda s: client.post("/v1/assistant/query", json={"question": s, "tasks": tasks, "today": "2026-11-10"}, headers=H).json()
    assert q("Which tasks are overdue?")["intent"] == "overdue_tasks"
    assert "1 open task(s) are overdue" in q("which tasks are overdue")["answer"]
    assert q("what is the project risk?")["intent"] == "risks"
    assert q("how many tasks are done")["intent"] == "status"
    assert q("tell me a joke")["intent"] == "unknown"


def test_input_limits():
    r = client.post("/v1/assistant/query", json={"question": "x" * 600}, headers=H)
    assert r.status_code == 422
