from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session

from ...db.session import get_session
from ...models.assistant import (
    BehavioralNoteCreate,
    BehavioralNoteRead,
    ContextBehavioralNote,
    ContextReminder,
    ContextResponse,
    EventCreate,
    EventRead,
    ReminderCreate,
    ReminderRead,
)
from ...services.agent_tasks import enqueue_agent_task
from ...services.behavioral_notes import create_behavioral_note
from ...services.context import get_patient_context
from ...services.events import create_event
from ...services.patients import ensure_patient
from ...services.reminders import create_reminder

router = APIRouter(prefix="/assistant", tags=["assistant"])

_PATIENT_ID_MISSING_ERROR = "Patient record missing identifier"


def _require_identifier(value: Optional[int]) -> int:
    if value is None:
        raise HTTPException(status_code=500, detail=_PATIENT_ID_MISSING_ERROR)
    return value


@router.post("/events", response_model=EventRead, status_code=status.HTTP_201_CREATED)
def create_event_endpoint(
    payload: EventCreate,
    session: Session = Depends(get_session),
    patient_id: Optional[int] = None,
) -> EventRead:
    patient = ensure_patient(session, patient_id)
    patient_id_value = _require_identifier(patient.id)  # pragma: no cover - ensured by persistence layer

    event = create_event(
        session,
        patient_id=patient_id_value,
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        start_at=payload.start_at,
        end_at=payload.end_at,
        status="pending",
    )

    enqueue_agent_task(
        session,
        patient_id=patient_id_value,
        task_type="schedule_event",
        payload={"event_id": _require_identifier(event.id)},
    )

    return EventRead.model_validate(event, from_attributes=True)


@router.post("/reminders", response_model=ReminderRead, status_code=status.HTTP_201_CREATED)
def create_reminder_endpoint(
    payload: ReminderCreate,
    session: Session = Depends(get_session),
    patient_id: Optional[int] = None,
) -> ReminderRead:
    patient = ensure_patient(session, patient_id)
    patient_id_value = _require_identifier(patient.id)

    reminder = create_reminder(
        session,
        patient_id=patient_id_value,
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
        patient_id=patient_id_value,
        task_type="schedule_reminder",
        payload={"reminder_id": _require_identifier(reminder.id)},
    )

    return ReminderRead.model_validate(reminder, from_attributes=True)


@router.post(
    "/behavioral-notes",
    response_model=BehavioralNoteRead,
    status_code=status.HTTP_201_CREATED,
)
def create_behavioral_note_endpoint(
    payload: BehavioralNoteCreate,
    session: Session = Depends(get_session),
    patient_id: Optional[int] = None,
) -> BehavioralNoteRead:
    patient = ensure_patient(session, patient_id)
    patient_id_value = _require_identifier(patient.id)

    note = create_behavioral_note(
        session,
        patient_id=patient_id_value,
        note=payload.note,
        tags=payload.tags,
        metadata_data=payload.metadata,
        recorded_at=payload.recorded_at,
    )

    return BehavioralNoteRead.model_validate(note, from_attributes=True)


@router.get("/context", response_model=ContextResponse)
def read_context(
    session: Session = Depends(get_session),
    patient_id: Optional[int] = Query(default=None),
    reminders_limit: int = Query(default=5, ge=1, le=50),
    notes_limit: int = Query(default=5, ge=1, le=50),
) -> ContextResponse:
    patient, reminders, notes = get_patient_context(
        session,
        patient_id=patient_id,
        reminders_limit=reminders_limit,
        notes_limit=notes_limit,
    )

    patient_id_value = _require_identifier(patient.id)

    reminder_payload = [
        ContextReminder(
            id=_require_identifier(reminder.id),
            label=reminder.label,
            priority=reminder.priority,
            cadence=reminder.cadence,
            next_trigger_at=reminder.next_trigger_at,
            event_id=reminder.event_id,
            metadata=reminder.metadata_data,
        )
        for reminder in reminders
    ]

    note_payload = [
        ContextBehavioralNote(
            id=_require_identifier(note.id),
            note=note.note,
            tags=note.tags,
            recorded_at=note.recorded_at,
            metadata=note.metadata_data,
        )
        for note in notes
    ]

    return ContextResponse(
    patient_id=patient_id_value,
        patient_name=patient.full_name,
        timezone=patient.timezone,
        upcoming_reminders=reminder_payload,
        recent_behavioral_notes=note_payload,
    )
