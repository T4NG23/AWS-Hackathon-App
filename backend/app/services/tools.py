from __future__ import annotations

import inspect
from datetime import datetime
from typing import Any, Callable, Dict, Optional

from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import HTTPException

CITY_FACTS: Dict[str, Dict[str, Any]] = {
    "san francisco": {
        "summary": "San Francisco is a coastal city known for fog, hills, and innovation hubs.",
        "highlights": [
            "Golden Gate Bridge",
            "Vibrant food scene",
            "Thriving startup ecosystem",
        ],
    },
    "new york": {
        "summary": "New York City is the largest city in the United States and a global cultural capital.",
        "highlights": [
            "Broadway shows",
            "World-class museums",
            "24/7 energy",
        ],
    },
    "london": {
        "summary": "London blends historic landmarks with modern finance, theatre, and fashion scenes.",
        "highlights": [
            "The Thames river walks",
            "West End theatre district",
            "Historical architecture",
        ],
    },
}


def get_current_time(timezone: Optional[str] = None) -> Dict[str, str]:
    """Return the current time for the requested timezone (or UTC by default)."""

    tz_name = (timezone or "UTC").strip() or "UTC"
    try:
        tz = ZoneInfo(tz_name)
    except ZoneInfoNotFoundError:
        tz = ZoneInfo("UTC")
        tz_name = "UTC"

    now = datetime.now(tz)
    return {
        "timezone": tz_name,
        "iso": now.isoformat(),
        "friendly": now.strftime("%A, %B %d %Y %H:%M:%S %Z"),
    }


def get_city_highlights(city: str) -> Dict[str, Any]:
    """Return curated highlights about an internationally known city."""

    if not city:
        raise ValueError("City name is required")

    lookup_key = city.strip().lower()
    details = CITY_FACTS.get(lookup_key)
    if not details:
        return {
            "city": city,
            "summary": "I don't have curated highlights for that city yet. Ask the user for more context!",
        }

    return {"city": city, **details}


TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "get_current_time",
        "description": "Look up the current time in a specific timezone.",
        "parameters": {
            "type": "object",
            "properties": {
                "timezone": {
                    "type": "string",
                    "description": "IANA timezone name, e.g. 'America/New_York'. Optional.",
                }
            },
        },
    },
    {
        "type": "function",
        "name": "get_city_highlights",
        "description": "Retrieve curated travel highlights for select major cities.",
        "parameters": {
            "type": "object",
            "properties": {
                "city": {
                    "type": "string",
                    "description": "City to describe (e.g. 'San Francisco', 'London').",
                }
            },
            "required": ["city"],
        },
    },
]


TOOL_REGISTRY: Dict[str, Callable[..., Any]] = {
    "get_current_time": get_current_time,
    "get_city_highlights": get_city_highlights,
}


async def execute_tool(name: str, arguments: Dict[str, Any]) -> Any:
    """Invoke a registered tool function, awaiting if needed."""

    handler = TOOL_REGISTRY.get(name)
    if handler is None:
        raise HTTPException(status_code=404, detail=f"Tool '{name}' is not registered.")

    try:
        result = handler(**arguments)
    except TypeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid arguments for tool '{name}': {exc}") from exc

    if inspect.isawaitable(result):
        return await result  # type: ignore[no-any-return]

    return result
