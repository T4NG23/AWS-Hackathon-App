from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict

from sqlmodel import Session

from ..db.models import AgentTask


def enqueue_agent_task(
    session: Session,
    *,
    patient_id: int,
    task_type: str,
    payload: Dict[str, Any],
) -> AgentTask:
    task = AgentTask(
        patient_id=patient_id,
        task_type=task_type,
        payload=payload,
        status="queued",
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    session.add(task)
    session.flush()
    session.refresh(task)
    return task


def update_task_status(
    session: Session,
    *,
    task: AgentTask,
    status: str,
    result: Dict[str, Any] | None = None,
    error: str | None = None,
) -> AgentTask:
    task.status = status
    if result is not None:
        task.result = result
    if error is not None:
        task.error = error
    task.updated_at = datetime.now(timezone.utc)
    session.add(task)
    session.flush()
    session.refresh(task)
    return task
