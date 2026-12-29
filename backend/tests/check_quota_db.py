"""Opt-in transaction test on a connection-local table, no provider access."""

import asyncio
import os

import psycopg
from fastapi import HTTPException

from app.services.quota import LOCAL_DB, debit


async def run():
    async with await psycopg.AsyncConnection.connect(LOCAL_DB, connect_timeout=6) as db:
        await db.execute(
            "CREATE TEMP TABLE karigar_quota (LIKE public.karigar_quota INCLUDING ALL) ON COMMIT DROP"
        )
        os.environ.update(
            SARVAM_USER_RPM="2",
            SARVAM_USER_DAILY="2",
            SARVAM_TOTAL="3",
            SARVAM_DAILY="3",
        )
        for user, allowed in [
            ("a", True),
            ("a", True),
            ("a", False),
            ("b", True),
            ("c", False),
        ]:
            try:
                async with db.transaction():
                    await debit(db, user, "mock")
                assert allowed
            except HTTPException as err:
                assert err.status_code == 429 and not allowed
        assert (
            await (
                await db.execute("SELECT calls FROM karigar_quota WHERE scope='all'")
            ).fetchone()
        )[0] == 3
        print("Neon user and shared limits passed, rejected reservations rolled back")


if __name__ == "__main__":
    asyncio.run(run())
