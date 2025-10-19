from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from ...core.config import Settings, get_settings
from ...models.schemas import BehaviorNote, BehaviorNoteCreate, BehaviorNoteRequest
from ...services import repository
from ...services.users import resolve_user

router = APIRouter(prefix="/notes", tags=["notes"])


@router.post("", response_model=BehaviorNote)
async def create_behavior_note(
    payload: BehaviorNoteRequest,
    settings: Settings = Depends(get_settings),
) -> BehaviorNote:
    user = resolve_user(payload.user_id, payload.device_contact, payload.user_name, settings=settings)
    note = repository.create_behavior_note(
        BehaviorNoteCreate(user_id=user.id, note_text=payload.note_text),
        settings=settings,
    )
    return note


@router.get("", response_model=list[BehaviorNote])
async def list_behavior_notes(
    user_id: Optional[int] = Query(default=None, description="Existing user identifier."),
    device_contact: Optional[str] = Query(default=None, description="Phone number used as device contact."),
    limit: int = Query(default=10, ge=1, le=100),
    settings: Settings = Depends(get_settings),
) -> list[BehaviorNote]:
    if user_id is None and not device_contact and not settings.demo_device_contact:
        raise HTTPException(status_code=400, detail="Provide user_id or device_contact to fetch notes.")

    user = resolve_user(user_id, device_contact, None, settings=settings)
    return repository.list_behavior_notes(user.id, limit=limit, settings=settings)
