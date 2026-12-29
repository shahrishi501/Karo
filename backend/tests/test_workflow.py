import asyncio
import json
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.models import Narration, PlanRequest
from app.prompts.planner import messages
from app.services.conversation import Chat
from app.services.quota import limits
from app.services.sarvam import Sarvam
from app.workflow import dispatch


def talk(text, **opts):
    provider = AsyncMock()
    reply = asyncio.run(dispatch(Chat(question=text, records=[], **opts), provider))
    provider.post.assert_not_awaited()
    return reply


def test_mixed():
    result = talk("I work from 10 to 7. Remind me to study after work")
    assert result["facts"] == [
        {"label": "Work hours", "kind": "text", "value": "10 to 7"}
    ]
    assert result["planText"] == "Remind me to study after work"
    assert result["plan"]
    result = talk("My city is Pune and schedule my workout tomorrow", automatic=False)
    assert (
        "facts" not in result and result["planText"] == "schedule my workout tomorrow"
    )
    assert "facts" not in talk("I live in Pune. Do not save this. Remind me tomorrow")
    with pytest.raises(HTTPException):
        talk("I live in Pune. My password is test")


def test_recall():
    assert (
        "robot"
        in talk("What did we discuss about robotics?", episodes=["robot design"])[
            "reply"
        ]
    )
    assert talk("What is my LinkedIn?")["pending"] == "LinkedIn"


def test_hints():
    req = PlanRequest(
        text="plan tomorrow",
        day="2026-12-29",
        context=[],
        preferences={"work hours": "10 to 7"},
    )
    assert "10 to 7" in messages(req)[-1]["content"]
    provider = AsyncMock()
    provider.post.return_value = {
        "choices": [{"message": {"content": "Try a short break."}}]
    }
    chat = Chat(
        question="Suggest a focus technique",
        records=[
            {"id": "a", "label": "Work hours", "value": "10 to 7", "kind": "text"},
            {"id": "b", "label": "LinkedIn", "value": "secret-url", "kind": "link"},
        ],
        history=[{"question": "private phrase", "reply": "Saved", "private": True}],
    )
    asyncio.run(dispatch(chat, provider))
    provider.post.assert_awaited_once()
    data = json.dumps(provider.post.await_args.kwargs)
    assert (
        "10 to 7" in data and "secret-url" not in data and "private phrase" not in data
    )


def test_reservation(monkeypatch):
    client = AsyncMock()
    provider = Sarvam(client)
    guard = AsyncMock(side_effect=HTTPException(429, "limit"))
    monkeypatch.setattr("app.services.sarvam.reserve", guard)
    for call in (
        provider.speak(Narration(text="hello", language="en-IN")),
        provider.transcribe(b"voice", "audio/wav", "en-IN"),
        provider.post("v1/chat/completions"),
    ):
        with pytest.raises(HTTPException) as error:
            asyncio.run(call)
        assert error.value.status_code == 429
    assert guard.await_count == 3
    client.post.assert_not_awaited()
    assert limits("u", 86399)[1][1] == 0 and limits("u", 86400)[1][1] == 1
