from __future__ import annotations

from typing import Any, Dict, Optional, Tuple
from datetime import datetime, timezone
import os

import httpx
from fastapi import HTTPException

from ..core.config import Settings
from ..models.session import SessionRequest, SessionResponse
from ..models.schemas import Task
from .repository import list_behavior_notes, list_tasks
from .users import resolve_user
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


def _summarise_tasks(tasks: list[Task]) -> str:
    if not tasks:
        return "No scheduled tasks yet. Encourage the user to add one."

    lines: list[str] = []
    for task in tasks[:5]:
        due_text = task.due_at.isoformat() if task.due_at else "unscheduled"
        label = f" [{task.label}]" if task.label else ""
        priority = f" (priority: {task.priority})" if task.priority else ""
        lines.append(f"- {task.title}{label}{priority} due {due_text}")

    return "\n".join(lines)


def _build_user_context(request: SessionRequest, settings: Settings) -> Tuple[str, int]:
    user = resolve_user(request.user_id, request.device_contact, request.user_name, settings=settings)
    tasks = list_tasks(user.id, settings=settings)
    notes = list_behavior_notes(user.id, settings=settings)

    context_lines = [f"User name: {user.name}"]
    # Timezone & current time context (fallback to UTC if not provided via env)
    tz_name = os.getenv("USER_TIMEZONE", "EST")
    try:
        now_local = datetime.now(timezone.utc).astimezone()
    except Exception:
        now_local = datetime.now(timezone.utc)
    now_utc = datetime.now(timezone.utc)
    context_lines.append(
        "Current time info:\n" +
        f"- Local (system) time: {now_local.isoformat()}\n" +
        f"- UTC time: {now_utc.isoformat()}\n" +
        f"- User timezone preference: {tz_name}\n" +
        "You can interpret phrases like 'in 20 minutes', 'this afternoon', 'tomorrow morning'. If relative, compute an explicit UTC timestamp for due_at."
    )
    context_lines.append("Upcoming items:\n" + _summarise_tasks(tasks))

    if notes:
        recent_notes = "\n".join(f"- {note.note_text} ({note.created_at.isoformat()})" for note in notes[:5])
        context_lines.append("Recent notes:\n" + recent_notes)

    return "\n\n".join(context_lines), user.id


def _build_payload(request: SessionRequest, settings: Settings) -> Tuple[Dict[str, Any], int]:
    context_text, user_id = _build_user_context(request, settings)
    payload: Dict[str, Any] = {
        "model": settings.realtime_model,
        "voice": _resolve_voice(request, settings),
        "instructions": _resolve_instructions(request, settings),
        "modalities": _resolve_modalities(request, settings),
        "tools": TOOL_DEFINITIONS,
        "turn_detection": settings.turn_detection,
    }

    payload["instructions"] = payload["instructions"] + "\n\n" + context_text

    tool_choice = _resolve_tool_choice(request, settings)
    if tool_choice and tool_choice != "none":
        payload["tool_choice"] = tool_choice

    return payload, user_id


async def create_realtime_session(request: SessionRequest, settings: Settings) -> SessionResponse:
    payload, user_id = _build_payload(request, settings)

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
        user_id=user_id,
    )
