import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.workspace import next_due, remove_demo_progress, remove_preadded_tasks, seed


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("TASKFLOW_DB", str(tmp_path / "test.sqlite3"))
    monkeypatch.delenv("OLLAMA_URL", raising=False)
    with TestClient(app) as c:
        yield c


def test_task_crud_and_nested_subtasks(client):
    response = client.post("/api/tasks", json={"title": "Write a lesson", "xp": 25})
    assert response.status_code == 201
    task = response.json()
    ident = task["id"]
    assert client.get(f"/api/tasks/{ident}").json()["title"] == "Write a lesson"
    parent = client.post(f"/api/tasks/{ident}/subtasks", json={"title": "Outline"}).json()
    child = client.post(f"/api/tasks/{ident}/subtasks", json={"title": "Draft", "parentId": parent["id"]}).json()
    assert client.patch(f'/api/tasks/{ident}/subtasks/{child["id"]}', json={"completed": True}).json()["completed"]
    assert client.delete(f'/api/tasks/{ident}/subtasks/{child["id"]}').status_code == 200
    assert client.patch(f"/api/tasks/{ident}", json={"title": "Updated"}).json()["title"] == "Updated"
    assert client.delete(f"/api/tasks/{ident}").status_code == 200
    assert client.get(f"/api/tasks/{ident}").status_code == 404


def test_completion_awards_once_and_syncs_schedule(client):
    task = client.post("/api/tasks", json={"title": "Study", "xp": 25}).json()
    ident = task["id"]
    block = client.post("/api/time-blocks", json={"title": "Study", "date": "2026-12-25",
        "start": "09:00", "end": "10:00", "taskId": ident}).json()
    for _ in range(2):
        assert client.post(f"/api/tasks/{ident}/complete", json={"completed": True}).json()["status"] == "Completed"
    data = client.get("/api/workspace").json()
    entries = [e for e in data["ledger"] if e["id"] == "task:" + ident]
    assert len(entries) == 1
    assert (entries[0]["xp"], entries[0]["coins"]) == (25, 5)
    assert client.get(f'/api/time-blocks/{block["id"]}').json()["completed"]
    client.post(f"/api/tasks/{ident}/complete", json={"completed": False})
    assert not any(e["id"] == "task:" + ident for e in client.get("/api/ledger").json())
    assert not client.get(f'/api/time-blocks/{block["id"]}').json()["completed"]


def test_recurring_task_and_month_end(client):
    assert next_due("2028-01-31T09:30", "monthly") == "2028-02-29T09:30"
    task = client.post("/api/tasks", json={"title": "Read", "due": "2026-12-25", "recurrence": "daily"}).json()
    client.post(f'/api/tasks/{task["id"]}/complete', json={"completed": True})
    tasks = client.get("/api/tasks").json()
    following = [t for t in tasks if t["id"] == task["id"] + "-next"]
    assert len(following) == 1 and following[0]["due"] == "2026-12-26" and not following[0]["completed"]


def test_habit_rewards_and_breakdown(client):
    habit = client.post("/api/habits", json={"name": "Read", "xp": 25}).json()
    client.post(f'/api/habits/{habit["id"]}/toggle', json={"date": "2026-12-25"})
    ledger = client.get("/api/ledger").json()
    assert any(e["id"] == f'habit:{habit["id"]}:2026-12-25' and e["coins"] == 5 for e in ledger)
    reward = client.post("/api/rewards", json={"name": "Tea", "cost": 5}).json()
    redeemed = client.post(f'/api/rewards/{reward["id"]}/redeem')
    assert redeemed.status_code == 200 and redeemed.json()["cost"] == 5
    assert client.post("/api/tasks/breakdown", json={"goal": "Prepare notes"}).json()["subtasks"]


def test_preadded_task_and_demo_progress_cleanup_preserves_personal_data():
    data = seed()
    assert data["tasks"] == [] and data["timeBlocks"] == [] and data["ledger"] == []
    assert all(h["checks"] == [] for h in data["habits"])
    data["tasks"] = [{"id": "task-1"}, {"id": "personal"}]
    data["timeBlocks"] = [
        {"id": "block-1", "taskId": "task-1"},
        {"id": "personal-block", "taskId": "task-1"},
    ]
    data["habits"][0]["checks"] = ["2026-12-27", "2026-12-28"]
    data["habits"][1]["checks"] = ["2026-12-28"]
    data["ledger"].extend([
        {"id": "task:task-1"},
        {"id": "task:personal"},
        {"id": "demo-history", "date": "2026-12-20"},
        {"id": "demo-day-1", "date": "2026-12-27"},
        {"id": "habit:habit-2:2026-12-28", "date": "2026-12-28"},
    ])
    remove_preadded_tasks(data)
    remove_demo_progress(data)
    assert data["tasks"] == [{"id": "personal"}]
    assert data["timeBlocks"] == [{"id": "personal-block", "taskId": ""}]
    assert data["habits"][0]["checks"] == ["2026-12-28"]
    assert data["habits"][1]["checks"] == []
    assert [e["id"] for e in data["ledger"]] == ["task:personal"]
