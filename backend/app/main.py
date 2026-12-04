import logging
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router
from .core.config import Settings, get_settings
from .database.db import Database
from .services.model_service import ModelService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def create_app(settings: Optional[Settings] = None) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        svc = ModelService(settings.model_path, settings.model_expected_sha256)
        svc.load()  # once, at startup
        app.state.model_service = svc
        app.state.db = Database(
            settings.database_path,
            database_url=settings.database_url or None,
        )
        yield

    app = FastAPI(title="ClickGuard AI API", version="1.0.0", lifespan=lifespan,
                  description="Clickbait headline classification using the saved TF-IDF + Linear SVM artifact.")
    app.state.settings = settings
    app.state.logger = logging.getLogger("clickguard")
    app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_methods=["GET", "POST", "DELETE"], allow_headers=["*"])
    app.include_router(router)
    return app


app = create_app()
