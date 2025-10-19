from __future__ import annotations

from fastapi import APIRouter, Depends

from ...models.session import ToolCallRequest
from ...core.config import Settings, get_settings
from ...services.tools import execute_tool

router = APIRouter()


@router.post("/tool-call", include_in_schema=False)
async def run_tool(request: ToolCallRequest, settings: Settings = Depends(get_settings)) -> dict[str, object]:
    """Execute a registered tool and return its output."""

    result = await execute_tool(request.name, request.arguments, settings=settings)
    return {"name": request.name, "arguments": request.arguments, "result": result}
