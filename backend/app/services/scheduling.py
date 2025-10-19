from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import List, Optional

from ..models.schemas import Priority


def _ensure_aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def build_reminder_schedule(due_at: Optional[datetime], priority: Optional[Priority]) -> Optional[List[str]]:
    """Return ISO-formatted reminder timestamps based on priority heuristics."""

    if due_at is None:
        return None

    due = _ensure_aware(due_at)

    if priority == "high":
        offsets = [timedelta(hours=24), timedelta(hours=6), timedelta(hours=3), timedelta(hours=1)]
    elif priority == "medium":
        offsets = [timedelta(hours=24), timedelta(hours=12)]
    else:
        offsets = [timedelta(hours=12)]

    reminders = []
    for offset in offsets:
        candidate = due - offset
        if candidate < datetime.now(timezone.utc):
            continue
        reminders.append(candidate.isoformat())

    if not reminders:
        return None

    reminders.sort()
    return reminders
