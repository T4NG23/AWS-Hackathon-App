from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, List, Optional

import sqlite3

from ..models import schemas
from ..core.config import Settings, get_settings
from ..db.database import get_db_connection


def _serialize_datetime(value: Optional[datetime]) -> Optional[str]:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat()


def _deserialize_datetime(raw: Optional[str]) -> Optional[datetime]:
    if raw is None:
        return None
    return datetime.fromisoformat(raw)


def _require_datetime(raw: Optional[str]) -> datetime:
    value = _deserialize_datetime(raw)
    if value is None:
        raise ValueError("Expected timestamp to be present in database row")
    return value


def create_user(data: schemas.UserCreate, *, settings: Optional[Settings] = None) -> schemas.User:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "INSERT INTO users (name, device_contact) VALUES (?, ?)",
            (data.name, data.device_contact),
        )
        connection.commit()
        user_id = cursor.lastrowid

    if user_id is None:
        raise ValueError("Failed to persist user record")

    return schemas.User(id=int(user_id), **data.model_dump())


def get_user_by_device(device_contact: str, *, settings: Optional[Settings] = None) -> Optional[schemas.User]:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "SELECT id, name, device_contact FROM users WHERE device_contact = ?",
            (device_contact,),
        )
        row = cursor.fetchone()

    if row is None:
        return None

    return schemas.User(id=row["id"], name=row["name"], device_contact=row["device_contact"])


def get_user(user_id: int, *, settings: Optional[Settings] = None) -> Optional[schemas.User]:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "SELECT id, name, device_contact FROM users WHERE id = ?",
            (user_id,),
        )
        row = cursor.fetchone()

    if row is None:
        return None

    return schemas.User(id=row["id"], name=row["name"], device_contact=row["device_contact"])


def get_or_create_default_user(*, settings: Optional[Settings] = None) -> schemas.User:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "SELECT id, name, device_contact FROM users ORDER BY id LIMIT 1"
        )
        row = cursor.fetchone()
        if row:
            return schemas.User(id=row["id"], name=row["name"], device_contact=row["device_contact"])

    return create_user(schemas.UserCreate(name="Primary User"), settings=settings)


def upsert_user(data: schemas.UserCreate, *, settings: Optional[Settings] = None) -> schemas.User:
    if data.device_contact:
        existing = get_user_by_device(data.device_contact, settings=settings)
        if existing:
            return existing
    return create_user(data, settings=settings)


def create_task(data: schemas.TaskCreate, *, settings: Optional[Settings] = None) -> schemas.Task:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            """
            INSERT INTO tasks (user_id, type, title, due_at, priority, label)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                data.user_id,
                data.type,
                data.title,
                _serialize_datetime(data.due_at),
                data.priority,
                data.label,
            ),
        )
        connection.commit()
        task_id = cursor.lastrowid

        cursor = connection.execute(
            "SELECT id, user_id, type, title, due_at, priority, label, created_at FROM tasks WHERE id = ?",
            (task_id,),
        )
        row = cursor.fetchone()

    return schemas.Task(
        id=row["id"],
        user_id=row["user_id"],
        type=row["type"],
        title=row["title"],
        due_at=_deserialize_datetime(row["due_at"]),
        priority=row["priority"],
        label=row["label"],
    created_at=_require_datetime(row["created_at"]),
    )


def list_tasks(user_id: int, *, settings: Optional[Settings] = None) -> List[schemas.Task]:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            """
            SELECT id, user_id, type, title, due_at, priority, label, created_at
            FROM tasks
            WHERE user_id = ?
            ORDER BY COALESCE(due_at, created_at)
            """,
            (user_id,),
        )
        rows = cursor.fetchall()

    tasks: List[schemas.Task] = []
    for row in rows:
        tasks.append(
            schemas.Task(
                id=row["id"],
                user_id=row["user_id"],
                type=row["type"],
                title=row["title"],
                due_at=_deserialize_datetime(row["due_at"]),
                priority=row["priority"],
                label=row["label"],
                created_at=_require_datetime(row["created_at"]),
            )
        )

    return tasks


def delete_task(task_id: int, user_id: int, *, settings: Optional[Settings] = None) -> bool:
    """Delete a task ensuring it belongs to the specified user. Returns True if deleted."""
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "DELETE FROM tasks WHERE id = ? AND user_id = ?",
            (task_id, user_id),
        )
        connection.commit()
        return cursor.rowcount > 0


def create_behavior_note(
    data: schemas.BehaviorNoteCreate, *, settings: Optional[Settings] = None
) -> schemas.BehaviorNote:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            "INSERT INTO behavioral_notes (user_id, note_text) VALUES (?, ?)",
            (data.user_id, data.note_text),
        )
        connection.commit()
        note_id = cursor.lastrowid

        cursor = connection.execute(
            "SELECT id, user_id, note_text, created_at FROM behavioral_notes WHERE id = ?",
            (note_id,),
        )
        row = cursor.fetchone()

    return schemas.BehaviorNote(
        id=row["id"],
        user_id=row["user_id"],
        note_text=row["note_text"],
    created_at=_require_datetime(row["created_at"]),
    )


def list_behavior_notes(user_id: int, limit: int = 10, *, settings: Optional[Settings] = None) -> List[schemas.BehaviorNote]:
    with get_db_connection(settings) as connection:
        cursor = connection.execute(
            """
            SELECT id, user_id, note_text, created_at
            FROM behavioral_notes
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (user_id, limit),
        )
        rows = cursor.fetchall()

    notes: List[schemas.BehaviorNote] = []
    for row in rows:
        notes.append(
            schemas.BehaviorNote(
                id=row["id"],
                user_id=row["user_id"],
                note_text=row["note_text"],
                created_at=_require_datetime(row["created_at"]),
            )
        )

    return notes
