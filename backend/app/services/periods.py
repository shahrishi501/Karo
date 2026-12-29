"""Resolve calendar planner requests within the current chat thread."""

import calendar
import re
from datetime import date

from app.services.conversation import PRIVATE, Chat

MONTHS = {
    name.lower(): i
    for names in (calendar.month_name, calendar.month_abbr)
    for i, name in enumerate(names)
    if i
}
MONTHS["sept"] = 9
MONTH = re.compile(r"\b(" + "|".join(MONTHS) + r")\b", re.IGNORECASE)
YEAR = re.compile(r"\b20\d{2}\b")
INTENT = re.compile(
    r"\b(planner|plan|schedule|roadmap|goals?|milestones?)\b", re.IGNORECASE
)
FOLLOW = re.compile(
    r"\b(create|make|build|design|draft|generate|break down|base[ds]? on|instead|just|only|add|include|focus on|i want to)\b",
    re.IGNORECASE,
)


def period_plan(chat: Chat, base: date | None = None):
    q = chat.question.strip()
    if re.search(
        r"^(?:what|when|where|why|who|show|list|find|read|explain)\b|\b(?:remember|forget|don['’]t|do not|cancel|tomorrow|today)\b",
        q,
        re.IGNORECASE,
    ):
        return None
    history = []
    for turn in reversed(chat.history):
        if (
            turn.private
            or PRIVATE.search(turn.question)
            or re.search(r"\b(?:gmail|inbox|password)\b", turn.question, re.IGNORECASE)
        ):
            break
        history.insert(0, turn.question)
    anchor = next(
        (
            i
            for i, t in enumerate(history)
            if INTENT.search(t) and (YEAR.search(t) or MONTH.search(t))
        ),
        None,
    )
    if anchor is None:
        history = []
    else:
        history = history[anchor:]
    # "May I ..." is not a request for a May planner.
    months = MONTH.findall(re.sub(r"^may (?:i|we) ", "", q, flags=re.IGNORECASE))
    year = YEAR.search(q)
    # Leave individual appointments and multi-month ranges to the normal scheduler.
    if len(months) > 1 or re.search(
        r"\b(?:on|at) \d|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:"
        + MONTH.pattern
        + r")|"
        + MONTH.pattern
        + r"\s+\d{1,2}(?:st|nd|rd|th)?\b",
        q,
        re.IGNORECASE,
    ):
        return None
    explicit = months or year
    follow_up = FOLLOW.search(q) or re.match(r"^[-•]|^1[.)]", q)
    if explicit:
        if not (INTENT.search(q) or (history and (follow_up or months))):
            return None
    elif not history or not (
        follow_up
        or re.search(r"\b(goals?|milestones?|planner|roadmap)\b", q, re.IGNORECASE)
    ):
        return None
    if not months and not year:
        months = next(
            (MONTH.findall(t) for t in reversed(history) if MONTH.search(t)), []
        )
    if not year:
        year = next((YEAR.search(t) for t in reversed(history) if YEAR.search(t)), None)
    month = MONTHS[months[0].lower()] if months else None
    today = base or date.today()
    y = int(year[0]) if year else today.year + int(bool(month and month < today.month))
    period = str(y) + (f"-{month:02}" if month else "")
    label = f"{calendar.month_name[month]} {y}" if month else str(y)
    context = "\n".join(history)
    budget = 3000 - len(q) - 20
    text = (
        "Earlier goals:\n" + context[-budget:] + "\n" + q
        if context and budget > 0
        else q
    )
    return {
        "plan": True,
        "period": period,
        "planText": text,
        "reply": f"Review your {label} milestones and adjust the suggested dates before approving.",
    }
