"""Reserve before dispatch. Failed dispatches count too. No user content is logged."""

import os
from contextvars import ContextVar
from pathlib import Path

import psycopg
from dotenv import dotenv_values
from fastapi import HTTPException

actor = ContextVar("actor", default="")
LOCAL_DB = dotenv_values(Path(__file__).resolve().parents[3] / ".env").get(
    "DATABASE_URL"
)


def limits(user, now):
    return [
        ("all", 0, "TOTAL", 150),
        ("day", now // 86400, "DAILY", 40),
        ("user:" + user, now // 86400, "USER_DAILY", 15),
        ("minute:" + user, now // 60, "USER_RPM", 5),
    ]


async def debit(db, user, path):
    row = await (
        await db.execute("SELECT floor(extract(epoch FROM clock_timestamp()))::bigint")
    ).fetchone()
    now = row[0]
    for scope, bucket, key, default in limits(user, now) + [
        ("service:" + path, now // 86400, "DAILY", 40)
    ]:
        cap = int(os.getenv("SARVAM_" + key, str(default)))
        if cap <= 0:
            raise HTTPException(429, "Sarvam disabled")
        result = await db.execute(
            """
        INSERT INTO karigar_quota AS q(scope,bucket,calls) VALUES (%s,%s,1)
        ON CONFLICT(scope) DO UPDATE SET bucket=excluded.bucket,
        calls=CASE WHEN q.bucket=excluded.bucket THEN q.calls+1 ELSE 1 END
        WHERE q.bucket<excluded.bucket OR (q.bucket=excluded.bucket AND q.calls<%s)
        RETURNING calls""",
            (scope, bucket, cap),
        )
        if not await result.fetchone():
            raise HTTPException(429, "Sarvam request budget reached")


async def reserve(path):
    dsn = os.getenv("DATABASE_URL") or LOCAL_DB
    user = actor.get()
    if not dsn or not user:
        raise HTTPException(503, "Missing quota configuration")
    try:
        async with await psycopg.AsyncConnection.connect(
            dsn, connect_timeout=5, prepare_threshold=None
        ) as db:
            await db.execute("SET LOCAL statement_timeout='4s'")
            await debit(db, user, path)
    except (psycopg.Error, ValueError, OSError):
        raise HTTPException(503, "Quota store unavailable") from None
