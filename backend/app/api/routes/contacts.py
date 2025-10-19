from __future__ import annotations

from fastapi import APIRouter, Depends, Path, Query

from ...core.config import Settings, get_settings
from ...models.schemas import User
from ...services.users import resolve_user

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("/{device_contact}", response_model=User)
async def get_contact(
    device_contact: str = Path(description="Phone number used by the device."),
    name: str | None = Query(default=None, description="Optional name used when creating the contact."),
    settings: Settings = Depends(get_settings),
) -> User:
    return resolve_user(None, device_contact, name, settings=settings)
