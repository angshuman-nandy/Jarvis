from __future__ import annotations

from rich.text import Text
from textual import work
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal
from textual.widgets import Footer, Header, Input, RichLog, Static

from ..cli.theme import AGENTS as THEME_AGENTS, ACCENT, FG, FG_DIM, get_agent
from ..core.orchestrator import Orchestrator
from ..core.session import Session
from ..memory.store import MemoryStore

_STATE_COLOR = {
    "idle":      FG_DIM,
    "thinking":  "#FFB85C",
    "searching": "#7CE7FF",
    "error":     "red",
}
_STATE_ICON = {
    "idle":      "○",
    "thinking":  "◌",
    "searching": "◎",
    "error":     "✗",
}


class AgentPanel(Static):
    """Left rail — live agent status with per-agent accent colors."""

    DEFAULT_CSS = f"""
    AgentPanel {{
        width: 26;
        height: 100%;
        border-right: solid #1a2a32;
        padding: 1 2;
        background: #0c1116;
    }}
    """

    def __init__(self) -> None:
        super().__init__()
        self._statuses: dict[str, str] = {a["id"]: "idle" for a in THEME_AGENTS}

    def set_status(self, namespace: str, status: str) -> None:
        self._statuses[namespace] = status
        self.refresh()

    def render(self) -> Text:
        out = Text()
        out.append("  AGENTS\n\n", style=f"bold {FG_DIM}")
        for meta in THEME_AGENTS:
            ns     = meta["id"]
            status = self._statuses.get(ns, "idle")
            icon   = _STATE_ICON.get(status, "○")
            color  = meta["accent"] if status != "idle" else _STATE_COLOR["idle"]
            out.append(f" {icon} ", style=color)
            out.append(f"{meta['name']}\n", style=f"bold {meta['accent']}")
            out.append(f"   {meta['code']}  ", style=FG_DIM)
            out.append(f"{status.upper()}\n\n", style=color)
        return out


class JarvisApp(App):
    """Jarvis command-center TUI."""

    TITLE = "JARVIS  //  COMMAND CENTER"

    CSS = f"""
    Screen {{
        background: #07090c;
        layout: vertical;
    }}

    Header {{
        background: #0c1116;
        color: {ACCENT};
        text-style: bold;
    }}

    Footer {{
        background: #0c1116;
        color: {FG_DIM};
    }}

    #main {{
        layout: horizontal;
        height: 1fr;
    }}

    #chat {{
        height: 1fr;
        padding: 1 2;
        background: #07090c;
        color: {FG};
        scrollbar-color: #1a2a32;
        scrollbar-background: #0c1116;
    }}

    #input-row {{
        height: 3;
        border-top: solid #1a2a32;
        background: #0c1116;
        padding: 0 1;
        align: left middle;
    }}

    Input {{
        border: none;
        background: transparent;
        color: {FG};
        width: 1fr;
    }}

    Input:focus {{
        border: none;
    }}
    """

    BINDINGS = [
        Binding("ctrl+c", "quit", "Quit"),
        Binding("ctrl+q", "quit", "Quit"),
    ]

    def __init__(
        self,
        store: MemoryStore,
        orchestrator: Orchestrator,
        session: Session,
    ) -> None:
        super().__init__()
        self.store = store
        self.orchestrator = orchestrator
        self.session = session

    def compose(self) -> ComposeResult:
        yield Header(show_clock=True)
        with Horizontal(id="main"):
            yield AgentPanel()
            yield RichLog(id="chat", highlight=True, markup=True, wrap=True)
        with Horizontal(id="input-row"):
            yield Input(placeholder="◆  talk to jarvis…", id="prompt")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one("#prompt", Input).focus()
        log = self.query_one("#chat", RichLog)
        log.write(
            f"[{FG_DIM}]All agents online. "
            "Try [bold]'initiate a roll call'[/bold] or just start chatting.[/]"
        )

    def on_input_submitted(self, event: Input.Submitted) -> None:
        text = event.value.strip()
        if not text:
            return

        inp = self.query_one("#prompt", Input)
        inp.value = ""
        inp.disabled = True

        log = self.query_one("#chat", RichLog)
        t = Text()
        t.append("◆ ", style=ACCENT)
        t.append("you", style=FG_DIM)
        t.append(" › ", style=FG_DIM)
        t.append(text, style=FG)
        log.write(t)

        self._process(text)

    @work(exclusive=True)
    async def _process(self, text: str) -> None:
        log   = self.query_one("#chat", RichLog)
        panel = self.query_one(AgentPanel)

        def on_status(namespace: str, status: str) -> None:
            panel.set_status(namespace, status)

        try:
            response = await self.orchestrator.process_input(
                text, self.session, on_status=on_status
            )
            agent = get_agent(response.agent_name)
            acc = agent["accent"] if agent else ACCENT
            tag = f"[{agent['name'].ljust(9)}]" if agent else f"[{response.agent_name.upper():<9}]"

            reply = Text()
            reply.append(tag + " ", style=f"bold {acc}")
            first, *rest = (response.text.splitlines() or [""])
            reply.append(first, style=FG)
            log.write(reply)
            indent = " " * (len(tag) + 1)
            for line in rest:
                log.write(Text(indent + line, style=FG))

            if response.tokens_used:
                log.write(Text(f"  ↳ {response.tokens_used} tok", style=FG_DIM))
            if response.tool_calls:
                log.write(Text(f"  ↳ searched: {', '.join(response.tool_calls)}", style=FG_DIM))
            log.write("")
        except Exception as exc:
            log.write(Text(f"[error] {exc}", style="bold red"))
        finally:
            inp = self.query_one("#prompt", Input)
            inp.disabled = False
            inp.focus()
