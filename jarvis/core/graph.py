from __future__ import annotations

import json
import re
from typing import TYPE_CHECKING, TypedDict

import anthropic
from langgraph.graph import END, StateGraph

from ..agents.registry import AGENT_SPECS
from ..config.settings import get_settings
from ..core.base_agent import BaseAgent
from ..core.session import Session

if TYPE_CHECKING:
    from ..core.health import AgentHealthMonitor

# ── Regex routing (zero tokens) ──────────────────────────────────────────────

_ROLL_CALL_RE = re.compile(
    r"\b(roll\s*call|introduce\s+yoursel(f|ves)|who('s| is) online)\b",
    re.IGNORECASE,
)


def _build_routing_re() -> tuple[re.Pattern, re.Pattern]:
    """Derive name-matching regexes from the live registry + jarvis."""
    names = "|".join(["jarvis"] + [s.namespace for s in AGENT_SPECS if s.namespace != "jarvis"])
    start = re.compile(
        fr"^\s*(?:hi|hey|hello|yo)?\s*,?\s*(?P<name>{names})(?:\s*[,:]?\s+|\s*$)",
        re.IGNORECASE,
    )
    end = re.compile(
        fr",\s+(?P<name>{names})\s*[.!?]?\s*$",
        re.IGNORECASE,
    )
    return start, end


_EXPLICIT_START_RE, _EXPLICIT_END_RE = _build_routing_re()

# ── LangGraph state ───────────────────────────────────────────────────────────


class JarvisState(TypedDict):
    user_input: str
    session_id: str
    next: str
    response: str
    agent_name: str
    tokens_used: int
    tool_calls: list[str]
    active_agent: str     # last agent that spoke — drives sticky routing
    routing_method: str   # how the supervisor decided: regex_roll_call | regex_explicit | sticky | haiku


# ── Node factories ────────────────────────────────────────────────────────────


def make_supervisor(agents: dict[str, BaseAgent]):
    """Routing node — decides which agent node runs next.

    Priority order:
      1. Roll call regex  → roll_call (always overrides everything)
      2. Explicit name    → that agent (user is directly addressing someone)
      3. Sticky           → active_agent (continue the current conversation thread)
      4. Haiku classify   → cheapest LLM call when no context exists
    """
    _client = anthropic.AsyncAnthropic(api_key=get_settings().anthropic_api_key)
    agent_names = set(agents.keys())

    async def supervisor(state: JarvisState) -> dict:
        msg = state["user_input"]
        active = state.get("active_agent", "")

        # 1. Roll call — always wins, clears sticky
        if _ROLL_CALL_RE.search(msg):
            return {"next": "roll_call", "active_agent": "", "routing_method": "regex_roll_call"}

        # 2. Explicit name at start or end — switches to named agent
        m = _EXPLICIT_START_RE.match(msg) or _EXPLICIT_END_RE.search(msg)
        if m:
            name = m.group("name").lower()
            if name in agent_names:
                return {"next": name, "active_agent": name, "routing_method": "regex_explicit"}

        # 3. Sticky — user is replying to an ongoing agent conversation
        if active and active in agent_names:
            return {"next": active, "active_agent": active, "routing_method": "sticky"}

        # 4. Haiku classify — fresh conversation, no context
        descriptors = "\n".join(
            f"- {n}: {a.DESCRIPTION}" for n, a in agents.items()
        )
        prompt = (
            f"Classify which agent should handle this message.\n\n"
            f"Agents:\n{descriptors}\n\n"
            f'Message: "{msg}"\n\n'
            f'Respond with JSON only: {{"target_agent": "<namespace>", "confidence": 0.0}}'
        )
        response = await _client.messages.create(
            model=get_settings().model_router,
            max_tokens=80,
            messages=[{"role": "user", "content": prompt}],
        )
        try:
            text = re.sub(r"```(?:json)?\s*|\s*```", "", response.content[0].text).strip()
            data = json.loads(text)
            target = data.get("target_agent", "jarvis")
            confidence = float(data.get("confidence", 0.5))
            if target not in agent_names or confidence < 0.7:
                target = "jarvis"
            return {"next": target, "active_agent": target, "routing_method": "haiku"}
        except Exception:
            return {"next": "jarvis", "active_agent": "jarvis", "routing_method": "haiku"}

    return supervisor


def make_agent_node(agent: BaseAgent, health: "AgentHealthMonitor | None" = None):
    """Wraps a BaseAgent into a LangGraph node.
    Sets active_agent to itself so the next reply comes back here.
    Marks the agent healthy on success and unresponsive on exception.
    """

    async def node(state: JarvisState) -> dict:
        session = Session(id=state["session_id"])
        try:
            response = await agent.handle(state["user_input"], session)
        except Exception:
            if health is not None:
                health.mark_unresponsive(agent.NAMESPACE)
            raise
        if health is not None:
            health.mark_healthy(agent.NAMESPACE)
        return {
            "response": response.text,
            "agent_name": response.agent_name,
            "tokens_used": response.tokens_used,
            "tool_calls": response.tool_calls,
            "active_agent": agent.NAMESPACE,
        }

    return node


def make_roll_call_node(agents: dict[str, BaseAgent]):
    async def node(state: JarvisState) -> dict:
        lines = [a.introduce() for a in agents.values()]
        return {
            "response": "\n".join(lines),
            "agent_name": "Jarvis",
            "tokens_used": 0,
            "tool_calls": [],
            "active_agent": "",  # roll call resets sticky
        }

    return node


# ── Graph builder ─────────────────────────────────────────────────────────────


def build_graph(agents: dict[str, BaseAgent], health: "AgentHealthMonitor | None" = None) -> StateGraph:
    g = StateGraph(JarvisState)

    g.add_node("supervisor", make_supervisor(agents))
    g.add_node("roll_call", make_roll_call_node(agents))
    for name, agent in agents.items():
        g.add_node(name, make_agent_node(agent, health))

    g.set_entry_point("supervisor")

    routing_map = {name: name for name in agents}
    routing_map["roll_call"] = "roll_call"

    g.add_conditional_edges("supervisor", lambda s: s["next"], routing_map)
    g.add_edge("roll_call", END)
    for name in agents:
        g.add_edge(name, END)

    return g.compile()
