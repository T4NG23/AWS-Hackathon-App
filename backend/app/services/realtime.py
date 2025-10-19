from __future__ import annotations

from typing import Any, Dict, Optional

import httpx
from fastapi import HTTPException

from ..core.config import Settings
from ..models.session import SessionRequest, SessionResponse
from .tools import TOOL_DEFINITIONS


def _resolve_instructions(request: SessionRequest, settings: Settings) -> str:
    return (request.instructions or settings.default_instructions).strip() or settings.default_instructions


def _resolve_voice(request: SessionRequest, settings: Settings) -> str:
    return (request.voice or settings.default_voice).strip() or settings.default_voice


def _resolve_modalities(request: SessionRequest, settings: Settings) -> list[str]:
    if request.modalities:
        return [str(value) for value in request.modalities]
    return list(settings.default_modalities)


def _resolve_tool_choice(request: SessionRequest, settings: Settings) -> Optional[str]:
    if request.tool_choice:
        return request.tool_choice
    return settings.default_tool_choice


def _build_payload(
    request: SessionRequest,
    settings: Settings,
    *,
    context_summary: Optional[str] = None,
) -> Dict[str, Any]:
    instructions = _resolve_instructions(request, settings)
    if context_summary:
        instructions = (
            f"{instructions}\n\nContext for this call:\n{context_summary}".strip()
        )

    payload: Dict[str, Any] = {
        "model": settings.realtime_model,
        "voice": _resolve_voice(request, settings),
        "instructions": instructions,
        "modalities": _resolve_modalities(request, settings),
        "tools": TOOL_DEFINITIONS,
        "turn_detection": settings.turn_detection,
    }

    tool_choice = _resolve_tool_choice(request, settings)
    if tool_choice and tool_choice != "none":
        payload["tool_choice"] = tool_choice

    return payload


async def create_realtime_session(
    request: SessionRequest,
    settings: Settings,
    *,
    context_summary: Optional[str] = None,
) -> SessionResponse:
    payload = _build_payload(request, settings, context_summary=context_summary)

    headers = {
        "Authorization": f"Bearer {settings.openai_api_key}",
        "OpenAI-Beta": "realtime=v1",
    }

    async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
        try:
            response = await client.post(
                settings.openai_realtime_url,
                headers=headers,
                json=payload,
            )
        except httpx.HTTPError as exc:  # pragma: no cover - network failure path
            raise HTTPException(status_code=502, detail=f"Failed to reach OpenAI: {exc!s}") from exc

    if response.status_code >= 400:
        raise HTTPException(status_code=response.status_code, detail=response.text)

    data = response.json()

    client_secret = data.get("client_secret")
    if not client_secret or "value" not in client_secret:
        raise HTTPException(status_code=502, detail="OpenAI response missing session credentials.")

    return SessionResponse(
        id=data.get("id", ""),
        model=data.get("model", settings.realtime_model),
        client_secret=client_secret,
        expires_at=client_secret.get("expires_at"),
    )
