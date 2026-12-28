# Taskflow Personal

A unified personal workspace for daily tasks, a Kanban board, schedules, habits, and rewards.

- **Live app:** https://taskflow-eta-kohl.vercel.app
- **Repository:** https://github.com/Sheshcode1809/TASKFLOW

The live Vercel deployment runs the React frontend with browser `localStorage`. Running locally with the FastAPI service persists your workspace in SQLite.

## Features

- **Daily Focus (List):** Quick add, date and priority filters, task reordering, calendar, deadlines, and a Pomodoro timer.
- **Kanban (Board):** Drag-and-drop cards, custom columns, grouping, filtering, sorting, and search.
- **Planner:** Editable and draggable time blocks, daily and weekly habits, quests, XP, coins, and a reward shop.
- **Task drawer:** Nested subtasks, Markdown preview, recurrence, and optional AI task breakdown.
- **Workspace tools:** Custom lists and tags in the sidebar, global search, `Ctrl+K` / `Cmd+K` command palette, JSON backup and restore, and CSV exports for tasks, habits, and reward history.

New workspaces start clean at **Level 0**, **`0 / 200 XP`**, and a **`0 day streak`** with no pre-added tasks. Completing tasks awards their configured XP and one coin per five XP (minimum one coin); reopening removes the award. Recurring tasks create the next occurrence on completion. Habit checks and standalone time blocks also award XP, and linked time blocks share their task's completion state.

## Visual design & shortcuts

The interface uses warm paper, charcoal, stone, and terracotta. Instrument Serif sets page headings and dates, Inter handles task text, and JetBrains Mono sets counts, times, and shortcuts. Styles live in `frontend/src/styles.css` with matching tokens in `frontend/tailwind.config.cjs`, and fonts are bundled locally.

Keyboard shortcuts:
- `C` — New task
- `1` / `2` / `3` — Switch between List / Board / Planner
- `Ctrl+K` or `Cmd+K` — Command palette
- `Space` — Start/pause the focus timer (when no input or button has focus)

## Requirements

- Node.js 20.19+ or 22.12+ and npm
- Python 3.12

## Run locally

From the project root:

```powershell
npm run dev
```

This starts both services (`npm start` runs the same launcher). On first run, it creates the Python virtual environment and installs missing backend and frontend dependencies. Press `Ctrl+C` to stop both.

The backend runs in a single process—restart the command after Python changes. Set `TASKFLOW_API_PORT` and `TASKFLOW_WEB_PORT` before starting if you want custom ports.

Open the local address printed by Vite (usually `http://localhost:5173`). The API docs are at `http://localhost:8000/docs`. Vite forwards `/api` requests to port `8000`, and the client falls back to `localStorage` when the API is unavailable and syncs pending local changes on reconnect. Use one browser workspace at a time to avoid overwriting concurrent edits.

For a single-server local build, run `npm run build` in `frontend`, then start Uvicorn from the project root. FastAPI serves `frontend/dist` at `http://localhost:8000` when it exists.

## Deployment (Vercel)

Pushes to `main` deploy automatically to https://taskflow-eta-kohl.vercel.app using [vercel.json](vercel.json):

- **Install:** `npm --prefix frontend ci`
- **Build:** `npm --prefix frontend run build`
- **Output:** `frontend/dist`

Building from the repository root lets the frontend resolve `shared/seed.json`. Because the FastAPI backend uses a local SQLite file (`backend/taskflow.sqlite3`), Vercel hosts the standalone frontend with `localStorage` persistence; host the backend separately if you need cross-device sync.

## Configuration

- Copy `backend/.env.example` to `backend/.env` to customize the SQLite path or optional Ollama integration (`OLLAMA_URL`, e.g. `http://localhost:11434`, and `OLLAMA_MODEL`). Without Ollama configured or reachable, task breakdown falls back to a local heuristic.
- Copy `frontend/.env.example` to `frontend/.env.local` to change `VITE_API_BASE`. A separate API origin requires matching CORS/deployment configuration.

## API

The FastAPI service exposes CRUD endpoints at `/api/{resource}` and `/api/{resource}/{id}` for `lists`, `tags`, `tasks`, `habits`, `columns`, `time-blocks`, `rewards`, `redemptions`, `focus-sessions`, and `ledger` (use `PATCH` for partial updates).

- Subtasks: `/api/tasks/{id}/subtasks` and `/api/tasks/{id}/subtasks/{subId}`
- Actions: `POST /api/tasks/{id}/complete`, `POST /api/habits/{id}/toggle`, `POST /api/time-blocks/{id}/complete`, `POST /api/rewards/{id}/redeem`, `POST /api/tasks/breakdown`
- Sync: `GET /api/workspace` and `PUT /api/workspace`

## Tests

Backend tests (from the project root):

```powershell
& ./backend/.venv/Scripts/python.exe -m pytest backend/tests -q
```

Frontend tests and production build (from `frontend`):

```powershell
npm test
npm run build
```

Seed defaults live in `shared/seed.json`. Regenerate them with `python shared/generate_seed.py`.
