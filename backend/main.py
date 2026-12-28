import json
import os
import urllib.request
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Body, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError

from .models import RESOURCES, Subtask, Workspace
from .workspace import workspace, complete_task, toggle_habit, today, award

load_dotenv(Path(__file__).with_name(".env"))
app = FastAPI(title="Taskflow Personal", version="1.0.0")


def resource(name: str):
    if name not in RESOURCES:
        raise HTTPException(404, "Unknown resource")
    return RESOURCES[name]


def find(items: list, ident: str) -> dict:
    for item in items:
        if item["id"] == ident:
            return item
    raise HTTPException(404, "Record not found")


def validate(model, value: dict) -> dict:
    try:
        return model.model_validate(value).model_dump()
    except ValidationError as exc:
        raise HTTPException(422, exc.errors(include_url=False, include_context=False)) from exc


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/workspace")
def get_workspace():
    with workspace() as data:
        return data


@app.put("/api/workspace")
def put_workspace(value: Workspace):
    data = value.model_dump()
    with workspace(write=True) as current:
        current.clear()
        current.update(data)
    return {"saved": True}


def heuristic(goal: str) -> list[str]:
    return [f'Define the outcome for “{goal}”', "Gather the information and resources needed",
            "Complete the main work", "Review the result and note next steps"]


@app.post("/api/tasks/breakdown")
def breakdown(value: dict = Body(...)):
    goal = str(value.get("goal", "")).strip()
    if not goal:
        raise HTTPException(422, "A goal is required")
    url = os.environ.get("OLLAMA_URL", "").rstrip("/")
    if url:
        try:
            payload = json.dumps({
                "model": os.environ.get("OLLAMA_MODEL", "llama3.2"), "stream": False, "format": "json",
                "prompt": f'Break this goal into 3-6 actionable subtasks. Return JSON with a "subtasks" array of strings. Goal: {goal}',
            }).encode()
            req = urllib.request.Request(url + "/api/generate", data=payload, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=8) as response:
                result = json.loads(json.load(response)["response"])["subtasks"]
            if isinstance(result, list) and result and all(isinstance(s, str) for s in result):
                return {"subtasks": result[:8], "source": "ollama"}
        except (OSError, ValueError, KeyError, TypeError):
            pass
    return {"subtasks": heuristic(goal), "source": "heuristic"}


@app.post("/api/tasks/{ident}/complete")
def complete(ident: str, value: dict = Body(...)):
    if not isinstance(value.get("completed"), bool):
        raise HTTPException(422, "completed must be a boolean")
    with workspace(write=True) as data:
        task = find(data["tasks"], ident)
        complete_task(data, task, value["completed"])
        return task


def find_sub(items: list, ident: str):
    for item in items:
        if item["id"] == ident:
            return items, item
        result = find_sub(item["children"], ident)
        if result:
            return result
    return None


@app.get("/api/tasks/{ident}/subtasks")
def get_subtasks(ident: str):
    with workspace() as data:
        return find(data["tasks"], ident)["subtasks"]


@app.post("/api/tasks/{ident}/subtasks", status_code=201)
def add_subtask(ident: str, value: dict = Body(...)):
    sub = validate(Subtask, value)
    with workspace(write=True) as data:
        task = find(data["tasks"], ident)
        parent = value.get("parentId")
        target = find_sub(task["subtasks"], parent) if parent else None
        if parent and not target:
            raise HTTPException(404, "Parent subtask not found")
        (target[1]["children"] if target else task["subtasks"]).append(sub)
    return sub


@app.patch("/api/tasks/{ident}/subtasks/{sub_id}")
def edit_subtask(ident: str, sub_id: str, value: dict = Body(...)):
    with workspace(write=True) as data:
        result = find_sub(find(data["tasks"], ident)["subtasks"], sub_id)
        if not result:
            raise HTTPException(404, "Subtask not found")
        items, sub = result
        updated = validate(Subtask, {**sub, **value, "id": sub_id})
        items[items.index(sub)] = updated
        return updated


@app.delete("/api/tasks/{ident}/subtasks/{sub_id}")
def delete_subtask(ident: str, sub_id: str):
    with workspace(write=True) as data:
        result = find_sub(find(data["tasks"], ident)["subtasks"], sub_id)
        if not result:
            raise HTTPException(404, "Subtask not found")
        result[0].remove(result[1])
    return {"deleted": True}


@app.post("/api/habits/{ident}/toggle")
def habit_toggle(ident: str, value: dict = Body(default={})):
    with workspace(write=True) as data:
        habit = find(data["habits"], ident)
        toggle_habit(data, habit, value.get("date") or today())
        return habit


@app.post("/api/time-blocks/{ident}/complete")
def block_complete(ident: str):
    with workspace(write=True) as data:
        block = find(data["timeBlocks"], ident)
        target = not block["completed"]
        task = next((t for t in data["tasks"] if t["id"] == block["taskId"]), None)
        if task:
            complete_task(data, task, target)
        else:
            block["completed"] = target
            key = "block:" + ident
            if target:
                award(data, key, 10, "block", block["date"])
            else:
                data["ledger"] = [e for e in data["ledger"] if e["id"] != key]
        return block


@app.post("/api/rewards/{ident}/redeem")
def redeem(ident: str):
    from uuid import uuid4
    with workspace(write=True) as data:
        reward = find(data["rewards"], ident)
        if sum(e["coins"] for e in data["ledger"]) < reward["cost"]:
            raise HTTPException(400, "Not enough coins")
        key = str(uuid4())
        record = {"id": key, "rewardId": ident, "name": reward["name"], "cost": reward["cost"], "date": today()}
        data["redemptions"].append(record)
        data["ledger"].append({"id": "redeem:" + key, "date": today(), "xp": 0, "coins": -reward["cost"], "source": "reward"})
        return record


@app.get("/api/{name}")
def list_records(name: str):
    key, _ = resource(name)
    with workspace() as data:
        return data[key]


@app.post("/api/{name}", status_code=201)
def create_record(name: str, value: dict = Body(...)):
    key, model = resource(name)
    record = validate(model, value)
    with workspace(write=True) as data:
        if any(x["id"] == record["id"] for x in data[key]):
            raise HTTPException(409, "Record already exists")
        if key == "tasks":
            done = record["completed"] or record["status"] == "Completed"
            record["completed"] = False
            if record["status"] == "Completed":
                record["status"] = "To Do"
            data[key].append(record)
            complete_task(data, record, done)
        else:
            data[key].append(record)
        return record


@app.get("/api/{name}/{ident}")
def get_record(name: str, ident: str):
    key, _ = resource(name)
    with workspace() as data:
        return find(data[key], ident)


@app.patch("/api/{name}/{ident}")
@app.put("/api/{name}/{ident}")
def edit_record(name: str, ident: str, value: dict = Body(...)):
    key, model = resource(name)
    with workspace(write=True) as data:
        old = find(data[key], ident)
        updated = validate(model, {**old, **value, "id": ident})
        if key == "tasks":
            done = updated["completed"]
            if "status" in value and "completed" not in value:
                done = updated["status"] == "Completed"
            updated["completed"] = old["completed"]
            if updated["status"] == "Completed" and not old["completed"]:
                updated["status"] = old["status"]
            data[key][data[key].index(old)] = updated
            complete_task(data, updated, done)
            if not done and updated["status"] == "Completed":
                updated["status"] = "To Do"
        else:
            data[key][data[key].index(old)] = updated
        return updated


@app.delete("/api/{name}/{ident}")
def delete_record(name: str, ident: str):
    key, _ = resource(name)
    with workspace(write=True) as data:
        data[key].remove(find(data[key], ident))
        if key == "tasks":
            for block in data["timeBlocks"]:
                if block["taskId"] == ident:
                    block["taskId"] = ""
        if key in ("lists", "tags"):
            field = "listId" if key == "lists" else "tagId"
            for task in data["tasks"]:
                if task[field] == ident:
                    task[field] = ""
    return {"deleted": True}


dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
