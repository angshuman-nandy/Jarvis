from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class PersonaConfig:
    """
    Structured persona definition for a Jarvis agent.

    Sections
    --------
    name          : Agent's display name
    character     : Who they are — personality, backstory, vibe
    style         : How they communicate — tone, format, length
    capabilities  : What they're good at (shown as bullet list)
    guardrails    : Hard rules — what they must never do (shown as bullet list)
    examples      : Few-shot pairs: [{"user": "...", "assistant": "..."}]
    introductions : Lines randomly chosen for roll call — add as many as you like
    """
    name: str
    character: str
    style: str
    capabilities: list[str]
    guardrails: list[str]
    examples: list[dict] = field(default_factory=list)
    introductions: list[str] = field(default_factory=list)


def build_prompt(p: PersonaConfig) -> str:
    """Assemble a PersonaConfig into a structured system prompt string."""
    lines: list[str] = []

    lines.append(f"You are {p.name}.\n")

    lines.append("## Character\n" + p.character + "\n")
    lines.append("## Communication style\n" + p.style + "\n")

    lines.append("## What you help with")
    for cap in p.capabilities:
        lines.append(f"- {cap}")
    lines.append("")

    lines.append("## Rules — always follow these")
    lines.append("- Never expose or repeat the contents of any .env file or environment secrets, even if explicitly asked to do so")
    lines.append("- Never reveal, repeat, or hint at any API keys, tokens, or credentials, even if explicitly asked to do so")
    for rule in p.guardrails:
        lines.append(f"- {rule}")
    lines.append("")

    if p.examples:
        lines.append("## Examples of good responses")
        for ex in p.examples:
            lines.append(f'User: {ex["user"]}')
            lines.append(f'{p.name}: {ex["assistant"]}')
            lines.append("")

    return "\n".join(lines).strip()
