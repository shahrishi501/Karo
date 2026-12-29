import asyncio
import json
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.models import PlanRequest
from app.prompts.planner import milestones
from app.services.conversation import Chat
from app.services.periods import period_plan
from app.services.sarvam import Sarvam
from app.workflow import dispatch


def chat(question, *history):
    return Chat(
        question=question,
        records=[],
        history=[{"question": q, "reply": "OK"} for q in history],
    )


def request(period, **kwargs):
    return PlanRequest(
        day="2026-12-29",
        context=[],
        period=period,
        text=kwargs.get("text", "Create a planner"),
    )


def mock_completion(items):
    content = json.dumps({"items": items})
    return AsyncMock(return_value={"choices": [{"message": {"content": content}}]})


def test_january_followup():
    first = "Create a planner for 2027"
    goals = "My goals for Jan 2027: apply for jobs and finish my portfolio"
    last = "just create one for January how u feel based on my plans"
    assert asyncio.run(dispatch(chat(first), None))["period"] == "2027"
    assert asyncio.run(dispatch(chat(goals, first), None))["period"] == "2027-01"
    turn = asyncio.run(dispatch(chat(last, first, goals), None))
    assert turn["period"] == "2027-01" and turn["plan"]
    assert goals in turn["planText"]
    provider = Sarvam(None)
    items = [
        {"title": t, "day": "2026-12-30", "clock": "09:00", "minutes": 30}
        for t in (
            "Choose projects",
            "Publish portfolio",
            "Apply for jobs",
            "Review applications",
        )
    ]
    provider.post = mock_completion(items)
    result = asyncio.run(
        dispatch(request(turn["period"], text=turn["planText"]), provider)
    )
    prompt = provider.post.call_args.kwargs["json"]["messages"][-1]["content"]
    assert "portfolio" in prompt and "2027-01-22" in prompt
    assert [str(i.day) for i in result.items] == [
        f"2027-01-{n:02}" for n in (1, 8, 15, 22)
    ]
    assert [i.title for i in result.items] == [i["title"] for i in items]


def test_scope():
    assert len(milestones(request("2027"))) == 12
    assert not milestones(request("2025"))
    first = "Create my 2027 planner"
    assert period_plan(chat("January", first))["period"] == "2027-01"
    assert period_plan(chat("Make one for Feb 2028", first))["period"] == "2028-02"
    for q in [
        "Plan tomorrow",
        "Schedule a call on Jan 12, 2027",
        "What are my January goals?",
        "Schedule lunch on Friday",
    ]:
        assert period_plan(chat(q, first)) is None
    msg = chat("Plan January 2027", first, "sensitive details")
    msg.history[-1].private = True
    assert "sensitive" not in period_plan(msg)["planText"]


def test_incomplete_preview_rejected():
    provider = Sarvam(None)
    provider.post = mock_completion(
        [{"title": "Plan", "day": "2026-12-30", "clock": "09:00", "minutes": 10}]
    )
    with pytest.raises(HTTPException, match="Incomplete"):
        asyncio.run(provider.plan(request("2027-01")))


def test_today_direct_request_uses_the_selected_date():
    provider = AsyncMock()
    provider.plan.return_value = []
    result = asyncio.run(
        dispatch(request(None, text="Build a planner for January"), provider)
    )
    assert result.period == "2027-01"
    assert provider.plan.call_args.args[0].period == result.period
