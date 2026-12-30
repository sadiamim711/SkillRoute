import json
import logging
import math
import os
import re
from typing import Any

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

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

app = Flask(__name__)
CORS(app)

VALID_LEVELS = {"Beginner", "Intermediate", "Advanced"}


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

    client = genai.Client(api_key=api_key.strip())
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


@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({"status": "ok", "db_engine": db.get_engine()})


@app.route("/api/roadmaps/generate", methods=["POST"])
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
        created = db.create_roadmap(roadmap_payload)
        created["source"] = source
        return jsonify(created), 201
    except Exception as exc:
        logger.exception("Failed to save roadmap: %s", exc)
        return jsonify({"error": "Failed to save roadmap"}), 500


@app.route("/api/roadmaps", methods=["GET"])
def get_roadmaps():
    try:
        roadmaps = db.list_roadmaps()
        return jsonify({"roadmaps": roadmaps})
    except Exception as exc:
        logger.exception("Failed to list roadmaps: %s", exc)
        return jsonify({"error": "Failed to load roadmaps"}), 500


@app.route("/api/roadmaps/<int:roadmap_id>", methods=["GET"])
def get_roadmap_detail(roadmap_id: int):
    try:
        roadmap = db.get_roadmap(roadmap_id)
        if roadmap is None:
            return jsonify({"error": "Roadmap not found"}), 404
        return jsonify(roadmap)
    except Exception as exc:
        logger.exception("Failed to fetch roadmap %s: %s", roadmap_id, exc)
        return jsonify({"error": "Failed to load roadmap"}), 500


@app.route("/api/modules/<int:module_id>/toggle", methods=["PATCH"])
def toggle_module_completion(module_id: int):
    data = request.get_json(silent=True) or {}
    explicit_state = None
    if "is_completed" in data:
        explicit_state = bool(data["is_completed"])

    try:
        result = db.toggle_module(module_id, is_completed=explicit_state)
        if result is None:
            return jsonify({"error": "Module not found"}), 404
        return jsonify(result)
    except Exception as exc:
        logger.exception("Failed to toggle module %s: %s", module_id, exc)
        return jsonify({"error": "Failed to update module"}), 500


@app.route("/api/roadmaps/<int:roadmap_id>", methods=["DELETE"])
def remove_roadmap(roadmap_id: int):
    try:
        deleted = db.delete_roadmap(roadmap_id)
        if not deleted:
            return jsonify({"error": "Roadmap not found"}), 404
        return jsonify({"deleted": True, "id": roadmap_id})
    except Exception as exc:
        logger.exception("Failed to delete roadmap %s: %s", roadmap_id, exc)
        return jsonify({"error": "Failed to delete roadmap"}), 500


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "1") == "1"
    app.run(host="127.0.0.1", port=port, debug=debug)
