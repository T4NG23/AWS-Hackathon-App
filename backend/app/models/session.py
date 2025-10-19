from __future__ import annotations

from typing import Any, Dict, Literal, Optional, Union

from pydantic import BaseModel, Field


class SessionRequest(BaseModel):
    """Optional parameters supplied by the client when starting a session."""

    voice: Optional[str] = Field(
        default=None,
        description="Voice preset to use for audio generation. Falls back to server configuration when omitted.",
    )
    instructions: Optional[str] = Field(
        default=None,
        description="Optional system-level instructions. Defaults to the server configured prompt when omitted.",
    )
    modalities: Optional[list[Literal["text", "audio"]]] = Field(
        default=None,
        description="Override the set of modalities the session should use.",
    )
    tool_choice: Optional[Literal["auto", "required", "none"]] = Field(
        default=None,
        description="How the model should decide to call tools. Uses server default when omitted.",
    )


class SessionResponse(BaseModel):
    """Subset of the OpenAI Realtime session response returned to the client."""

    id: str
    model: str
    client_secret: Dict[str, Any]
    expires_at: Optional[Union[str, int]] = None


class ToolCallRequest(BaseModel):
    """Payload for executing a registered tool."""

    name: str = Field(description="The registered tool name to execute.")
    arguments: Dict[str, Any] = Field(
        default_factory=dict,
        description="Arguments provided by the model for the tool invocation.",
    )
