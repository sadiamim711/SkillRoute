import logging
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

try:
    import mysql.connector
    from mysql.connector import Error as MySQLError
except ImportError:  # pragma: no cover
    mysql = None
    MySQLError = Exception

BASE_DIR = Path(__file__).resolve().parent
SQLITE_PATH = BASE_DIR / "skillroute.db"

load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger(__name__)

_ACTIVE_ENGINE: str | None = None

MYSQL_TABLE_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS roadmaps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      target_role VARCHAR(150) NOT NULL,
      level VARCHAR(50) NOT NULL,
      weekly_hours INT NOT NULL DEFAULT 10,
      total_weeks INT NOT NULL DEFAULT 4,
      estimated_hours INT NOT NULL DEFAULT 40,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS phases (
      id INT AUTO_INCREMENT PRIMARY KEY,
      roadmap_id INT NOT NULL,
      phase_order INT NOT NULL,
      title VARCHAR(200) NOT NULL,
      duration_weeks INT NOT NULL DEFAULT 1,
      summary TEXT,
      FOREIGN KEY (roadmap_id) REFERENCES roadmaps(id) ON DELETE CASCADE
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS modules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      phase_id INT NOT NULL,
      module_order INT NOT NULL,
      title VARCHAR(200) NOT NULL,
      resource_type VARCHAR(50) DEFAULT 'guide',
      duration_hours DECIMAL(5,1) DEFAULT 2.0,
      is_completed TINYINT(1) NOT NULL DEFAULT 0,
      FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE
    )
    """,
]

SQLITE_TABLE_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS roadmaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      target_role TEXT NOT NULL,
      level TEXT NOT NULL,
      weekly_hours INTEGER NOT NULL DEFAULT 10,
      total_weeks INTEGER NOT NULL DEFAULT 4,
      estimated_hours INTEGER NOT NULL DEFAULT 40,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS phases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roadmap_id INTEGER NOT NULL,
      phase_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      duration_weeks INTEGER NOT NULL DEFAULT 1,
      summary TEXT,
      FOREIGN KEY (roadmap_id) REFERENCES roadmaps(id) ON DELETE CASCADE
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phase_id INTEGER NOT NULL,
      module_order INTEGER NOT NULL,
      title TEXT NOT NULL,
      resource_type TEXT DEFAULT 'guide',
      duration_hours REAL DEFAULT 2.0,
      is_completed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (phase_id) REFERENCES phases(id) ON DELETE CASCADE
    )
    """,
]


def _mysql_config(include_database: bool = True) -> dict[str, Any]:
    db_name = os.getenv("MYSQL_DB") or os.getenv("MYSQL_DATABASE") or "skillroute"
    cfg: dict[str, Any] = {
        "host": os.getenv("MYSQL_HOST", "127.0.0.1"),
        "port": int(os.getenv("MYSQL_PORT", "3306")),
        "user": os.getenv("MYSQL_USER", "root"),
        "password": os.getenv("MYSQL_PASSWORD", ""),
        "connection_timeout": int(os.getenv("MYSQL_CONNECT_TIMEOUT", "3")),
    }
    if include_database:
        cfg["database"] = db_name
    return cfg


def _connect_sqlite() -> sqlite3.Connection:
    conn = sqlite3.connect(str(SQLITE_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _init_mysql() -> str:
    if mysql is None:
        raise RuntimeError("mysql-connector-python is not installed")

    db_name = _mysql_config(include_database=True)["database"]
    safe_db = db_name.replace("`", "")

    conn = mysql.connector.connect(**_mysql_config(include_database=False))
    try:
        cursor = conn.cursor()
        cursor.execute(
            f"CREATE DATABASE IF NOT EXISTS `{safe_db}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cursor.execute(f"USE `{safe_db}`")
        for stmt in MYSQL_TABLE_STATEMENTS:
            cursor.execute(stmt)
        conn.commit()
        cursor.close()
    finally:
        conn.close()
    return "mysql"


def _init_sqlite() -> str:
    conn = _connect_sqlite()
    try:
        for stmt in SQLITE_TABLE_STATEMENTS:
            conn.execute(stmt)
        conn.commit()
    finally:
        conn.close()
    return "sqlite"


def init_db(force: bool = False) -> str:
    """Initialize database tables using MySQL if available, else SQLite fallback."""
    global _ACTIVE_ENGINE
    if _ACTIVE_ENGINE is not None and not force:
        return _ACTIVE_ENGINE

    preferred = os.getenv("DB_ENGINE", "auto").strip().lower()

    if preferred == "sqlite":
        _ACTIVE_ENGINE = _init_sqlite()
        logger.info("Using SQLite database at %s (DB_ENGINE=sqlite)", SQLITE_PATH)
        return _ACTIVE_ENGINE

    try:
        _ACTIVE_ENGINE = _init_mysql()
        logger.info("Using MySQL database '%s'", _mysql_config()["database"])
    except Exception as exc:
        logger.warning(
            "MySQL unavailable (%s). Falling back to SQLite at %s",
            exc,
            SQLITE_PATH,
        )
        _ACTIVE_ENGINE = _init_sqlite()

    return _ACTIVE_ENGINE


def get_engine() -> str:
    if _ACTIVE_ENGINE is None:
        return init_db()
    return _ACTIVE_ENGINE


@contextmanager
def get_db():
    """Yield (connection, engine) with automatic cleanup."""
    engine = get_engine()
    if engine == "mysql":
        conn = mysql.connector.connect(**_mysql_config(include_database=True))
    else:
        conn = _connect_sqlite()

    try:
        yield conn, engine
    finally:
        conn.close()


def _sql(query: str, engine: str) -> str:
    """Convert %s placeholders to ? when running on SQLite."""
    return query.replace("%s", "?") if engine == "sqlite" else query


def _execute(conn: Any, engine: str, query: str, params: tuple = ()):
    formatted = _sql(query, engine)
    if engine == "mysql":
        cur = conn.cursor(dictionary=True)
        cur.execute(formatted, params)
        return cur
    return conn.execute(formatted, params)


def _to_json_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):
        return value.isoformat()
    return value


def _row_to_dict(row: Any) -> dict[str, Any]:
    return {k: _to_json_value(v) for k, v in dict(row).items()}


def _format_module(row: Any) -> dict[str, Any]:
    data = _row_to_dict(row)
    data["duration_hours"] = float(data.get("duration_hours") or 0.0)
    data["is_completed"] = bool(data.get("is_completed"))
    return data


def _compute_stats(phases: list[dict[str, Any]]) -> dict[str, Any]:
    total_modules = 0
    completed_modules = 0
    completed_hours = 0.0
    total_hours = 0.0
    completed_phases = 0

    for phase in phases:
        mods = phase.get("modules", [])
        if mods and all(m["is_completed"] for m in mods):
            completed_phases += 1
        for mod in mods:
            total_modules += 1
            hrs = float(mod.get("duration_hours") or 0.0)
            total_hours += hrs
            if mod["is_completed"]:
                completed_modules += 1
                completed_hours += hrs

    completion_pct = (
        round((completed_modules / total_modules) * 100) if total_modules else 0
    )

    return {
        "total_phases": len(phases),
        "completed_phases": completed_phases,
        "total_modules": total_modules,
        "completed_modules": completed_modules,
        "remaining_modules": total_modules - completed_modules,
        "completed_hours": round(completed_hours, 1),
        "total_module_hours": round(total_hours, 1),
        "completion_pct": completion_pct,
    }


def _fetch_roadmap_with_conn(
    conn: Any, engine: str, roadmap_id: int
) -> dict[str, Any] | None:
    cur = _execute(conn, engine, "SELECT * FROM roadmaps WHERE id = %s", (roadmap_id,))
    row = cur.fetchone()
    if engine == "mysql":
        cur.close()
    if not row:
        return None

    roadmap = _row_to_dict(row)

    phase_cur = _execute(
        conn,
        engine,
        "SELECT * FROM phases WHERE roadmap_id = %s ORDER BY phase_order ASC, id ASC",
        (roadmap_id,),
    )
    phase_rows = phase_cur.fetchall()
    if engine == "mysql":
        phase_cur.close()

    phases: list[dict[str, Any]] = []
    phase_map: dict[int, dict[str, Any]] = {}
    for p_row in phase_rows:
        p = _row_to_dict(p_row)
        p["modules"] = []
        phases.append(p)
        phase_map[int(p["id"])] = p

    if phase_map:
        placeholders = ", ".join(["%s"] * len(phase_map))
        mod_cur = _execute(
            conn,
            engine,
            f"SELECT * FROM modules WHERE phase_id IN ({placeholders}) "
            "ORDER BY phase_id ASC, module_order ASC, id ASC",
            tuple(phase_map.keys()),
        )
        mod_rows = mod_cur.fetchall()
        if engine == "mysql":
            mod_cur.close()

        for m_row in mod_rows:
            mod = _format_module(m_row)
            parent = phase_map.get(int(mod["phase_id"]))
            if parent is not None:
                parent["modules"].append(mod)

    roadmap["phases"] = phases
    roadmap["stats"] = _compute_stats(phases)
    return roadmap


def create_roadmap(payload: dict[str, Any]) -> dict[str, Any]:
    """Insert a roadmap with its phases and modules in a single transaction."""
    with get_db() as (conn, engine):
        try:
            cur = _execute(
                conn,
                engine,
                """
                INSERT INTO roadmaps
                  (title, target_role, level, weekly_hours, total_weeks, estimated_hours)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    str(payload["title"])[:200],
                    str(payload["target_role"])[:150],
                    str(payload["level"])[:50],
                    int(payload["weekly_hours"]),
                    int(payload["total_weeks"]),
                    int(payload["estimated_hours"]),
                ),
            )
            roadmap_id = int(cur.lastrowid)
            if engine == "mysql":
                cur.close()

            for p_idx, phase in enumerate(payload.get("phases", []), start=1):
                p_cur = _execute(
                    conn,
                    engine,
                    """
                    INSERT INTO phases
                      (roadmap_id, phase_order, title, duration_weeks, summary)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (
                        roadmap_id,
                        int(phase.get("phase_order", p_idx)),
                        str(phase["title"])[:200],
                        max(1, int(phase.get("duration_weeks", 1))),
                        str(phase.get("summary") or ""),
                    ),
                )
                phase_id = int(p_cur.lastrowid)
                if engine == "mysql":
                    p_cur.close()

                for m_idx, mod in enumerate(phase.get("modules", []), start=1):
                    m_cur = _execute(
                        conn,
                        engine,
                        """
                        INSERT INTO modules
                          (phase_id, module_order, title, resource_type, duration_hours, is_completed)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        """,
                        (
                            phase_id,
                            int(mod.get("module_order", m_idx)),
                            str(mod["title"])[:200],
                            str(mod.get("resource_type") or "guide")[:50],
                            round(max(0.5, float(mod.get("duration_hours", 2.0))), 1),
                            1 if mod.get("is_completed") else 0,
                        ),
                    )
                    if engine == "mysql":
                        m_cur.close()

            conn.commit()
            created = _fetch_roadmap_with_conn(conn, engine, roadmap_id)
            if created is None:
                raise RuntimeError("Failed to reload created roadmap")
            return created
        except Exception:
            conn.rollback()
            raise


def list_roadmaps() -> list[dict[str, Any]]:
    """Return all saved roadmaps ordered newest first with progress summaries."""
    with get_db() as (conn, engine):
        cur = _execute(
            conn,
            engine,
            "SELECT * FROM roadmaps ORDER BY updated_at DESC, id DESC",
        )
        rows = cur.fetchall()
        if engine == "mysql":
            cur.close()

        roadmaps: list[dict[str, Any]] = []
        for row in rows:
            item = _fetch_roadmap_with_conn(conn, engine, int(row["id"]))
            if item is not None:
                roadmaps.append(item)
        return roadmaps


def get_roadmap(roadmap_id: int) -> dict[str, Any] | None:
    """Return a single roadmap with nested phases and modules."""
    with get_db() as (conn, engine):
        return _fetch_roadmap_with_conn(conn, engine, roadmap_id)


def toggle_module(
    module_id: int, is_completed: bool | None = None
) -> dict[str, Any] | None:
    """Toggle (or explicitly set) a module's completion state."""
    with get_db() as (conn, engine):
        try:
            cur = _execute(
                conn,
                engine,
                """
                SELECT m.*, p.roadmap_id
                FROM modules m
                INNER JOIN phases p ON p.id = m.phase_id
                WHERE m.id = %s
                """,
                (module_id,),
            )
            row = cur.fetchone()
            if engine == "mysql":
                cur.close()
            if not row:
                return None

            roadmap_id = int(row["roadmap_id"])
            current_val = bool(row["is_completed"])
            new_val = (not current_val) if is_completed is None else bool(is_completed)

            upd = _execute(
                conn,
                engine,
                "UPDATE modules SET is_completed = %s WHERE id = %s",
                (1 if new_val else 0, module_id),
            )
            if engine == "mysql":
                upd.close()

            touch = _execute(
                conn,
                engine,
                "UPDATE roadmaps SET updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (roadmap_id,),
            )
            if engine == "mysql":
                touch.close()

            conn.commit()

            m_cur = _execute(conn, engine, "SELECT * FROM modules WHERE id = %s", (module_id,))
            updated_mod = _format_module(m_cur.fetchone())
            if engine == "mysql":
                m_cur.close()

            roadmap = _fetch_roadmap_with_conn(conn, engine, roadmap_id)
            return {
                "module": updated_mod,
                "roadmap_id": roadmap_id,
                "stats": roadmap["stats"] if roadmap else None,
            }
        except Exception:
            conn.rollback()
            raise


def delete_roadmap(roadmap_id: int) -> bool:
    """Delete a roadmap and cascade-delete its phases and modules."""
    with get_db() as (conn, engine):
        try:
            cur = _execute(
                conn,
                engine,
                "DELETE FROM roadmaps WHERE id = %s",
                (roadmap_id,),
            )
            deleted = cur.rowcount > 0
            if engine == "mysql":
                cur.close()
            conn.commit()
            return deleted
        except Exception:
            conn.rollback()
            raise
