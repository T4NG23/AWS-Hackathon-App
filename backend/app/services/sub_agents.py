from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional

import httpx

from ..core.config import Settings, get_settings
from ..models.schemas import User
from ..models.tools import NormalisedSchedule, ScheduleToolPayload


FUNCTION_SCHEMA: Dict[str, Any] = {
    "name": "record_schedule",
    "description": "Return the normalized schedule details so they can be stored in the database.",
    "parameters": {
        "type": "object",
        "properties": {
            "title": {"type": "string"},
            "due_at": {
                "type": "string",
                "description": "ISO 8601 UTC timestamp when the event or reminder should occur.",
            },
            "priority": {
                "type": "string",
                "enum": ["high", "medium", "low"],
            },
            "label": {"type": "string"},
            "notes": {"type": "string"},
        },
        "required": ["title"],
        "additionalProperties": False,
    },
}


def _build_messages(kind: str, user: User, payload: ScheduleToolPayload) -> list[Dict[str, Any]]:
    system_message = (
        "You are a background planning assistant for a dementia support voice assistant. Normalise the user's request into a structured schedule. "
        "If the user uses relative time (e.g. 'in 20 minutes', 'this afternoon', 'tonight'), convert it to an explicit UTC ISO timestamp for due_at. "
        "Prefer preserving existing fields but fill missing priority as 'medium' when unspecified."
    )
    user_message = (
        "Create a normalized representation for a {kind} for {name}. Request details: {details}. "
        "Return the function call payload only.".format(
            kind=kind,
            name=user.name,
            details=json.dumps(payload.model_dump(mode="json"), ensure_ascii=False),
        )
    )
    return [
        {"role": "system", "content": system_message},
        {"role": "user", "content": user_message},
    ]


async def normalise_schedule(
    kind: str,
    payload: ScheduleToolPayload,
    user: User,
    *,
    settings: Optional[Settings] = None,
) -> Optional[NormalisedSchedule]:
    settings = settings or get_settings()

    messages = _build_messages(kind, user, payload)
    request_body = {
        "model": settings.planner_model,
        "messages": messages,
        "tools": [{"type": "function", "function": FUNCTION_SCHEMA}],
        "tool_choice": {"type": "function", "function": {"name": FUNCTION_SCHEMA["name"]}},
    }

    headers = {
        "Authorization": f"Bearer {settings.openai_api_key}",
        "Content-Type": "application/json",
    }

    logger = logging.getLogger("assistant.sub_agents")
    try:
        logger.info("planner.call.start kind=%s payload=%s", kind, payload.model_dump(mode="json"))
    except Exception:
        pass

    async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
        response = await client.post(
            settings.openai_completions_url,
            headers=headers,
            json=request_body,
        )

    if response.status_code >= 400:
        try:
            logger.warning("planner.call.error kind=%s status=%s body=%s", kind, response.status_code, response.text)
        except Exception:
            pass
        return None

    data = response.json()
    choices = data.get("choices") or []
    if not choices:
        return None

    message = choices[0].get("message", {})
    tool_calls = message.get("tool_calls") or []
    if not tool_calls:
        try:
            logger.info("planner.call.no_tool_calls kind=%s", kind)
        except Exception:
            pass
        return None

    arguments = tool_calls[0].get("function", {}).get("arguments")
    if not arguments:
        try:
            logger.info("planner.call.no_arguments kind=%s", kind)
        except Exception:
            pass
        return None

    try:
        parsed: Dict[str, Any] = json.loads(arguments)
    except (TypeError, json.JSONDecodeError) as exc:
        try:
            logger.warning("planner.call.bad_json kind=%s error=%s raw=%s", kind, exc, arguments)
        except Exception:
            pass
        return None

    try:
        model_value = NormalisedSchedule.model_validate(parsed)
        try:
            logger.info("planner.call.success kind=%s normalised=%s", kind, model_value.model_dump(mode="json"))
        except Exception:
            pass
        return model_value
    except ValueError as exc:
        try:
            logger.warning("planner.call.validation_failed kind=%s error=%s parsed=%s", kind, exc, parsed)
        except Exception:
            pass
        return None
