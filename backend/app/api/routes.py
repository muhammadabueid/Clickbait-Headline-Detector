import json
import math
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, Response, UploadFile

from ..schemas.api import (BatchRequest, BatchResponse, HistoryItem, HistoryPage, InspectResponse,
                           PredictionResult, PredictRequest)
from ..services.analysis import CsvError, analyze_values, detect_column, parse_csv, utc_now
from ..services.model_service import InvalidHeadline, ModelUnavailable

router = APIRouter(prefix="/api")
CSV_TYPES = {"text/csv", "application/csv", "application/vnd.ms-excel", "text/plain", "application/octet-stream", ""}


def _svc(request: Request):
    svc = request.app.state.model_service
    if not svc.loaded:
        raise HTTPException(503, detail={"code": "model_unavailable", "message": "The prediction model is not available. Check /api/health."})
    return svc


def _read_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


@router.get("/health", tags=["System"])
def health(request: Request):
    svc = request.app.state.model_service
    return {"status": "ok" if svc.loaded else "degraded", "model_loaded": svc.loaded, "model_name": svc.model_name,
            "installed_sklearn_version": svc.describe()["installed_sklearn_version"], "model_error": svc.error}


@router.post("/predict", response_model=PredictionResult, tags=["Prediction"])
def predict(body: PredictRequest, request: Request):
    s = request.app.state.settings
    svc = _svc(request)
    if not body.headline.strip():
        raise HTTPException(422, detail={"code": "empty_headline", "message": "Headline must not be empty."})
    if len(body.headline) > s.max_headline_chars:
        raise HTTPException(422, detail={"code": "headline_too_long", "message": f"Headline must be at most {s.max_headline_chars} characters."})
    try:
        res = svc.predict_many([body.headline])[0]
    except InvalidHeadline:
        raise HTTPException(422, detail={"code": "empty_after_cleaning", "message": "Headline is empty after removing URLs. Enter headline text."})
    except ModelUnavailable:
        raise HTTPException(503, detail={"code": "model_unavailable", "message": "Model unavailable."})
    except Exception:  # noqa: BLE001
        request.app.state.logger.exception("prediction failed")
        raise HTTPException(500, detail={"code": "prediction_failed", "message": "Unexpected error while predicting."})
    out = {**res, "headline": body.headline.strip(), "model_name": svc.model_name, "created_at": utc_now(), "id": None}
    if body.save:
        out["id"] = request.app.state.db.add_many([out], "single")[0]
    return out


def _save_batch(request: Request, data: dict, save: bool):
    if save and data["results"]:
        rows = [{**r, "model_name": data["model_name"], "created_at": data["created_at"]} for r in data["results"]]
        request.app.state.db.add_many(rows, "batch")
        data["saved_to_history"] = True
    return data


@router.post("/predict/batch", response_model=BatchResponse, tags=["Prediction"])
def predict_batch(body: BatchRequest, request: Request):
    s = request.app.state.settings
    svc = _svc(request)
    if len(body.headlines) > s.max_batch_rows:
        raise HTTPException(413, detail={"code": "batch_too_large", "message": f"At most {s.max_batch_rows} headlines per request."})
    return _save_batch(request, analyze_values(svc, body.headlines, s.max_headline_chars), body.save)


async def _read_csv_upload(request: Request, file: UploadFile) -> bytes:
    s = request.app.state.settings
    if not (file.filename or "").lower().endswith(".csv") or (file.content_type or "") not in CSV_TYPES:
        raise HTTPException(415, detail={"code": "not_csv", "message": "Only .csv files are accepted."})
    limit = s.max_upload_mb * 1024 * 1024
    raw = await file.read(limit + 1)
    if len(raw) > limit:
        raise HTTPException(413, detail={"code": "file_too_large", "message": f"File exceeds the {s.max_upload_mb} MB limit."})
    return raw


@router.post("/batch/inspect", response_model=InspectResponse, tags=["Prediction"])
async def inspect_csv(request: Request, file: UploadFile = File(...)):
    raw = await _read_csv_upload(request, file)
    try:
        header, rows = parse_csv(raw)
    except CsvError as exc:
        raise HTTPException(400, detail={"code": "invalid_csv", "message": str(exc)})
    cols = [h or f"column_{i + 1}" for i, h in enumerate(header)]
    preview = [{c: (r[i] if i < len(r) else "") for i, c in enumerate(cols)} for r in rows[:5]]
    return {"filename": file.filename, "columns": cols, "detected_column": detect_column(cols), "row_count": len(rows), "preview": preview}


@router.post("/predict/batch/upload", response_model=BatchResponse, tags=["Prediction"])
async def predict_csv(request: Request, file: UploadFile = File(...), column: Optional[str] = Form(None), save: bool = Form(True)):
    s = request.app.state.settings
    svc = _svc(request)
    raw = await _read_csv_upload(request, file)
    try:
        header, rows = parse_csv(raw)
    except CsvError as exc:
        raise HTTPException(400, detail={"code": "invalid_csv", "message": str(exc)})
    cols = [h or f"column_{i + 1}" for i, h in enumerate(header)]
    column = column or detect_column(cols)
    if column is None or column not in cols:
        raise HTTPException(400, detail={"code": "column_required", "message": "Could not determine the headline column. Select one.", "columns": cols})
    if len(rows) > s.max_batch_rows:
        raise HTTPException(413, detail={"code": "batch_too_large", "message": f"At most {s.max_batch_rows} rows per file (found {len(rows)})."})
    idx = cols.index(column)
    values = [r[idx] if idx < len(r) else None for r in rows]
    return _save_batch(request, analyze_values(svc, values, s.max_headline_chars, column), save)


@router.get("/history", response_model=HistoryPage, tags=["History"])
def history(request: Request, page: int = Query(1, ge=1), page_size: int = Query(10, ge=1, le=100), q: str = Query("", max_length=200),
            label: Optional[int] = Query(None, ge=0, le=1), sort: str = Query("created_at", pattern="^(created_at|headline|label|score)$"),
            order: str = Query("desc", pattern="^(asc|desc)$")):
    items, total = request.app.state.db.list(page, page_size, q.strip(), label, sort, order)
    return {"items": items, "total": total, "page": page, "page_size": page_size, "pages": max(1, math.ceil(total / page_size))}


@router.get("/history/{rid}", response_model=HistoryItem, tags=["History"])
def history_item(rid: int, request: Request):
    row = request.app.state.db.get(rid)
    if not row:
        raise HTTPException(404, detail={"code": "not_found", "message": "Analysis record not found."})
    return row


@router.delete("/history/{rid}", status_code=204, tags=["History"])
def delete_item(rid: int, request: Request):
    if not request.app.state.db.delete(rid):
        raise HTTPException(404, detail={"code": "not_found", "message": "Analysis record not found."})
    return Response(status_code=204)


@router.delete("/history", tags=["History"])
def clear_history(request: Request, confirm: bool = Query(False, description="Must be true to clear all history.")):
    if not confirm:
        raise HTTPException(400, detail={"code": "confirmation_required", "message": "Pass confirm=true to clear the entire history."})
    return {"deleted": request.app.state.db.clear()}


@router.get("/statistics", tags=["Dashboard"])
def statistics(request: Request):
    return request.app.state.db.statistics()


@router.get("/model-info", tags=["Model"])
def model_info(request: Request):
    st = request.app.state
    svc = st.model_service
    desc = svc.describe()
    meta = _read_json(st.settings.metadata_path) or {}
    measured = _read_json(st.settings.measured_metrics_path)
    verified = bool(svc.loaded and st.settings.model_expected_sha256 and svc.sha256 == st.settings.model_expected_sha256)
    desc["provenance"] = {
        "verified_original": verified,
        "status": "Matches the SHA-256 recorded by the team as the approved original." if verified else
                  "Unverified: this artifact has not been confirmed as the professor-approved original. "
                  "Set MODEL_EXPECTED_SHA256 once the original file's hash is confirmed.",
    }
    return {"artifact": desc,
            "notebook_reported": meta.get("notebook_reported"),   # numbers printed by the original notebook
            "measured": measured,                                   # separate, newly measured on THIS artifact (or null)
            "dataset": meta.get("dataset"), "methodology": meta.get("methodology"),
            "top_features": svc.top_features()}
