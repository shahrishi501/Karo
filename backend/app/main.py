import os
from contextlib import asynccontextmanager
from pathlib import Path
from secrets import compare_digest
from typing import Annotated, Literal

import httpx
from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Request,
    Response,
    UploadFile,
)
from fastapi.exceptions import RequestValidationError

from app.live import router as voice_router
from app.memory import router
from app.models import Language, Narration, Plan, PlanRequest
from app.services.conversation import Chat
from app.services.quota import actor
from app.services.sarvam import Sarvam
from app.workflow import dispatch
from app.spaces import SpaceRequest, Blueprint, propose

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


@asynccontextmanager
async def lifespan(app: FastAPI):
    token = os.getenv("INTELLIGENCE_TOKEN", "")
    if len(token) < 32:
        raise RuntimeError("Configure INTELLIGENCE_TOKEN in backend/.env")
    app.state.token = token
    key = os.getenv("SARVAM_API_KEY", "")
    async with httpx.AsyncClient(
        base_url="https://api.sarvam.ai/",
        headers={"api-subscription-key": key},
        timeout=45,
    ) as client:
        app.state.sarvam = Sarvam(client) if key else None
        yield


app = FastAPI(title="Karo intelligence", lifespan=lifespan)
app.include_router(router)
app.include_router(voice_router)


@app.middleware("http")
async def internal_only(request: Request, call_next):
    if request.url.path != "/health":
        if not compare_digest(
            request.headers.get("authorization", "").encode(),
            f"Bearer {app.state.token}".encode(),
        ):
            return Response(status_code=401)
        if request.method == "POST":
            size = request.headers.get("content-length", "")
            if not size.isdecimal() or int(size) > 4_000_000:
                return Response(status_code=413)
    token = actor.set(request.headers.get("x-actor", ""))
    try:
        response = await call_next(request)
    finally:
        actor.reset(token)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return Response(status_code=400)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/plan", response_model_exclude_none=True)
async def plan(request: PlanRequest, x_guest: Annotated[bool, Header()] = True) -> Plan:
    if x_guest:
        raise HTTPException(401, "Sign in required")
    if not app.state.sarvam:
        raise HTTPException(503, "Service unavailable")
    return await dispatch(request, app.state.sarvam)


@app.post("/transcribe")
async def transcribe(
    file: Annotated[UploadFile, File()],
    language: Annotated[Language | Literal["unknown"], Form()],
):
    if not app.state.sarvam:
        raise HTTPException(503, "Speech unavailable")
    if not file.size or file.content_type not in {
        "audio/webm",
        "audio/mp4",
        "audio/ogg",
        "audio/wav",
        "audio/x-wav",
    }:
        raise HTTPException(415, "Invalid recording")
    return {
        "transcript": await app.state.sarvam.transcribe(
            await file.read(), file.content_type, language
        )
    }


@app.post("/speak")
async def speak(request: Narration):
    if not app.state.sarvam:
        raise HTTPException(503, "Speech unavailable")
    return Response(await app.state.sarvam.speak(request), media_type="audio/wav")


@app.post("/chat")
async def chat(request: Chat, x_guest: Annotated[bool, Header()] = True):
    if x_guest:
        raise HTTPException(401, "Sign in required")
    if not app.state.sarvam:
        raise HTTPException(503, "Service unavailable")
    return await dispatch(request, app.state.sarvam)


@app.post("/space-draft")
async def space_draft(request: SpaceRequest, x_guest: Annotated[bool, Header()] = True) -> Blueprint:
    if x_guest:
        raise HTTPException(401, "Sign in required")
    if not app.state.sarvam:
        raise HTTPException(503, "Service unavailable")
    return await propose(request, app.state.sarvam)
