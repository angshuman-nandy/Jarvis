from __future__ import annotations

import random
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

import anthropic

from ..config.settings import get_settings
from ..memory.store import MemoryStore

if TYPE_CHECKING:
    from .session import Session

_CHARS_PER_TOKEN = 4
_CONTEXT_BUDGET = 2000


@dataclass
class AgentResponse:
    agent_name: str
    text: str
    tool_calls: list = field(default_factory=list)
    tokens_used: int = 0
    memory_hits: int = 0
    should_speak: bool = True


class BaseAgent(ABC):
    NAME: str = ""
    DESCRIPTION: str = ""
    NAMESPACE: str = ""
    SUPPORTS_STREAMING: bool = False

    def __init__(self, store: MemoryStore):
        self.store = store
        self._client = anthropic.AsyncAnthropic(
            api_key=get_settings().anthropic_api_key
        )

    @abstractmethod
    def get_system_prompt(self) -> str: ...

    @abstractmethod
    async def handle(self, message: str, session: "Session") -> AgentResponse: ...

    def introduce(self) -> str:
        """Pick a random line from the persona's introductions list."""
        persona = getattr(self, "PERSONA", None)
        if persona and persona.introductions:
            return random.choice(persona.introductions)
        return f"{self.NAME} online."

    async def _call_llm(
        self,
        messages: list[dict],
        tools: list = None,
        session_context: str = "",
    ) -> anthropic.types.Message:
        from datetime import date
        today = date.today().strftime("%A, %B %d, %Y")

        system_text = f"Today's date: {today}\n\n" + self.get_system_prompt()
        if session_context:
            system_text += (
                "\n\n---\n"
                "## Recent session context (other agents)\n"
                "The user has been talking to other agents in this same session. "
                "If their current message is brief, a follow-up, or doesn't stand alone, "
                "infer what they're asking from this history before responding:\n\n"
                + session_context
            )
        kwargs: dict = dict(
            model=get_settings().model_agent,
            max_tokens=1024,
            system=[{"type": "text", "text": system_text, "cache_control": {"type": "ephemeral"}}],
            messages=messages,
        )
        if tools:
            kwargs["tools"] = tools
        return await self._client.messages.create(**kwargs)

    async def _call_llm_stream(
        self,
        messages: list[dict],
        session_context: str = "",
    ):
        """Async generator: yields str text chunks then the final Message object."""
        from datetime import date
        today = date.today().strftime("%A, %B %d, %Y")
        system_text = f"Today's date: {today}\n\n" + self.get_system_prompt()
        if session_context:
            system_text += (
                "\n\n---\n"
                "## Recent session context (other agents)\n"
                "The user has been talking to other agents in this same session. "
                "If their current message is brief, a follow-up, or doesn't stand alone, "
                "infer what they're asking from this history before responding:\n\n"
                + session_context
            )
        async with self._client.messages.stream(
            model=get_settings().model_agent,
            max_tokens=1024,
            system=[{"type": "text", "text": system_text, "cache_control": {"type": "ephemeral"}}],
            messages=messages,
        ) as stream:
            async for chunk in stream.text_stream:
                yield chunk
            yield await stream.get_final_message()

    async def _simple_handle_stream(self, message: str, session: "Session"):
        """Async generator: yields str chunks then a final AgentResponse."""
        await self.store.ensure_session(session.id)
        messages, session_ctx = await self._build_context(session)
        messages.append({"role": "user", "content": message})

        text_parts: list[str] = []
        final_msg = None
        async for chunk in self._call_llm_stream(messages, session_context=session_ctx):
            if isinstance(chunk, str):
                text_parts.append(chunk)
                yield chunk
            else:
                final_msg = chunk

        text = "".join(text_parts)
        tokens = (final_msg.usage.input_tokens + final_msg.usage.output_tokens) if final_msg else 0
        await self._save_turn(session, message, text)
        yield AgentResponse(
            agent_name=self.NAME,
            text=text,
            tokens_used=tokens,
            memory_hits=max(0, len(messages) - 1),
        )

    async def _save_turn(
        self, session: "Session", user_msg: str, response_text: str
    ):
        await self.store.save_turn(session.id, self.NAMESPACE, "user", user_msg)
        await self.store.save_turn(session.id, self.NAMESPACE, "assistant", response_text)

    async def _build_context(
        self, session: "Session", budget: int = _CONTEXT_BUDGET
    ) -> tuple[list[dict], str]:
        """Return (messages, session_context).

        messages        — this agent's own conversation history (for the messages array)
        session_context — recent turns from OTHER agents, formatted for the system prompt
        """
        # Own history → messages array
        turns = await self.store.recent_turns(session.id, self.NAMESPACE, limit=20)
        messages: list[dict] = []
        used = 0
        for turn in turns:
            cost = len(turn["text"]) // _CHARS_PER_TOKEN
            if used + cost > budget:
                break
            messages.append({"role": turn["role"], "content": turn["text"]})
            used += cost
        while messages and messages[0]["role"] != "user":
            messages.pop(0)

        # Other agents' recent turns → system prompt context string
        all_turns = await self.store.session_recent_turns(session.id, limit=30)
        other_turns = [t for t in all_turns if t["agent_namespace"] != self.NAMESPACE]
        session_context = self._format_cross_context(other_turns)

        return messages, session_context

    def _format_cross_context(self, turns: list[dict]) -> str:
        if not turns:
            return ""
        lines = []
        for t in turns:
            agent = t["agent_namespace"].capitalize()
            if t["role"] == "user":
                label = f"You (to {agent})"
            else:
                label = agent
            text = t["text"][:400] + ("…" if len(t["text"]) > 400 else "")
            lines.append(f"[{label}]: {text}")
        return "\n".join(lines)

    # ── Reusable handle() implementations ────────────────────────────────────

    async def _simple_handle(
        self, message: str, session: "Session"
    ) -> AgentResponse:
        """Single LLM call, no tools.  Used by tool-less agents."""
        await self.store.ensure_session(session.id)
        messages, session_ctx = await self._build_context(session)
        messages.append({"role": "user", "content": message})

        response = await self._call_llm(messages, session_context=session_ctx)
        text = next((b.text for b in response.content if hasattr(b, "text")), "")
        tokens = response.usage.input_tokens + response.usage.output_tokens

        await self._save_turn(session, message, text)
        return AgentResponse(
            agent_name=self.NAME,
            text=text,
            tokens_used=tokens,
            memory_hits=max(0, len(messages) - 1),
        )

    async def _tool_loop_handle(
        self, message: str, session: "Session", tool_specs: list
    ) -> AgentResponse:
        """Parallel-tool-safe while loop.  Used by agents with tools.

        tool_specs: list of ToolSpec (from agents/registry.py), accessed by
                    duck-typing — needs .name, .description, .input_schema, .executor.
        """
        await self.store.ensure_session(session.id)
        tools_schema = [
            {"name": s.name, "description": s.description, "input_schema": s.input_schema}
            for s in tool_specs
        ]
        executor_map = {s.name: s.executor for s in tool_specs}

        messages, session_ctx = await self._build_context(session)
        messages.append({"role": "user", "content": message})
        total_tokens = 0
        tool_calls_made: list[str] = []

        while True:
            response = await self._call_llm(
                messages, tools=tools_schema, session_context=session_ctx
            )
            total_tokens += response.usage.input_tokens + response.usage.output_tokens
            session_ctx = ""  # only inject cross-agent context on the first call

            if response.stop_reason == "end_turn":
                text = next((b.text for b in response.content if hasattr(b, "text")), "")
                break

            if response.stop_reason == "tool_use":
                # Collect ALL tool_use blocks — Sonnet sometimes issues parallel calls.
                all_blocks = [b for b in response.content if b.type == "tool_use"]
                results = []
                for tb in all_blocks:
                    executor = executor_map.get(tb.name)
                    if executor:
                        tool_calls_made.append(f"{tb.name}({tb.input})")
                        result = await executor(tb.input)
                    else:
                        result = f"Unknown tool: {tb.name}"
                    results.append({
                        "type": "tool_result",
                        "tool_use_id": tb.id,
                        "content": result,
                    })
                messages.append({"role": "assistant", "content": response.content})
                messages.append({"role": "user", "content": results})
            else:
                text = next((b.text for b in response.content if hasattr(b, "text")), "")
                break

        await self._save_turn(session, message, text)
        return AgentResponse(
            agent_name=self.NAME,
            text=text,
            tool_calls=tool_calls_made,
            tokens_used=total_tokens,
            memory_hits=max(0, len(messages) - 1),
        )
