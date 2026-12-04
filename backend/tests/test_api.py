import io
import math

from fastapi.testclient import TestClient

from app.main import create_app
from app.services.model_service import ModelService, clean_headline
from conftest import make_settings

CB = "You Won't Believe What Happened Next"
NCB = "Central bank keeps interest rates unchanged in quarterly meeting"


# ---- model loading --------------------------------------------------------
def test_model_loads_once_cleanly(tmp_settings):
    svc = ModelService(tmp_settings.model_path)
    svc.load()
    assert svc.loaded, svc.error
    assert svc.model_name == "Linear SVM" and svc.load_warnings == []
    assert svc.describe()["classifier"] == "LinearSVC" and svc.describe()["vocabulary_size"] == 10000
    assert svc.serialized_sklearn_version == svc.describe()["installed_sklearn_version"]


def test_health_ok(client):
    r = client.get("/api/health").json()
    assert r["status"] == "ok" and r["model_loaded"] and r["model_name"] == "Linear SVM"


def test_missing_artifact_degrades_gracefully(tmp_path):
    s = make_settings(tmp_path, model_path=tmp_path / "nope.joblib")
    with TestClient(create_app(s)) as c:
        h = c.get("/api/health").json()
        assert h["status"] == "degraded" and not h["model_loaded"] and "not found" in h["model_error"]
        assert c.post("/api/predict", json={"headline": CB}).status_code == 503
        assert c.get("/api/model-info").status_code == 200


def test_wrong_hash_refuses_to_load(tmp_path):
    svc = ModelService(make_settings(tmp_path).model_path, expected_sha256="0" * 64)
    svc.load()
    assert not svc.loaded and "SHA-256" in svc.error


def test_corrupt_artifact_reported(tmp_path):
    bad = tmp_path / "bad.joblib"
    bad.write_bytes(b"not a pickle")
    svc = ModelService(bad)
    svc.load()
    assert not svc.loaded and svc.error


# ---- preprocessing parity -------------------------------------------------
def test_clean_headline_matches_notebook():
    assert clean_headline("  Hello   world  http://x.com/a  ") == "Hello world"
    assert clean_headline(None) == "" and clean_headline(5) == ""
    assert clean_headline("Keep ? and ! and 21") == "Keep ? and ! and 21"


# ---- single prediction ----------------------------------------------------
def test_predict_valid(client):
    a = client.post("/api/predict", json={"headline": CB}).json()
    assert a["prediction"] == 1 and a["label"] == "Clickbait" and a["score"] > 0 and a["id"] and a["model_name"] == "Linear SVM"
    expected_confidence = round(100 / (1 + math.exp(-abs(a["score"]))), 2)
    assert a["top_terms"] and abs(a["confidence"] - expected_confidence) <= 0.01
    b = client.post("/api/predict", json={"headline": NCB, "save": False}).json()
    assert b["prediction"] == 0 and b["score"] < 0 and b["id"] is None


def test_predict_matches_direct_pipeline(client, tmp_settings):
    svc = ModelService(tmp_settings.model_path)
    svc.load()
    for h in [CB, NCB, "21 Pictures That Will Make You Cry", "Obama signs budget bill"]:
        assert client.post("/api/predict", json={"headline": h, "save": False}).json()["score"] == svc.predict_many([h])[0]["score"]


def test_predict_validation(client):
    assert client.post("/api/predict", json={"headline": ""}).status_code == 422
    assert client.post("/api/predict", json={"headline": "   "}).status_code == 422
    assert client.post("/api/predict", json={"headline": "https://example.com/x"}).status_code == 422
    assert client.post("/api/predict", json={"headline": 123}).status_code == 422
    assert client.post("/api/predict", json={}).status_code == 422
    assert client.post("/api/predict", json={"headline": "a" * 501}).status_code == 422


# ---- batch ----------------------------------------------------------------
def test_batch_json_reports_skips(client):
    r = client.post("/api/predict/batch", json={"headlines": [CB, NCB, "", None, "   ", "www.x.com"]}).json()
    assert r["total_rows"] == 6 and r["analyzed"] == 2 and r["skipped_count"] == 4
    assert r["clickbait_count"] == 1 and r["non_clickbait_count"] == 1 and r["saved_to_history"]
    assert {s["row"] for s in r["skipped"]} == {3, 4, 5, 6}


def test_batch_csv_upload(client):
    csv_bytes = f"id,headline\n1,{CB}\n2,\n3,{NCB}\n4,\"Hello, world: a thing\"\n".encode()
    files = {"file": ("h.csv", io.BytesIO(csv_bytes), "text/csv")}
    ins = client.post("/api/batch/inspect", files=files).json()
    assert ins["columns"] == ["id", "headline"] and ins["detected_column"] == "headline" and ins["row_count"] == 4
    r = client.post("/api/predict/batch/upload", files={"file": ("h.csv", io.BytesIO(csv_bytes), "text/csv")}, data={"save": "false"}).json()
    assert r["analyzed"] == 3 and r["skipped_count"] == 1 and r["skipped"][0]["row"] == 2 and not r["saved_to_history"]


def test_batch_csv_needs_column_when_ambiguous(client):
    f = {"file": ("h.csv", io.BytesIO(b"a,b\nx,y\n"), "text/csv")}
    r = client.post("/api/predict/batch/upload", files=f)
    assert r.status_code == 400 and r.json()["detail"]["code"] == "column_required"
    ok = client.post("/api/predict/batch/upload", files={"file": ("h.csv", io.BytesIO(b"a,b\nx,y\n"), "text/csv")}, data={"column": "b"})
    assert ok.status_code == 200


def test_csv_validation_errors(client):
    up = lambda name, data, ct="text/csv": client.post("/api/batch/inspect", files={"file": (name, io.BytesIO(data), ct)})  # noqa: E731
    assert up("x.txt", b"a\n1\n").status_code == 415
    assert up("x.csv", b"").status_code == 400
    assert up("x.csv", b"headline\n").status_code == 400
    assert up("x.csv", b"\xff\xfe\x00bad").status_code == 400
    assert up("x.csv", b"a\n1\n", "image/png").status_code == 415


def test_csv_size_limit(tmp_path):
    s = make_settings(tmp_path, max_upload_mb=1)
    with TestClient(create_app(s)) as c:
        big = b"headline\n" + (b"x" * 100 + b"\n") * 20000
        r = c.post("/api/batch/inspect", files={"file": ("b.csv", io.BytesIO(big), "text/csv")})
        assert r.status_code == 413


# ---- history / statistics -------------------------------------------------
def test_history_crud_filter_sort_page(client):
    for h in [CB, NCB, "10 Reasons You Need This", "Parliament passes new budget"]:
        client.post("/api/predict", json={"headline": h})
    p = client.get("/api/history", params={"page_size": 3}).json()
    assert p["total"] == 4 and len(p["items"]) == 3 and p["pages"] == 2
    assert client.get("/api/history", params={"label": 1}).json()["total"] == 2
    assert client.get("/api/history", params={"q": "budget"}).json()["total"] == 1
    assert client.get("/api/history", params={"q": "%"}).json()["total"] == 0  # wildcard is escaped
    asc = client.get("/api/history", params={"sort": "headline", "order": "asc"}).json()["items"]
    assert [i["headline"] for i in asc] == sorted([i["headline"] for i in asc], key=str.lower)
    rid = p["items"][0]["id"]
    assert client.get(f"/api/history/{rid}").status_code == 200
    assert client.delete(f"/api/history/{rid}").status_code == 204
    assert client.delete(f"/api/history/{rid}").status_code == 404
    assert client.get(f"/api/history/{rid}").status_code == 404
    assert client.delete("/api/history").status_code == 400
    assert client.delete("/api/history", params={"confirm": "true"}).json()["deleted"] == 3
    assert client.get("/api/history").json()["total"] == 0


def test_history_persists_across_restart(tmp_path):
    s = make_settings(tmp_path)
    with TestClient(create_app(s)) as c1:
        c1.post("/api/predict", json={"headline": CB})
    with TestClient(create_app(s)) as c2:
        items = c2.get("/api/history").json()["items"]
        assert len(items) == 1 and items[0]["headline"] == CB


def test_statistics_empty_and_populated(client):
    e = client.get("/api/statistics").json()
    assert e["total"] == 0 and e["clickbait_rate"] is None and e["recent"] == [] and len(e["daily"]) == 14
    client.post("/api/predict", json={"headline": CB})
    client.post("/api/predict", json={"headline": NCB})
    client.post("/api/predict", json={"headline": NCB + " again"})
    s = client.get("/api/statistics").json()
    assert (s["total"], s["clickbait"], s["non_clickbait"]) == (3, 1, 2) and len(s["recent"]) == 3
    assert sum(d["clickbait"] + d["non_clickbait"] for d in s["daily"]) == 3


# ---- model info -----------------------------------------------------------
def test_model_info_keeps_reported_and_measured_separate(client):
    m = client.get("/api/model-info").json()
    rep = m["notebook_reported"]["comparison"][0]
    assert rep["model"] == "Linear SVM" and rep["f1"] == 0.9744
    assert m["measured"] is None or m["measured"]["f1"] != rep["f1"] or "caveat" in m["measured"]
    assert m["artifact"]["provenance"]["verified_original"] is False
    assert m["artifact"]["artifact_sha256"] and m["top_features"]["clickbait"]
