"""HUD Cyan design system — color tokens, agent registry, and Rich print helpers."""
from __future__ import annotations

from rich.console import Console
from rich.text import Text

# ── Color tokens ──────────────────────────────────────────────────────────────
FG       = "#d8e6ed"
FG_DIM   = "#5b6b78"
ACCENT   = "#7CE7FF"
ACCENT_2 = "#FFB85C"

console = Console()

# ── Agent registry (matches design-handoff identity table) ────────────────────
AGENTS: list[dict] = [
    {"id": "jarvis",    "name": "JARVIS",    "code": "J-00",  "accent": "#7CE7FF"},
    {"id": "friday",    "name": "FRIDAY",    "code": "F-05",  "accent": "#FFB85C"},
    {"id": "saturday",  "name": "SATURDAY",  "code": "S-06",  "accent": "#C58CFF"},
    {"id": "monday",    "name": "MONDAY",    "code": "M-01",  "accent": "#5CFFAE"},
    {"id": "wednesday", "name": "WEDNESDAY", "code": "W-03",  "accent": "#FF7CC4"},
    {"id": "thursday",  "name": "THURSDAY",  "code": "T-04",  "accent": "#7CB8FF"},
    {"id": "sunday",    "name": "SUNDAY",    "code": "Su-07", "accent": "#FF8A6E"},
]

_BY_ID   = {a["id"]: a for a in AGENTS}
_BY_NAME = {a["name"]: a for a in AGENTS}


def get_agent(key: str) -> dict | None:
    k = key.strip()
    return _BY_ID.get(k.lower()) or _BY_NAME.get(k.upper())


# ── ASCII wordmark ─────────────────────────────────────────────────────────────
_BANNER = """
██╗ █████╗  ██████      ██╗██╗     ██╗   ██╗   ██╗    ███████╗
     ██║    ██╔══██╗    ██╔══██╗   ██║   ██║   ██║    ██╔════╝
     ██║    ███████║    ██████╔╝   ██║   ██║   ██║    ███████╗
██   ██║    ██╔══██║    ██╔══██╗   ╚██╗ ██╔╝   ██║    ╚════██║
╚█████╔╝    ██║  ██║    ██║  ██║   ╚████╔╝     ██║    ███████║
 ╚════╝     ╚═╝  ╚═╝    ╚═╝  ╚═╝   ╚═══╝       ╚═╝    ╚══════╝

   Just A Rather Very Intelligent System
"""


def print_banner(session_id: str) -> None:
    console.print()
    for line in _BANNER.splitlines():
        console.print(line, style=f"bold {ACCENT}")
    console.print(
        f"  v0.1.4  ·  session {session_id[:20]}  ·  // COMMAND CENTER",
        style=FG_DIM,
    )
    console.print()


def print_boot_trace(turns: int = 0) -> None:
    t = Text()
    t.append("◆ ", style=ACCENT)
    t.append("orchestrator", style=FG_DIM)
    t.append(" › ", style=FG_DIM)
    t.append("boot.complete()\n", style=FG)

    rows: list[tuple[str, str]] = [
        ("memory.store",  f"sqlite · {turns:,} turns"),
        ("embeddings",    "all-MiniLM-L6-v2 · 384-dim"),
        ("router",        "regex + haiku-4.5"),
        ("voice.stt",     "faster-whisper · base.en  (planned)"),
        ("voice.tts",     "pyttsx3 · 1 voice  (planned)"),
        ("second_brain",  "obsidian → ~/vault/jarvis  (planned)"),
    ]
    for i, (label, desc) in enumerate(rows):
        prefix = "  └─" if i == len(rows) - 1 else "  ├─"
        t.append(f"{prefix} ", style=FG_DIM)
        t.append(f"{label:<22}", style=FG_DIM)
        t.append("✓", style=ACCENT)
        t.append(f"  {desc}\n", style=FG_DIM)
    console.print(t)
    console.print()


def print_routing(agent_id: str, elapsed_ms: int) -> None:
    agent = get_agent(agent_id)
    acc = agent["accent"] if agent else ACCENT
    t = Text()
    t.append("  ↳ ", style=FG_DIM)
    t.append("routed", style=ACCENT_2)
    t.append(" → ", style=FG_DIM)
    t.append(agent_id.lower(), style=acc)
    t.append(f" · {elapsed_ms}ms", style=FG_DIM)
    console.print(t)


def print_tools(tool_calls: list[str], tokens: int) -> None:
    if not tool_calls:
        return
    t = Text()
    t.append("  ↳ tool: ", style=FG_DIM)
    t.append(", ".join(tool_calls), style=ACCENT_2)
    if tokens:
        t.append(f" · {tokens} tok", style=FG_DIM)
    console.print(t)


def print_agent_reply(agent_id: str, text: str) -> None:
    agent = get_agent(agent_id)
    tag = f"[{agent['name'].ljust(9)}]" if agent else f"[{agent_id.upper():<9}]"
    acc = agent["accent"] if agent else ACCENT
    indent = " " * (len(tag) + 1)

    lines = text.splitlines() if text else [""]
    first, *rest = lines

    header = Text()
    header.append(tag + " ", style=f"bold {acc}")
    header.append(first, style=FG)
    console.print(header)
    for line in rest:
        console.print(indent + line, style=FG)
    console.print()


def print_agent_intro(agent_id: str, intro: str) -> None:
    agent = get_agent(agent_id)
    tag = f"[{agent['name'].ljust(9)}]" if agent else f"[{agent_id.upper():<9}]"
    acc = agent["accent"] if agent else ACCENT
    t = Text()
    t.append(tag + " ", style=f"bold {acc}")
    t.append(intro, style=FG)
    console.print(t)


def print_status(elapsed: str, total_tokens: int, active_agent_id: str) -> None:
    agent = get_agent(active_agent_id)
    acc  = agent["accent"] if agent else ACCENT
    name = agent["name"]   if agent else active_agent_id.upper()
    console.rule(style=FG_DIM)
    t = Text()
    t.append("● ONLINE", style=f"bold {ACCENT}")
    t.append("   SESSION ", style=FG_DIM)
    t.append(elapsed, style=FG)
    t.append("   TOKENS ", style=FG_DIM)
    t.append(f"{total_tokens:,}", style=FG)
    t.append("   ACTIVE ", style=FG_DIM)
    t.append(name, style=acc)
    t.append("   /quit · /roll-call · Ctrl-C", style=FG_DIM)
    console.print(t)
