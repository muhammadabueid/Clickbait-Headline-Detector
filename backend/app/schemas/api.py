from typing import Any, Optional
from pydantic import BaseModel, Field


class TermWeight(BaseModel):
    term: str
    weight: float


class PredictRequest(BaseModel):
    headline: str = Field(..., description="Raw headline text (max length set by MAX_HEADLINE_CHARS).")
    save: bool = Field(True, description="Store this analysis in history.")


class PredictionResult(BaseModel):
    id: Optional[int] = None
    headline: str
    prediction: int = Field(..., description="1 = Clickbait, 0 = Non-Clickbait")
    label: str
    score: float = Field(..., description="Raw Linear SVM decision value (signed margin).")
    confidence: float = Field(..., description="Sigmoid-transformed absolute SVM margin (percent); not calibrated.")
    top_terms: list[TermWeight] = []
    model_name: str
    created_at: str


class BatchRequest(BaseModel):
    headlines: list[Optional[str]] = Field(..., min_length=1)
    save: bool = True


class SkippedRow(BaseModel):
    row: int = Field(..., description="1-based data row number (header excluded)")
    reason: str
    value: Optional[str] = None


class BatchRow(BaseModel):
    row: int
    headline: str
    prediction: int
    label: str
    score: float


class BatchResponse(BaseModel):
    model_name: str
    created_at: str
    column: Optional[str] = None
    total_rows: int
    analyzed: int
    skipped_count: int
    clickbait_count: int
    non_clickbait_count: int
    saved_to_history: bool
    skipped: list[SkippedRow]
    results: list[BatchRow]


class InspectResponse(BaseModel):
    filename: str
    columns: list[str]
    detected_column: Optional[str]
    row_count: int
    preview: list[dict[str, str]]


class HistoryItem(BaseModel):
    id: int
    headline: str
    prediction: int
    label: str
    score: float
    model_name: str
    source: str
    created_at: str


class HistoryPage(BaseModel):
    items: list[HistoryItem]
    total: int
    page: int
    page_size: int
    pages: int


class ErrorBody(BaseModel):
    detail: Any
