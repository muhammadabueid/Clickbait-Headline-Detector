# ClickGuard AI — Clickbait Headline Detector

**Detect. Analyze. Protect.** A web application that classifies English news headlines as *Clickbait* or *Non-Clickbait* using a
TF-IDF + Linear SVM model trained in `models/clickbait_ml_baseline.ipynb`.

> ClickGuard classifies headline **text** using patterns learned from its training dataset. It does **not** verify whether an article
> or news story is true. Reported metrics are measured on a test split of the same dataset and are not real-world accuracy guarantees.

## Features
Landing page · Dashboard (real stats) · single-headline analysis with explanatory terms · CSV batch analysis with skipped-row report and CSV export ·
persistent history (search, filter, sort, pagination, delete, confirmed clear) · model performance page · About page · English/Arabic UI with RTL.

The model score is the raw Linear SVM decision value (signed margin). **It is not a probability** and the app never shows a confidence percentage.

## Architecture
```
React + TS (Vite, Tailwind, Recharts) ──REST /api──▶ FastAPI ──▶ ModelService (loaded once at startup)
                                                        │            raw → clean_headline → saved TF-IDF → saved LinearSVC
                                                        └──▶ SQLite (analysis history)
```
Nothing is fitted at runtime and no prediction is hard-coded. If the artifact is missing or incompatible the API still starts,
`/api/health` reports `degraded`, and prediction endpoints return `503`.

## Folder structure
```
backend/app/{api,core,schemas,services,database,main.py}   FastAPI app (model_service.py = the ML integration)
backend/scripts/evaluate_artifact.py                        measures the current artifact (writes models/measured_metrics.json)
backend/tests/                                              pytest suite
frontend/src/{components,pages,layouts,services,hooks,context,i18n,types}
models/   notebook (preserved), clickbait_best_model.joblib, model_metadata.json, measured_metrics.json, README.md
data/     clickbait_data.csv (preserved) + dataset README
e2e/e2e_smoke.py                                            Playwright browser smoke test
```

## Prerequisites
Python 3.10+ (tested 3.12), Node 18+ (tested 22).

## Run locally
**Backend** (terminal 1)
```bash
cd backend
python -m venv venv && source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt                         # pins scikit-learn==1.9.1 (must match the artifact)
uvicorn app.main:app --reload --port 8000
```
API docs (Swagger): http://127.0.0.1:8000/docs

**Frontend** (terminal 2)
```bash
cd frontend
npm install
npm run dev            # http://localhost:5173  (proxies /api to 127.0.0.1:8000)
```

## Configuration (`backend/.env.example`)
`MODEL_PATH`, `MODEL_EXPECTED_SHA256`, `DATABASE_PATH`, `CORS_ORIGINS`, `MAX_UPLOAD_MB` (5), `MAX_HEADLINE_CHARS` (500), `MAX_BATCH_ROWS` (5000).
Frontend: optional `VITE_API_BASE_URL` (default: same origin via the dev proxy).

## API
`GET /api/health` · `POST /api/predict` · `POST /api/predict/batch` · `POST /api/batch/inspect` · `POST /api/predict/batch/upload` ·
`GET /api/history` · `GET|DELETE /api/history/{id}` · `DELETE /api/history?confirm=true` · `GET /api/statistics` · `GET /api/model-info`

## Tests
```bash
cd backend && pip install -r requirements-dev.txt && pytest          # 18 tests
cd frontend && npm test && npm run build                              # 12 tests + typecheck + production build
# Browser smoke test (needs: pip install playwright && playwright install chromium; backend + `npm run preview -- --port 4173` running)
python e2e/e2e_smoke.py
```

## Model integration & provenance
See `models/README.md`. The loaded artifact is currently **unverified** as the professor-approved original; the Model page says so.
Notebook-reported and newly measured metrics are stored and displayed separately.

## Troubleshooting
- **Health shows `degraded`** → read `model_error` in `/api/health` (missing file, hash mismatch, or scikit-learn version mismatch).
- **scikit-learn version error** → `pip install scikit-learn==1.9.1` (or the version the artifact was serialized with).
- **Frontend says it cannot reach the backend** → start uvicorn on port 8000, or set `VITE_API_BASE_URL` and `CORS_ORIGINS`.
- **CSV rejected** → must be a UTF-8 `.csv` ≤ 5 MB with a header row.

## Original project
Team roles, proposal links and the original ML work are preserved: see the notebook in `models/`, dataset notes in `data/README.md`.
Proposal (EN): https://drive.google.com/file/d/1dyZzSDo9d9h30vaCN01Q86fNtixmP9fk/view?usp=sharing ·
Proposal (AR): https://drive.google.com/file/d/1qN82Lmbo7vf43EExV8SLq8_1NPRGRBzw/view?usp=drive_link
The original plan used ASP.NET Core and a Chrome extension; this version replaces the backend with FastAPI + React as agreed (a browser extension remains a future improvement).
