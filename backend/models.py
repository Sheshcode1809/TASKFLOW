from typing import Literal
from uuid import uuid4
from pydantic import BaseModel, Field


def identifier() -> str:
    return str(uuid4())


class Record(BaseModel):
    id: str = Field(default_factory=identifier)


class Label(Record):
    name: str
    color: Literal["blue", "purple", "orange", "pink", "green", "slate"] = "slate"


class Subtask(Record):
    title: str
    completed: bool = False
    children: list["Subtask"] = Field(default_factory=list)


class Task(Record):
    title: str
    listId: str = ""
    tagId: str = ""
    priority: Literal["High", "Medium", "Low"] = "Medium"
    status: str = "To Do"
    due: str = ""
    completed: bool = False
    notes: str = ""
    subtasks: list[Subtask] = Field(default_factory=list)
    recurrence: Literal["none", "daily", "weekly", "monthly"] = "none"
    xp: int = Field(default=20, ge=0)
    order: float = 0
    createdAt: str = ""


class Habit(Record):
    name: str
    icon: str = "target"
    frequency: Literal["daily", "weekly"] = "daily"
    xp: int = Field(default=10, ge=0)
    checks: list[str] = Field(default_factory=list)


class TimeBlock(Record):
    title: str
    date: str
    start: str
    end: str
    taskId: str = ""
    completed: bool = False


class Reward(Record):
    name: str
    cost: int = Field(ge=1)


class Redemption(Record):
    rewardId: str
    name: str
    cost: int
    date: str


class FocusSession(Record):
    date: str
    minutes: int = Field(ge=1)


class LedgerEntry(Record):
    date: str
    xp: int
    coins: int
    source: str


class Column(Record):
    name: str


class Workspace(BaseModel):
    lists: list[Label]
    tags: list[Label]
    tasks: list[Task]
    habits: list[Habit]
    columns: list[Column]
    timeBlocks: list[TimeBlock]
    rewards: list[Reward]
    redemptions: list[Redemption]
    focusSessions: list[FocusSession]
    ledger: list[LedgerEntry]


RESOURCES = {
    "lists": ("lists", Label), "tags": ("tags", Label), "tasks": ("tasks", Task),
    "habits": ("habits", Habit), "columns": ("columns", Column),
    "time-blocks": ("timeBlocks", TimeBlock), "rewards": ("rewards", Reward),
    "redemptions": ("redemptions", Redemption), "focus-sessions": ("focusSessions", FocusSession),
    "ledger": ("ledger", LedgerEntry),
}
