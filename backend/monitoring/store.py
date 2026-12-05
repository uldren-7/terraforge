"""Per-application observation history and field decisions."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import UTC, datetime


@contextmanager
def database(directory):
    db = sqlite3.connect(directory / "monitor.sqlite", timeout=15)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize(directory):
    with database(directory) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS runs (day TEXT PRIMARY KEY, report TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS decisions (
                sequence INTEGER PRIMARY KEY, request_id TEXT UNIQUE NOT NULL,
                day TEXT NOT NULL, sector TEXT NOT NULL, disposition TEXT NOT NULL,
                note TEXT NOT NULL, recorded_at TEXT NOT NULL);
        """)


def run_key(day, earlier=None):
    return f"{day}~{earlier}" if earlier else str(day)


def save_run(directory, report):
    with database(directory) as db:
        db.execute(
            "INSERT OR IGNORE INTO runs VALUES (?,?)",
            (
                run_key(report["as_of"], report.get("earlier")),
                json.dumps(report, allow_nan=False),
            ),
        )


def state(directory, day=None):
    with database(directory) as db:
        days = [r[0] for r in db.execute("SELECT day FROM runs ORDER BY day DESC")]
        selected = str(day) if day else days[0]
        row = db.execute("SELECT report FROM runs WHERE day=?", (selected,)).fetchone()
        if row is None:
            raise ValueError("This observation run was not found.")
        notes = db.execute(
            "SELECT day,sector,disposition,note,recorded_at FROM decisions "
            "WHERE substr(day,1,10)<=? ORDER BY substr(day,1,10) DESC, sequence DESC",
            (selected[:10],),
        ).fetchall()
    return {
        "days": days,
        "report": json.loads(row[0]),
        "decisions": [dict(note) for note in notes],
    }


def has_run(directory, day):
    with database(directory) as db:
        return (
            db.execute("SELECT 1 FROM runs WHERE day=?", (str(day),)).fetchone()
            is not None
        )


def record(directory, action):
    with database(directory) as db:
        if not db.execute(
            "SELECT 1 FROM runs WHERE day=?", (run_key(action.day, action.earlier),)
        ).fetchone():
            raise ValueError("This observation run was not found.")
        db.execute(
            "INSERT OR IGNORE INTO decisions "
            "(request_id,day,sector,disposition,note,recorded_at) VALUES (?,?,?,?,?,?)",
            (
                str(action.request_id),
                run_key(action.day, action.earlier),
                action.sector,
                action.disposition,
                action.note,
                datetime.now(UTC).isoformat(timespec="seconds"),
            ),
        )
