from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    groq_api_key:       str
    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = "EXAVITQu4vr4xnSDxMaL"
    chroma_persist_dir: str = "./data/chroma"
    bank_docs_dir:      str = "./data/bank_docs"
    cors_origins:       str = "http://localhost:5173,http://localhost:5174,http://localhost:5175"
    log_level:          str = "INFO"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
