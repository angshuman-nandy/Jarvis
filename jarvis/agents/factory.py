"""
Agent factory — generates BaseAgent subclasses from AgentSpec definitions.
"""
from __future__ import annotations

from typing import TYPE_CHECKING

from ..config.personas import build_prompt
from ..core.base_agent import BaseAgent

if TYPE_CHECKING:
    from .registry import AgentSpec


def make_agent_class(spec: "AgentSpec") -> type[BaseAgent]:
    """Return a concrete BaseAgent subclass for the given spec.

    Agents with no tools get _simple_handle (single LLM call).
    Agents with tools get _tool_loop_handle (parallel-tool-safe loop).
    """

    async def handle(self, message, session):
        if spec.tools:
            return await self._tool_loop_handle(message, session, spec.tools)
        return await self._simple_handle(message, session)

    return type(
        f"{spec.name}Agent",
        (BaseAgent,),
        {
            "NAME":               spec.name,
            "DESCRIPTION":        spec.description,
            "NAMESPACE":          spec.namespace,
            "PERSONA":            spec.persona,
            "SUPPORTS_STREAMING": not bool(spec.tools),
            "get_system_prompt":  lambda self: build_prompt(spec.persona),
            "handle":             handle,
        },
    )
