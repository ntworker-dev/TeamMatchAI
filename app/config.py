from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "TeamMatchAI API"
    debug: bool = True
    api_v1_prefix: str = "/api/v1"

    # DeepSeek API (через Freepay)
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.freepay.space/v1"
    deepseek_model: str = "deepseek-flash"
    max_history_messages: int = 20

    # SQLite
    database_url: str = "sqlite:///./teammatch.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
