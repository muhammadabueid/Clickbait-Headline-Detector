"""Environment-based configuration (no secrets; all values have safe defaults)."""
import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = BACKEND_DIR.parent


def _env(name: str, default: str) -> str:
    return os.getenv(name, default)


@dataclass(frozen=True)
class Settings:
    model_path: Path = field(default_factory=lambda: Path(_env("MODEL_PATH", str(REPO_DIR / "models" / "clickbait_best_model.joblib"))))
    # SHA-256 of the artifact the team has verified as the approved original. Empty = provenance unverified.
    model_expected_sha256: str = field(default_factory=lambda: _env("MODEL_EXPECTED_SHA256", "").strip().lower())
    metadata_path: Path = field(default_factory=lambda: Path(_env("MODEL_METADATA_PATH", str(REPO_DIR / "models" / "model_metadata.json"))))
    measured_metrics_path: Path = field(default_factory=lambda: Path(_env("MEASURED_METRICS_PATH", str(REPO_DIR / "models" / "measured_metrics.json"))))
    database_path: Path = field(default_factory=lambda: Path(_env("DATABASE_PATH", str(BACKEND_DIR / "data" / "history.db"))))
    database_url: str = field(default_factory=lambda: _env("DATABASE_URL", "").strip())
    cors_origins: tuple = field(default_factory=lambda: tuple(o.strip() for o in _env("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()))
    max_upload_mb: int = field(default_factory=lambda: int(_env("MAX_UPLOAD_MB", "5")))
    max_headline_chars: int = field(default_factory=lambda: int(_env("MAX_HEADLINE_CHARS", "500")))
    max_batch_rows: int = field(default_factory=lambda: int(_env("MAX_BATCH_ROWS", "5000")))


def get_settings() -> Settings:
    return Settings()
