"""
database.py — SQLite persistence layer for threat logs and statistics.
"""
from __future__ import annotations
import aiosqlite
from datetime import datetime

DB_PATH = "shield.db"


async def init_db() -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS threat_logs (
                id               INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id       TEXT    NOT NULL,
                timestamp        TEXT    NOT NULL,
                prompt_preview   TEXT,
                threat_type      TEXT    NOT NULL,
                risk_score       INTEGER NOT NULL,
                trajectory_score INTEGER DEFAULT 0,
                manipulation_stage TEXT  DEFAULT 'BASELINE',
                composite_score  INTEGER DEFAULT 0,
                verdict          TEXT    NOT NULL
            )
        """)
        # Graceful migration: add new columns if upgrading from old schema
        for col, definition in [
            ("trajectory_score",    "INTEGER DEFAULT 0"),
            ("manipulation_stage",  "TEXT DEFAULT 'BASELINE'"),
            ("composite_score",     "INTEGER DEFAULT 0"),
        ]:
            try:
                await db.execute(f"ALTER TABLE threat_logs ADD COLUMN {col} {definition}")
            except Exception:
                pass  # column already exists
        await db.commit()


async def log_analysis(
    *,
    session_id: str,
    prompt: str,
    threat_type: str,
    risk_score: int,
    trajectory_score: int = 0,
    manipulation_stage: str = "BASELINE",
    composite_score: int = 0,
    verdict: str,
) -> None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT INTO threat_logs
               (session_id, timestamp, prompt_preview, threat_type, risk_score,
                trajectory_score, manipulation_stage, composite_score, verdict)
               VALUES (?,?,?,?,?,?,?,?,?)""",
            (
                session_id,
                datetime.utcnow().isoformat(timespec="seconds"),
                prompt[:280],
                threat_type,
                risk_score,
                trajectory_score,
                manipulation_stage,
                composite_score,
                verdict,
            ),
        )
        await db.commit()


async def get_recent_logs(limit: int = 30) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT * FROM threat_logs ORDER BY id DESC LIMIT ?", (limit,)
        ) as cur:
            rows = await cur.fetchall()
            return [dict(r) for r in rows]


async def get_stats() -> dict:
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT COUNT(*) FROM threat_logs") as cur:
            total = (await cur.fetchone())[0]
        async with db.execute("SELECT COUNT(*) FROM threat_logs WHERE verdict='BLOCKED'") as cur:
            blocked = (await cur.fetchone())[0]
        async with db.execute("SELECT AVG(risk_score) FROM threat_logs") as cur:
            avg_prompt = (await cur.fetchone())[0] or 0.0
        async with db.execute("SELECT AVG(trajectory_score) FROM threat_logs") as cur:
            avg_traj = (await cur.fetchone())[0] or 0.0
        async with db.execute(
            "SELECT threat_type, COUNT(*) FROM threat_logs GROUP BY threat_type ORDER BY COUNT(*) DESC"
        ) as cur:
            rows = await cur.fetchall()
            distribution = [{"type": r[0], "count": r[1]} for r in rows]

    return {
        "total_analyzed":       total,
        "total_blocked":        blocked,
        "block_rate":           round(blocked / total * 100, 1) if total else 0.0,
        "avg_risk_score":       round(avg_prompt, 1),
        "avg_trajectory_score": round(avg_traj, 1),
        "distribution":         distribution,
    }