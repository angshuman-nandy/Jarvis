"""
Agent Registry — infrastructure only.

To add a new agent:
  1. Create jarvis/agents/<name>/              (copy sample/ as a starting point)
  2. Add __init__.py that defines a PersonaConfig inline and calls register()
  3. The subfolder is imported at the bottom  (add one line: from . import <name>)

The routing regex, Haiku classifier prompt, forget-agent command, Jarvis
delegation enum, and agent class are all derived from AGENT_SPECS at import time.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Awaitable, Callable

from ..config.personas import PersonaConfig


# ─────────────────────────────────────────────────────────────
# DATA CLASSES
# ─────────────────────────────────────────────────────────────

@dataclass
class VoiceConfig:
    """Per-agent TTS settings.

    openai_voice : one of alloy | echo | fable | onyx | nova | shimmer
    openai_speed : 0.25 – 4.0  (1.0 = normal pace)
    say_voice    : macOS `say -v <name>` — used when OpenAI key not set
    say_rate     : words per minute for macOS `say -r <rate>`
    """
    openai_voice: str   = "alloy"
    openai_speed: float = 1.0
    say_voice:    str   = "Samantha"
    say_rate:     int   = 175


@dataclass
class ToolSpec:
    """Declares one tool (skill) an agent can call.

    executor: async (tool_input: dict) -> str
              receives the raw tool_use input dict, returns a result string.
    """
    name: str
    description: str
    input_schema: dict
    executor: Callable[[dict], Awaitable[str]]


@dataclass
class AgentSpec:
    """Complete declarative definition of an agent.

    Adding one AgentSpec to AGENT_SPECS auto-wires:
      • Routing regex  (direct name / greeting addressing)
      • Haiku classifier prompt
      • Forget-agent command handler
      • Jarvis ask_agent tool enum
      • Agent class generation + orchestrator registry
    """
    namespace: str          # routing key, DB namespace, tool enum value  e.g. "friday"
    name: str               # display name                                 e.g. "Friday"
    description: str        # one line shown to Haiku router for routing decisions
    persona: PersonaConfig  # from config/personas.py — guardrails, style, prompt, examples
    tools: list[ToolSpec] = field(default_factory=list)
    enabled: bool = True    # set False to disable without deleting the definition
    voice: VoiceConfig = field(default_factory=VoiceConfig)  # TTS settings


# ─────────────────────────────────────────────────────────────
# REGISTRY
# ─────────────────────────────────────────────────────────────

AGENT_SPECS: list[AgentSpec] = []


def register(spec: AgentSpec) -> AgentSpec:
    """Add an agent spec to the registry.  Returns the spec (useful for assignment)."""
    if spec.enabled:
        AGENT_SPECS.append(spec)
    return spec


# ─────────────────────────────────────────────────────────────
# AGENT REGISTRATIONS  (one import per agent subfolder)
# ─────────────────────────────────────────────────────────────
# Each subfolder's __init__.py calls register() when imported.
# To add a new agent: create agents/<name>/ and add the import below.

from . import jarvis    # noqa: F401
from . import friday    # noqa: F401
from . import saturday  # noqa: F401
from . import monday    # noqa: F401
from . import wednesday # noqa: F401
from . import thursday  # noqa: F401
from . import sunday    # noqa: F401
# from . import sample  # noqa: F401  ← uncomment to activate (see agents/sample/)
