"""SQLite persistence for analysis history (stdlib sqlite3, one short-lived connection per call)."""
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

SORT_COLUMNS = {"created_at": "created_at", "headline": "headline COLLATE NOCASE", "label": "prediction", "score": "score"}


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


class Database:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._conn() as c:
            c.execute("""CREATE TABLE IF NOT EXISTS analyses(
                id INTEGER PRIMARY KEY AUTOINCREMENT, headline TEXT NOT NULL, prediction INTEGER NOT NULL,
                label TEXT NOT NULL, score REAL NOT NULL, model_name TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'single', created_at TEXT NOT NULL)""")
            c.execute("CREATE INDEX IF NOT EXISTS idx_created ON analyses(created_at)")

    @contextmanager
    def _conn(self):
        conn = sqlite3.connect(self.path, timeout=10)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def add_many(self, rows: list[dict[str, Any]], source: str) -> list[int]:
        ids: list[int] = []
        with self._conn() as c:
            for r in rows:
                cur = c.execute("INSERT INTO analyses(headline,prediction,label,score,model_name,source,created_at) VALUES(?,?,?,?,?,?,?)",
                                (r["headline"], r["prediction"], r["label"], r["score"], r["model_name"], source, r["created_at"]))
                ids.append(cur.lastrowid)
        return ids

    def get(self, rid: int) -> Optional[dict]:
        with self._conn() as c:
            row = c.execute("SELECT * FROM analyses WHERE id=?", (rid,)).fetchone()
        return dict(row) if row else None

    def list(self, page: int, page_size: int, q: str, label: Optional[int], sort: str, order: str) -> tuple[list[dict], int]:
        where, args = [], []
        if q:
            where.append("headline LIKE ? ESCAPE '\\'")
            args.append("%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%")
        if label in (0, 1):
            where.append("prediction=?")
            args.append(label)
        w = (" WHERE " + " AND ".join(where)) if where else ""
        col = SORT_COLUMNS.get(sort, "created_at")
        direction = "ASC" if order == "asc" else "DESC"
        with self._conn() as c:
            total = c.execute(f"SELECT COUNT(*) FROM analyses{w}", args).fetchone()[0]
            rows = c.execute(f"SELECT * FROM analyses{w} ORDER BY {col} {direction}, id {direction} LIMIT ? OFFSET ?",
                             [*args, page_size, (page - 1) * page_size]).fetchall()
        return [dict(r) for r in rows], total

    def delete(self, rid: int) -> bool:
        with self._conn() as c:
            return c.execute("DELETE FROM analyses WHERE id=?", (rid,)).rowcount > 0

    def clear(self) -> int:
        with self._conn() as c:
            return c.execute("DELETE FROM analyses").rowcount

    def statistics(self, days: int = 14) -> dict[str, Any]:
        with self._conn() as c:
            t = c.execute("SELECT COUNT(*) n, COALESCE(SUM(prediction),0) cb FROM analyses").fetchone()
            since = (datetime.now(timezone.utc) - timedelta(days=days - 1)).strftime("%Y-%m-%d")
            daily = c.execute("SELECT substr(created_at,1,10) d, prediction p, COUNT(*) n FROM analyses WHERE substr(created_at,1,10)>=? GROUP BY d,p", (since,)).fetchall()
            recent = c.execute("SELECT * FROM analyses ORDER BY created_at DESC, id DESC LIMIT 6").fetchall()
        total, cb = t["n"], int(t["cb"])
        by_day = {}
        for i in range(days):
            d = (datetime.now(timezone.utc) - timedelta(days=days - 1 - i)).strftime("%Y-%m-%d")
            by_day[d] = {"date": d, "clickbait": 0, "non_clickbait": 0}
        for r in daily:
            by_day[r["d"]]["clickbait" if r["p"] == 1 else "non_clickbait"] = r["n"]
        return {"total": total, "clickbait": cb, "non_clickbait": total - cb,
                "clickbait_rate": round(cb / total, 4) if total else None,
                "daily": list(by_day.values()), "recent": [dict(r) for r in recent]}
