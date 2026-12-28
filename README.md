# Taskflow Personal

## Visual design

The interface uses warm paper, charcoal, stone, and terracotta. Instrument Serif sets page headings and dates, Inter handles task text, and JetBrains Mono sets counts, times, and shortcuts. Styles are shared across List, Board, Planner, and editing surfaces.

The shared styles live in `frontend/src/styles.css` and the matching tokens in `frontend/tailwind.config.cjs`. The fonts are bundled locally.

Keyboard shortcuts include `C` for a new task, `1` / `2` / `3` for List / Board / Planner, `Ctrl+K` or `Cmd+K` for the command palette, and `Space` for the focus timer when no input or button has focus.

A unified personal workspace for daily tasks, a Kanban board, schedules, habits, and rewards. The React client supports browser storage when the FastAPI service is unavailable and persists to SQLite when connected.

## Requirements

- Node.js 20.19+ or 22.12+ and npm
- Python 3.12

## Run locally

From the project root, run

```powershell
npm run dev
```

This starts both services. On first run, the launcher creates the Python virtual environment and installs missing backend and frontend dependencies. Press Ctrl+C to stop both. `npm start` runs the same development launcher.

The backend runs in a single process. Restart the command after Python changes. To use different ports, set `TASKFLOW_API_PORT` and `TASKFLOW_WEB_PORT` before starting the launcher.

Open the local address printed by Vite, usually http://localhost:5173. The API documentation is at http://localhost:8000/docs. The Vite development server forwards `/api` requests to port 8000. The client falls back to localStorage when the API is unavailable and retries synchronization when it reconnects. A pending local workspace is uploaded on reconnect. Use one browser workspace at a time to avoid overwriting concurrent changes.

For a single-server build, run `npm run build` in `frontend`, then start Uvicorn from the project root. FastAPI serves the built frontend at http://localhost:8000 when `frontend/dist` exists.

## Configuration

Copy `backend/.env.example` to `backend/.env` to customize the SQLite path or optional Ollama integration. `OLLAMA_URL` should be the base URL of an Ollama instance, such as `http://localhost:11434`, and `OLLAMA_MODEL` selects the installed model. Without a configured or available model, task breakdown uses a local heuristic. The browser also has a fallback when the backend is offline.

Copy `frontend/.env.example` to `frontend/.env.local` to change the API base URL. A separate API origin requires a matching deployment configuration. The default development proxy and single-server build need no configuration.

## Features

- Daily Focus with quick add, date and priority filters, task reordering, calendar, deadlines, and a Pomodoro timer.
- Kanban with drag-and-drop, custom columns, grouping, filtering, sorting, and search.
- Planner with editable and draggable time blocks, daily and weekly habits, quests, XP, coins, and a reward shop.
- Task drawer with nested subtasks, Markdown preview, recurrence, and optional AI breakdown.
- Lists and tags can be managed from the sidebar. Search and the command palette are available globally with Ctrl/Cmd+K.
- JSON backup and restore, plus CSV exports for tasks, habits, and reward history.

Task completion awards the configured XP and one coin per five XP, with a minimum of one coin. Reopening removes the corresponding award. Recurring tasks create the next occurrence on completion. Habit checks and standalone time blocks also award XP. Linked blocks share their task’s completion state.

## API

The API exposes CRUD at `/api/{resource}` and `/api/{resource}/{id}` for lists, tags, tasks, habits, columns, time-blocks, rewards, redemptions, focus-sessions, and ledger. Use PATCH for partial updates. Task subtasks are available at `/api/tasks/{id}/subtasks` and `/api/tasks/{id}/subtasks/{subId}`. Actions include `POST /api/tasks/{id}/complete`, `POST /api/habits/{id}/toggle`, `POST /api/time-blocks/{id}/complete`, `POST /api/rewards/{id}/redeem`, and `POST /api/tasks/breakdown`. The client synchronizes through `GET /api/workspace` and `PUT /api/workspace`.

## Tests

From the project root with the backend environment installed run

```powershell
& ./backend/.venv/Scripts/python.exe -m pytest backend/tests -q
```

Run `npm test` in `frontend` to check the shared task, schedule, habit, and reward logic. Run `npm run build` there to check strict TypeScript and the production bundle. Demo data is shared in `shared/seed.json` and dates are resolved on first use. Regenerate it with `python shared/generate_seed.py`.
