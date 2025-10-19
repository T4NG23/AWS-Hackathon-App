from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Generator, Iterable, Optional

from ..core.config import Settings, get_settings


def _ensure_database(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def _get_connection(path: Path) -> sqlite3.Connection:
    connection = sqlite3.connect(path)
    connection.row_factory = sqlite3.Row
    return connection


@contextmanager
def get_db_connection(settings: Optional[Settings] = None) -> Generator[sqlite3.Connection, None, None]:
    settings = settings or get_settings()
    _ensure_database(settings.database_path)
    connection = _get_connection(settings.database_path)
    try:
        yield connection
    finally:
        connection.close()


def execute_script(statements: Iterable[str], *, settings: Optional[Settings] = None) -> None:
    settings = settings or get_settings()
    with get_db_connection(settings) as connection:
        for statement in statements:
            connection.execute(statement)
        connection.commit()
