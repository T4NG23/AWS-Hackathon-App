from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


PriorityLabel = Literal["low", "medium", "high"]
PATIENT_OVERRIDE_DESCRIPTION = "Optional explicit patient id override."


def _parse_datetime(value: Optional[Any]) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value
    if isinstance(value, (int, float)):
        return datetime.fromtimestamp(value, tz=timezone.utc)
    if isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError as exc:  # pragma: no cover - defensive branch
            raise ValueError(f"Invalid datetime format: {value}") from exc
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    raise ValueError(f"Unsupported datetime value: {value!r}")


class EventCreate(BaseModel):
    title: str = Field(..., description="Short description of the event.")
    description: Optional[str] = Field(default=None, description="Additional context for the event.")
    priority: PriorityLabel = Field(default="medium", description="Priority label such as low, medium, or high.")
    start_at: Optional[datetime] = Field(default=None, description="When the event should start.")
    end_at: Optional[datetime] = Field(default=None, description="Optional end time for the event.")

    @field_validator("start_at", "end_at", mode="before")
    @classmethod
    def _validate_datetime(cls, value: Optional[Any]) -> Optional[datetime]:
        return _parse_datetime(value)


class EventRead(EventCreate):
    id: int
    patient_id: int
    status: str
    created_at: datetime
    updated_at: datetime


class ScheduleEventToolArgs(EventCreate):
    patient_id: Optional[int] = Field(default=None, description=PATIENT_OVERRIDE_DESCRIPTION)


class ReminderCreate(BaseModel):
    label: str = Field(..., description="What the reminder should say.")
    priority: PriorityLabel = Field(default="medium", description="Reminder priority label.")
    cadence: str = Field(default="once", description="Human readable cadence such as 'once' or 'daily'.")
    next_trigger_at: Optional[datetime] = Field(default=None, description="When to trigger next.")
    last_triggered_at: Optional[datetime] = Field(default=None, description="When the reminder last fired.")
    event_id: Optional[int] = Field(default=None, description="Associated event id, if any.")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional structured metadata.")


class ReminderRead(ReminderCreate):
    id: int
    patient_id: int
    created_at: datetime
    updated_at: datetime


class ScheduleReminderToolArgs(ReminderCreate):
    patient_id: Optional[int] = Field(default=None, description=PATIENT_OVERRIDE_DESCRIPTION)


class BehavioralNoteCreate(BaseModel):
    note: str = Field(..., description="Observation about the patient's behavior.")
    tags: List[str] = Field(default_factory=list, description="Optional tags to help categorize the note.")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Structured metadata about the note.")
    recorded_at: Optional[datetime] = Field(default=None, description="When the behavior was observed.")

    @field_validator("recorded_at", mode="before")
    @classmethod
    def _validate_recorded_at(cls, value: Optional[Any]) -> Optional[datetime]:
        return _parse_datetime(value)


class BehavioralNoteRead(BehavioralNoteCreate):
    id: int
    patient_id: int
    created_at: datetime


class BehavioralNoteToolArgs(BehavioralNoteCreate):
    patient_id: Optional[int] = Field(default=None, description=PATIENT_OVERRIDE_DESCRIPTION)


class ContextReminder(BaseModel):
    id: int
    label: str
    priority: str
    cadence: str
    next_trigger_at: Optional[datetime]
    event_id: Optional[int]
    metadata: Dict[str, Any]


class ContextBehavioralNote(BaseModel):
    id: int
    note: str
    tags: List[str]
    recorded_at: datetime
    metadata: Dict[str, Any]


class ContextResponse(BaseModel):
    patient_id: int
    patient_name: str
    timezone: str
    upcoming_reminders: List[ContextReminder]
    recent_behavioral_notes: List[ContextBehavioralNote]
