from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CineForge AI"
    app_version: str = "1.0.0"
    environment: str = "development"
    secret_key: str = "cineforge-dev-secret-change-in-production"
    database_url: str = "sqlite:///./cineforge.db"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Storage paths
    base_dir: Path = Path(__file__).resolve().parent.parent.parent
    storage_dir: Path = Path(__file__).resolve().parent.parent.parent / "storage"
    max_upload_mb: int = 250

    # AI Provider keys (server-side only; never sent to frontend)
    default_ai_provider: str = "demo"
    gemini_api_key: str = ""
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    openrouter_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434"
    default_budget_approval_usd: float = 5.0

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
for sub in ("uploads", "exports", "frames"):
    (settings.storage_dir / sub).mkdir(parents=True, exist_ok=True)
