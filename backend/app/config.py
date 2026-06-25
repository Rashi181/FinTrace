# app/config.py
# -----------------------------------------------------------
# CONCEPT: Pydantic Settings
#
# Reads environment variables automatically. If DATABASE_URL
# is set in your shell or .env file, settings.DATABASE_URL
# will have that value. Type-safe, validated at startup.
#
# LEARN: https://docs.pydantic.dev/latest/concepts/pydantic_settings/
# -----------------------------------------------------------

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    ANTHROPIC_API_KEY: str

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()
