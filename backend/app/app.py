from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .api.routes import contacts, health, notes, session, tasks, tools, pulse
from .core.config import get_settings
from .db.migrations import run_migrations


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(title="OpenAI Realtime Voice Backend")

    # Ensure the SQLite schema exists before serving requests.
    run_migrations()

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(session.router)
    app.include_router(tasks.router)
    app.include_router(notes.router)
    app.include_router(contacts.router)
    app.include_router(tools.router)
    app.include_router(health.router)
    app.include_router(pulse.router)

    app.mount("/static", StaticFiles(directory=settings.frontend_dir), name="static")

    @app.get("/", include_in_schema=False)
    async def serve_index() -> FileResponse:
        if not settings.index_file.exists():
            raise HTTPException(status_code=500, detail="Frontend build is missing index.html")

        return FileResponse(settings.index_file)

    return app
