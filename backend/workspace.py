import calendar
import json
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import date, timedelta
from pathlib import Path
from uuid import uuid4

from .models import Workspace

ROOT = Path(__file__).resolve().parent.parent
PREADDED_TASK_IDS = {f"task-{i}" for i in range(1, 16)}
PREADDED_BLOCK_IDS = {f"block-{i}" for i in range(1, 5)}


def remove_preadded_tasks(data: dict) -> None:
    data["tasks"] = [t for t in data["tasks"] if t["id"] not in PREADDED_TASK_IDS]
    blocks = []
    for block in data["timeBlocks"]:
        if block["taskId"] in PREADDED_TASK_IDS:
            if block["id"] in PREADDED_BLOCK_IDS:
                continue
            block = {**block, "taskId": ""}
        blocks.append(block)
    data["timeBlocks"] = blocks
    data["ledger"] = [e for e in data["ledger"] if e["id"] not in {"task:" + ident for ident in PREADDED_TASK_IDS}]


def remove_demo_progress(data: dict) -> None:
    history = next((e for e in data["ledger"] if e["id"] == "demo-history"), None)
    seed_day = date.fromisoformat(history["date"][:10]) + timedelta(days=8) if history else None
    demo_ledger = {"demo-history", *(f"demo-day-{i}" for i in range(1, 8))}
    demo_checks: dict[str, set[str]] = {}
    if seed_day:
        demo_ledger.update({f"habit:habit-2:{seed_day.isoformat()}", f"habit:habit-3:{seed_day.isoformat()}"})
        demo_checks = {
            "habit-1": {(seed_day - timedelta(days=i)).isoformat() for i in range(1, 8)},
            "habit-2": {(seed_day - timedelta(days=i)).isoformat() for i in range(0, 5)},
            "habit-3": {(seed_day - timedelta(days=i)).isoformat() for i in range(0, 3)},
        }
    for habit in data["habits"]:
        if habit["id"] in demo_checks:
            habit["checks"] = [d for d in habit["checks"] if d not in demo_checks[habit["id"]]]
    data["ledger"] = [e for e in data["ledger"] if e["id"] not in demo_ledger]


def today() -> str:
    return date.today().isoformat()


def seed() -> dict:
    template = (ROOT / "shared" / "seed.json").read_text(encoding="utf-8")
    return json.loads(re.sub(r"@today([+-]\d+)?", lambda m: (date.today() + timedelta(days=int(m.group(1) or 0))).isoformat(), template))


def database_path() -> str:
    return os.environ.get("TASKFLOW_DB", str(ROOT / "backend" / "taskflow.sqlite3"))


def write_workspace(conn: sqlite3.Connection, data: dict) -> None:
    conn.execute("DELETE FROM records")
    conn.executemany(
        "INSERT INTO records (resource, id, position, payload) VALUES (?, ?, ?, ?)",
        [(resource, item["id"], i, json.dumps(item, ensure_ascii=False))
         for resource, items in data.items() for i, item in enumerate(items)],
    )


@contextmanager
def workspace(write: bool = False):
    conn = sqlite3.connect(database_path(), timeout=10)
    try:
        conn.execute("CREATE TABLE IF NOT EXISTS records (resource TEXT, id TEXT, position INTEGER, payload TEXT, PRIMARY KEY(resource, id))")
        conn.execute("CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT)")
        conn.commit()
        conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        initialized = conn.execute("SELECT value FROM metadata WHERE key = 'initialized'").fetchone()
        if not initialized:
            data = Workspace.model_validate(seed()).model_dump()
            write_workspace(conn, data)
            conn.execute("INSERT INTO metadata VALUES ('initialized', '1')")
        else:
            data = {key: [] for key in Workspace.model_fields}
            for resource, payload in conn.execute("SELECT resource, payload FROM records ORDER BY resource, position"):
                if resource in data:
                    data[resource].append(json.loads(payload))
        migrated = conn.execute("SELECT value FROM metadata WHERE key = 'remove_preadded_tasks_v1'").fetchone()
        if not migrated:
            remove_preadded_tasks(data)
            write_workspace(conn, data)
            conn.execute("INSERT INTO metadata VALUES ('remove_preadded_tasks_v1', '1')")
        migrated_stats = conn.execute("SELECT value FROM metadata WHERE key = 'remove_demo_progress_v1'").fetchone()
        if not migrated_stats:
            remove_demo_progress(data)
            write_workspace(conn, data)
            conn.execute("INSERT INTO metadata VALUES ('remove_demo_progress_v1', '1')")
        yield data
        if write:
            write_workspace(conn, data)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def next_due(value: str, recurrence: str) -> str:
    base = date.fromisoformat(value[:10]) if value else date.today()
    if recurrence == "monthly":
        year, month = (base.year + 1, 1) if base.month == 12 else (base.year, base.month + 1)
        result = date(year, month, min(base.day, calendar.monthrange(year, month)[1]))
    else:
        result = base + timedelta(days=7 if recurrence == "weekly" else 1)
    return result.isoformat() + value[10:]


def award(data: dict, key: str, xp: int, source: str, on: str | None = None) -> None:
    if not any(e["id"] == key for e in data["ledger"]):
        data["ledger"].append({"id": key, "date": on or today(), "xp": xp, "coins": max(1, xp // 5), "source": source})


def reset_subs(items: list) -> list:
    return [{**s, "id": str(uuid4()), "completed": False, "children": reset_subs(s["children"])} for s in items]


def complete_task(data: dict, task: dict, completed: bool) -> None:
    if task["completed"] == completed:
        return
    task["completed"] = completed
    if completed:
        task["status"] = "Completed"
        award(data, "task:" + task["id"], task["xp"], "task")
        if task["recurrence"] != "none":
            next_id = task["id"] + "-next"
            if not any(t["id"] == next_id for t in data["tasks"]):
                data["tasks"].append({**task, "id": next_id, "completed": False, "status": "To Do",
                                      "due": next_due(task["due"], task["recurrence"]),
                                      "subtasks": reset_subs(task["subtasks"]),
                                      "order": max((t["order"] for t in data["tasks"]), default=0) + 1})
    else:
        if task["status"] == "Completed":
            task["status"] = "To Do"
        data["ledger"] = [e for e in data["ledger"] if e["id"] != "task:" + task["id"]]
    for block in data["timeBlocks"]:
        if block["taskId"] == task["id"]:
            block["completed"] = completed


def toggle_habit(data: dict, habit: dict, on: str) -> None:
    key = f'habit:{habit["id"]}:{on}'
    if on in habit["checks"]:
        habit["checks"].remove(on)
        data["ledger"] = [e for e in data["ledger"] if e["id"] != key]
    else:
        habit["checks"].append(on)
        award(data, key, habit["xp"], "habit", on)
