import os
from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Drive Analyzer"
    ENVIRONMENT: str = "development"
    
    # Database
    # Note: user database is db_ai_drive
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/db_ai_drive"
    SYNC_DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/db_ai_drive"
    
    # AI & Embeddings
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    EMBEDDING_DIM: int = 384
    DRIVE_FILE_CATALOG_CACHE_TTL_SECONDS: int = 300
    QUERY_ANSWER_CACHE_TTL_SECONDS: int = 86400
    GENERAL_ANSWER_CACHE_TTL_SECONDS: int = 86400
    INSUFFICIENT_ANSWER_CACHE_TTL_SECONDS: int = 300
    QUERY_DECISION_CACHE_TTL_SECONDS: int = 86400
    
    # Google OAuth 2.0 Credentials (for Google Drive access)
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/auth/google/callback"
    
    # Security & Tokens
    SECRET_KEY: str = "supersecret-jwt-session-key-change-in-production-123456"
    FRONTEND_URL: str = "http://localhost:3000"
    SUPER_ADMIN_USER_ID: str = ""
    SUPER_ADMIN_TOTP_SECRET: str = ""
    
    # Google Drive Scopes requested (drive.file scope for Google Picker & CASA-free verification)
    GOOGLE_SCOPES: List[str] = [
        "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/userinfo.profile",
        "https://www.googleapis.com/auth/drive.file",
        "openid"
    ]
    
    # Google Picker Configuration
    GOOGLE_PICKER_API_KEY: str = ""
    GOOGLE_APP_ID: str = ""

    @property
    def google_project_number(self) -> str:
        if self.GOOGLE_APP_ID:
            return self.GOOGLE_APP_ID
        if self.GOOGLE_CLIENT_ID and "-" in self.GOOGLE_CLIENT_ID:
            return self.GOOGLE_CLIENT_ID.split("-")[0]
        return ""
    
    # Optional OCR binary path for Windows
    TESSERACT_CMD: str = "tesseract"

    # SMTP Notifications & Email Service
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@aidrive.com"

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
