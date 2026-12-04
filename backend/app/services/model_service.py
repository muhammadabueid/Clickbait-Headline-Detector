"""Loads the trained artifact ONCE and runs the exact approved inference pipeline:
raw headline -> clean_headline -> saved TfidfVectorizer -> saved LinearSVC -> prediction.
Nothing is ever fitted here."""
import hashlib
import logging
import re
import warnings
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import sklearn
from sklearn.exceptions import InconsistentVersionWarning
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC

log = logging.getLogger("clickguard.model")
LABELS = {0: "Non-Clickbait", 1: "Clickbait"}


def clean_headline(text):
    """Verbatim copy of the notebook's preprocessing (Section 2). Do not modify without retraining."""
    if not isinstance(text, str):
        return ""
    text = re.sub(r"http\S+|www\S+|https\S+", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


class ModelUnavailable(RuntimeError):
    """Raised when a prediction is requested but the artifact is not loaded."""


class InvalidHeadline(ValueError):
    """Raised when a headline is empty after cleaning."""


class ModelService:
    def __init__(self, path: Path, expected_sha256: str = "", top_terms: int = 3):
        self.path = Path(path)
        self.expected_sha256 = expected_sha256
        self.top_terms = top_terms
        self.loaded = False
        self.error: Optional[str] = None
        self.sha256: Optional[str] = None
        self.model_name: Optional[str] = None
        self.serialized_sklearn_version: Optional[str] = None
        self.load_warnings: list[str] = []
        self._clf: Optional[LinearSVC] = None
        self._vec: Optional[TfidfVectorizer] = None

    # ---- loading -------------------------------------------------------
    def load(self) -> None:
        """Never raises: failures are recorded in self.error so /api/health can report them."""
        try:
            self._load()
            self.loaded, self.error = True, None
            log.info("Model '%s' loaded (sha256=%s)", self.model_name, self.sha256)
        except Exception as exc:  # noqa: BLE001 - surfaced via health endpoint
            self.loaded, self.error = False, f"{type(exc).__name__}: {exc}"
            log.error("Model loading failed: %s", self.error)

    def _load(self) -> None:
        if not self.path.is_file():
            raise FileNotFoundError(f"Model artifact not found at {self.path}")
        self.sha256 = hashlib.sha256(self.path.read_bytes()).hexdigest()
        if self.expected_sha256 and self.sha256 != self.expected_sha256:
            raise ValueError("Artifact SHA-256 does not match MODEL_EXPECTED_SHA256; refusing to load.")
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            bundle = joblib.load(self.path)
        self.load_warnings = [f"{w.category.__name__}: {w.message}" for w in caught]
        if any(issubclass(w.category, InconsistentVersionWarning) for w in caught):
            raise RuntimeError("Artifact was serialized with a different scikit-learn version than the installed "
                               f"{sklearn.__version__}. Install the matching version (see requirements.txt). "
                               + "; ".join(self.load_warnings))
        if not isinstance(bundle, dict) or not {"model", "tfidf_vectorizer", "model_name"} <= set(bundle):
            raise ValueError("Artifact must be a dict with keys: model, tfidf_vectorizer, model_name.")
        clf, vec = bundle["model"], bundle["tfidf_vectorizer"]
        if not isinstance(clf, LinearSVC) or not isinstance(vec, TfidfVectorizer):
            raise TypeError("Artifact must contain a LinearSVC and a TfidfVectorizer.")
        if clf.coef_.shape != (1, len(vec.vocabulary_)) or list(clf.classes_) != [0, 1]:
            raise ValueError("Model / vectorizer shapes or classes are inconsistent.")
        try:
            self.serialized_sklearn_version = clf.__getstate__().get("_sklearn_version")
        except Exception:  # noqa: BLE001
            self.serialized_sklearn_version = None
        self._clf, self._vec, self.model_name = clf, vec, str(bundle["model_name"])

    # ---- inference -----------------------------------------------------
    def predict_many(self, headlines: list[str], with_terms: bool = True) -> list[dict[str, Any]]:
        if not self.loaded:
            raise ModelUnavailable(self.error or "Model is not loaded.")
        cleaned = [clean_headline(h) for h in headlines]
        if any(not c for c in cleaned):
            raise InvalidHeadline("Headline is empty after cleaning.")
        X = self._vec.transform(cleaned)
        preds = self._clf.predict(X)
        scores = self._clf.decision_function(X)
        coef = self._clf.coef_[0]
        vocab = None
        out = []
        for i, (p, s) in enumerate(zip(preds, scores)):
            p = int(p)
            terms: list[dict[str, Any]] = []
            if with_terms:
                if vocab is None:
                    vocab = self._vec.get_feature_names_out()
                a, b = X.indptr[i], X.indptr[i + 1]
                idx = X.indices[a:b]
                contrib = X.data[a:b] * coef[idx]
                order = np.argsort(-contrib) if p == 1 else np.argsort(contrib)
                for j in order[: self.top_terms]:
                    if (p == 1 and contrib[j] > 0) or (p == 0 and contrib[j] < 0):
                        terms.append({"term": str(vocab[idx[j]]), "weight": round(float(contrib[j]), 4)})
            confidence = 100 / (1 + np.exp(-abs(float(s))))
            out.append({"prediction": p, "label": LABELS[p], "score": round(float(s), 4),
                        "confidence": round(float(confidence), 2), "top_terms": terms})
        return out

    # ---- introspection (real values read from the loaded artifact) ------
    def describe(self) -> dict[str, Any]:
        d: dict[str, Any] = {"loaded": self.loaded, "error": self.error, "model_name": self.model_name,
                             "artifact_file": self.path.name, "artifact_sha256": self.sha256,
                             "serialized_sklearn_version": self.serialized_sklearn_version,
                             "installed_sklearn_version": sklearn.__version__, "load_warnings": self.load_warnings}
        if self.loaded:
            v = self._vec
            d.update({"classifier": type(self._clf).__name__, "classifier_params": self._clf.get_params(),
                      "vectorizer_params": {k: (list(x) if isinstance(x, tuple) else x) for k, x in v.get_params().items()
                                            if k in ("ngram_range", "max_features", "sublinear_tf", "lowercase")},
                      "vocabulary_size": len(v.vocabulary_)})
        return d

    def top_features(self, n: int = 12) -> dict[str, list[dict[str, Any]]]:
        if not self.loaded:
            return {"clickbait": [], "non_clickbait": []}
        names, coef = self._vec.get_feature_names_out(), self._clf.coef_[0]
        pos, neg = np.argsort(-coef)[:n], np.argsort(coef)[:n]
        f = lambda ix: [{"term": str(names[i]), "weight": round(float(coef[i]), 4)} for i in ix]  # noqa: E731
        return {"clickbait": f(pos), "non_clickbait": f(neg)}
