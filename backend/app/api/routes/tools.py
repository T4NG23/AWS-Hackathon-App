from __future__ import annotations

from fastapi import APIRouter

from ...models.session import ToolCallRequest
from ...services.tools import execute_tool

router = APIRouter()


@router.post("/tool-call", include_in_schema=False)
async def run_tool(request: ToolCallRequest) -> dict[str, object]:
    """Execute a registered tool and return its output."""

    result = await execute_tool(request.name, request.arguments)
    return {"name": request.name, "arguments": request.arguments, "result": result}
