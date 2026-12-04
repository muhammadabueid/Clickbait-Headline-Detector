"""Database persistence: Neon PostgreSQL in production, SQLite locally."""

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

SORT_COLUMNS = {
    "created_at": "created_at",
    "headline": "headline",
    "label": "prediction",
    "score": "score",
}


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def _normalize(row: dict) -> dict:
    result = dict(row)
    value = result.get("created_at")
    if isinstance(value, datetime):
        result["created_at"] = value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    return result


class Database:
    def __init__(self, path: Path, database_url: Optional[str] = None):
        self.path = Path(path)
        self.database_url = database_url

        if self.database_url:
            import psycopg
            from psycopg.rows import dict_row

            with self._pg_conn() as conn:
                conn.execute("""
                    CREATE TABLE IF NOT EXISTS analyses (
                        id BIGSERIAL PRIMARY KEY,
                        headline TEXT NOT NULL,
                        prediction INTEGER NOT NULL,
                        label TEXT NOT NULL,
                        score DOUBLE PRECISION NOT NULL,
                        model_name TEXT NOT NULL,
                        source TEXT NOT NULL DEFAULT 'single',
                        created_at TIMESTAMPTZ NOT NULL
                    )
                """)
                conn.execute("""
                    CREATE INDEX IF NOT EXISTS idx_created
                    ON analyses(created_at)
                """)
        else:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with self._sqlite_conn() as conn:
                conn.execute("""
                    CREATE TABLE IF NOT EXISTS analyses(
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        headline TEXT NOT NULL,
                        prediction INTEGER NOT NULL,
                        label TEXT NOT NULL,
                        score REAL NOT NULL,
                        model_name TEXT NOT NULL,
                        source TEXT NOT NULL DEFAULT 'single',
                        created_at TEXT NOT NULL
                    )
                """)
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_created ON analyses(created_at)"
                )

    @contextmanager
    def _pg_conn(self):
        import psycopg
        from psycopg.rows import dict_row

        conn = psycopg.connect(self.database_url, row_factory=dict_row)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    @contextmanager
    def _sqlite_conn(self):
        conn = sqlite3.connect(self.path, timeout=10)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def add_many(self, rows: list[dict[str, Any]], source: str) -> list[int]:
        ids = []

        if self.database_url:
            with self._pg_conn() as conn:
                for row in rows:
                    result = conn.execute("""
                        INSERT INTO analyses
                        (headline, prediction, label, score, model_name, source, created_at)
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                        RETURNING id
                    """, (
                        row["headline"], row["prediction"], row["label"],
                        row["score"], row["model_name"], source, row["created_at"]
                    ))
                    ids.append(result.fetchone()["id"])
        else:
            with self._sqlite_conn() as conn:
                for row in rows:
                    result = conn.execute("""
                        INSERT INTO analyses
                        (headline, prediction, label, score, model_name, source, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, (
                        row["headline"], row["prediction"], row["label"],
                        row["score"], row["model_name"], source, row["created_at"]
                    ))
                    ids.append(result.lastrowid)

        return ids

    def get(self, rid: int) -> Optional[dict]:
        if self.database_url:
            with self._pg_conn() as conn:
                row = conn.execute(
                    "SELECT * FROM analyses WHERE id = %s", (rid,)
                ).fetchone()
            return _normalize(row) if row else None

        with self._sqlite_conn() as conn:
            row = conn.execute(
                "SELECT * FROM analyses WHERE id = ?", (rid,)
            ).fetchone()
        return dict(row) if row else None

    def list(
        self,
        page: int,
        page_size: int,
        q: str,
        label: Optional[int],
        sort: str,
        order: str,
    ) -> tuple[list[dict], int]:

        where = []
        args = []

        if q:
            escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            if self.database_url:
                where.append("headline ILIKE %s ESCAPE '\\'")
            else:
                where.append("headline LIKE ? ESCAPE '\\'")
            args.append("%" + escaped + "%")

        if label in (0, 1):
            where.append("prediction = %s" if self.database_url else "prediction = ?")
            args.append(label)

        condition = (" WHERE " + " AND ".join(where)) if where else ""
        column = SORT_COLUMNS.get(sort, "created_at")
        direction = "ASC" if order == "asc" else "DESC"

        if self.database_url:
            with self._pg_conn() as conn:
                total = conn.execute(
                    f"SELECT COUNT(*) AS n FROM analyses{condition}", args
                ).fetchone()["n"]

                rows = conn.execute(
                    f"""SELECT * FROM analyses{condition}
                    ORDER BY {column} {direction}, id {direction}
                    LIMIT %s OFFSET %s""",
                    [*args, page_size, (page - 1) * page_size],
                ).fetchall()

            return [_normalize(row) for row in rows], total

        with self._sqlite_conn() as conn:
            total = conn.execute(
                f"SELECT COUNT(*) FROM analyses{condition}", args
            ).fetchone()[0]

            rows = conn.execute(
                f"""SELECT * FROM analyses{condition}
                ORDER BY {column} {direction}, id {direction}
                LIMIT ? OFFSET ?""",
                [*args, page_size, (page - 1) * page_size],
            ).fetchall()

        return [dict(row) for row in rows], total

    def delete(self, rid: int) -> bool:
        if self.database_url:
            with self._pg_conn() as conn:
                result = conn.execute(
                    "DELETE FROM analyses WHERE id = %s", (rid,)
                )
                return result.rowcount > 0

        with self._sqlite_conn() as conn:
            return conn.execute(
                "DELETE FROM analyses WHERE id = ?", (rid,)
            ).rowcount > 0

    def clear(self) -> int:
        if self.database_url:
            with self._pg_conn() as conn:
                return conn.execute("DELETE FROM analyses").rowcount

        with self._sqlite_conn() as conn:
            return conn.execute("DELETE FROM analyses").rowcount

    def statistics(self, days: int = 14) -> dict[str, Any]:
        since = (
            datetime.now(timezone.utc) - timedelta(days=days - 1)
        ).date()

        by_day = {}
        for i in range(days):
            date = (since + timedelta(days=i)).isoformat()
            by_day[date] = {
                "date": date,
                "clickbait": 0,
                "non_clickbait": 0,
            }

        if self.database_url:
            with self._pg_conn() as conn:
                totals = conn.execute("""
                    SELECT COUNT(*) AS n,
                    COALESCE(SUM(prediction), 0) AS cb
                    FROM analyses
                """).fetchone()

                daily = conn.execute("""
                    SELECT created_at::date AS d, prediction AS p, COUNT(*) AS n
                    FROM analyses
                    WHERE created_at::date >= %s
                    GROUP BY created_at::date, prediction
                """, (since,)).fetchall()

                recent = conn.execute("""
                    SELECT * FROM analyses
                    ORDER BY created_at DESC, id DESC
                    LIMIT 6
                """).fetchall()

            total, cb = totals["n"], int(totals["cb"])

            for row in daily:
                date = row["d"].isoformat()
                if date in by_day:
                    by_day[date][
                        "clickbait" if row["p"] == 1 else "non_clickbait"
                    ] = row["n"]

            recent_rows = [_normalize(row) for row in recent]

        else:
            with self._sqlite_conn() as conn:
                totals = conn.execute("""
                    SELECT COUNT(*) AS n,
                    COALESCE(SUM(prediction), 0) AS cb
                    FROM analyses
                """).fetchone()

                daily = conn.execute("""
                    SELECT substr(created_at, 1, 10) AS d,
                    prediction AS p, COUNT(*) AS n
                    FROM analyses
                    WHERE substr(created_at, 1, 10) >= ?
                    GROUP BY d, p
                """, (since.isoformat(),)).fetchall()

                recent = conn.execute("""
                    SELECT * FROM analyses
                    ORDER BY created_at DESC, id DESC
                    LIMIT 6
                """).fetchall()

            total, cb = totals["n"], int(totals["cb"])

            for row in daily:
                if row["d"] in by_day:
                    by_day[row["d"]][
                        "clickbait" if row["p"] == 1 else "non_clickbait"
                    ] = row["n"]

            recent_rows = [dict(row) for row in recent]

        return {
            "total": total,
            "clickbait": cb,
            "non_clickbait": total - cb,
            "clickbait_rate": round(cb / total, 4) if total else None,
            "daily": list(by_day.values()),
            "recent": recent_rows,
        }