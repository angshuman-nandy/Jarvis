from __future__ import annotations

import asyncio
import time
import uuid
from typing import Optional

import typer

from ..config.settings import get_settings
from ..core.orchestrator import Orchestrator
from ..core.session import Session
from ..memory.store import MemoryStore
from .theme import (
    AGENTS as THEME_AGENTS,
    ACCENT,
    FG_DIM,
    console,
    print_banner,
    print_boot_trace,
    print_routing,
    print_tools,
    print_agent_reply,
    print_agent_intro,
    print_status,
)

app = typer.Typer(name="jarvis", help="Jarvis AI Assistant", add_completion=False)


def _fmt_elapsed(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


async def _init() -> tuple[MemoryStore, Orchestrator]:
    settings = get_settings()
    store = MemoryStore(settings.db_path)
    await store.init_db()
    orchestrator = Orchestrator(store)
    return store, orchestrator


@app.command()
def dashboard():
    """Open the agent tracing dashboard in your browser."""
    import subprocess
    import sys
    from pathlib import Path

    dashboard_path = Path(__file__).parent.parent / "ui" / "dashboard.py"
    subprocess.run([sys.executable, "-m", "streamlit", "run", str(dashboard_path)])


@app.command()
def reactor(
    build: bool = typer.Option(False, "--build", help="Rebuild the React frontend first"),
    port: int = typer.Option(8501, "--port", "-p", help="Port to listen on"),
):
    """Launch the Arc Reactor command center (React + WebSocket)."""
    import subprocess
    import threading
    import time
    import webbrowser
    from pathlib import Path

    import uvicorn

    frontend = Path(__file__).parent.parent / "ui" / "frontend"
    dist = frontend / "dist"

    if build or not dist.exists():
        console.print("[cyan]Building React frontend…")
        subprocess.run(["npm", "install"], cwd=frontend, check=True)
        subprocess.run(["npm", "run", "build"], cwd=frontend, check=True)
        console.print("[green]✓ Frontend built")

    def _open_browser():
        time.sleep(1.5)
        webbrowser.open(f"http://localhost:{port}")

    threading.Thread(target=_open_browser, daemon=True).start()
    console.print(f"[cyan]⬡ Arc Reactor → http://localhost:{port}")
    uvicorn.run("jarvis.ui.server:app", host="0.0.0.0", port=port, reload=False)


@app.command()
def run(
    session_id: Optional[str] = typer.Option(
        None, "--session", "-s", help="Resume a session by ID"
    )
):
    """Open the Jarvis command-center TUI."""
    asyncio.run(_run(session_id))


@app.command()
def chat(
    session_id: Optional[str] = typer.Option(
        None, "--session", "-s", help="Resume a session by ID"
    )
):
    """Start an interactive chat session."""
    asyncio.run(_chat(session_id))


@app.command()
def voice(
    session_id: Optional[str] = typer.Option(
        None, "--session", "-s", help="Resume a session by ID"
    )
):
    """Start voice mode — say 'Hey Jarvis' to activate."""
    asyncio.run(_voice(session_id))


@app.command(name="roll-call")
def roll_call():
    """Print introductions from all agents (zero API tokens)."""
    asyncio.run(_roll_call())


async def _voice(session_id: Optional[str]) -> None:
    from ..voice.pipeline import VoicePipeline

    settings = get_settings()
    store, orchestrator = await _init()
    session = Session(id=session_id or str(uuid.uuid4()))
    await store.ensure_session(session.id)

    print_banner(session.id)

    pipeline = VoicePipeline(
        store=store,
        orchestrator=orchestrator,
        session=session,
        tts_backend=settings.tts_backend,
        openai_api_key=settings.openai_api_key,
        openai_model=settings.tts_model,
        elevenlabs_api_key=settings.elevenlabs_api_key,
    )
    try:
        await pipeline.run()
    finally:
        await store.close()


async def _run(session_id: Optional[str]):
    from ..ui.tui import JarvisApp

    store, orchestrator = await _init()
    session = Session(id=session_id or str(uuid.uuid4()))
    await store.ensure_session(session.id)
    tui = JarvisApp(store=store, orchestrator=orchestrator, session=session)
    await tui.run_async()
    await store.close()


async def _chat(session_id: Optional[str]):
    store, orchestrator = await _init()
    session = Session(id=session_id or str(uuid.uuid4()))
    await store.ensure_session(session.id)

    print_banner(session.id)

    try:
        cursor = await store.db.execute("SELECT COUNT(*) AS cnt FROM conversations")
        row = await cursor.fetchone()
        turns = row["cnt"] if row else 0
    except Exception:
        turns = 0
    print_boot_trace(turns=turns)

    start_time = time.monotonic()
    total_tokens = 0
    active_agent = "jarvis"

    try:
        while True:
            try:
                user_input = console.input(
                    f"\n[{ACCENT}]◆[/] [{FG_DIM}]you ›[/] "
                ).strip()
            except (EOFError, KeyboardInterrupt):
                break

            if not user_input:
                continue
            if user_input.lower() in ("/quit", "/exit", "quit", "exit"):
                break
            if user_input.lower() == "/roll-call":
                await _roll_call_inline(orchestrator)
                continue

            t0 = time.monotonic()
            with console.status(
                f"[{FG_DIM}]routing...[/]", spinner="dots", spinner_style=ACCENT
            ):
                response = await orchestrator.process_input(user_input, session)
            elapsed_ms = int((time.monotonic() - t0) * 1000)

            total_tokens += response.tokens_used or 0
            active_agent = response.agent_name.lower()

            console.print()
            print_routing(active_agent, elapsed_ms)
            print_tools(response.tool_calls or [], response.tokens_used or 0)
            console.print()
            print_agent_reply(active_agent, response.text)
            print_status(
                _fmt_elapsed(time.monotonic() - start_time),
                total_tokens,
                active_agent,
            )
    finally:
        await store.close()

    console.print(f"\n[{FG_DIM}]Session ended.[/]")


async def _roll_call_inline(orchestrator: Orchestrator) -> None:
    console.print()
    for meta in THEME_AGENTS:
        agent_obj = orchestrator.agents.get(meta["id"])
        intro = agent_obj.introduce() if agent_obj else f"{meta['name']} online."
        print_agent_intro(meta["id"], intro)
    console.print()


async def _roll_call():
    store, orchestrator = await _init()
    session = Session()
    await store.ensure_session(session.id)

    print_banner(session.id)
    await _roll_call_inline(orchestrator)

    await store.close()
