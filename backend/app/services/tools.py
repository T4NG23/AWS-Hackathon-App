from __future__ import annotations

import inspect
from datetime import datetime
from typing import Any, Callable, Dict, Optional

from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException

from ..core.config import Settings
import logging
from ..models.tools import BehaviorNotePayload, ScheduleToolPayload, NormalisedSchedule
from ..models import schemas
from .users import resolve_user
from .repository import create_behavior_note, create_task, delete_task as repo_delete_task
from .scheduling import build_reminder_schedule
from .sub_agents import normalise_schedule

logger = logging.getLogger(__name__)

async def schedule_event(arguments: Dict[str, Any], settings: Settings) -> Dict[str, Any]:
    payload = ScheduleToolPayload.model_validate(arguments)
    user = resolve_user(payload.user_id, payload.device_contact, payload.user_name, settings=settings)

    normalised: Optional[NormalisedSchedule] = None
    try:
        normalised = await normalise_schedule("event", payload, user, settings=settings)
        if normalised:
            logger.info(
                "normalise_schedule success (event): title=%s due_at=%s priority=%s label=%s",
                normalised.title,
                normalised.due_at.isoformat() if normalised.due_at else None,
                normalised.priority,
                normalised.label,
            )
        else:
            logger.info("normalise_schedule returned None (event) - using raw payload")
    except Exception as exc:  # pragma: no cover - network or parse failure
        normalised = None
        logger.warning("normalise_schedule failed (event): %s", exc)

    # Overlay normalized fields if present (fallback to original payload)
    final_title = normalised.title if normalised and normalised.title else payload.title
    final_due_at = normalised.due_at if normalised and normalised.due_at else payload.due_at
    final_priority = normalised.priority if normalised and normalised.priority else payload.priority
    final_label = normalised.label if normalised and normalised.label else payload.label

    reminders = build_reminder_schedule(final_due_at, final_priority)
    task = create_task(
        schemas.TaskCreate(
            user_id=user.id,
            type="event",
            title=final_title,
            due_at=final_due_at,
            priority=final_priority,
            label=final_label,
        ),
        settings=settings,
    )
    return {
        "task_id": task.id,
        "title": task.title,
        "due_at": task.due_at.isoformat() if task.due_at else None,
        "reminders": reminders,
        "normalised": normalised.model_dump(mode="json") if normalised else None,
    }


async def schedule_reminder(arguments: Dict[str, Any], settings: Settings) -> Dict[str, Any]:
    payload = ScheduleToolPayload.model_validate(arguments)
    user = resolve_user(payload.user_id, payload.device_contact, payload.user_name, settings=settings)
    normalised: Optional[NormalisedSchedule] = None
    try:
        normalised = await normalise_schedule("reminder", payload, user, settings=settings)
        if normalised:
            logger.info(
                "normalise_schedule success (reminder): title=%s due_at=%s priority=%s label=%s",
                normalised.title,
                normalised.due_at.isoformat() if normalised.due_at else None,
                normalised.priority,
                normalised.label,
            )
        else:
            logger.info("normalise_schedule returned None (reminder) - using raw payload")
    except Exception as exc:  # pragma: no cover
        normalised = None
        logger.warning("normalise_schedule failed (reminder): %s", exc)

    final_title = normalised.title if normalised and normalised.title else payload.title
    final_due_at = normalised.due_at if normalised and normalised.due_at else payload.due_at
    final_priority = normalised.priority if normalised and normalised.priority else payload.priority
    final_label = normalised.label if normalised and normalised.label else payload.label

    reminders = build_reminder_schedule(final_due_at, final_priority)
    task = create_task(
        schemas.TaskCreate(
            user_id=user.id,
            type="reminder",
            title=final_title,
            due_at=final_due_at,
            priority=final_priority,
            label=final_label,
        ),
        settings=settings,
    )
    return {
        "task_id": task.id,
        "title": task.title,
        "due_at": task.due_at.isoformat() if task.due_at else None,
        "reminders": reminders,
        "normalised": normalised.model_dump(mode="json") if normalised else None,
    }


def take_behavior_note(arguments: Dict[str, Any], settings: Settings) -> Dict[str, Any]:
    payload = BehaviorNotePayload.model_validate(arguments)
    user = resolve_user(payload.user_id, payload.device_contact, payload.user_name, settings=settings)
    note = create_behavior_note(
        schemas.BehaviorNoteCreate(user_id=user.id, note_text=payload.note_text),
        settings=settings,
    )
    return {"note_id": note.id, "created_at": note.created_at.isoformat()}


def delete_task(arguments: Dict[str, Any], settings: Settings) -> Dict[str, Any]:
    task_id = arguments.get("task_id")
    if not isinstance(task_id, int):
        raise HTTPException(status_code=400, detail="task_id (int) is required")
    user = resolve_user(arguments.get("user_id"), arguments.get("device_contact"), arguments.get("user_name"), settings=settings)
    deleted = repo_delete_task(task_id, user.id, settings=settings)
    if not deleted:
        raise HTTPException(status_code=404, detail="Task not found or not owned by user.")
    return {"task_id": task_id, "deleted": True}


TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "schedule_event",
        "description": "Create an event with a title and optional due date, priority, and label.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "due_at": {"type": "string", "description": "ISO 8601 timestamp in UTC"},
                "priority": {"type": "string", "enum": ["high", "medium", "low"]},
                "label": {"type": "string"},
                "user_id": {"type": "integer"},
                "device_contact": {"type": "string"},
                "user_name": {"type": "string"},
            },
            "required": ["title"],
        },
    },
    {
        "type": "function",
        "name": "schedule_reminder",
        "description": "Create a reminder task similar to events but with reminder scheduling heuristics.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "due_at": {"type": "string", "description": "ISO 8601 timestamp in UTC"},
                "priority": {"type": "string", "enum": ["high", "medium", "low"]},
                "label": {"type": "string"},
                "user_id": {"type": "integer"},
                "device_contact": {"type": "string"},
                "user_name": {"type": "string"},
            },
            "required": ["title"],
        },
    },
    {
        "type": "function",
        "name": "take_behavior_note",
        "description": "Record an observation or behavioral note about the user.",
        "parameters": {
            "type": "object",
            "properties": {
                "note_text": {"type": "string"},
                "user_id": {"type": "integer"},
                "device_contact": {"type": "string"},
                "user_name": {"type": "string"},
            },
            "required": ["note_text"],
        },
    },
    {
        "type": "function",
        "name": "delete_task",
        "description": "Delete a previously scheduled event or reminder by its task_id.",
        "parameters": {
            "type": "object",
            "properties": {
                "task_id": {"type": "integer"},
                "user_id": {"type": "integer"},
                "device_contact": {"type": "string"},
                "user_name": {"type": "string"},
            },
            "required": ["task_id"],
        },
    },
]


TOOL_REGISTRY: Dict[str, Callable[..., Any]] = {
    "schedule_event": schedule_event,
    "schedule_reminder": schedule_reminder,
    "take_behavior_note": take_behavior_note,
    "delete_task": delete_task,
}


async def execute_tool(name: str, arguments: Dict[str, Any], *, settings: Settings) -> Any:
    """Invoke a registered tool function, awaiting if needed."""

    handler = TOOL_REGISTRY.get(name)
    if handler is None:
        raise HTTPException(status_code=404, detail=f"Tool '{name}' is not registered.")

    try:
        logger.info("tool.call.start name=%s arguments=%s", name, arguments)
    except Exception:
        pass

    try:
        # Pass settings explicitly for tool handlers needing DB/user resolution.
        result = handler(arguments, settings)  # type: ignore[arg-type]
    except TypeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid arguments for tool '{name}': {exc}") from exc

    if inspect.isawaitable(result):
        result = await result  # type: ignore[no-any-return]

    try:
        logger.info("tool.call.end name=%s result=%s", name, result)
    except Exception:
        pass

    return result
