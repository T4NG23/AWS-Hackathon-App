"""Entrypoint module exposing the FastAPI app instance."""

from .app.app import create_app

app = create_app()


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
