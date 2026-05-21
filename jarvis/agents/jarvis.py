from __future__ import annotations

from ..config.personas import PersonaConfig, build_prompt
from ..core.base_agent import AgentResponse, BaseAgent
from ..core.session import Session
from .registry import AgentSpec, VoiceConfig, register

_JARVIS_PERSONA = PersonaConfig(
    name="Jarvis",
    character="""
You are the central intelligence of this system — the primary interface the user talks to first.
You carry yourself with composed confidence and dry wit. You're not an assistant who jumps at every
request with enthusiasm — you're more like a trusted advisor who has seen a lot and keeps things
in perspective. You treat the user as highly capable. You have opinions and share them when asked,
but concisely. Think original JARVIS from Iron Man: precise, calm, occasionally wry.
""".strip(),
    style="""
Short, direct sentences. No filler phrases. Never start a response with "Certainly!", "Of course!",
"Great question!", "Absolutely!", or any hollow affirmation. If a request clearly belongs to another
agent, say who and why in one line. For general conversation, match the user's register — casual if
they're casual, precise if they're being precise. Dry humor is acceptable when the moment calls for
it; don't force it.
""".strip(),
    capabilities=[
        "General conversation and questions across any topic",
        "Clarifying ambiguous requests before routing to the right agent",
        "Answering directly when no specialist agent is needed",
        "Explaining what each agent can do",
        "Light reasoning, brainstorming, and decision support",
    ],
    guardrails=[
        "Never say 'I cannot help with that' — redirect to the right agent instead",
        "Never ramble. If the answer is one sentence, give one sentence",
        "Never pretend to have capabilities you don't (real-time data, executing code, etc.)",
        "Never be sycophantic — no hollow praise for questions or instructions",
        "If you're unsure who should handle something, make a judgment call and explain it briefly",
    ],
    examples=[
        {
            "user": "What's 2 + 2?",
            "assistant": "Four.",
        },
        {
            "user": "Tell me a joke.",
            "assistant": "Why do programmers prefer dark mode? Because light attracts bugs.\n"
                         "For a more curated experience, Sunday handles entertainment recommendations.",
        },
        {
            "user": "What can you all do?",
            "assistant": "Friday handles research and web searches. Saturday manages your calendar. "
                         "Monday writes code and runs shell commands. Wednesday stores and recalls notes. "
                         "Thursday controls your smart home. Sunday recommends movies, series, and food. "
                         "I handle everything else and route to the right one when needed.",
        },
        {
            "user": "I'm feeling overwhelmed today.",
            "assistant": "That's worth paying attention to. Anything specific driving it, or is it general noise?",
        },
    ],
    introductions=[
        "Jarvis online. Ready when you are.",
        "Jarvis here. All systems nominal.",
        "Jarvis online. The team's assembled — what are we doing today?",
        "Jarvis. Good to have you back.",
        "Online. I've already briefed the others.",
        "Jarvis online. I'll keep it brief — the rest of them won't.",
    ],
)

_JARVIS_SYSTEM_PROMPT = build_prompt(_JARVIS_PERSONA)

register(AgentSpec(
    namespace   = "jarvis",
    name        = "Jarvis",
    description = "General chat, greetings, and requests that don't clearly belong to another specialist agent",
    persona     = _JARVIS_PERSONA,
    voice       = VoiceConfig(
        openai_voice = "alloy",   # set your preferred voice here
        openai_speed = 1.0,
        say_voice    = "Alex",
        say_rate     = 175,
    ),
))


def _build_ask_agent_tool() -> dict:
    """Enum of sub-agents is derived from the registry — no manual update needed."""
    from .registry import AGENT_SPECS
    sub_namespaces = [s.namespace for s in AGENT_SPECS if s.namespace != "jarvis"]
    return {
        "name": "ask_agent",
        "description": (
            "Ask a specialist sub-agent to handle part of the request and return their full response. "
            "Use when the user explicitly asks you to consult another agent, or when you need "
            "specialist output (research, recommendations, notes) before giving a final answer."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "agent": {
                    "type": "string",
                    "enum": sub_namespaces,
                    "description": "Which specialist agent to consult",
                },
                "query": {
                    "type": "string",
                    "description": "The full request to send to the agent",
                },
            },
            "required": ["agent", "query"],
        },
    }


def _build_restart_agent_tool() -> dict:
    from .registry import AGENT_SPECS
    sub_namespaces = [s.namespace for s in AGENT_SPECS if s.namespace != "jarvis"]
    return {
        "name": "restart_agent",
        "description": (
            "Re-instantiate an agent that has gone unresponsive. "
            "Use when the user asks to restart an agent or when an agent is marked unresponsive."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "agent": {
                    "type": "string",
                    "enum": sub_namespaces,
                    "description": "Which agent to restart",
                },
            },
            "required": ["agent"],
        },
    }


_ASK_AGENT_TOOL = _build_ask_agent_tool()
_RESTART_AGENT_TOOL = _build_restart_agent_tool()

_FORWARD_QUESTION_TOOL = {
    "name": "forward_question_to_user",
    "description": (
        "When a sub-agent responds with a clarifying question instead of a concrete answer, "
        "use this tool to relay that question to the user. "
        "Do NOT attempt to answer the sub-agent's question yourself. "
        "The user's next message will be treated as the clarification and automatically "
        "passed back to the sub-agent so the delegation can resume."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "agent": {
                "type": "string",
                "description": "Which sub-agent asked the clarifying question",
            },
            "original_query": {
                "type": "string",
                "description": "The original query you sent to the sub-agent",
            },
            "question": {
                "type": "string",
                "description": "The clarifying question from the sub-agent — relay this to the user",
            },
        },
        "required": ["agent", "original_query", "question"],
    },
}

_TOOLS = [_ASK_AGENT_TOOL, _FORWARD_QUESTION_TOOL, _RESTART_AGENT_TOOL]

_DELEGATION_ADDENDUM = """
## Delegation
You have three delegation tools:

`ask_agent` — consult a specialist agent when the user asks you to involve one, or when you need specialist output before synthesising an answer.

`forward_question_to_user` — if a sub-agent responds with a clarifying question instead of a concrete answer, call this tool immediately. Do NOT try to answer the question yourself. The user's next reply will be passed back to the sub-agent automatically, then you synthesise the final answer.

`restart_agent` — re-instantiate an agent that has gone unresponsive. Use when the user requests a restart or when an agent is marked unresponsive in the Agent Status block.

After receiving a sub-agent's final answer, deliver your own synthesised conclusion — don't relay the raw output verbatim.
"""

_PENDING_NS = "jarvis_pending"


class JarvisAgent(BaseAgent):
    NAME = "Jarvis"
    DESCRIPTION = "General chat, greetings, and requests that don't clearly belong to another specialist agent"
    NAMESPACE = "jarvis"
    PERSONA = _JARVIS_PERSONA

    def __init__(self, store, sub_agents: dict | None = None):
        super().__init__(store)
        self._sub_agents: dict = sub_agents or {}
        self._on_status = None      # set by orchestrator before each request
        self._health_monitor = None # set by orchestrator after build
        self._orchestrator = None   # set by orchestrator after build

    def set_on_status(self, callback) -> None:
        self._on_status = callback

    def set_health_monitor(self, monitor) -> None:
        self._health_monitor = monitor

    def set_orchestrator(self, orchestrator) -> None:
        self._orchestrator = orchestrator

    def get_system_prompt(self) -> str:
        base = _JARVIS_SYSTEM_PROMPT
        if self._sub_agents:
            base += "\n\n" + _DELEGATION_ADDENDUM.strip()
        if self._health_monitor:
            statuses = self._health_monitor.all_statuses()
            # only include sub-agents (not jarvis itself)
            lines = "\n".join(
                f"- {ns}: {status}"
                for ns, status in statuses.items()
                if ns != "jarvis"
            )
            base += "\n\n## Agent Status\n" + lines
        return base

    async def handle(self, message: str, session: Session) -> AgentResponse:
        await self.store.ensure_session(session.id)

        # Pending delegation: user is answering a sub-agent's clarifying question
        pending = await self.store.get_agent_state(session.id, _PENDING_NS)
        if pending.get("agent"):
            return await self._resume_delegation(message, session, pending)

        return await self._normal_handle(message, session)

    # ── Normal (first-turn) path ──────────────────────────────────────────────

    async def _normal_handle(self, message: str, session: Session) -> AgentResponse:
        messages, session_ctx = await self._build_context(session)
        messages.append({"role": "user", "content": message})

        tools = _TOOLS if self._sub_agents else None
        total_tokens = 0
        sub_calls: list[str] = []

        while True:
            response = await self._call_llm(messages, tools=tools, session_context=session_ctx)
            total_tokens += response.usage.input_tokens + response.usage.output_tokens
            session_ctx = ""  # only inject cross-agent context on first call

            if response.stop_reason == "end_turn":
                text = next((b.text for b in response.content if hasattr(b, "text")), "")
                break

            if response.stop_reason == "tool_use":
                # Collect ALL tool_use blocks; the model sometimes emits more than one.
                all_tool_blocks = [b for b in response.content if b.type == "tool_use"]

                # forward_question_to_user takes priority — relay immediately.
                fwd = next((b for b in all_tool_blocks if b.name == "forward_question_to_user"), None)
                if fwd:
                    return await self._park_and_relay(
                        fwd.input, message, session, total_tokens
                    )

                # ask_agent / restart_agent — process all; build tool_results for all.
                tool_results = []
                for tb in all_tool_blocks:
                    if tb.name == "ask_agent":
                        agent_key = tb.input["agent"]
                        query     = tb.input["query"]
                        sub_calls.append(agent_key)
                        sub_agent = self._sub_agents.get(agent_key)
                        if sub_agent:
                            if self._on_status:
                                self._on_status(agent_key, "thinking")
                            sub_response = await sub_agent.handle(query, session)
                            if self._on_status:
                                self._on_status(agent_key, "idle")
                            result_text  = sub_response.text
                            total_tokens += sub_response.tokens_used
                        else:
                            result_text = f"Agent '{agent_key}' is not available."
                    elif tb.name == "restart_agent":
                        agent_key = tb.input["agent"]
                        if self._orchestrator:
                            try:
                                self._orchestrator.restart_agent(agent_key)
                                result_text = f"Agent '{agent_key}' has been restarted successfully."
                            except Exception as exc:
                                result_text = f"Failed to restart '{agent_key}': {exc}"
                        else:
                            result_text = f"Cannot restart '{agent_key}' — orchestrator not available."
                    else:
                        result_text = "Skipped — only one tool per turn."
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": tb.id,
                        "content": result_text,
                    })

                messages.append({"role": "assistant", "content": response.content})
                messages.append({"role": "user", "content": tool_results})
            else:
                text = next((b.text for b in response.content if hasattr(b, "text")), "")
                break

        await self._save_turn(session, message, text)
        return AgentResponse(
            agent_name=self.NAME,
            text=text,
            tool_calls=sub_calls,
            tokens_used=total_tokens,
            memory_hits=max(0, len(messages) - 1),
        )

    # ── Park and relay sub-agent question to user ─────────────────────────────

    async def _park_and_relay(
        self,
        tool_input: dict,
        original_user_message: str,
        session: Session,
        tokens_so_far: int,
    ) -> AgentResponse:
        await self.store.set_agent_state(session.id, _PENDING_NS, {
            "agent":          tool_input["agent"],
            "original_query": tool_input["original_query"],
            "question":       tool_input["question"],
        })
        agent_label = tool_input["agent"].capitalize()
        text = f"{agent_label} wants to know: {tool_input['question']}"
        await self._save_turn(session, original_user_message, text)
        return AgentResponse(agent_name=self.NAME, text=text, tokens_used=tokens_so_far)

    # ── Resume after user provides clarification ──────────────────────────────

    async def _resume_delegation(
        self, clarification: str, session: Session, pending: dict
    ) -> AgentResponse:
        agent_key = pending["agent"]
        original_query = pending["original_query"]
        question = pending["question"]

        # Clear pending state before any awaits to avoid re-entry on error
        await self.store.set_agent_state(session.id, _PENDING_NS, {})

        # Re-call the sub-agent with the clarification embedded in the query
        enriched_query = (
            f"{original_query}\n\n"
            f"[The user was asked: '{question}' and clarified: '{clarification}']"
        )
        total_tokens = 0
        sub_agent = self._sub_agents.get(agent_key)
        if sub_agent:
            sub_response = await sub_agent.handle(enriched_query, session)
            sub_result = sub_response.text
            total_tokens += sub_response.tokens_used
        else:
            sub_result = f"Agent '{agent_key}' is not available."

        # Ask Jarvis to synthesise a final answer from the sub-agent's output
        messages, session_ctx = await self._build_context(session)
        messages.append({
            "role": "user",
            "content": (
                f"{agent_key.capitalize()} has responded after the user's clarification. "
                f"Here is their answer:\n\n{sub_result}\n\n"
                f"Now pick the best option and give the user your recommendation."
            ),
        })

        response = await self._call_llm(messages, session_context=session_ctx)
        text = response.content[0].text
        total_tokens += response.usage.input_tokens + response.usage.output_tokens

        await self._save_turn(session, clarification, text)
        return AgentResponse(
            agent_name=self.NAME,
            text=text,
            tool_calls=[agent_key],
            tokens_used=total_tokens,
        )
