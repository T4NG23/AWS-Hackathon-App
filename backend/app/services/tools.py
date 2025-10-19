from __future__ import annotations

import inspect
from typing import Any, Callable, Dict

from fastapi import HTTPException
from pydantic import ValidationError

from ..db.session import open_session
from ..models.assistant import (
    PATIENT_OVERRIDE_DESCRIPTION,
    BehavioralNoteRead,
    BehavioralNoteToolArgs,
    EventRead,
    ReminderRead,
    ScheduleEventToolArgs,
    ScheduleReminderToolArgs,
)
PATIENT_ID_ERROR = "Patient record missing identifier"
from .agent_tasks import enqueue_agent_task
from .behavioral_notes import create_behavioral_note
from .events import create_event
from .patients import ensure_patient
from .reminders import create_reminder


def _serialize_event(event) -> Dict[str, Any]:
    return EventRead.model_validate(event, from_attributes=True).model_dump()


def _serialize_reminder(reminder) -> Dict[str, Any]:
    return ReminderRead.model_validate(reminder, from_attributes=True).model_dump()


def _serialize_note(note) -> Dict[str, Any]:
    return BehavioralNoteRead.model_validate(note, from_attributes=True).model_dump()


def schedule_event_tool(**raw: Any) -> Dict[str, Any]:
    payload = ScheduleEventToolArgs.model_validate(raw)

    with open_session() as session:
        patient = ensure_patient(session, payload.patient_id)
        patient_id = patient.id
        if patient_id is None:  # pragma: no cover - defensive guard
            raise ValueError(PATIENT_ID_ERROR)

        event = create_event(
            session,
            patient_id=patient_id,
            title=payload.title,
            description=payload.description,
            priority=payload.priority,
            start_at=payload.start_at,
            end_at=payload.end_at,
            status="pending",
        )

        enqueue_agent_task(
            session,
            patient_id=patient_id,
            task_type="schedule_event",
            payload={"event_id": event.id},
        )

        return {
            "message": f"Event '{event.title}' recorded for {patient.full_name}.",
            "event": _serialize_event(event),
        }


def schedule_reminder_tool(**raw: Any) -> Dict[str, Any]:
    payload = ScheduleReminderToolArgs.model_validate(raw)

    with open_session() as session:
        patient = ensure_patient(session, payload.patient_id)
        patient_id = patient.id
        if patient_id is None:  # pragma: no cover - defensive guard
            raise ValueError(PATIENT_ID_ERROR)

        reminder = create_reminder(
            session,
            patient_id=patient_id,
            label=payload.label,
            priority=payload.priority,
            cadence=payload.cadence,
            next_trigger_at=payload.next_trigger_at,
            last_triggered_at=payload.last_triggered_at,
            event_id=payload.event_id,
            metadata_data=payload.metadata,
        )

        enqueue_agent_task(
            session,
            patient_id=patient_id,
            task_type="schedule_reminder",
            payload={"reminder_id": reminder.id},
        )

        return {
            "message": f"Reminder '{reminder.label}' queued for agent review.",
            "reminder": _serialize_reminder(reminder),
        }


def take_behavioral_note_tool(**raw: Any) -> Dict[str, Any]:
    payload = BehavioralNoteToolArgs.model_validate(raw)

    with open_session() as session:
        patient = ensure_patient(session, payload.patient_id)
        patient_id = patient.id
        if patient_id is None:  # pragma: no cover - defensive guard
            raise ValueError(PATIENT_ID_ERROR)

        note = create_behavioral_note(
            session,
            patient_id=patient_id,
            note=payload.note,
            tags=payload.tags,
            metadata=payload.metadata,
            recorded_at=payload.recorded_at,
        )

        return {
            "message": "Behavioral note captured.",
            "note": _serialize_note(note),
        }


TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "schedule_event",
        "description": "Capture a new event request to be finalized by the scheduling agent.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Title of the event."},
                "description": {"type": "string", "description": "Optional description."},
                "priority": {
                    "type": "string",
                    "enum": ["low", "medium", "high"],
                    "description": "Event priority label.",
                },
                "start_at": {
                    "type": "string",
                    "description": "ISO-8601 timestamp for when the event should start.",
                },
                "end_at": {
                    "type": "string",
                    "description": "Optional ISO-8601 timestamp when the event ends.",
                },
                "patient_id": {
                    "type": "integer",
                    "description": PATIENT_OVERRIDE_DESCRIPTION,
                },
            },
            "required": ["title"],
        },
    },
    {
        "type": "function",
        "name": "schedule_reminder",
        "description": "Record a reminder request for the scheduling agent to prioritize.",
        "parameters": {
            "type": "object",
            "properties": {
                "label": {"type": "string", "description": "Reminder phrase."},
                "priority": {
                    "type": "string",
                    "enum": ["low", "medium", "high"],
                    "description": "Reminder priority label.",
                },
                "cadence": {
                    "type": "string",
                    "description": "Human readable cadence (e.g. 'once', 'daily 8am').",
                },
                "next_trigger_at": {
                    "type": "string",
                    "description": "ISO-8601 timestamp for the next reminder occurrence.",
                },
                "last_triggered_at": {
                    "type": "string",
                    "description": "ISO-8601 timestamp for the most recent reminder trigger.",
                },
                "event_id": {
                    "type": "integer",
                    "description": "Associated event identifier, if applicable.",
                },
                "metadata": {
                    "type": "object",
                    "description": "Additional structured metadata supplied by the assistant.",
                },
                "patient_id": {
                    "type": "integer",
                    "description": PATIENT_OVERRIDE_DESCRIPTION,
                },
            },
            "required": ["label"],
        },
    },
    {
        "type": "function",
        "name": "take_behavioral_note",
        "description": "Persist a behavioral observation about the patient.",
        "parameters": {
            "type": "object",
            "properties": {
                "note": {"type": "string", "description": "Observation text."},
                "tags": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Optional tags describing the note.",
                },
                "metadata": {
                    "type": "object",
                    "description": "Structured metadata from the assistant.",
                },
                "recorded_at": {
                    "type": "string",
                    "description": "ISO-8601 timestamp for when the behavior occurred.",
                },
                "patient_id": {
                    "type": "integer",
                    "description": PATIENT_OVERRIDE_DESCRIPTION,
                },
            },
            "required": ["note"],
        },
    },
]


TOOL_REGISTRY: Dict[str, Callable[..., Any]] = {
    "schedule_event": schedule_event_tool,
    "schedule_reminder": schedule_reminder_tool,
    "take_behavioral_note": take_behavioral_note_tool,
}


async def execute_tool(name: str, arguments: Dict[str, Any]) -> Any:
    """Invoke a registered tool function, awaiting if needed."""

    handler = TOOL_REGISTRY.get(name)
    if handler is None:
        raise HTTPException(status_code=404, detail=f"Tool '{name}' is not registered.")

    try:
        result = handler(**arguments)
    except TypeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid arguments for tool '{name}': {exc}") from exc
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=exc.errors()) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if inspect.isawaitable(result):
        return await result  # type: ignore[no-any-return]

    return result
