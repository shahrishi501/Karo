"""Trusted routing. Nodes propose data, Next.js owns writes and user approval."""

import re
from typing import TypedDict

from fastapi import HTTPException
from langgraph.graph import END, START, StateGraph

from app.models import Plan, PlanRequest
from app.services.conversation import PRIVATE, Chat, converse, extract, generate_reply
from app.services.periods import period_plan
from app.services.policy import TRANSLATE, quick
from app.services.sarvam import Sarvam


class State(TypedDict, total=False):
    request: Chat | PlanRequest
    provider: Sarvam | None
    result: dict | Plan
    route: str
    action: str


ACTION = re.compile(
    r"\b(plan|schedule|remind|draft|prepare|send|book|add a task|tomorrow|kal|कल|उद्या|याद दिलाना|follow up)\b",
    re.IGNORECASE,
)
SPLIT = re.compile(
    r"[;\n]|[.,!]\s+|\s+(?:and|aur)\s+(?=remind|plan|schedule|draft|prepare|send|book|add|follow)",
    re.IGNORECASE,
)


def route(state: State):
    req = state["request"]
    text = req.text if isinstance(req, PlanRequest) else req.question
    if PRIVATE.search(text):
        raise HTTPException(400, "Remove sensitive information")
    if isinstance(req, PlanRequest):
        return {"route": "schedule"}
    if TRANSLATE.search(text):
        return {"route": "respond"}
    if quick(text):
        return {"route": "memory"}
    if re.search(
        r"\b(don['’]?t|do not|never) (save|remember|store)\b", text, re.IGNORECASE
    ):
        return {"route": "memory"}
    if proposal := period_plan(req):
        return {"route": "review", "result": proposal}
    parts = [part.strip() for part in SPLIT.split(text) if part.strip()]
    personal = [p for p in parts if extract(p)]
    actions = [p for p in parts if p not in personal]
    if personal and any(ACTION.search(p) for p in actions):
        return {
            "request": req.model_copy(update={"question": "; ".join(personal)[:3000]}),
            "action": " ".join(actions)[:3000],
            "route": "memory",
        }
    if re.search(
        r"\b(previous chats?|past conversations?|last chat|discussed|did we discuss|did i (?:say|ask)|chat history|earlier chats?)\b",
        text,
        re.IGNORECASE,
    ):
        return {"route": "recall_history"}
    return {"route": "memory"}


async def memory(state: State):
    # Resolve known facts before allowing any inference.
    result = await converse(state["request"], None)
    if result.get("private") or result.get("plan"):
        return {"result": result}
    return {"route": "respond"}


async def respond(state: State):
    if not state["provider"]:
        raise HTTPException(503, "Chat unavailable")
    return {"result": await generate_reply(state["request"], state["provider"])}


def recall_history(state: State):
    episodes = state["request"].episodes
    return {
        "result": {
            "private": True,
            "reply": "Recent topics from your chats\n"
            + "\n".join("• " + s for s in episodes)
            if episodes
            else "I couldn’t find a matching conversation.",
        }
    }


async def schedule(state: State):
    req = state["request"]
    provider = state["provider"]
    if not provider:
        raise HTTPException(503, "Planning unavailable")
    # Today can call /plan directly without a preceding chat turn.
    if not req.period:
        proposal = period_plan(Chat(question=req.text, records=[]), req.day)
        if proposal:
            req = req.model_copy(update={"period": proposal["period"]})
    items = await provider.plan(req)
    return {"result": Plan(items=items, local=not provider, period=req.period)}


def review(state: State):
    if state.get("action"):
        return {
            "result": {**state["result"], "plan": True, "planText": state["action"]}
        }
    return {}


TOOLS = {
    "memory": memory,
    "respond": respond,
    "schedule": schedule,
    "recall_history": recall_history,
}
graph = StateGraph(State)
graph.add_node("classify", route)
graph.add_node("review", review)
graph.add_edge(START, "classify")
for name, tool in TOOLS.items():
    graph.add_node(name, tool)
    if name != "memory":
        graph.add_edge(name, "review")
graph.add_conditional_edges("classify", lambda s: s["route"], [*TOOLS, "review"])
graph.add_conditional_edges(
    "memory", lambda s: "review" if "result" in s else "respond", ["review", "respond"]
)
graph.add_edge("review", END)
workflow = graph.compile()


async def dispatch(request, provider):
    return (await workflow.ainvoke({"request": request, "provider": provider}))[
        "result"
    ]
