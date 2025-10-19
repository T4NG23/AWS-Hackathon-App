from __future__ import annotations

from textwrap import dedent

from ..core.config import get_settings
from .database import execute_script


SCHEMA_STATEMENTS = [
    dedent(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            device_contact TEXT UNIQUE
        );
        """
    ),
    dedent(
        """
        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('event', 'reminder')),
            title TEXT NOT NULL,
            due_at TEXT,
            priority TEXT CHECK(priority IN ('high', 'medium', 'low')),
            label TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """
    ),
    dedent(
        """
        CREATE TABLE IF NOT EXISTS behavioral_notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            note_text TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        """
    ),
]


def run_migrations() -> None:
    """Apply the minimal schema required for the assistant."""

    execute_script(SCHEMA_STATEMENTS, settings=get_settings())
