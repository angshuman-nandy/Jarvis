from __future__ import annotations

import json
import random
import re
from typing import Callable, Optional

import anthropic

from ..agents.factory import make_agent_class
from ..agents.registry import AGENT_SPECS
from ..config.settings import get_settings
from ..core.base_agent import AgentResponse, BaseAgent
from ..core.graph import (
    build_graph,
    _ROLL_CALL_RE,
    _EXPLICIT_START_RE,
    _EXPLICIT_END_RE,
)
from ..core.health import AgentHealthMonitor
from ..core.session import Session
from ..memory.store import MemoryStore

StatusCallback = Optional[Callable[[str, str], None]]


def _build_forget_re() -> re.Pattern:
    """Derive forget-command regex from the live registry + jarvis."""
    names = "|".join(["jarvis"] + [s.namespace for s in AGENT_SPECS if s.namespace != "jarvis"])
    return re.compile(
        fr"\b(?P<action>forget|clear|wipe|remove|erase)\b.{{0,40}}\b(?P<agent>{names})\b"
        fr"|\b(?P<agent2>{names})\b.{{0,40}}\b(?P<action2>forget|clear|wipe|remove|erase)\b",
        re.IGNORECASE,
    )


_FORGET_RE = _build_forget_re()

_FORGET_REPLIES = [
    "{name}'s conversation has been cleared from this session.",
    "Done. {name}'s context is gone — fresh start with them.",
    "Cleared. {name} won't remember any of that either.",
    "{name}'s history wiped. Saves tokens too.",
    "Done — {name} has been removed from the session context.",
]


class Orchestrator:
    def __init__(self, store: MemoryStore):
        self.store = store
        self.agents: dict[str, BaseAgent] = self._build_registry()
        self.graph = build_graph(self.agents, self.health)
        self._router_client = anthropic.AsyncAnthropic(api_key=get_settings().anthropic_api_key)

    def _build_registry(self) -> dict[str, BaseAgent]:
        from ..agents.jarvis import JarvisAgent

        sub_agents = {
            spec.namespace: make_agent_class(spec)(self.store)
            for spec in AGENT_SPECS
            if spec.namespace != "jarvis"
        }
        all_namespaces = ["jarvis"] + list(sub_agents.keys())
        self.health = AgentHealthMonitor(all_namespaces)

        jarvis = JarvisAgent(self.store, sub_agents=sub_agents)
        jarvis.set_health_monitor(self.health)
        jarvis.set_orchestrator(self)

        return {"jarvis": jarvis, **sub_agents}

    def restart_agent(self, namespace: str) -> None:
        """Re-instantiate a sub-agent from its AgentSpec and replace it in the registry."""
        if namespace == "jarvis":
            raise ValueError("Cannot restart the Jarvis orchestrator agent via restart_agent.")
        spec = next((s for s in AGENT_SPECS if s.namespace == namespace), None)
        if spec is None:
            raise ValueError(f"No AgentSpec found for namespace '{namespace}'.")
        new_agent = make_agent_class(spec)(self.store)
        self.agents[namespace] = new_agent
        # Keep sub_agents on JarvisAgent in sync
        jarvis = self.agents.get("jarvis")
        if jarvis and hasattr(jarvis, "_sub_agents"):
            jarvis._sub_agents[namespace] = new_agent
        self.health.mark_healthy(namespace)

    async def _handle_forget(
        self, text: str, session: Session
    ) -> AgentResponse | None:
        """Check for a forget/clear intent and act on it before routing."""
        m = _FORGET_RE.search(text)
        if not m:
            return None

        namespace = (m.group("agent") or m.group("agent2") or "").lower()
        if not namespace or namespace not in self.agents:
            return None

        count = await self.store.clear_namespace_turns(session.id, namespace)

        # If we just cleared the active agent, reset sticky routing too
        routing_state = await self.store.get_agent_state(session.id, "__routing__")
        if routing_state.get("active_agent") == namespace:
            await self.store.set_agent_state(
                session.id, "__routing__", {"active_agent": ""}
            )

        agent_name = self.agents[namespace].NAME
        reply = random.choice(_FORGET_REPLIES).format(name=agent_name)
        if count == 0:
            reply = f"Nothing to clear — {agent_name} hasn't said anything this session."

        return AgentResponse(agent_name="Jarvis", text=reply, tokens_used=0)

    async def process_input(
        self, text: str, session: Session, on_status: StatusCallback = None
    ) -> AgentResponse:
        await self.store.ensure_session(session.id)

        # Forget intent is handled before routing — no LLM call needed
        forget_response = await self._handle_forget(text, session)
        if forget_response:
            await self.store.save_trace(
                session_id=session.id,
                user_input=text,
                routing_method="forget",
                target_agent="jarvis",
                tokens_used=0,
                response_preview=forget_response.text,
            )
            return forget_response

        # Load persisted routing state so sticky agent survives restarts
        routing_state = await self.store.get_agent_state(session.id, "__routing__")
        active_agent = routing_state.get("active_agent", "")

        state = {
            "user_input": text,
            "session_id": session.id,
            "next": "",
            "response": "",
            "agent_name": "",
            "tokens_used": 0,
            "tool_calls": [],
            "active_agent": active_agent,
        }

        # Give JarvisAgent access to on_status so it can emit sub-agent status
        jarvis_agent = self.agents.get("jarvis")
        if on_status and hasattr(jarvis_agent, "set_on_status"):
            jarvis_agent.set_on_status(on_status)

        final: dict = {}
        routing_method = "haiku"
        async for chunk in self.graph.astream(state, stream_mode="updates"):
            node_name = list(chunk.keys())[0]
            node_data = chunk[node_name]
            final = node_data

            if node_name == "supervisor":
                routing_method = node_data.get("routing_method", "haiku")

            if on_status:
                if node_name == "supervisor":
                    next_agent = node_data.get("next", "jarvis")
                    if next_agent != "roll_call":
                        on_status(next_agent, "thinking")
                elif node_name not in ("supervisor",):
                    on_status(node_name, "idle")

        # Clear the callback reference
        if hasattr(jarvis_agent, "set_on_status"):
            jarvis_agent.set_on_status(None)

        # Persist the active agent for next turn
        new_active = final.get("active_agent", active_agent)
        await self.store.set_agent_state(
            session.id, "__routing__", {"active_agent": new_active}
        )

        # Record trace
        await self.store.save_trace(
            session_id=session.id,
            user_input=text,
            routing_method=routing_method,
            target_agent=final.get("agent_name", "Jarvis").lower(),
            tokens_used=final.get("tokens_used", 0),
            tool_calls=final.get("tool_calls", []),
            response_preview=final.get("response", ""),
        )

        return AgentResponse(
            agent_name=final.get("agent_name", "Jarvis"),
            text=final.get("response", ""),
            tool_calls=final.get("tool_calls", []),
            tokens_used=final.get("tokens_used", 0),
        )

    async def _route(self, text: str, session: Session) -> tuple[str, str]:
        """Return (agent_namespace, routing_method) without executing the agent."""
        agent_names = set(self.agents.keys())

        if _ROLL_CALL_RE.search(text):
            return "roll_call", "regex_roll_call"

        m = _EXPLICIT_START_RE.match(text) or _EXPLICIT_END_RE.search(text)
        if m:
            name = m.group("name").lower()
            if name in agent_names:
                return name, "regex_explicit"

        routing_state = await self.store.get_agent_state(session.id, "__routing__")
        active = routing_state.get("active_agent", "")
        if active and active in agent_names:
            return active, "sticky"

        descriptors = "\n".join(f"- {n}: {a.DESCRIPTION}" for n, a in self.agents.items())
        prompt = (
            f"Classify which agent should handle this message.\n\n"
            f"Agents:\n{descriptors}\n\n"
            f'Message: "{text}"\n\n'
            f'Respond with JSON only: {{"target_agent": "<namespace>", "confidence": 0.0}}'
        )
        response = await self._router_client.messages.create(
            model=get_settings().model_router,
            max_tokens=80,
            messages=[{"role": "user", "content": prompt}],
        )
        try:
            raw = re.sub(r"```(?:json)?\s*|\s*```", "", response.content[0].text).strip()
            data = json.loads(raw)
            target = data.get("target_agent", "jarvis")
            confidence = float(data.get("confidence", 0.5))
            if target not in agent_names or confidence < 0.7:
                target = "jarvis"
            return target, "haiku"
        except Exception:
            return "jarvis", "haiku"

    async def process_input_stream(self, text: str, session: Session):
        """Async generator for streaming responses.

        Yields:
          dict  — routing metadata (first item, always)
          str   — text tokens (zero or more)
          AgentResponse — final item with token counts and full text
        """
        await self.store.ensure_session(session.id)

        forget_response = await self._handle_forget(text, session)
        if forget_response:
            yield {"agent_ns": "jarvis", "routing_method": "forget"}
            yield forget_response
            return

        agent_ns, routing_method = await self._route(text, session)
        yield {"agent_ns": agent_ns, "routing_method": routing_method}

        if agent_ns == "roll_call":
            lines = [a.introduce() for a in self.agents.values()]
            response = AgentResponse(agent_name="Jarvis", text="\n".join(lines), tokens_used=0)
            await self.store.set_agent_state(session.id, "__routing__", {"active_agent": ""})
            await self.store.save_trace(
                session_id=session.id, user_input=text, routing_method=routing_method,
                target_agent="jarvis", tokens_used=0, response_preview=response.text,
            )
            yield response
            return

        agent = self.agents.get(agent_ns, self.agents["jarvis"])
        actual_ns = agent.NAMESPACE
        await self.store.set_agent_state(session.id, "__routing__", {"active_agent": actual_ns})

        final_response: AgentResponse | None = None

        try:
            if getattr(agent, "SUPPORTS_STREAMING", False):
                async for chunk in agent._simple_handle_stream(text, session):
                    if isinstance(chunk, str):
                        yield chunk
                    else:
                        final_response = chunk
            else:
                final_response = await agent.handle(text, session)
        except Exception:
            self.health.mark_unresponsive(actual_ns)
            raise
        else:
            self.health.mark_healthy(actual_ns)

        if final_response:
            await self.store.save_trace(
                session_id=session.id, user_input=text, routing_method=routing_method,
                target_agent=actual_ns, tokens_used=final_response.tokens_used,
                response_preview=final_response.text,
            )
            yield final_response

    async def _roll_call(self) -> AgentResponse:
        lines = [a.introduce() for a in self.agents.values()]
        return AgentResponse(agent_name="Jarvis", text="\n".join(lines), tokens_used=0)
