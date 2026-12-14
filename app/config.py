from typing import Literal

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

    # HeadHunter API / Test Dataset
    hh_mode: Literal["test", "real"] = "test"
    hh_api_base_url: str = "https://api.hh.ru"
    hh_access_token: str = ""
    hh_user_agent: str = "TeamMatchAI/1.0 (contact@example.com)"
    hh_dataset_path: str = "data/resumes.json"
    hh_max_candidates_per_role: int = 3

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
