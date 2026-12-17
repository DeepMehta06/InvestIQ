from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.analyses.routes import router as analyses_router
from backend.api.errors import register_error_handlers
from backend.api.routes import router
from backend.auth.routes import router as auth_router
from backend.core.config import settings
from backend.core.logger import get_logger
from backend.db.database import init_db

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Log the startup banner, ensure the cache directory and database exist."""
    logger.info("Portfolio Optimization Engine v%s starting", settings.version)
    settings.cache_dir.mkdir(exist_ok=True)
    logger.info("Data cache directory: %s", settings.cache_dir)
    init_db()
    if not settings.smtp_host:
        logger.info("SMTP_HOST not set: password reset links are written to this log")
    yield


app = FastAPI(
    title=settings.app_title,
    version=settings.version,
    description=settings.app_description,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", settings.csrf_header_name],
)

register_error_handlers(app)
app.include_router(router)
app.include_router(auth_router)
app.include_router(analyses_router)
