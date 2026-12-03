import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.core.config import REPO_DIR, Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def make_settings(tmp_path, **kw):
    return Settings(database_path=tmp_path / "t.db", **kw)


@pytest.fixture()
def client(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as c:
        yield c


@pytest.fixture()
def tmp_settings(tmp_path):
    return make_settings(tmp_path)
