import logging
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from dotenv import load_dotenv

try:
    import mysql.connector
except ImportError:  # pragma: no cover
    mysql = None

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:  # pragma: no cover
    psycopg = None
    dict_row = None

BASE_DIR = Path(__file__).resolve().parent
SQLITE_PATH = BASE_DIR / "skillroute.db"

load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger(__name__)

_ACTIVE_ENGINE: str | None = None

MYSQL_TABLE_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS roadmaps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      title VARCHAR(200) NOT NULL,
      target_role VARCHAR(150) NOT NULL,
      level VARCHAR(50) NOT NULL,
      weekly_hours INT NOT NULL DEFAULT 10,
      total_weeks INT NOT NULL DEFAULT 4,
      estimated_hours INT NOT NULL DEFAULT 40,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_roadmaps_user_id (user_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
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

POSTGRES_TABLE_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS roadmaps (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(200) NOT NULL,
      target_role VARCHAR(150) NOT NULL,
      level VARCHAR(50) NOT NULL,
      weekly_hours INTEGER NOT NULL DEFAULT 10,
      total_weeks INTEGER NOT NULL DEFAULT 4,
      estimated_hours INTEGER NOT NULL DEFAULT 40,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_roadmaps_user_id ON roadmaps(user_id)",
    """
    CREATE TABLE IF NOT EXISTS phases (
      id SERIAL PRIMARY KEY,
      roadmap_id INTEGER NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
      phase_order INTEGER NOT NULL,
      title VARCHAR(200) NOT NULL,
      duration_weeks INTEGER NOT NULL DEFAULT 1,
      summary TEXT
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS modules (
      id SERIAL PRIMARY KEY,
      phase_id INTEGER NOT NULL REFERENCES phases(id) ON DELETE CASCADE,
      module_order INTEGER NOT NULL,
      title VARCHAR(200) NOT NULL,
      resource_type VARCHAR(50) DEFAULT 'guide',
      duration_hours NUMERIC(5,1) DEFAULT 2.0,
      is_completed SMALLINT NOT NULL DEFAULT 0
    )
    """,
]

SQLITE_TABLE_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS roadmaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NULL,
      title TEXT NOT NULL,
      target_role TEXT NOT NULL,
      level TEXT NOT NULL,
      weekly_hours INTEGER NOT NULL DEFAULT 10,
      total_weeks INTEGER NOT NULL DEFAULT 4,
      estimated_hours INTEGER NOT NULL DEFAULT 40,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_roadmaps_user_id ON roadmaps(user_id)",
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


def _database_url() -> str:
    url = (os.getenv("DATABASE_URL") or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    return url


def _postgres_args() -> tuple[str, dict[str, Any]]:
    if psycopg is None:
        raise RuntimeError("psycopg is not installed")
    url = _database_url()
    if not url:
        raise RuntimeError("DATABASE_URL is not set")
    parsed = urlparse(url)
    sslmode = "require" if "sslmode=" not in url and parsed.hostname not in ("localhost", "127.0.0.1") else None
    kwargs: dict[str, Any] = {"row_factory": dict_row}
    if sslmode:
        kwargs["sslmode"] = sslmode
    return url, kwargs


def _connect_postgres():
    url, kwargs = _postgres_args()
    return psycopg.connect(url, **kwargs)


_PG_POOL = None


def _pg_pool():
    global _PG_POOL
    if _PG_POOL is None:
        from psycopg_pool import ConnectionPool

        url, kwargs = _postgres_args()
        _PG_POOL = ConnectionPool(
            url, kwargs=kwargs, min_size=1, max_size=5, open=True,
            check=ConnectionPool.check_connection,
        )
    return _PG_POOL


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


def _init_postgres() -> str:
    conn = _connect_postgres()
    try:
        with conn.cursor() as cur:
            for stmt in POSTGRES_TABLE_STATEMENTS:
                cur.execute(stmt)
        conn.commit()
    finally:
        conn.close()
    return "postgres"


def _migrate_mysql_user_id(cursor: Any, db_name: str) -> None:
    cursor.execute(
        """
        SELECT COUNT(*) FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'roadmaps' AND COLUMN_NAME = 'user_id'
        """,
        (db_name,),
    )
    has_col = cursor.fetchone()[0] > 0
    if not has_col:
        cursor.execute("ALTER TABLE roadmaps ADD COLUMN user_id INT NULL AFTER id")
        cursor.execute("CREATE INDEX idx_roadmaps_user_id ON roadmaps(user_id)")


def _migrate_sqlite_user_id(conn: sqlite3.Connection) -> None:
    cols = [row["name"] for row in conn.execute("PRAGMA table_info(roadmaps)").fetchall()]
    if "user_id" not in cols:
        conn.execute(
            "ALTER TABLE roadmaps ADD COLUMN user_id INTEGER NULL REFERENCES users(id) ON DELETE CASCADE"
        )
    conn.execute("CREATE INDEX IF NOT EXISTS idx_roadmaps_user_id ON roadmaps(user_id)")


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
        _migrate_mysql_user_id(cursor, safe_db)
        conn.commit()
        cursor.close()
    finally:
        conn.close()
    return "mysql"


def _init_sqlite() -> str:
    conn = _connect_sqlite()
    try:
        for stmt in SQLITE_TABLE_STATEMENTS:
            if stmt.strip().upper().startswith("CREATE INDEX"):
                continue
            conn.execute(stmt)
        _migrate_sqlite_user_id(conn)
        conn.commit()
    finally:
        conn.close()
    return "sqlite"


def init_db(force: bool = False) -> str:
    global _ACTIVE_ENGINE
    if _ACTIVE_ENGINE is not None and not force:
        return _ACTIVE_ENGINE

    preferred = os.getenv("DB_ENGINE", "auto").strip().lower()

    if preferred == "sqlite":
        _ACTIVE_ENGINE = _init_sqlite()
        return _ACTIVE_ENGINE

    if preferred in ("postgres", "postgresql") or _database_url():
        try:
            _ACTIVE_ENGINE = _init_postgres()
            logger.info("Using PostgreSQL database via DATABASE_URL")
            return _ACTIVE_ENGINE
        except Exception as exc:
            if preferred in ("postgres", "postgresql"):
                raise
            logger.warning("PostgreSQL unavailable (%s). Trying MySQL/SQLite.", exc)

    try:
        _ACTIVE_ENGINE = _init_mysql()
        logger.info("Using MySQL database '%s'", _mysql_config()["database"])
    except Exception as exc:
        logger.warning("MySQL unavailable (%s). Falling back to SQLite.", exc)
        _ACTIVE_ENGINE = _init_sqlite()

    return _ACTIVE_ENGINE


def get_engine() -> str:
    if _ACTIVE_ENGINE is None:
        return init_db()
    return _ACTIVE_ENGINE


@contextmanager
def get_db():
    engine = get_engine()
    if engine == "postgres":
        with _pg_pool().connection() as conn:
            yield conn, engine
        return
    if engine == "mysql":
        conn = mysql.connector.connect(**_mysql_config(include_database=True))
    else:
        conn = _connect_sqlite()
    try:
        yield conn, engine
    finally:
        conn.close()


def _sql(query: str, engine: str) -> str:
    return query.replace("%s", "?") if engine == "sqlite" else query


def _execute(conn: Any, engine: str, query: str, params: tuple = ()):
    formatted = _sql(query, engine)
    if engine == "postgres":
        cur = conn.cursor()
        cur.execute(formatted, params)
        return cur
    if engine == "mysql":
        cur = conn.cursor(dictionary=True)
        cur.execute(formatted, params)
        return cur
    return conn.execute(formatted, params)


def _insert_returning_id(conn: Any, engine: str, query: str, params: tuple) -> int:
    if engine == "postgres":
        cur = conn.cursor()
        cur.execute(query.rstrip().rstrip(";") + " RETURNING id", params)
        row = cur.fetchone()
        return int(row["id"])
    cur = _execute(conn, engine, query, params)
    row_id = int(cur.lastrowid)
    if engine == "mysql":
        cur.close()
    return row_id


def _to_json_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):
        return value.isoformat()
    return value


def _row_to_dict(row: Any) -> dict[str, Any]:
    return {k: _to_json_value(v) for k, v in dict(row).items()}


def _public_user(row: Any) -> dict[str, Any]:
    data = _row_to_dict(row)
    data.pop("password_hash", None)
    return data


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

    completion_pct = round((completed_modules / total_modules) * 100) if total_modules else 0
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


def _is_unique_violation(exc: Exception) -> bool:
    if isinstance(exc, sqlite3.IntegrityError):
        return "unique" in str(exc).lower()
    if getattr(exc, "sqlstate", None) == "23505":
        return True
    return getattr(exc, "errno", None) == 1062


class EmailAlreadyExistsError(Exception):
    """Raised when registering an email that already exists."""


def create_user(name: str, email: str, password_hash: str) -> dict[str, Any]:
    norm_email = email.strip().lower()
    clean_name = name.strip()[:120]
    with get_db() as (conn, engine):
        try:
            user_id = _insert_returning_id(
                conn,
                engine,
                "INSERT INTO users (name, email, password_hash) VALUES (%s, %s, %s)",
                (clean_name, norm_email[:255], password_hash),
            )
            conn.commit()
            fetch = _execute(
                conn,
                engine,
                "SELECT id, name, email, created_at FROM users WHERE id = %s",
                (user_id,),
            )
            row = fetch.fetchone()
            if engine == "mysql":
                fetch.close()
            if not row:
                raise RuntimeError("Failed to reload created user")
            return _public_user(row)
        except Exception as exc:
            conn.rollback()
            if _is_unique_violation(exc):
                raise EmailAlreadyExistsError("Email is already registered") from exc
            raise


def get_user_by_email(email: str) -> dict[str, Any] | None:
    norm_email = email.strip().lower()
    with get_db() as (conn, engine):
        cur = _execute(
            conn,
            engine,
            "SELECT id, name, email, password_hash, created_at FROM users WHERE email = %s",
            (norm_email,),
        )
        row = cur.fetchone()
        if engine == "mysql":
            cur.close()
        return _row_to_dict(row) if row else None


def get_user_by_id(user_id: int) -> dict[str, Any] | None:
    with get_db() as (conn, engine):
        cur = _execute(
            conn,
            engine,
            "SELECT id, name, email, created_at FROM users WHERE id = %s",
            (int(user_id),),
        )
        row = cur.fetchone()
        if engine == "mysql":
            cur.close()
        return _public_user(row) if row else None


def _fetch_roadmap_with_conn(
    conn: Any, engine: str, roadmap_id: int, user_id: int | None = None
) -> dict[str, Any] | None:
    if user_id is not None:
        cur = _execute(
            conn,
            engine,
            "SELECT * FROM roadmaps WHERE id = %s AND user_id = %s",
            (roadmap_id, int(user_id)),
        )
    else:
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


def create_roadmap(payload: dict[str, Any], user_id: int) -> dict[str, Any]:
    with get_db() as (conn, engine):
        try:
            roadmap_id = _insert_returning_id(
                conn,
                engine,
                """
                INSERT INTO roadmaps
                  (user_id, title, target_role, level, weekly_hours, total_weeks, estimated_hours)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    int(user_id),
                    str(payload["title"])[:200],
                    str(payload["target_role"])[:150],
                    str(payload["level"])[:50],
                    int(payload["weekly_hours"]),
                    int(payload["total_weeks"]),
                    int(payload["estimated_hours"]),
                ),
            )

            for p_idx, phase in enumerate(payload.get("phases", []), start=1):
                phase_id = _insert_returning_id(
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
            created = _fetch_roadmap_with_conn(conn, engine, roadmap_id, user_id=user_id)
            if created is None:
                raise RuntimeError("Failed to reload created roadmap")
            return created
        except Exception:
            conn.rollback()
            raise


def list_roadmaps(user_id: int) -> list[dict[str, Any]]:
    with get_db() as (conn, engine):
        cur = _execute(
            conn,
            engine,
            "SELECT * FROM roadmaps WHERE user_id = %s ORDER BY updated_at DESC, id DESC",
            (int(user_id),),
        )
        rows = cur.fetchall()
        if engine == "mysql":
            cur.close()
        roadmaps = [_row_to_dict(r) for r in rows]
        if not roadmaps:
            return []

        def fetch_in(query: str, ids: list[int]) -> list[Any]:
            if not ids:
                return []
            c = _execute(conn, engine, query.format(", ".join(["%s"] * len(ids))), tuple(ids))
            found = c.fetchall()
            if engine == "mysql":
                c.close()
            return found

        by_route = {r["id"]: r for r in roadmaps}
        for r in roadmaps:
            r["phases"] = []
        by_phase: dict[int, dict[str, Any]] = {}
        for row in fetch_in(
            "SELECT * FROM phases WHERE roadmap_id IN ({}) ORDER BY phase_order, id",
            list(by_route),
        ):
            phase = {**_row_to_dict(row), "modules": []}
            by_phase[phase["id"]] = phase
            by_route[phase["roadmap_id"]]["phases"].append(phase)
        for row in fetch_in(
            "SELECT * FROM modules WHERE phase_id IN ({}) ORDER BY module_order, id",
            list(by_phase),
        ):
            mod = _format_module(row)
            by_phase[mod["phase_id"]]["modules"].append(mod)
        for r in roadmaps:
            r["stats"] = _compute_stats(r["phases"])
        return roadmaps


def get_roadmap(roadmap_id: int, user_id: int) -> dict[str, Any] | None:
    with get_db() as (conn, engine):
        return _fetch_roadmap_with_conn(conn, engine, roadmap_id, user_id=user_id)


def toggle_module(
    module_id: int, user_id: int, is_completed: bool | None = None
) -> dict[str, Any] | None:
    with get_db() as (conn, engine):
        try:
            cur = _execute(
                conn,
                engine,
                """
                SELECT m.*, p.roadmap_id
                FROM modules m
                INNER JOIN phases p ON p.id = m.phase_id
                INNER JOIN roadmaps r ON r.id = p.roadmap_id
                WHERE m.id = %s AND r.user_id = %s
                """,
                (module_id, int(user_id)),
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
            updated = _format_module({**dict(row), "is_completed": new_val})
            updated.pop("roadmap_id", None)
            return {"module": updated, "roadmap_id": roadmap_id}
        except Exception:
            conn.rollback()
            raise


def delete_roadmap(roadmap_id: int, user_id: int) -> bool:
    with get_db() as (conn, engine):
        try:
            cur = _execute(
                conn,
                engine,
                "DELETE FROM roadmaps WHERE id = %s AND user_id = %s",
                (roadmap_id, int(user_id)),
            )
            deleted = cur.rowcount > 0
            if engine == "mysql":
                cur.close()
            conn.commit()
            return deleted
        except Exception:
            conn.rollback()
            raise