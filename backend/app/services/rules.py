"""Guest planner. No external API calls."""

import re
from datetime import timedelta

from app.models import Item, PlanRequest

DEFAULTS = [(r"gym|workout", 420), ("office", 570), ("lor", 1170), ("study", 1260)]


def basic_plan(request: PlanRequest) -> list[Item]:
    day = request.day
    if re.search(r"tomorrow|\bkal\b|कल|उद्या", request.text, re.IGNORECASE):
        day += timedelta(days=1)
    result = []
    for part in re.split(
        r"[,;\n।]|\.\s+|\s+(?:and|aur|और|आणि)\s+", request.text, flags=re.IGNORECASE
    ):
        title = re.sub(
            r"^(also|kal|tomorrow|i need to)\b", "", part.strip(), flags=re.IGNORECASE
        ).strip()
        if not title:
            continue
        lower = title.lower()
        match = re.search(r"\b(0?[1-9]|1[0-2])(?::([0-5]\d))?\s*(am|pm)\b", lower)
        if match:
            start = (int(match[1]) % 12 + (12 if match[3] == "pm" else 0)) * 60 + int(
                match[2] or 0
            )
        else:
            start = next(
                (slot for pattern, slot in DEFAULTS if re.search(pattern, lower)),
                min(1320, 600 + 30 * len(result)),
            )
        draft = None
        if re.search(r"email|follow up|contact|message", lower):
            draft = "Hi, I wanted to follow up and see if you have a few minutes to connect this week. What time works for you?"
        minutes = (
            15 if draft else 480 if "office" in lower else 60 if "hour" in lower else 45
        )
        result.append(
            Item(title=title, day=day, start=start, minutes=minutes, draft=draft)
        )
    return result
