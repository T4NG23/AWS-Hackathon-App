from __future__ import annotations

from typing import Optional

from fastapi import HTTPException

from ..core.config import Settings, get_settings
from ..models import schemas
from . import repository

DEFAULT_USER_NAME = "Primary User"


def resolve_user(
    user_id: Optional[int],
    device_contact: Optional[str],
    user_name: Optional[str],
    *,
    settings: Optional[Settings] = None,
) -> schemas.User:
    """Resolve a user using either explicit id, device contact, or a default record."""

    if user_id is not None:
        user = repository.get_user(user_id, settings=settings)
        if user is None:
            raise HTTPException(status_code=404, detail=f"User {user_id} was not found")
        return user

    if device_contact:
        name = (user_name or DEFAULT_USER_NAME).strip() or DEFAULT_USER_NAME
        return repository.upsert_user(
            schemas.UserCreate(name=name, device_contact=device_contact),
            settings=settings,
        )

    # Fall back to demo device contact if configured.
    settings = settings or get_settings()
    demo_contact = settings.demo_device_contact
    if demo_contact:
        name = (user_name or DEFAULT_USER_NAME).strip() or DEFAULT_USER_NAME
        return repository.upsert_user(
            schemas.UserCreate(name=name, device_contact=demo_contact),
            settings=settings,
        )

    return repository.get_or_create_default_user(settings=settings)
