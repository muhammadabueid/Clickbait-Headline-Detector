"""Measure the CURRENT artifact on the notebook's test split and write models/measured_metrics.json.
These numbers are new measurements and are kept separate from the notebook-reported ones.
Usage (from backend/):  python scripts/evaluate_artifact.py"""
import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import REPO_DIR, get_settings  # noqa: E402
from app.services.model_service import ModelService, clean_headline  # noqa: E402

s = get_settings()
svc = ModelService(s.model_path, s.model_expected_sha256)
svc.load()
if not svc.loaded:
    sys.exit(f"Cannot evaluate: {svc.error}")

with open(REPO_DIR / "data" / "clickbait_data.csv", encoding="utf-8", newline="") as f:
    data = [(clean_headline(r["headline"]), int(r["clickbait"])) for r in csv.DictReader(f)]
data = [d for d in data if d[0]]
X, y = [d[0] for d in data], [d[1] for d in data]
_, X_test, _, y_test = train_test_split(X, y, test_size=0.20, random_state=42, shuffle=True, stratify=y)
preds = [r["prediction"] for r in svc.predict_many(list(X_test), with_terms=False)]
cm = confusion_matrix(y_test, preds, labels=[0, 1]).tolist()
out = {
    "measured_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "artifact_sha256": svc.sha256,
    "sklearn_version": svc.describe()["installed_sklearn_version"],
    "evaluation_set": "Notebook split: 80/20 stratified, random_state=42 (n=%d)" % len(y_test),
    "n_test": len(y_test),
    "accuracy": round(accuracy_score(y_test, preds), 4), "precision": round(precision_score(y_test, preds), 4),
    "recall": round(recall_score(y_test, preds), 4), "f1": round(f1_score(y_test, preds), 4),
    "confusion_matrix": {"labels": ["Non-Clickbait", "Clickbait"], "matrix": cm},
    "caveat": "Measured on the notebook's test split using the saved artifact. The artifact's own training split is not "
              "verified, so this is not guaranteed to be a held-out estimate, and it is not real-world accuracy.",
}
(REPO_DIR / "models" / "measured_metrics.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
print(json.dumps(out, indent=2))
