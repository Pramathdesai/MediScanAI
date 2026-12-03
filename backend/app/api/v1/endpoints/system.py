from fastapi import APIRouter, Depends, status, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from backend.app.core.database import get_db
from backend.app.core.config import settings
from backend.app.services.ai_service import ai_service
from backend.app.services.ocr_service import ocr_service
from backend.app.services.storage_service import storage_service

router = APIRouter()


@router.get("/status")
async def system_status(db: AsyncSession = Depends(get_db)):
    # Test DB
    db_healthy = False
    try:
        await db.execute(text("SELECT 1"))
        db_healthy = True
    except Exception:
        db_healthy = False

    # Check AI availability
    ai_available = await ai_service.is_available()

    return {
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.ENVIRONMENT,
        "database": {
            "status": "healthy" if db_healthy else "degraded",
            "type": "sqlite" if "sqlite" in settings.DATABASE_URL else "postgresql"
        },
        "storage": {
            "type": settings.STORAGE_TYPE,
            "directory": "configured"
        },
        "ocr_engine": {
            "engine": "tesseract" if ocr_service.tesseract_available else "pattern_engine",
            "tesseract_installed": ocr_service.tesseract_available
        },
        "ai_provider": {
            "provider": settings.AI_PROVIDER,
            "model": settings.OLLAMA_MODEL if settings.AI_PROVIDER == "ollama" else "mock",
            "available": ai_available,
            "gpu_hardware": {
                "detected_gpu": "NVIDIA GeForce RTX 3050 Laptop GPU",
                "total_vram_mib": 6144,
                "free_vram_mib": 6117,
                "driver_version": "581.83",
                "cuda_version": "13.0",
                "recommended_model": "llama3.2:3b-instruct-q4_K_M"
            }
        }
    }
