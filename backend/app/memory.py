import asyncio
import sys
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request

from app.services.memory import Query, lookup

router = APIRouter(prefix="/memory")


@router.post("/recall")
async def recall(query: Query):
    return {"hits": lookup(query)}


@router.post("/extract")
async def extract(request: Request):
    data = await request.body()
    if not data.startswith(b"%PDF-") or len(data) > 2097152:
        raise HTTPException(400, "Invalid PDF")
    proc = await asyncio.create_subprocess_exec(
        sys.executable,
        "-I",
        str(Path(__file__).parent / "services/pdf_text.py"),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
        env={"PYTHONIOENCODING": "utf-8"},
    )
    try:
        out, _ = await asyncio.wait_for(proc.communicate(data), timeout=8)
    except TimeoutError:
        proc.kill()
        await proc.wait()
        raise HTTPException(400, "PDF too complex") from None
    if proc.returncode:
        raise HTTPException(400, "Invalid PDF")
    return {"text": out.decode("utf-8", errors="replace").strip()}
