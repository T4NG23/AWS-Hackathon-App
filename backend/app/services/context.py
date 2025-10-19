from __future__ import annotations

from datetime import datetime
from typing import Iterable, Tuple

from sqlmodel import Session

from ..db.models import BehavioralNote, Patient, Reminder
from .behavioral_notes import list_recent_notes
from .patients import ensure_patient
from .reminders import list_upcoming_reminders


def get_patient_context(
    session: Session,
    *,
    patient_id: int | None = None,
    reminders_limit: int = 5,
    notes_limit: int = 5,
) -> Tuple[Patient, Iterable[Reminder], Iterable[BehavioralNote]]:
    patient = ensure_patient(session, patient_id)
    patient_id_value = patient.id
    if patient_id_value is None:  # pragma: no cover - defensive guard
        raise RuntimeError("Primary patient has not been persisted")

    reminders = list_upcoming_reminders(session, patient_id=patient_id_value, limit=reminders_limit)
    notes = list_recent_notes(session, patient_id=patient_id_value, limit=notes_limit)
    return patient, reminders, notes


def _format_timestamp(value: datetime | None) -> str:
    if value is None:
        return "unscheduled"
    return value.isoformat(timespec="seconds")


def format_context_summary(
    patient: Patient,
    reminders: Iterable[Reminder],
    notes: Iterable[BehavioralNote],
) -> str:
    lines = [
        f"Patient name: {patient.full_name} (timezone: {patient.timezone}).",
    ]

    reminders_list = list(reminders)
    if reminders_list:
        lines.append("Upcoming reminders:")
        for reminder in reminders_list:
            lines.append(
                "- "
                f"{reminder.label} (priority {reminder.priority}, cadence {reminder.cadence}, "
                f"next: {_format_timestamp(reminder.next_trigger_at)})"
            )
    else:
        lines.append("No upcoming reminders scheduled.")

    notes_list = list(notes)
    if notes_list:
        lines.append("Recent behavioral notes:")
        for note in notes_list:
            lines.append(
                "- "
                f"{_format_timestamp(note.recorded_at)}: {note.note}"
            )
    else:
        lines.append("No recent behavioral notes recorded.")

    return "\n".join(lines)
