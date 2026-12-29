from pydantic import BaseModel, Field
from fastapi import HTTPException

from app.services.sarvam import Sarvam


class SpaceRequest(BaseModel):
    text: str = Field(min_length=1, max_length=300)


class Blueprint(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    components: list[str] = Field(min_length=1, max_length=17)
    minutes: int = Field(ge=1, le=180, default=25)


COMPONENTS = (
    "Timer, Task Manager, Habit Tracker, Checklist, Planner, Kanban Board, "
    "Timeline, Routine, Goal Tracker, Numerical Tracker, Transaction Tracker, "
    "Time Tracker, Countdown, Collection, Database, Journal, Notes"
)


async def propose(request: SpaceRequest, provider: Sarvam) -> Blueprint:
    result = await provider.post(
        "v1/chat/completions",
        45,
        json={
            "model": "sarvam-105b",
            "temperature": 0.2,
            "max_tokens": 500,
            "reasoning_effort": None,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "Design a private Karo Space. Return JSON with name (short title), "
                        "components (ordered array of exact names), minutes (focus duration, "
                        "default 25). Use the smallest useful set. No duplicates. "
                        "Only these components are available: " + COMPONENTS
                    ),
                },
                {"role": "user", "content": request.text},
            ],
        },
    )
    try:
        draft = Blueprint.model_validate_json(
            result["choices"][0]["message"]["content"]
        )
        if not set(draft.components).issubset(COMPONENTS.split(", ")):
            raise ValueError
        return draft
    except (KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(502, "Invalid Space proposal") from None
