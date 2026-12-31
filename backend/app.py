import json
import logging
import math
import os
import re
from functools import wraps
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from flask import Flask, g, jsonify, request, send_from_directory, session
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

import db

try:
    from google import genai
    from google.genai import types as genai_types
except ImportError:  # pragma: no cover
    genai = None
    genai_types = None

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

FRONTEND_DIST = (Path(__file__).resolve().parent.parent / "frontend" / "dist").resolve()

app = Flask(__name__, static_folder=None)
app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


_is_prod = os.getenv("FLASK_ENV", "").strip().lower() == "production" or bool(
    os.getenv("RENDER")
)

# Session configuration
app.config["SECRET_KEY"] = (
    os.getenv("SECRET_KEY") or "skillroute-dev-secret-change-me"
)
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = _env_bool("SESSION_COOKIE_SECURE", _is_prod)

# Enable credentials for session cookies from allowed frontend origins (dev/cross-origin)
_raw_origins = os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
_cors_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]
_render_url = (os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
if _render_url and _render_url not in _cors_origins:
    _cors_origins.append(_render_url)
CORS(app, origins=_cors_origins, supports_credentials=True)

VALID_LEVELS = {"Beginner", "Intermediate", "Advanced"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _current_user() -> dict[str, Any] | None:
    user_id = session.get("user_id")
    if not user_id:
        return None
    user = db.get_user_by_id(int(user_id))
    if user is None:
        session.clear()
        return None
    return user


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _current_user()
        if user is None:
            return jsonify({"error": "Authentication required"}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def _is_valid_api_key(key: str | None) -> bool:
    if not key:
        return False
    lower = key.strip().lower()
    return bool(lower) and "your_gemini_api_key" not in lower


def _normalize_roadmap_totals(
    title: str,
    target_role: str,
    level: str,
    weekly_hours: int,
    phases: list[dict[str, Any]],
) -> dict[str, Any]:
    normalized_phases: list[dict[str, Any]] = []
    total_hours = 0.0
    total_weeks = 0

    for p_idx, phase in enumerate(phases, start=1):
        raw_modules = phase.get("modules") or []
        norm_modules: list[dict[str, Any]] = []
        phase_hours = 0.0

        for m_idx, mod in enumerate(raw_modules, start=1):
            hrs = round(max(0.5, float(mod.get("duration_hours", 2.0))), 1)
            phase_hours += hrs
            norm_modules.append(
                {
                    "module_order": m_idx,
                    "title": str(mod.get("title") or f"Module {m_idx}")[:200],
                    "resource_type": str(mod.get("resource_type") or "guide").lower()[:50],
                    "duration_hours": hrs,
                    "is_completed": False,
                }
            )

        if not norm_modules:
            continue

        raw_weeks = phase.get("duration_weeks")
        if raw_weeks is not None and int(raw_weeks) >= 1:
            duration_weeks = int(raw_weeks)
        else:
            duration_weeks = max(1, math.ceil(phase_hours / max(1, weekly_hours)))

        total_hours += phase_hours
        total_weeks += duration_weeks

        normalized_phases.append(
            {
                "phase_order": p_idx,
                "title": str(phase.get("title") or f"Phase {p_idx}")[:200],
                "duration_weeks": duration_weeks,
                "summary": str(phase.get("summary") or "").strip(),
                "modules": norm_modules,
            }
        )

    if not normalized_phases:
        raise ValueError("Generated roadmap contained no valid phases/modules")

    estimated_hours = max(1, round(total_hours))
    computed_weeks = max(1, total_weeks)

    return {
        "title": str(title)[:200],
        "target_role": str(target_role)[:150],
        "level": str(level)[:50],
        "weekly_hours": int(weekly_hours),
        "total_weeks": computed_weeks,
        "estimated_hours": estimated_hours,
        "phases": normalized_phases,
    }


def _generate_fallback_roadmap(
    target_role: str, level: str, weekly_hours: int
) -> dict[str, Any]:
    factor = 0.8 if level == "Advanced" else (0.95 if level == "Intermediate" else 1.05)

    def h(base: float) -> float:
        return round(max(1.0, base * factor), 1)

    phases = [
        {
            "title": f"Foundations for {target_role}",
            "summary": f"Build a solid mental model, workspace setup, and core fundamentals for {target_role}.",
            "duration_weeks": max(1, math.ceil((h(4) + h(5) + h(4)) / weekly_hours)),
            "modules": [
                {
                    "title": f"{target_role} Ecosystem & Tooling Setup",
                    "resource_type": "guide",
                    "duration_hours": h(4),
                },
                {
                    "title": f"Core Concepts & Principles ({level})",
                    "resource_type": "video",
                    "duration_hours": h(5),
                },
                {
                    "title": "Hands-On Starter Exercises",
                    "resource_type": "practice",
                    "duration_hours": h(4),
                },
            ],
        },
        {
            "title": "Applied Workflows & Architecture",
            "summary": "Move from concepts to real-world patterns, debugging, and project structure.",
            "duration_weeks": max(1, math.ceil((h(5) + h(6) + h(4)) / weekly_hours)),
            "modules": [
                {
                    "title": "Industry Patterns & Best Practices",
                    "resource_type": "guide",
                    "duration_hours": h(5),
                },
                {
                    "title": f"Mini-Project: Practical {target_role} Build",
                    "resource_type": "project",
                    "duration_hours": h(6),
                },
                {
                    "title": "Testing, Quality & Debugging Drills",
                    "resource_type": "practice",
                    "duration_hours": h(4),
                },
            ],
        },
        {
            "title": "Production Capstone & Portfolio",
            "summary": "Ship an end-to-end capstone, document decisions, and validate job readiness.",
            "duration_weeks": max(1, math.ceil((h(4) + h(8) + h(3)) / weekly_hours)),
            "modules": [
                {
                    "title": "Performance, Security & Deployment Basics",
                    "resource_type": "guide",
                    "duration_hours": h(4),
                },
                {
                    "title": f"Capstone Project: {target_role} Showcase",
                    "resource_type": "project",
                    "duration_hours": h(8),
                },
                {
                    "title": "Portfolio Review & Mock Walkthrough",
                    "resource_type": "practice",
                    "duration_hours": h(3),
                },
            ],
        },
    ]

    return _normalize_roadmap_totals(
        title=f"{target_role} ({level} Track)",
        target_role=target_role,
        level=level,
        weekly_hours=weekly_hours,
        phases=phases,
    )


def _extract_json_object(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    return json.loads(cleaned)


def _generate_with_gemini(
    target_role: str, level: str, weekly_hours: int
) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY")
    if genai is None or not _is_valid_api_key(api_key):
        raise RuntimeError("GEMINI_API_KEY not configured")

    client = genai.Client(
        api_key=api_key.strip(),
        http_options=genai_types.HttpOptions(timeout=45_000),  # milliseconds
    )
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    prompt = (
        f"Create a structured, practical learning roadmap for the role/skill: '{target_role}'.\n"
        f"Current level: {level}.\n"
        f"Weekly study commitment: {weekly_hours} hours per week.\n\n"
        "Return ONLY a valid JSON object matching this exact structure:\n"
        "{\n"
        '  "title": "string (concise roadmap title)",\n'
        '  "phases": [\n'
        "    {\n"
        '      "title": "string",\n'
        '      "summary": "string (1 concise sentence)",\n'
        '      "duration_weeks": 2,\n'
        '      "modules": [\n'
        "        {\n"
        '          "title": "string",\n'
        '          "resource_type": "guide | video | practice | project",\n'
        '          "duration_hours": 3.5\n'
        "        }\n"
        "      ]\n"
        "    }\n"
        "  ]\n"
        "}\n"
        "Include 3 to 4 phases with 3 modules per phase. Keep durations realistic."
    )

    config = None
    if genai_types is not None:
        config = genai_types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.4,
        )

    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=config,
    )
    raw_text = response.text or ""
    parsed = _extract_json_object(raw_text)

    return _normalize_roadmap_totals(
        title=parsed.get("title") or f"{target_role} ({level} Track)",
        target_role=target_role,
        level=level,
        weekly_hours=weekly_hours,
        phases=parsed.get("phases") or [],
    )


# Ensure DB engine & tables are initialized on import
db.init_db()


# --- Health Check ---


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({"status": "ok", "db_engine": db.get_engine()})


# --- Authentication Endpoints ---


@app.route("/api/auth/register", methods=["POST"])
def auth_register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not name:
        return jsonify({"error": "Name is required"}), 400
    if not email or not EMAIL_RE.match(email):
        return jsonify({"error": "A valid email address is required"}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters"}), 400

    password_hash = generate_password_hash(password)
    try:
        user = db.create_user(name=name, email=email, password_hash=password_hash)
    except db.EmailAlreadyExistsError:
        return jsonify({"error": "An account with this email already exists"}), 409
    except Exception as exc:
        logger.exception("Failed to register user: %s", exc)
        return jsonify({"error": "Failed to register user"}), 500

    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"user": user}), 201


@app.route("/api/auth/login", methods=["POST"])
def auth_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    record = db.get_user_by_email(email)
    if not record or not check_password_hash(record["password_hash"], password):
        return jsonify({"error": "Invalid email or password"}), 401

    public_user = {k: v for k, v in record.items() if k != "password_hash"}
    session.clear()
    session["user_id"] = public_user["id"]
    return jsonify({"user": public_user})


@app.route("/api/auth/logout", methods=["POST"])
def auth_logout():
    session.clear()
    return jsonify({"logged_out": True})


@app.route("/api/auth/me", methods=["GET"])
def auth_me():
    user = _current_user()
    if user is None:
        return jsonify({"error": "Not authenticated"}), 401
    return jsonify({"user": user})


# --- Scoped Roadmap Endpoints ---


@app.route("/api/roadmaps/generate", methods=["POST"])
@login_required
def generate_roadmap():
    data = request.get_json(silent=True) or {}

    target_role = (
        data.get("target_role")
        or data.get("targetSkill")
        or data.get("target_skill")
        or ""
    ).strip()

    if not target_role:
        return jsonify({"error": "target_role is required"}), 400

    level_raw = str(data.get("level") or "Beginner").strip().title()
    level = level_raw if level_raw in VALID_LEVELS else "Beginner"

    weekly_raw = data.get("weekly_hours", data.get("weeklyHours", 10))
    try:
        weekly_hours = int(weekly_raw)
    except (TypeError, ValueError):
        return jsonify({"error": "weekly_hours must be an integer"}), 400

    if weekly_hours < 1 or weekly_hours > 80:
        return jsonify({"error": "weekly_hours must be between 1 and 80"}), 400

    source = "gemini"
    try:
        roadmap_payload = _generate_with_gemini(target_role, level, weekly_hours)
    except Exception as exc:
        logger.warning(
            "Gemini generation skipped/failed (%s); using structured fallback.", exc
        )
        roadmap_payload = _generate_fallback_roadmap(target_role, level, weekly_hours)
        source = "fallback"

    try:
        created = db.create_roadmap(roadmap_payload, user_id=g.current_user["id"])
        created["source"] = source
        return jsonify(created), 201
    except Exception as exc:
        logger.exception("Failed to save roadmap: %s", exc)
        return jsonify({"error": "Failed to save roadmap"}), 500


@app.route("/api/roadmaps", methods=["GET"])
@login_required
def get_roadmaps():
    try:
        roadmaps = db.list_roadmaps(user_id=g.current_user["id"])
        return jsonify({"roadmaps": roadmaps})
    except Exception as exc:
        logger.exception("Failed to list roadmaps: %s", exc)
        return jsonify({"error": "Failed to load roadmaps"}), 500


@app.route("/api/roadmaps/<int:roadmap_id>", methods=["GET"])
@login_required
def get_roadmap_detail(roadmap_id: int):
    try:
        roadmap = db.get_roadmap(roadmap_id, user_id=g.current_user["id"])
        if roadmap is None:
            return jsonify({"error": "Roadmap not found"}), 404
        return jsonify(roadmap)
    except Exception as exc:
        logger.exception("Failed to fetch roadmap %s: %s", roadmap_id, exc)
        return jsonify({"error": "Failed to load roadmap"}), 500


@app.route("/api/modules/<int:module_id>/toggle", methods=["PATCH"])
@login_required
def toggle_module_completion(module_id: int):
    data = request.get_json(silent=True) or {}
    explicit_state = None
    if "is_completed" in data:
        explicit_state = bool(data["is_completed"])

    try:
        result = db.toggle_module(
            module_id, user_id=g.current_user["id"], is_completed=explicit_state
        )
        if result is None:
            return jsonify({"error": "Module not found"}), 404
        return jsonify(result)
    except Exception as exc:
        logger.exception("Failed to toggle module %s: %s", module_id, exc)
        return jsonify({"error": "Failed to update module"}), 500


@app.route("/api/roadmaps/<int:roadmap_id>", methods=["DELETE"])
@login_required
def remove_roadmap(roadmap_id: int):
    try:
        deleted = db.delete_roadmap(roadmap_id, user_id=g.current_user["id"])
        if not deleted:
            return jsonify({"error": "Roadmap not found"}), 404
        return jsonify({"deleted": True, "id": roadmap_id})
    except Exception as exc:
        logger.exception("Failed to delete roadmap %s: %s", roadmap_id, exc)
        return jsonify({"error": "Failed to delete roadmap"}), 500


@app.route("/docs", methods=["GET"])
def docs_page():
    return send_from_directory(Path(__file__).resolve().parent, "docs.html")


# --- SPA Frontend Catch-All (registered after all /api/* routes) ---


@app.route("/api/<path:_unknown>", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
def api_not_found(_unknown: str):
    return jsonify({"error": "API endpoint not found"}), 404


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path: str):
    if not FRONTEND_DIST.exists():
        return (
            jsonify(
                {
                    "error": "Frontend build not found. Run 'npm run build' in frontend/."
                }
            ),
            503,
        )

    if path:
        candidate = (FRONTEND_DIST / path).resolve()
        try:
            is_inside = candidate.is_relative_to(FRONTEND_DIST)
        except ValueError:
            is_inside = False

        if is_inside and candidate.is_file():
            return send_from_directory(FRONTEND_DIST, path)

    index_path = FRONTEND_DIST / "index.html"
    if not index_path.is_file():
        return jsonify({"error": "frontend/dist/index.html not found"}), 503

    return send_from_directory(FRONTEND_DIST, "index.html")


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "1") == "1"
    host = os.getenv("HOST", "127.0.0.1")
    app.run(host=host, port=port, debug=debug)
