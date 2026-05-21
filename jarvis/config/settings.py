from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    anthropic_api_key: str

    serper_api_key: str = ""
    elevenlabs_api_key: str = ""
    home_assistant_url: str = "http://homeassistant.local:8123"
    home_assistant_token: str = ""
    google_calendar_credentials_path: str = ""
    obsidian_vault_path: str = ""

    openai_api_key: str = ""
    tts_backend: str = "openai"   # "openai" | "say" | "pyttsx3" | "elevenlabs"
    tts_model: str = "tts-1"      # "tts-1" (fast) | "tts-1-hd" (higher quality)

    db_path: str = "data/jarvis.db"
    model_cache_dir: str = "data/models"

    model_agent: str = "claude-sonnet-4-6"
    model_router: str = "claude-haiku-4-5-20251001"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
