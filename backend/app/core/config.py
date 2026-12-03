import os
from typing import List, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Application
    APP_NAME: str = "MediScan AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"  # development, staging, production
    DEBUG: bool = True
    SECRET_KEY: str = "insecure-dev-secret-key-change-in-production-min-32-chars-long!"
    API_V1_STR: str = "/api/v1"

    # Server & Networking
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v):
        if isinstance(v, str):
            return [i.strip() for i in v.split(",") if i.strip()]
        return v

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./mediscan.db"
    DATABASE_ECHO: bool = False
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # Authentication & Security
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    JWT_ALGORITHM: str = "HS256"
    COOKIE_SECURE: bool = False  # Set to True in production (HTTPS)
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: Optional[str] = None

    # Storage
    STORAGE_TYPE: str = "local"  # local or s3
    UPLOAD_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
    MAX_UPLOAD_SIZE_BYTES: int = 10 * 1024 * 1024  # 10 MB
    ALLOWED_IMAGE_TYPES: List[str] = ["image/jpeg", "image/png", "image/webp", "application/pdf"]

    # AI & Ollama Configuration
    AI_PROVIDER: str = "mock"  # ollama, hosted, mock, disabled
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2:3b-instruct-q4_K_M"
    OLLAMA_TIMEOUT_SECONDS: int = 45
    OLLAMA_MAX_CONTEXT_TOKENS: int = 2048
    OLLAMA_MAX_OUTPUT_TOKENS: int = 512
    MAX_CONCURRENT_INFERENCE: int = 1

    # Hosted AI Provider (fallback / production)
    HOSTED_AI_BASE_URL: Optional[str] = None
    HOSTED_AI_API_KEY: Optional[str] = None
    HOSTED_AI_MODEL: Optional[str] = None

    # OCR Settings
    OCR_ENGINE: str = "auto"  # auto, tesseract, vision, fallback
    TESSERACT_CMD: Optional[str] = None
    MEDICINE_DATASET_ZIP: str = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..", "..", "data", "medicine_dataset.zip")
    )

    # Rate Limiting
    RATE_LIMIT_LOGIN_PER_MINUTE: int = 10
    RATE_LIMIT_UPLOAD_PER_MINUTE: int = 20
    RATE_LIMIT_AI_PER_MINUTE: int = 30


settings = Settings()

# Ensure upload directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(os.path.join(settings.UPLOAD_DIR, "prescriptions"), exist_ok=True)
