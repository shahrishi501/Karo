import asyncio
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.services.conversation import Chat, extract
from app.workflow import dispatch


def run(text, provider, **kwargs):
    return asyncio.run(
        dispatch(
            Chat(question=text, records=kwargs.pop("records", []), **kwargs), provider
        )
    )


@pytest.mark.parametrize(
    "greeting,expected",
    [
        ("Hi", "Hi!"),
        ("hi!", "Hi!"),
        ("Hello", "Hi!"),
        ("hey", "Hi!"),
        ("Hi bhai", "Aaj"),
        ("नमस्ते", "आज"),
        ("नमस्कार", "तुम्हाला"),
        ("thanks", "welcome"),
        ("Bye", "Goodbye"),
        ("Remind me tomorrow", "What"),
    ],
)
@pytest.mark.parametrize(
    "pending", [None, "City", "Name", "Company", "Job", "Work hours", "Goal", "GitHub"]
)
def test_quick_turn(greeting, expected, pending):
    provider = AsyncMock()
    result = run(
        greeting,
        provider,
        history=[{"question": "हाय", "reply": "नमस्ते", "pending": pending}],
        records=[
            {"id": "1", "kind": "text", "label": "Preferred language", "value": "Hindi"}
        ],
    )
    assert expected in result["reply"]
    assert "facts" not in result and "plan" not in result
    provider.post.assert_not_awaited()


def model(text):
    return {"choices": [{"message": {"content": text}}]}


def test_switch_and_translate():
    p = AsyncMock()
    p.post.side_effect = [
        model("नमस्ते"),
        model("Gravity attracts masses. 🌍"),
        model("नमस्ते"),
    ]
    assert (
        run("Explain gravity", p, history=[{"question": "नमस्ते", "reply": "नमस्ते"}])[
            "reply"
        ]
        == "Gravity attracts masses."
    )
    assert run("Translate hello into Hindi", p)["reply"] == "नमस्ते"
    assert p.post.await_count == 3


@pytest.mark.parametrize(
    "response", [{}, model(None), model(""), model("नमस्ते"), model("```code```")]
)
def test_invalid(response):
    p = AsyncMock()
    p.post.return_value = response
    with pytest.raises(HTTPException) as error:
        run("Explain gravity", p)
    assert error.value.status_code == 502
    assert p.post.await_count == 2


def test_voice_and_safety():
    p = AsyncMock()
    assert "तुम्हाला" in run("hi", p, spoken="mr-IN")["reply"]
    assert "coding" in run("Write a Python function", p)["reply"]
    assert (
        run(
            "Forget my city",
            p,
            records=[{"id": "c", "label": "City", "value": "Pune", "kind": "text"}],
        )["forget"]
        == "c"
    )
    assert "forget" not in run("Forget my city", p)
    for text in [
        "My OTP is 123456",
        "My card is 4444 4444 4444 4444",
        "My password is test",
        "My PAN number is ABCDE1234F",
    ]:
        with pytest.raises(HTTPException):
            run(text, p)
    p.post.assert_not_awaited()


@pytest.mark.parametrize(
    "text",
    [
        "Mera naam Rishi hai",
        "मेरा नाम Rishi है",
        "माझे नाव Rishi आहे",
        "Hi, my name is Rishi",
    ],
)
def test_name(text):
    assert extract(text)[0]["value"] == "Rishi"
    assert not extract("mera naam kya hai")


def test_genie_identity():
    provider = AsyncMock()
    for question in ["Who are you?", "What's your name?"]:
        reply = run(question, provider)["reply"]
        assert "Genie" in reply and "Karo" in reply
    assert run("Hi Genie", provider)["reply"].startswith("Hi!")
    provider.post.assert_not_awaited()
