"""Shared logic for batch analysis (JSON lists and CSV uploads) with an explicit report of skipped rows."""
import csv
import io
from datetime import datetime, timezone
from typing import Any, Optional

from .model_service import ModelService, clean_headline

HEADLINE_COLUMN_HINTS = ("headline", "headlines", "title", "text", "news", "content")


class CsvError(ValueError):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def parse_csv(raw: bytes) -> tuple[list[str], list[list[str]]]:
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise CsvError("File is not valid UTF-8. Re-save the CSV as UTF-8 and try again.") from exc
    if not text.strip():
        raise CsvError("The CSV file is empty.")
    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    try:
        rows = list(csv.reader(io.StringIO(text, newline=""), dialect))
    except csv.Error as exc:
        raise CsvError(f"Could not parse CSV: {exc}") from exc
    rows = [r for r in rows if r and any(c.strip() for c in r)] if rows else []
    if len(rows) < 2:
        raise CsvError("The CSV needs a header row and at least one data row.")
    header = [h.strip() for h in rows[0]]
    if not any(header):
        raise CsvError("The CSV header row is empty.")
    return header, rows[1:]


def detect_column(header: list[str]) -> Optional[str]:
    lowered = {h.lower(): h for h in header if h}
    for hint in HEADLINE_COLUMN_HINTS:
        if hint in lowered:
            return lowered[hint]
    return header[0] if len([h for h in header if h]) == 1 else None


def analyze_values(service: ModelService, values: list[Any], max_chars: int, column: Optional[str] = None) -> dict[str, Any]:
    """Runs the real model on every valid value. Rows that cannot be analyzed are reported, never dropped silently."""
    skipped: list[dict[str, Any]] = []
    valid: list[tuple[int, str]] = []
    for i, v in enumerate(values, start=1):
        if v is None or not isinstance(v, str) or not v.strip():
            skipped.append({"row": i, "reason": "Missing or empty headline", "value": None})
        elif not clean_headline(v):
            skipped.append({"row": i, "reason": "Empty after cleaning (URL-only text)", "value": v[:120]})
        elif len(v) > max_chars:
            skipped.append({"row": i, "reason": f"Longer than {max_chars} characters", "value": v[:120]})
        else:
            valid.append((i, v.strip()))
    preds = service.predict_many([v for _, v in valid], with_terms=False) if valid else []
    results = [{"row": r, "headline": h, "prediction": p["prediction"], "label": p["label"], "score": p["score"]}
               for (r, h), p in zip(valid, preds)]
    cb = sum(r["prediction"] for r in results)
    return {"model_name": service.model_name, "created_at": utc_now(), "column": column, "total_rows": len(values),
            "analyzed": len(results), "skipped_count": len(skipped), "clickbait_count": cb,
            "non_clickbait_count": len(results) - cb, "saved_to_history": False, "skipped": skipped, "results": results}
