from __future__ import annotations

from fastapi import APIRouter, Depends

from ...core.config import Settings, get_settings
from ...models.session import SessionRequest, SessionResponse
from ...services.realtime import create_realtime_session

router = APIRouter()


@router.post("/session", response_model=SessionResponse)
async def provision_session(
    request: SessionRequest,
    settings: Settings = Depends(get_settings),
) -> SessionResponse:
    """Provision an ephemeral OpenAI Realtime session."""

    return await create_realtime_session(request, settings)
