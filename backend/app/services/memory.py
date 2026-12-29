import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, Field


class Record(BaseModel):
    id: str
    label: str
    kind: Literal["link", "text", "pdf"]
    value: str
    extracted: str = ""


class Query(BaseModel):
    question: str = Field(min_length=1, max_length=3000)
    records: list[Record]
    explicit: bool = False


ALIASES = {
    "linkedin": r"linked\s*in|लिंक्डइन",
    "github": r"git\s*hub|गिटहब",
    "resume": r"\bcv\b|résumé|resume|बायोडाटा|रिज्यूमे",
    "portfolio": r"portfolio|personal website|पोर्टफोलियो",
    "email": r"e-?mail|ईमेल",
    "phone": r"mobile|phone|contact number",
    "skills": r"skills?|technologies|tech stack",
    "education": r"education|university|college|degree|studied|study",
    "experience": r"experience|employers?|worked|work history",
}


def normalize(text: str):
    text = unicodedata.normalize("NFKC", text).lower()
    for key, pattern in ALIASES.items():
        text = re.sub(pattern, key, text)
    return " ".join(re.findall(r"\w+", text))


STOP = {
    "i",
    "my",
    "me",
    "what",
    "whats",
    "is",
    "are",
    "do",
    "did",
    "where",
    "which",
    "how",
    "the",
    "a",
    "an",
    "of",
    "in",
    "on",
    "to",
    "for",
    "you",
    "can",
    "could",
    "would",
    "please",
    "get",
    "give",
    "show",
    "find",
    "copy",
    "fetch",
    "pull",
    "up",
    "open",
    "share",
    "tell",
    "saved",
    "details",
    "from",
    "memory",
    "link",
    "links",
    "url",
    "urls",
    "profile",
    "profiles",
    "about",
    "have",
    "s",
    "and",
    "all",
    "list",
    "remember",
    "file",
    "files",
    "pdf",
    "mera",
    "meri",
    "ka",
    "kya",
    "hai",
    "mujhe",
}


def lookup(query: Query):
    q = normalize(query.question)
    tokens = set(q.split())
    # Commands to change a calendar or write a message still go to the planner.
    action = re.search(
        r"\b(remind|schedule|plan|draft|write|update|edit|prepare|create|finish|send|review|apply|upload|tomorrow|kal)\b",
        q,
    )
    ask = re.search(
        r"^(what|which|where|how|who|when|show|give|copy|fetch|find|tell|open|share|list|pull|get|can you show|can you give)\b",
        q,
    )
    if action and not ask and not query.explicit:
        return None
    wants_links = bool(tokens & {"links", "urls", "profiles", "link", "url"})
    wants_all = "memory" in tokens or "remember" in tokens or "saved" in tokens
    words = tokens - STOP
    all_items = wants_all and not wants_links and not words and "pdf" not in tokens
    matches = []
    for item in query.records:
        label = normalize(item.label)
        names = set(label.split()) - STOP
        direct = bool(label and f" {label} " in f" {q} " or names & words)
        if wants_links and not words and item.kind != "link":
            continue
        if item.kind == "link":
            direct = direct or any(
                k in words and k in item.value.lower() for k in ("github", "linkedin")
            )
        pdf = item.kind == "pdf"
        if pdf and (
            "pdf" in tokens
            or ("resume" in tokens and "resume" in normalize(item.value))
        ):
            direct = True
        score = 0
        excerpt = ""
        if (ask or query.explicit or "?" in query.question or direct) and words:
            terms = words - {"resume"} if pdf else words
            lines = (item.extracted if pdf else item.value).splitlines()
            for index, line in enumerate(lines):
                count = len(terms & set(normalize(line).split()))
                if count > score:
                    score = count
                    if pdf:
                        excerpt = "\n".join(lines[index : index + 3])[:480]
        if (
            direct
            or score
            or all_items
            or (wants_links and not words and item.kind == "link")
        ):
            matches.append((int(direct), score, item.id, excerpt))
    if not (
        query.explicit
        or matches
        or wants_links
        or wants_all
        or tokens & {"linkedin", "github", "resume", "portfolio", "pdf"}
        or (ask and "my" in tokens)
    ):
        return None
    if any(m[0] for m in matches) and not all_items and not (wants_links and not words):
        matches = [m for m in matches if m[0]]
    matches.sort(key=lambda row: row[:2], reverse=True)
    return [{"id": i, "excerpt": excerpt} for _, _, i, excerpt in matches]
