import asyncio

import pytest
from fastapi import HTTPException

from app.services.conversation import Chat, converse, extract
from app.services.memory import Record


def talk(question, **options):
    return asyncio.run(
        converse(
            Chat(question=question, records=options.pop("records", []), **options), None
        )
    )


def test_clarify_and_remember():
    a = talk("What's my GitHub link?")
    assert a["pending"] == "GitHub"
    history = [dict(question="What's my GitHub link?", **a)]
    assert talk("https://github.com/example", history=history)["facts"] == [
        {"label": "GitHub", "kind": "link", "value": "https://github.com/example"}
    ]
    assert "facts" not in talk("skip", history=history)
    assert "facts" not in talk("https://other.example", history=history)
    assert (
        talk(
            "What's my GitHub link?",
            records=[
                Record(
                    id="x",
                    label="GitHub",
                    kind="link",
                    value="https://github.com/example",
                )
            ],
        )["hits"][0]["id"]
        == "x"
    )


def test_personal():
    assert extract("I live in Pune and my name is Jay") == [
        {"label": "City", "kind": "text", "value": "Pune"},
        {"label": "Name", "kind": "text", "value": "Jay"},
    ]
    assert talk("Get to know me")["pending"] == "City"
    assert not extract("Is my GitHub link correct?")
    assert not extract("My friend's name is Jay")
    assert not extract("I live in Pune. Do not remember this")
    assert "facts" not in talk("My name is Jay", automatic=False)
    assert "facts" not in talk("My name is Jay", signed_in=False)
    assert talk("Plan tomorrow")["plan"]
    with pytest.raises(HTTPException):
        talk("My password is test")


def test_profile_questions():
    assert "facts" not in talk("I live in Pune. Don’t save this")
    records = [Record(id="c", label="City", kind="text", value="Pune")]
    assert talk("Get to know me", records=records)["pending"] == "Job"
    assert talk("What do you remember about me?", records=records)["hits"] == [
        {"id": "c"}
    ]
