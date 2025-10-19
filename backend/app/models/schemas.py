from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


Priority = Literal["high", "medium", "low"]
TaskType = Literal["event", "reminder"]


class UserCreate(BaseModel):
    name: str
    device_contact: Optional[str] = None


class User(BaseModel):
    id: int
    name: str
    device_contact: Optional[str] = None


class TaskCreate(BaseModel):
    user_id: int
    type: TaskType
    title: str
    due_at: Optional[datetime] = Field(default=None, description="ISO 8601 timestamp in UTC")
    priority: Optional[Priority] = None
    label: Optional[str] = None


class Task(TaskCreate):
    id: int
    created_at: datetime


class TaskRequest(BaseModel):
    title: str
    type: TaskType = Field(default="event")
    due_at: Optional[datetime] = Field(default=None, description="ISO 8601 timestamp in UTC")
    priority: Optional[Priority] = None
    label: Optional[str] = None
    user_id: Optional[int] = None
    device_contact: Optional[str] = None
    user_name: Optional[str] = None


class BehaviorNoteCreate(BaseModel):
    user_id: int
    note_text: str


class BehaviorNote(BehaviorNoteCreate):
    id: int
    created_at: datetime


class BehaviorNoteRequest(BaseModel):
    note_text: str
    user_id: Optional[int] = None
    device_contact: Optional[str] = None
    user_name: Optional[str] = None
