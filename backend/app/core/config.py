from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from pydantic import BaseModel, Field

# Resolve the project base directory and eagerly load environment variables so they are
# available to all modules that rely on configuration.
BASE_DIR = Path(__file__).resolve().parent.parent.parent.parent
load_dotenv(BASE_DIR / ".env")

_DATA_DIR = BASE_DIR / "data"


_OPENAI_REALTIME_URL = "https://api.openai.com/v1/realtime/sessions"
_DEFAULT_MODEL = "gpt-4o-realtime-preview-2024-12-17"
_DEFAULT_VOICE = "verse"
_DEFAULT_INSTRUCTIONS = (
    "You are an engaging, helpful assistant. Keep responses concise unless asked to "
    "elaborate. Call the provided tools whenever they can improve your answer."
)
_DEFAULT_MODALITIES = ["text", "audio"]
_DEFAULT_TOOL_CHOICE = "auto"
_DEFAULT_TURN_DETECTION: Dict[str, Any] = {
    "type": "semantic_vad",
    "create_response": True,
    "interrupt_response": True,
    "eagerness": "auto",
}


def _default_database_url() -> str:
    db_path = _DATA_DIR / "assistant.db"
    return f"sqlite:///{db_path}".replace("\\", "/")


class Settings(BaseModel):
    """Centralised application settings derived from environment variables."""

    base_dir: Path = Field(default=BASE_DIR)
    data_dir: Path = Field(default_factory=lambda: _DATA_DIR)
    frontend_dir: Path = Field(default_factory=lambda: BASE_DIR / "frontend")
    index_file: Path = Field(default_factory=lambda: (BASE_DIR / "frontend" / "index.html"))

    openai_api_key: str
    openai_realtime_url: str = Field(default=_OPENAI_REALTIME_URL)
    realtime_model: str = Field(default=_DEFAULT_MODEL)

    default_voice: str = Field(default=_DEFAULT_VOICE)
    default_instructions: str = Field(default=_DEFAULT_INSTRUCTIONS)
    default_modalities: List[str] = Field(default_factory=lambda: list(_DEFAULT_MODALITIES))
    default_tool_choice: Optional[str] = Field(default=_DEFAULT_TOOL_CHOICE)

    allowed_origins: List[str] = Field(default_factory=list)
    request_timeout_seconds: float = Field(default=10.0)

    turn_detection: Dict[str, Any] = Field(default_factory=lambda: dict(_DEFAULT_TURN_DETECTION))
    database_url: str = Field(default_factory=_default_database_url)
    database_echo: bool = Field(default=False)

    class Config:
        arbitrary_types_allowed = True


def _parse_allowed_origins(raw: Optional[str]) -> List[str]:
    if not raw:
        return ["http://localhost:8000"]
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or ["http://localhost:8000"]


def _parse_modalities(raw: Optional[str]) -> List[str]:
    if not raw:
        return list(_DEFAULT_MODALITIES)
    values = [value.strip() for value in raw.split(",") if value.strip()]
    return values or list(_DEFAULT_MODALITIES)


def _parse_bool(raw: Optional[str], *, default: bool) -> bool:
    if raw is None:
        return default
    return raw.lower() in {"1", "true", "yes", "on"}


def _build_turn_detection() -> Dict[str, Any]:
    mode = os.getenv("OPENAI_TURN_DETECTION_TYPE", _DEFAULT_TURN_DETECTION["type"])
    eagerness = os.getenv("OPENAI_TURN_DETECTION_EAGERNESS", _DEFAULT_TURN_DETECTION["eagerness"])
    create_response = _parse_bool(
        os.getenv("OPENAI_TURN_DETECTION_CREATE_RESPONSE"),
        default=_DEFAULT_TURN_DETECTION["create_response"],
    )
    interrupt_response = _parse_bool(
        os.getenv("OPENAI_TURN_DETECTION_INTERRUPT_RESPONSE"),
        default=_DEFAULT_TURN_DETECTION["interrupt_response"],
    )

    return {
        "type": mode,
        "create_response": create_response,
        "interrupt_response": interrupt_response,
        "eagerness": eagerness,
    }


def _load_settings() -> Settings:
    openai_api_key = os.getenv("OPENAI_API_KEY")
    if not openai_api_key:
        raise RuntimeError(
            "OPENAI_API_KEY is not set. Configure it in the project .env file before starting the server."
        )

    realtime_model = os.getenv("OPENAI_REALTIME_MODEL", _DEFAULT_MODEL)
    default_voice = os.getenv("OPENAI_REALTIME_VOICE", _DEFAULT_VOICE)
    default_instructions = os.getenv("OPENAI_REALTIME_INSTRUCTIONS", _DEFAULT_INSTRUCTIONS)
    default_modalities = _parse_modalities(os.getenv("OPENAI_REALTIME_MODALITIES"))

    raw_tool_choice = os.getenv("OPENAI_REALTIME_TOOL_CHOICE", _DEFAULT_TOOL_CHOICE)
    tool_choice = raw_tool_choice.strip().lower() if raw_tool_choice else None

    settings = Settings(
        openai_api_key=openai_api_key,
        realtime_model=realtime_model,
        default_voice=default_voice,
        default_instructions=default_instructions,
        default_modalities=default_modalities,
        default_tool_choice=tool_choice,
        allowed_origins=_parse_allowed_origins(os.getenv("ALLOWED_ORIGINS")),
        turn_detection=_build_turn_detection(),
        database_url=os.getenv("DATABASE_URL", _default_database_url()),
        database_echo=_parse_bool(os.getenv("DATABASE_ECHO"), default=False),
    )

    settings.data_dir.mkdir(parents=True, exist_ok=True)

    return settings


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance for use across the application."""

    return _load_settings()
