import asyncio
import json
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.spaces import SpaceRequest, propose


def draft(components):
    provider = AsyncMock()
    content = json.dumps({"name": "Study", "components": components})
    provider.post.return_value = {"choices": [{"message": {"content": content}}]}
    return asyncio.run(propose(SpaceRequest(text="Exam preparation"), provider))


def test_valid_draft():
    assert draft(["Timer", "Checklist"]).minutes == 25


def test_unexpected_components():
    with pytest.raises(HTTPException) as exc:
        draft(["Timer", "Splitwise"])
    assert exc.value.status_code == 502
