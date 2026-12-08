from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://finance:finance@localhost:5432/finance"
    cors_origins: list[str] = ["http://localhost:5173"]
    rates_provider_url: str = "https://api.frankfurter.app"
    rates_provider_timeout_seconds: float = 5.0


settings = Settings()
