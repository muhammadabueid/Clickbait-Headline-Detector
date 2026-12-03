# Model artifact

`clickbait_best_model.joblib` is a dict: `{"model": LinearSVC, "tfidf_vectorizer": TfidfVectorizer, "model_name": "Linear SVM"}`.

## Provenance status: UNVERIFIED
The artifact currently in this folder was supplied by the team, but it has **not** been confirmed as the
professor-approved original exported from the Colab notebook.

What has been checked (facts, not a verification of origin):
- Serialized with scikit-learn **1.9.1**; loads with no warnings under 1.9.1.
- `LinearSVC(C=1.0, max_iter=2000, random_state=42)` and `TfidfVectorizer(ngram_range=(1,2), max_features=10000, sublinear_tf=True)` — the notebook's configuration.
- Its decision scores for the notebook's two Section 8 sample headlines reproduce the notebook's printed confidences (83.48% / 78.93%).
- Its metrics measured on the notebook's test split (`measured_metrics.json`: F1 0.9740) differ slightly from the notebook-reported figures (F1 0.9744).

SHA-256 of the current artifact: `1a442b16613cbaac56d1381ddc6230b02d1922826e70f2a809aa98122fa72654`

## Metrics are kept in two separate places
- `model_metadata.json` → `notebook_reported`: numbers printed by the original notebook. Never edited by scripts.
- `measured_metrics.json`: produced by `backend/scripts/evaluate_artifact.py` for the artifact currently loaded.

## Connecting the original artifact later (no code changes)
1. Replace `models/clickbait_best_model.joblib` with the original file (or point `MODEL_PATH` at it).
2. Record its hash: `sha256sum models/clickbait_best_model.joblib`.
3. Set `MODEL_EXPECTED_SHA256=<that hash>` in the backend environment. The app will refuse to load any file that doesn't match, and the Model page will show the provenance as verified.
4. If the original was serialized with another scikit-learn version, install that version (`backend/requirements.txt` pins 1.9.1; the backend refuses to load on a version mismatch rather than ignoring the warning).
5. Re-run `python backend/scripts/evaluate_artifact.py` to refresh the *measured* metrics.
