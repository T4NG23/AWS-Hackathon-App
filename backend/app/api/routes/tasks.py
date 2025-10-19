from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from ...core.config import Settings, get_settings
from ...models.schemas import Task, TaskCreate, TaskRequest
from ...services import repository
from ...services.users import resolve_user

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.post("", response_model=Task)
async def create_task(
    payload: TaskRequest,
    settings: Settings = Depends(get_settings),
) -> Task:
    user = resolve_user(payload.user_id, payload.device_contact, payload.user_name, settings=settings)
    created = repository.create_task(
        TaskCreate(
            user_id=user.id,
            type=payload.type,
            title=payload.title,
            due_at=payload.due_at,
            priority=payload.priority,
            label=payload.label,
        ),
        settings=settings,
    )
    return created


@router.get("", response_model=list[Task])
async def list_tasks(
    user_id: Optional[int] = Query(default=None, description="Existing user identifier."),
    device_contact: Optional[str] = Query(default=None, description="Phone number used as device contact."),
    settings: Settings = Depends(get_settings),
) -> list[Task]:
    if user_id is None and not device_contact and not settings.demo_device_contact:
        raise HTTPException(status_code=400, detail="Provide user_id or device_contact to fetch tasks.")

    user = resolve_user(user_id, device_contact, None, settings=settings)
    return repository.list_tasks(user.id, settings=settings)


@router.delete("/{task_id}", response_model=dict)
async def delete_task(
    task_id: int,
    user_id: Optional[int] = Query(default=None, description="Existing user identifier."),
    device_contact: Optional[str] = Query(default=None, description="Phone number used as device contact."),
    settings: Settings = Depends(get_settings),
) -> dict:
    if user_id is None and not device_contact and not settings.demo_device_contact:
        raise HTTPException(status_code=400, detail="Provide user_id or device_contact to delete task.")
    user = resolve_user(user_id, device_contact, None, settings=settings)
    deleted = repository.delete_task(task_id, user.id, settings=settings)
    if not deleted:
        raise HTTPException(status_code=404, detail="Task not found or not owned by user.")
    return {"deleted": True, "task_id": task_id}
