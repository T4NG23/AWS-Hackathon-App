from __future__ import annotations

from datetime import datetime
from typing import Iterable, Optional

from sqlmodel import Session, select

from ..db.models import Event


def create_event(
    session: Session,
    *,
    patient_id: int,
    title: str,
    description: Optional[str],
    priority: str,
    start_at: Optional[datetime],
    end_at: Optional[datetime],
    status: str = "pending",
) -> Event:
    event = Event(
        patient_id=patient_id,
        title=title,
        description=description,
        priority=priority,
        start_at=start_at,
        end_at=end_at,
        status=status,
    )
    session.add(event)
    session.flush()
    session.refresh(event)
    return event


def list_events(session: Session, *, patient_id: int, limit: int = 20) -> Iterable[Event]:
    statement = (
        select(Event)
        .where(Event.patient_id == patient_id)
        .order_by(Event.start_at, Event.created_at)
        .limit(limit)
    )
    return session.exec(statement).all()
