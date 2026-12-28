"""Regenerate the shared demo template with python shared/generate_seed.py."""
import json
from pathlib import Path

lists = [
    {"id": "work", "name": "Work", "color": "blue"},
    {"id": "personal", "name": "Personal", "color": "purple"},
    {"id": "side", "name": "Side Project", "color": "orange"},
    {"id": "design", "name": "Design Sprint", "color": "pink"},
    {"id": "shopping", "name": "Shopping", "color": "green"},
]
tags = [
    {"id": "deep", "name": "Deep work", "color": "purple"},
    {"id": "meeting", "name": "Meeting", "color": "blue"},
    {"id": "admin", "name": "Admin", "color": "orange"},
    {"id": "health", "name": "Wellness", "color": "green"},
    {"id": "learning", "name": "Learning", "color": "pink"},
]
tasks = []
ledger = []
habits = [
    {"id": "habit-1", "name": "Deep work session", "icon": "target", "frequency": "daily", "xp": 15,
     "checks": []},
    {"id": "habit-2", "name": "Read for 20 minutes", "icon": "book", "frequency": "daily", "xp": 10,
     "checks": []},
    {"id": "habit-3", "name": "Drink enough water", "icon": "droplet", "frequency": "daily", "xp": 10,
     "checks": []},
    {"id": "habit-4", "name": "Weekly review", "icon": "calendar", "frequency": "weekly", "xp": 25,
     "checks": []},
]
data = {
    "lists": lists, "tags": tags, "tasks": tasks, "habits": habits,
    "columns": [{"id": "To Do", "name": "To Do"}, {"id": "In Progress", "name": "In Progress"}, {"id": "Completed", "name": "Completed"}],
    "timeBlocks": [],
    "rewards": [
        {"id": "reward-1", "name": "Coffee break", "cost": 20},
        {"id": "reward-2", "name": "30m gaming", "cost": 40},
        {"id": "reward-3", "name": "Movie night", "cost": 75},
    ],
    "redemptions": [], "focusSessions": [], "ledger": ledger,
}
Path(__file__).with_name("seed.json").write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
