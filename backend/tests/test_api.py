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


async def test_internal_routes_require_service_auth(client):
    for route in app.routes:
        for method in getattr(route, "methods", set()):
            if method == "POST":
                result = await client.post(route.path, json={})
                assert result.status_code == 401
    for path in (
        "/chat",
        "/voice-ticket",
        "/memory/recall",
        "/memory/extract",
        "/space-draft",
    ):
        assert (await client.post(path, json={})).status_code == 401


async def test_private_responses_are_not_cached(client):
    response = await client.get("/health")
    assert "no-store" in response.headers["cache-control"]
    response = await client.post("/voice-ticket", headers=HEADERS, json={})
    assert response.status_code == 503
    assert "no-store" in response.headers["cache-control"]


async def test_voice_tickets_are_short_lived_and_single_use(client, monkeypatch):
    from unittest.mock import AsyncMock

    from fastapi import HTTPException

    from app import live

    response = await client.post(
        "/voice-ticket", headers=HEADERS | {"X-Actor": "test"}, json={}
    )
    key = response.json()["ticket"]
    reserve = AsyncMock(side_effect=HTTPException(429, "test quota"))
    monkeypatch.setattr(live, "reserve", reserve)
    ws = AsyncMock()
    ws.receive_text.return_value = key
    await live.stream(ws)
    ws.close.assert_awaited_with(4429)
    await live.stream(ws)
    ws.close.assert_awaited_with(1008)
    reserve.assert_awaited_once()
    live.tickets[key] = (0, "test", live.Settings())
    await live.stream(ws)
    ws.close.assert_awaited_with(1008)
    reserve.assert_awaited_once()
