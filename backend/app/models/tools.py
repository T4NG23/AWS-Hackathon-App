from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from .schemas import Priority


class ScheduleToolPayload(BaseModel):
    title: str
    due_at: Optional[datetime] = Field(default=None, description="Target time in ISO 8601 format.")
    priority: Optional[Priority] = None
    label: Optional[str] = None
    notes: Optional[str] = None
    user_id: Optional[int] = None
    device_contact: Optional[str] = None
    user_name: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class NormalisedSchedule(BaseModel):
    title: str
    due_at: Optional[datetime] = None
    priority: Optional[Priority] = None
    label: Optional[str] = None
    notes: Optional[str] = None


class BehaviorNotePayload(BaseModel):
    note_text: str = Field(min_length=1)
    user_id: Optional[int] = None
    device_contact: Optional[str] = None
    user_name: Optional[str] = None
