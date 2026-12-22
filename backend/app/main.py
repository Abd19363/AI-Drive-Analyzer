import os
import warnings

# Suppress pypdf's fontTools notice — fonttools IS installed; this warning is informational noise.
warnings.filterwarnings(
    "ignore",
    message=".*fontTools.*required to fully parse the encoding of a CFF Type1 font.*",
    category=UserWarning,
)

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.middleware.cors import CORSMiddleware

# Enable OAuth2 over HTTP for local development
os.environ["OAUTHLIB_INSECURE_TRANSPORT"] = "1"
os.environ["OAUTHLIB_RELAX_TOKEN_SCOPE"] = "1"

import asyncio
import logging
from contextlib import asynccontextmanager

from app.config import settings
from app.db import engine, Base, AsyncSessionLocal
from app.models import AdminUser
from app.routes import auth, drive, guardrails, rag, admin
from app.routes.admin import hash_password
from app.services.embedding_service import get_embedding_model
from sqlalchemy import select, text

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB tables (including admin_users and query_telemetry)
    try:
        logger.info("[Startup] Ensuring database tables exist...")
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            await conn.execute(text("""
                ALTER TABLE drive_files
                ADD COLUMN IF NOT EXISTS extraction_version INTEGER NOT NULL DEFAULT 0;
            """))
            await conn.execute(text("ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS google_user_id VARCHAR(255);"))
            await conn.execute(text("ALTER TABLE drive_files ADD COLUMN IF NOT EXISTS google_email VARCHAR(255);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_drive_files_google_user_id ON drive_files(google_user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_drive_files_google_email ON drive_files(google_email);"))
            await conn.execute(text("""
                CREATE TABLE IF NOT EXISTS chat_sessions (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    title VARCHAR(255) NOT NULL DEFAULT 'New Chat',
                    messages JSONB DEFAULT '[]'::jsonb,
                    is_deleted BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                );
            """))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_chat_sessions_user_id ON chat_sessions(user_id);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_chat_sessions_created_at ON chat_sessions(created_at);"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL;"))
            await conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS assigned_tokens INTEGER NOT NULL DEFAULT 50000;"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS prompt_tokens INTEGER NOT NULL DEFAULT 0;"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS completion_tokens INTEGER NOT NULL DEFAULT 0;"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS total_tokens INTEGER NOT NULL DEFAULT 0;"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS billing_source VARCHAR(20) NOT NULL DEFAULT 'platform';"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS provider VARCHAR(50);"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS model VARCHAR(200);"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS estimated_cost_usd FLOAT;"))
            await conn.execute(text("ALTER TABLE chat_queries ADD COLUMN IF NOT EXISTS cost_basis VARCHAR(20);"))
            await conn.execute(text("ALTER TABLE query_telemetry ADD COLUMN IF NOT EXISTS billing_source VARCHAR(20) NOT NULL DEFAULT 'platform';"))
            await conn.execute(text("ALTER TABLE query_telemetry ADD COLUMN IF NOT EXISTS provider VARCHAR(50);"))
            await conn.execute(text("ALTER TABLE query_telemetry ADD COLUMN IF NOT EXISTS model VARCHAR(200);"))
            await conn.execute(text("ALTER TABLE query_telemetry ADD COLUMN IF NOT EXISTS estimated_cost_usd FLOAT;"))
            await conn.execute(text("ALTER TABLE query_telemetry ADD COLUMN IF NOT EXISTS cost_basis VARCHAR(20);"))
            await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_query_telemetry_billing_source ON query_telemetry(billing_source);"))
            # Ensure PostgreSQL Trigger permanently protects Lead Admin from DELETE:
            await conn.execute(text("""
                CREATE OR REPLACE FUNCTION protect_lead_admin_from_delete()
                RETURNS TRIGGER AS $$
                BEGIN
                    IF OLD.role = 'SUPER_ADMIN' THEN
                        RAISE EXCEPTION 'The Lead Admin (SUPER_ADMIN: %) is permanently protected from deletion. It can only be deleted by truncating the admin_users table in the database.', OLD.email;
                    END IF;
                    RETURN OLD;
                END;
                $$ LANGUAGE plpgsql;
            """))
            await conn.execute(text("""
                DROP TRIGGER IF EXISTS trg_protect_lead_admin_delete ON admin_users;
            """))
            await conn.execute(text("""
                CREATE TRIGGER trg_protect_lead_admin_delete
                BEFORE DELETE ON admin_users
                FOR EACH ROW
                EXECUTE FUNCTION protect_lead_admin_from_delete();
            """))
        logger.info("[Startup] Database tables and Lead Admin delete protection trigger verified.")
    except Exception as e:
        logger.warning("[Startup] Database table initialization warning: %s", e)

    # Pre-warm embedding model in background thread to prevent cold-start latency
    try:
        logger.info("[Startup] Pre-warming embedding model...")
        await asyncio.to_thread(get_embedding_model)
        logger.info("[Startup] Embedding model loaded and ready.")
    except Exception as e:
        logger.warning("[Startup] Embedding model pre-warming deferred: %s", e)
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Privacy-Guarded On-Demand RAG system for Google Drive",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for frontend interactions
_cors_origins = [
    origin
    for origin in [
        (settings.FRONTEND_URL or "").strip().rstrip("/"),
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    if origin
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_cors_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception(
        "[UNHANDLED ERROR] %s %s failed: %s",
        request.method,
        request.url.path,
        exc,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error ({type(exc).__name__}): {exc}"},
    )

# Mount API Routers
app.include_router(auth.router)
app.include_router(drive.router)
app.include_router(guardrails.router)
app.include_router(rag.router)
app.include_router(admin.router)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "embedding_model": settings.EMBEDDING_MODEL_NAME,
        "embedding_dimensions": settings.EMBEDDING_DIM
    }


@app.get("/privacy-policy")
def privacy_policy_redirect():
    frontend_base = (settings.FRONTEND_URL or "https://ai-drive-assistant.duckdns.org").rstrip("/")
    return RedirectResponse(url=f"{frontend_base}/privacy-policy")


@app.get("/terms-of-service")
@app.get("/terms")
def terms_of_service_redirect():
    frontend_base = (settings.FRONTEND_URL or "https://ai-drive-assistant.duckdns.org").rstrip("/")
    return RedirectResponse(url=f"{frontend_base}/terms-of-service")


