"""One-use voice tickets keep provider credentials off the device."""

import asyncio
import base64
import io
import json
import os
import secrets
import wave
from time import monotonic
from typing import Literal
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

from app.services.quota import actor, reserve

router = APIRouter()


class Settings(BaseModel):
    language: Literal["unknown", "en-IN", "hi-IN", "mr-IN"] = "unknown"
    mode: Literal["translate", "transcribe"] = "transcribe"


tickets: dict[str, tuple[float, str, Settings]] = {}


@router.post("/voice-ticket")
async def ticket(settings: Settings):
    if not actor.get() or not os.getenv("SARVAM_API_KEY"):
        raise HTTPException(503, "Voice unavailable")
    now = monotonic()
    for key in list(tickets):
        if tickets[key][0] <= now:
            del tickets[key]
    if len(tickets) >= 512:
        raise HTTPException(429, "Too many sessions")
    key = secrets.token_urlsafe(32)
    tickets[key] = (now + 20, actor.get(), settings)
    return {"ticket": key}


def wav_packet(data: bytes):
    packet = io.BytesIO()
    with wave.open(packet, "wb") as wav:
        wav.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        wav.writeframes(data)
    return base64.b64encode(packet.getvalue()).decode()


async def relay(ws, upstream):
    async def upload():
        size = 0
        while True:
            frame = await ws.receive()
            if frame["type"] == "websocket.disconnect":
                raise WebSocketDisconnect()
            if frame.get("text") == "finish":
                await upstream.send(json.dumps({"type": "flush"}))
                return
            data = frame.get("bytes") or b""
            size += len(data)
            if not data or len(data) % 2 or len(data) > 16000 or size > 960000:
                raise ValueError()
            await upstream.send(
                json.dumps(
                    {
                        "audio": {
                            "data": wav_packet(data),
                            "sample_rate": 16000,
                            "encoding": "audio/wav",
                        }
                    }
                )
            )

    async def read():
        async for message in upstream:
            payload = json.loads(message)
            if payload.get("type") == "error":
                raise ValueError()
            text = (payload.get("data") or {}).get("transcript")
            if text and text.strip():
                await ws.send_json(
                    {
                        "text": text.strip(),
                        "language": payload["data"].get("language_code"),
                    }
                )
        raise ValueError()

    sender = asyncio.create_task(upload())
    receiver = asyncio.create_task(read())
    try:
        done, _ = await asyncio.wait(
            [sender, receiver], return_when=asyncio.FIRST_COMPLETED
        )
        for task in done:
            task.result()
        # Flush may produce no message after an already finalized phrase.
        await asyncio.wait([receiver], timeout=1.6)
        if receiver.done():
            receiver.result()
        await ws.send_json({"done": True})
    finally:
        for task in (sender, receiver):
            task.cancel()
        await asyncio.gather(sender, receiver, return_exceptions=True)


@router.websocket("/live-voice")
async def stream(ws: WebSocket):
    await ws.accept()
    try:
        key = await asyncio.wait_for(ws.receive_text(), 5)
        item = tickets.pop(key, None)
        if not item or item[0] <= monotonic():
            await ws.close(1008)
            return
        _, user, settings = item
        actor.set(user)
        await reserve("speech-to-text")
        params = urlencode(
            {
                "model": "saaras:v4",
                "language-code": settings.language,
                "mode": settings.mode,
                "sample_rate": 16000,
                "input_audio_codec": "wav",
                "flush_signal": "true",
                "high_vad_sensitivity": "true",
            }
        )
        async with (
            asyncio.timeout(40),
            connect(
                "wss://api.sarvam.ai/speech-to-text/ws?" + params,
                additional_headers={
                    "Api-Subscription-Key": os.environ["SARVAM_API_KEY"]
                },
                open_timeout=6,
                close_timeout=1,
                proxy=None,
            ) as upstream,
        ):
            await ws.send_json({"ready": True})
            await relay(ws, upstream)
        await ws.close()
    except WebSocketDisconnect:
        return
    except HTTPException as e:
        await ws.close(4429 if e.status_code == 429 else 1011)
    except (WebSocketException, ValueError, TimeoutError, OSError):
        await ws.close(1011)
