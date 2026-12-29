"""Read aggregate attempt counts without provider calls or personal data."""

import asyncio
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

from app.services.quota import LOCAL_DB, limits


async def report():
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    async with await psycopg.AsyncConnection.connect(
        os.getenv("DATABASE_URL") or LOCAL_DB, connect_timeout=6
    ) as db:
        cursor = await db.execute("""
        SELECT scope,calls FROM karigar_quota
        WHERE scope='all' OR ((scope='day' OR scope LIKE 'service:%')
            AND bucket=floor(extract(epoch FROM now())/86400))""")
        counts = dict(await cursor.fetchall())
    print("Karo Sarvam dispatch reservations (UTC)")
    for scope, _, key, default in limits("", 0)[:2]:
        print(
            f"{scope}: {counts.get(scope, 0)} / {os.getenv('SARVAM_' + key, default)}"
        )
    for path in ("v1/chat/completions", "speech-to-text", "text-to-speech"):
        print(f"{path} today: {counts.get('service:' + path, 0)}")


if __name__ == "__main__":
    asyncio.run(report())
