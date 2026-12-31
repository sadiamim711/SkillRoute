# SkillRoute — Documentation

**Live app:** https://skillroute-iuo4.onrender.com · **Source:** https://github.com/sadiamim711/SkillRoute

## Overview
- **Domain:** SDG 8, Decent Work and Economic Growth. **UN target:** 8.6 (reduce youth not in employment, education or training).
- **Users:** students and early job seekers.
- **Problem:** learners often do not know what to study first or how to pace it.
- **Solution:** enter a target skill, level and weekly hours; get a phased roadmap and track progress.

## Working features
Register and sign in, AI roadmap generation, module checkboxes with progress, filters, saved routes, delete.

## Demo credentials
There is one role (User). There is no admin panel.

- Email: `judge@skillroute.demo`
- Password: `SkillDemo#2026`

## Test steps
1. Sign in with the demo account (the first load may take about a minute).
2. Sample input: `Data Analyst`, Beginner, 10 hours. Click **Generate Roadmap**.
3. Expect a saved roadmap marked **Gemini AI**, or **Fallback** if AI is unavailable.
4. Tick two modules and refresh. The ticks should remain.
5. Open **Saved Routes**, reopen the roadmap, then delete it.

## System setup
Python 3 and Node.js are required.

```
cd frontend
npm ci
npm run build
cd ../backend
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:5000. Environment variables: `SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL`, `DB_ENGINE` (use `sqlite` locally). Never commit real values.

Repeatable API tests: `cd backend` then `python -m unittest test_api`.

## Third-party and AI disclosure
- **Libraries:** React, Vite, Tailwind CSS, Flask, Flask-CORS, Werkzeug, psycopg, mysql-connector-python, python-dotenv, google-genai, Gunicorn. Versions are in `requirements.txt` and `package-lock.json`.
- **Services:** Google Gemini API (roadmap generation at runtime), Render (hosting and PostgreSQL).
- **Google Antigravity:** AI coding agent that wrote most of the application code.
- **Claude (Anthropic):** wrote the fix for checkbox sync and slow loading (commit 1510aa9), these docs and `test_api.py`.
- **Team:** deployment, configuration and manual testing.

## Simulated or hardcoded parts
When Gemini is unavailable, the roadmap is a **hardcoded 3-phase template**, labelled **Fallback**. It is not AI output.

## Limitations
- Free hosting sleeps when idle, so the first request is slow.
- The Gemini/Fallback label is not stored, so it can disappear after a reload.
- No password reset, email verification or admin role.
- Two visible windows do not sync live.
- AI roadmaps have no learning-resource links and should be reviewed by the learner.
