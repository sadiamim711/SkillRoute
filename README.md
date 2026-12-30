# SkillRoute

Structured learning-roadmap generator built with **React + Vite + Tailwind CSS** on the frontend and **Flask + MySQL (with SQLite fallback) + Google Gemini** on the backend.

## Features
- Generate phased learning roadmaps from a target skill/role, level (`Beginner` / `Intermediate` / `Advanced`), and weekly study hours.
- Track progress interactively with module checkboxes, phase progress bars, completion %, and filter tabs (`All` / `In Progress` / `Completed`).
- Browse, reopen, and delete saved roadmaps from the **Saved Routes** view.

## Gemini & Database Fallback Notes
- **Roadmap generation:** When `GEMINI_API_KEY` is configured in `backend/.env`, `POST /api/roadmaps/generate` uses Google Gemini (`source: "gemini"`). If the key is missing/placeholder or the API call fails, the backend automatically falls back to a deterministic 3-phase template (`source: "fallback"`), and the UI surfaces which source was used.
- **Database fallback:** `DB_ENGINE=auto` (default) attempts to connect to MySQL via `MYSQL_*` env vars (3s timeout) and falls back to local SQLite at `backend/skillroute.db` if MySQL is unavailable. Set `DB_ENGINE=sqlite` to skip MySQL entirely. Both engines use matching `roadmaps`, `phases`, and `modules` tables with cascade deletes (`PRAGMA foreign_keys = ON` on SQLite).

## Environment Setup

### Backend (`backend/.env`)
```powershell
cd backend
Copy-Item .env.example .env
```
Key variables in `backend/.env`:
- `GEMINI_API_KEY` — optional; when unset or placeholder, the backend falls back to a deterministic 3-phase template (`source: "fallback"`).
- `DB_ENGINE=auto` (default) — tries MySQL using `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DB` (3s timeout), and automatically falls back to `backend/skillroute.db` if MySQL is unavailable.
- `DB_ENGINE=sqlite` — skips MySQL entirely and uses local SQLite at `backend/skillroute.db`.

### Frontend (`frontend/.env.local`)
```powershell
cd frontend
Copy-Item .env.example .env.local
```
Default API base URL: `VITE_API_BASE_URL=http://127.0.0.1:5000`.

## Running Locally

### 1. Backend (Flask `.venv` on `http://127.0.0.1:5000`)
**Windows PowerShell:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
# Optional: force SQLite without attempting MySQL
$env:DB_ENGINE="sqlite"
.\.venv\Scripts\python.exe app.py
```
Verify: `http://127.0.0.1:5000/api/health` → `{"status": "ok", "db_engine": "sqlite"}` (or `"mysql"`).

*(Using MySQL? Run `backend/schema.sql` against your MySQL instance and set `DB_ENGINE=auto` with your `MYSQL_*` credentials in `backend/.env`.)*

### 2. Frontend (React + Vite on `http://localhost:5173`)
Open a second terminal:
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
*(Use `npm` instead of `npm.cmd` on macOS/Linux or if PowerShell script execution is enabled.)*

## Frontend Views
- **Workspace** — Goal intake form + interactive roadmap board
- **Saved Routes** — Saved roadmaps grid with open/delete actions

## API Endpoints
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API health and active `db_engine` (`mysql` / `sqlite`) |
| `POST` | `/api/roadmaps/generate` | Generate & save roadmap (`target_role`, `level`, `weekly_hours` → includes `source`) |
| `GET` | `/api/roadmaps` | List saved roadmaps (`{ roadmaps }`) |
| `GET` | `/api/roadmaps/<id>` | Get a single roadmap with phases, modules, and stats |
| `PATCH` | `/api/modules/<id>/toggle` | Toggle (or set `is_completed`) on a module |
| `DELETE` | `/api/roadmaps/<id>` | Delete a roadmap and cascade-delete its phases/modules |
