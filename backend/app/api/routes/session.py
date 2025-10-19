from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlmodel import Session

from ...core.config import Settings, get_settings
from ...models.session import SessionRequest, SessionResponse
from ...db.session import get_session
from ...services.context import format_context_summary, get_patient_context
from ...services.realtime import create_realtime_session

router = APIRouter()


@router.post("/session", response_model=SessionResponse)
async def provision_session(
    request: SessionRequest,
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_session),
) -> SessionResponse:
    """Provision an ephemeral OpenAI Realtime session."""
    patient, reminders, notes = get_patient_context(db)
    context_summary = format_context_summary(patient, reminders, notes)

    return await create_realtime_session(request, settings, context_summary=context_summary)
