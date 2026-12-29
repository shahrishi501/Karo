import json

import httpx
import pytest

from app.main import app, lifespan

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


TOKEN = "test-" + "x" * 32
BODY = {"day": "2026-12-31", "context": [], "text": "Kal gym at 7 am and email Samkit"}
HEADERS = {"Authorization": f"Bearer {TOKEN}", "X-Guest": "false"}


@pytest.fixture
async def client(monkeypatch):
    async def offline(path):
        pass

    monkeypatch.setattr("app.services.sarvam.reserve", offline)
    monkeypatch.setenv("INTELLIGENCE_TOKEN", TOKEN)
    monkeypatch.setenv("SARVAM_API_KEY", "fake")
    async with (
        lifespan(app),
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as c,
    ):
        yield c


async def test_private(client):
    assert (await client.get("/health")).json() == {"status": "ok"}
    for path in ("/plan", "/speak", "/transcribe"):
        assert (await client.post(path, json={})).status_code == 401


async def test_guest(client):
    r = await client.post(
        "/plan", headers={"Authorization": HEADERS["Authorization"]}, json=BODY
    )
    assert r.status_code == 401


async def test_no_key(client):
    app.state.sarvam = None
    assert (await client.post("/plan", headers=HEADERS, json=BODY)).status_code == 503
    assert (
        await client.post(
            "/speak", headers=HEADERS, json={"text": "hello", "language": "en-IN"}
        )
    ).status_code == 503


async def test_input(client):
    for data in [{"text": " "}, {"day": "invalid"}, {"context": [{}]}]:
        assert (
            await client.post("/plan", headers=HEADERS, json=BODY | data)
        ).status_code == 400
    assert (
        await client.post(
            "/speak", headers=HEADERS, json={"language": "en-US", "text": "hello"}
        )
    ).status_code == 400
    assert (
        await client.post(
            "/transcribe",
            headers=HEADERS,
            files={"file": ("a.txt", b"hello", "text/plain")},
            data={"language": "hi-IN"},
        )
    ).status_code == 415


@pytest.mark.parametrize(
    "clock,day,status",
    [
        ("07:00", "2027-01-01", 200),
        ("25:30", "2027-01-01", 502),
        ("07:00", "2020-01-01", 502),
    ],
)
async def test_model(client, monkeypatch, clock, day, status):
    async def fake(path, **kwargs):
        assert path == "v1/chat/completions"
        assert "secret draft" not in json.dumps(kwargs)
        content = json.dumps(
            {"items": [{"title": "Workout", "clock": clock, "minutes": 45, "day": day}]}
        )
        return httpx.Response(
            200,
            request=httpx.Request("POST", "https://example.org"),
            json={"choices": [{"message": {"content": content}}]},
        )

    monkeypatch.setattr(app.state.sarvam.client, "post", fake)
    booked = {
        "title": "Meeting",
        "start": 540,
        "minutes": 60,
        "day": BODY["day"],
        "draft": "secret draft",
    }
    response = await client.post(
        "/plan", headers=HEADERS, json=BODY | {"context": [booked]}
    )
    assert response.status_code == status
    if status == 200:
        assert response.json()["items"][0]["start"] == 420
        assert not response.json()["local"]


async def test_actor(client, monkeypatch):
    from fastapi import HTTPException

    from app.services.quota import actor

    seen = []

    async def deny(path):
        seen.append((actor.get(), path))
        raise HTTPException(429, "blocked")

    monkeypatch.setattr("app.services.sarvam.reserve", deny)
    response = await client.post(
        "/chat",
        headers={**HEADERS, "x-actor": "demo"},
        json={"question": "Tell me a joke", "records": []},
    )
    assert response.status_code == 429
    assert seen == [("demo", "v1/chat/completions")]
    assert not actor.get()
    response = await client.post(
        "/chat", headers=HEADERS, json={"question": "My name is Jay", "records": []}
    )
    assert response.status_code == 200 and len(seen) == 1
