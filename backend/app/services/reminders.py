from __future__ import annotations

from datetime import datetime
from typing import Dict, Iterable, Optional

from sqlmodel import Session, select

from ..db.models import Reminder


def create_reminder(
    session: Session,
    *,
    patient_id: int,
    label: str,
    priority: str,
    cadence: str,
    next_trigger_at: Optional[datetime],
    last_triggered_at: Optional[datetime],
    event_id: Optional[int],
    metadata_data: Optional[Dict],
) -> Reminder:
    reminder = Reminder(
        patient_id=patient_id,
        label=label,
        priority=priority,
        cadence=cadence,
        next_trigger_at=next_trigger_at,
        last_triggered_at=last_triggered_at,
        event_id=event_id,
        metadata_data=dict(metadata_data or {}),
    )
    session.add(reminder)
    session.flush()
    session.refresh(reminder)
    return reminder


def list_upcoming_reminders(
    session: Session,
    *,
    patient_id: int,
    limit: int = 10,
) -> Iterable[Reminder]:
    statement = (
        select(Reminder)
        .where(Reminder.patient_id == patient_id)
        .order_by(Reminder.next_trigger_at, Reminder.created_at)
        .limit(limit)
    )
    return session.exec(statement).all()
