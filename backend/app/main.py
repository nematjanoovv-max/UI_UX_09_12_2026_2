from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from loguru import logger
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import inspect, text

from app.api.routes import router
from app.core.config import settings
from app.core.rate_limit import limiter
from app.db.session import SessionLocal, engine
from app.models.drug import Base
from app.services.catalog import seed


def ensure_history_client_column(connection):
    """Add the per-browser history key to databases created by older releases."""
    inspector = inspect(connection)
    if "client_id" not in {column["name"] for column in inspector.get_columns("scan_history")}:
        connection.execute(text("ALTER TABLE scan_history ADD COLUMN client_id VARCHAR(36)"))
    if "ix_scan_history_client_id" not in {
        index["name"] for index in inspect(connection).get_indexes("scan_history")
    }:
        connection.execute(
            text("CREATE INDEX ix_scan_history_client_id ON scan_history (client_id)")
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(ensure_history_client_column)
    async with SessionLocal() as session:
        await seed(session)
    yield
    await engine.dispose()


app = FastAPI(title="Dori qutisi lug‘ati", version="1.0.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)


@app.exception_handler(Exception)
async def unhandled_error(_: Request, exc: Exception):
    logger.exception("Kutilmagan server xatosi: {}", exc)
    return JSONResponse(
        status_code=500, content={"detail": "Serverda kutilmagan xatolik yuz berdi."}
    )
