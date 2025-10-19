from __future__ import annotations

from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from typing import Iterator

from sqlalchemy.engine import Engine, make_url
from sqlmodel import Session, SQLModel, create_engine

from ..core.config import get_settings


def _ensure_sqlite_directory(url: str, base_dir: Path) -> None:
    parsed = make_url(url)
    if parsed.get_backend_name() != "sqlite":
        return

    database = parsed.database
    if not database or database == ":memory:" or database.startswith("file:"):
        return

    db_file = Path(database)
    if not db_file.is_absolute():
        db_file = base_dir / db_file

    db_file.parent.mkdir(parents=True, exist_ok=True)


def _build_connect_args(url: str) -> dict[str, bool]:
    parsed = make_url(url)
    if parsed.get_backend_name() == "sqlite":
        return {"check_same_thread": False}
    return {}


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    settings = get_settings()
    database_url = settings.database_url

    _ensure_sqlite_directory(database_url, settings.base_dir)
    connect_args = _build_connect_args(database_url)

    return create_engine(database_url, echo=settings.database_echo, connect_args=connect_args)


def init_db() -> None:
    engine = get_engine()
    SQLModel.metadata.create_all(engine)

    # Ensure a primary patient exists for immediate use by the assistant.
    with Session(engine) as session:
        from ..services.patients import get_primary_patient  # local import to avoid circular dependency

        get_primary_patient(session)
        session.commit()


@contextmanager
def open_session() -> Iterator[Session]:
    session = Session(get_engine())
    try:
        yield session
        session.commit()
    except Exception:  # pragma: no cover - commit/rollback guard
        session.rollback()
        raise
    finally:
        session.close()


def get_session() -> Iterator[Session]:
    with open_session() as session:
        yield session
