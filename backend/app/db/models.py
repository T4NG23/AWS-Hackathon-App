from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy import Column
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import Mapped, relationship
from sqlmodel import Field, SQLModel

PATIENTS_TABLE = "patients"
EVENTS_TABLE = "events"
REMINDERS_TABLE = "reminders"
NOTES_TABLE = "behavioral_notes"
AGENT_TASKS_TABLE = "agent_tasks"

PATIENT_ID_FK = f"{PATIENTS_TABLE}.id"
EVENT_ID_FK = f"{EVENTS_TABLE}.id"
REMINDER_ID_FK = f"{REMINDERS_TABLE}.id"


class Patient(SQLModel, table=True):  # type: ignore[misc]
    """Represents a single patient within the assistant ecosystem."""

    __tablename__ = PATIENTS_TABLE

    id: Optional[int] = Field(default=None, primary_key=True)
    full_name: str = Field(default="Primary Patient", index=True)
    timezone: str = Field(default="UTC")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    events: Mapped[list["Event"]] = relationship(back_populates="patient")
    reminders: Mapped[list["Reminder"]] = relationship(back_populates="patient")
    notes: Mapped[list["BehavioralNote"]] = relationship(back_populates="patient")
    tasks: Mapped[list["AgentTask"]] = relationship(back_populates="patient")


class Event(SQLModel, table=True):  # type: ignore[misc]
    """High-level schedule entry requested by the patient or caregiver."""

    __tablename__ = EVENTS_TABLE

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(foreign_key=PATIENT_ID_FK, index=True)
    title: str = Field(max_length=255)
    description: Optional[str] = Field(default=None)
    priority: str = Field(default="medium", max_length=32)
    start_at: Optional[datetime] = Field(default=None, index=True)
    end_at: Optional[datetime] = Field(default=None)
    status: str = Field(default="pending", max_length=32)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    patient: Mapped[Optional["Patient"]] = relationship(back_populates="events")
    reminders: Mapped[list["Reminder"]] = relationship(back_populates="event")


class Reminder(SQLModel, table=True):  # type: ignore[misc]
    """Reminder entries optionally linked to an event."""

    __tablename__ = REMINDERS_TABLE

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(foreign_key=PATIENT_ID_FK, index=True)
    event_id: Optional[int] = Field(default=None, foreign_key=EVENT_ID_FK, index=True)
    label: str = Field(max_length=255)
    priority: str = Field(default="medium", max_length=32)
    cadence: str = Field(default="once", max_length=64, description="Human readable schedule description")
    next_trigger_at: Optional[datetime] = Field(default=None, index=True)
    last_triggered_at: Optional[datetime] = Field(default=None)
    metadata_data: Dict[str, Any] = Field(
        default_factory=dict,
        sa_column=Column("metadata", JSON, nullable=False, default=dict),
    )
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    patient: Mapped[Optional["Patient"]] = relationship(back_populates="reminders")
    event: Mapped[Optional["Event"]] = relationship(back_populates="reminders")


class BehavioralNote(SQLModel, table=True):  # type: ignore[misc]
    """Free-form notes captured about the patient's behavior or wellbeing."""

    __tablename__ = NOTES_TABLE

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(foreign_key=PATIENT_ID_FK, index=True)
    note: str
    tags: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False, default=list))
    metadata_data: Dict[str, Any] = Field(
        default_factory=dict,
        sa_column=Column("metadata", JSON, nullable=False, default=dict),
    )
    recorded_at: datetime = Field(default_factory=datetime.utcnow, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    patient: Mapped[Optional["Patient"]] = relationship(back_populates="notes")


class AgentTask(SQLModel, table=True):  # type: ignore[misc]
    """Represents background work for the scheduling sub-agent to process."""

    __tablename__ = AGENT_TASKS_TABLE

    id: Optional[int] = Field(default=None, primary_key=True)
    patient_id: int = Field(foreign_key=PATIENT_ID_FK, index=True)
    task_type: str = Field(max_length=64, index=True)
    status: str = Field(default="queued", max_length=32, index=True)
    payload: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False, default=dict))
    result: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON, nullable=False, default=dict))
    error: Optional[str] = Field(default=None)
    related_event_id: Optional[int] = Field(default=None, foreign_key=EVENT_ID_FK)
    related_reminder_id: Optional[int] = Field(default=None, foreign_key=REMINDER_ID_FK)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    patient: Mapped[Optional["Patient"]] = relationship(back_populates="tasks")
