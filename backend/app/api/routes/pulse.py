from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from ...core.config import Settings, get_settings
from ...services import repository
from ...services.users import resolve_user
from ...models.schemas import Task, BehaviorNote

router = APIRouter(prefix="/pulse", tags=["pulse"])


class PulseResponse(dict):
    """Simple dict subclass for OpenAPI clarity."""
    tasks: list[Task]
    notes: list[BehaviorNote]


@router.get("", response_model=dict)
async def get_pulse(
    user_id: Optional[int] = Query(default=None, description="Existing user identifier."),
    device_contact: Optional[str] = Query(default=None, description="Device contact (UUID/number)."),
    limit: int = Query(default=10, ge=1, le=100),
    settings: Settings = Depends(get_settings),
) -> dict:
    """Aggregate tasks + recent behavior notes for high-frequency polling.

    Frontend polls this endpoint every second to keep UI synchronized without
    multiple parallel network round-trips.
    """
    if user_id is None and not device_contact and not settings.demo_device_contact:
        raise HTTPException(status_code=400, detail="Provide user_id or device_contact to fetch pulse data.")

    user = resolve_user(user_id, device_contact, None, settings=settings)
    tasks = repository.list_tasks(user.id, settings=settings)
    notes = repository.list_behavior_notes(user.id, limit=limit, settings=settings)
    return {"tasks": tasks, "notes": notes}
