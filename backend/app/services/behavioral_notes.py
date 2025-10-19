from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, Iterable, Optional

from sqlalchemy import desc
from sqlmodel import Session, select

from ..db.models import BehavioralNote


def create_behavioral_note(
    session: Session,
    *,
    patient_id: int,
    note: str,
    tags: Optional[list[str]],
    metadata_data: Optional[Dict],
    recorded_at: Optional[datetime] = None,
) -> BehavioralNote:
    behavioral_note = BehavioralNote(
        patient_id=patient_id,
        note=note,
        tags=tags or [],
        metadata_data=dict(metadata_data or {}),
        recorded_at=recorded_at or datetime.now(timezone.utc),
    )
    session.add(behavioral_note)
    session.flush()
    session.refresh(behavioral_note)
    return behavioral_note


def list_recent_notes(
    session: Session,
    *,
    patient_id: int,
    limit: int = 10,
) -> Iterable[BehavioralNote]:
    statement = (
        select(BehavioralNote)
        .where(BehavioralNote.patient_id == patient_id)
    .order_by(desc(BehavioralNote.recorded_at))
        .limit(limit)
    )
    return session.exec(statement).all()
