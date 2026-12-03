import time
import uuid
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from backend.app.core.config import settings
from backend.app.core.database import init_db, AsyncSessionLocal
from backend.app.services.auth_service import auth_service
from backend.app.services.medicine_service import medicine_service
from backend.app.api.v1.router import api_router

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s"
)
logger = logging.getLogger("mediscan")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database and importing the medicine reference dataset...")
    await init_db()
    async with AsyncSessionLocal() as session:
        await auth_service.seed_demo_accounts_if_empty(session)
        await medicine_service.import_dataset_if_needed(session)
    logger.info("MediScan AI backend successfully started.")
    yield
    # Shutdown
    logger.info("MediScan AI backend shutting down gracefully.")


app = FastAPI(
    title="MediScan AI — Intelligent Prescription Analyzer & Smart Healthcare Assistant",
    description=(
        "API for MediScan AI. "
        "NOTICE: This remains a healthcare prototype unless and until its clinical, security, "
        "regulatory, and operational requirements have been independently validated. "
        "Never represent it as a clinically validated medical device or certified healthcare platform."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Correlation / Request-ID Middleware
@app.middleware("http")
async def add_correlation_id_and_timing(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start_time = time.time()
    
    response: Response = await call_next(request)
    
    process_time = time.time() - start_time
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    # Security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    
    return response


# Global Exception Handler
@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred. Please try again later."}
    )


# Health checks
@app.get("/health/live", tags=["Health"])
async def liveness():
    return {"status": "live", "timestamp": time.time()}


@app.get("/health/ready", tags=["Health"])
async def readiness():
    # Verify DB connectivity
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception as e:
        logger.error(f"Readiness check failed: {e}")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "error": "Database unavailable"}
        )


# Mount versioned API router
app.include_router(api_router, prefix=settings.API_V1_STR)
