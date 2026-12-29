import asyncio
import base64
from typing import Literal

import httpx
from fastapi import HTTPException

from app.models import Item, Language, Narration, PlanRequest, Suggestions
from app.prompts.planner import messages, milestones
from app.services.quota import reserve


class Sarvam:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client

    async def post(self, path: str, seconds: int = 30, **kwargs) -> dict:
        await reserve(path)
        try:
            async with asyncio.timeout(seconds):
                response = await self.client.post(path, **kwargs)
            if response.status_code == 429:
                raise HTTPException(429, "Provider rate limit")
            response.raise_for_status()
            return response.json()
        except (TimeoutError, httpx.TimeoutException):
            raise HTTPException(504, "Sarvam timeout") from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "Sarvam request failed") from None

    async def plan(self, request: PlanRequest) -> list[Item]:
        dates = milestones(request)
        if request.period and not dates:
            raise HTTPException(422, "Period has ended")
        data = await self.post(
            "v1/chat/completions",
            45,
            json={
                "model": "sarvam-105b",
                "temperature": 0.3,
                "max_tokens": 1400,
                "reasoning_effort": None,
                "response_format": {"type": "json_object"},
                "messages": messages(request),
            },
        )
        try:
            content = data["choices"][0]["message"]["content"]
            result = Suggestions.model_validate_json(content)
            if dates:
                if len(result.items) != len(dates):
                    raise HTTPException(422, "Incomplete milestone plan")
                return [
                    suggestion.model_copy(update={"day": day}).to_item(request.day)
                    for day, suggestion in zip(dates, result.items, strict=True)
                ]
            return [suggestion.to_item(request.day) for suggestion in result.items]
        except (ValueError, KeyError, IndexError, TypeError):
            raise HTTPException(502, "Invalid generated plan") from None

    async def transcribe(
        self, audio: bytes, mime: str, language: Language | Literal["unknown"]
    ) -> str:
        data = await self.post(
            "speech-to-text",
            data={
                "model": "saaras:v4",
                "mode": "transcribe",
                "language_code": language,
            },
            files={"file": ("voice." + mime.split("/")[1], audio, mime)},
        )
        text = data.get("transcript") if isinstance(data, dict) else None
        if not isinstance(text, str) or not text.strip():
            raise HTTPException(422, "No speech detected")
        return text.strip()

    async def speak(self, request: Narration) -> bytes:
        data = await self.post(
            "text-to-speech",
            json={
                "model": "bulbul:v3",
                "speaker": "shubh",
                "target_language_code": request.language,
                "text": request.text.strip(),
            },
        )
        try:
            audio = base64.b64decode(data["audios"][0], validate=True)
            if audio[:4] != b"RIFF" or audio[8:12] != b"WAVE":
                raise ValueError()
            return audio
        except (ValueError, KeyError, IndexError, TypeError):
            raise HTTPException(502, "Invalid generated audio") from None
