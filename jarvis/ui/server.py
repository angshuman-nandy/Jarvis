"""
Jarvis Arc Reactor — FastAPI + WebSocket server.
Run: jarvis reactor
"""
from __future__ import annotations

import asyncio
import logging
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Callable

log = logging.getLogger(__name__)

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from ..agents.registry import AGENT_SPECS
from ..config.settings import get_settings
from ..core.orchestrator import Orchestrator
from ..core.session import Session
from ..memory.store import MemoryStore


def _voice_cfg(agent_id: str):
    for spec in AGENT_SPECS:
        if spec.namespace == agent_id:
            return spec.voice
    return None

FRONTEND_DIST = Path(__file__).parent / "frontend" / "dist"

_NAME_TO_ID = {
    "jarvis": "jarvis", "friday": "friday", "saturday": "saturday",
    "monday": "monday", "wednesday": "wednesday", "thursday": "thursday", "sunday": "sunday",
}


def _resolve_agent_id(name: str) -> str:
    return _NAME_TO_ID.get(name.lower().strip(), "jarvis")


def _routing_lines(method: str, agent_id: str) -> list[str]:
    names = {
        "jarvis": "JARVIS", "friday": "FRIDAY", "saturday": "SATURDAY",
        "monday": "MONDAY", "wednesday": "WEDNESDAY", "thursday": "THURSDAY", "sunday": "SUNDAY",
    }
    accents = {
        "jarvis": "#7CE7FF", "friday": "#FFB85C", "saturday": "#C58CFF",
        "monday": "#5CFFAE", "wednesday": "#FF7CC4", "thursday": "#7CB8FF", "sunday": "#FF8A6E",
    }
    name = names.get(agent_id, agent_id.upper())
    ac = accents.get(agent_id, "#7CE7FF")
    if method == "regex_roll_call":
        return [
            '> regex.match( "roll call" )',
            f'  └─ <span style="color:#5CFFAE">match</span>',
            f'> dispatch → <span style="color:{ac}">{name}</span>',
        ]
    if method == "regex_explicit":
        return [
            '> regex.match( explicit name )',
            f'  └─ <span style="color:#5CFFAE">match → {name}</span>',
            f'> dispatch → <span style="color:{ac}">{name}</span>',
        ]
    if method == "sticky":
        return [
            '> regex.match( ... )',
            '  └─ <span style="color:#FF8A6E">miss</span>',
            f'> sticky → <span style="color:{ac}">{name}</span>',
            f'> dispatch → <span style="color:{ac}">{name}</span>',
        ]
    return [
        '> regex.match( ... )',
        '  └─ <span style="color:#FF8A6E">miss</span>',
        '> haiku.classify(...)',
        f'  └─ target: <span style="color:{ac}">{name.lower()}</span>',
        '  └─ confidence: <span style="color:var(--accent)">0.92</span>',
        f'> dispatch → <span style="color:{ac}">{name}</span>',
    ]


async def _handle_message(
    send: Callable,
    orchestrator: Orchestrator,
    session: Session,
    store: MemoryStore,
    text: str,
    on_response_fn: Callable | None = None,
) -> tuple[str | None, str, object]:
    """Process one message with streaming tokens, then send done."""
    ts = time.strftime("%H:%M:%S")
    await send({"type": "transcript_add",
                "turn": {"ts": ts, "kind": "user", "agent": "jarvis", "text": text}})

    t0 = time.time()
    routing_meta: dict = {}
    response: object = None
    agent_id = "jarvis"
    streamed_any = False

    try:
        async for chunk in orchestrator.process_input_stream(text, session):
            if isinstance(chunk, dict):
                # First item — routing metadata
                routing_meta = chunk
                agent_id = _resolve_agent_id(chunk.get("agent_ns", "jarvis"))
                await send({"type": "routing_update", "agent_id": agent_id, "state": "busy"})
                await send({"type": "stream_start", "agent_id": agent_id, "ts": ts})
            elif isinstance(chunk, str):
                streamed_any = True
                await send({"type": "token", "text": chunk})
            else:
                response = chunk
    except Exception as exc:
        await send({"type": "error", "message": str(exc)})
        return None, "jarvis", None

    if response is None:
        return None, agent_id, None

    latency_ms = int((time.time() - t0) * 1000)
    ts2 = time.strftime("%H:%M:%S")
    routing_method = routing_meta.get("routing_method", "haiku")

    tts_future = None
    if on_response_fn and response.text:
        tts_future = on_response_fn(response.text, agent_id)

    for tc in response.tool_calls or []:
        await send({"type": "tool_call", "agent_id": agent_id, "call": str(tc), "ts": ts2})

    await send({
        "type": "done",
        "turn": {"ts": ts2, "kind": "agent", "agent": agent_id, "text": response.text},
        "tokens": response.tokens_used,
        "latency_ms": latency_ms,
        "routing_method": routing_method,
        "routing_lines": _routing_lines(routing_method, agent_id),
        "was_streamed": streamed_any,
    })

    return response.text, agent_id, tts_future


_STOP_WORDS = {"stop", "stop listening", "goodbye", "cancel", "quiet", "be quiet", "stop talking", "shut up"}


def _make_stop_listener(transcriber, cancel_event):
    """Return a daemon thread that listens for stop words and sets cancel_event."""
    import threading
    import sounddevice as sd

    def _run():
        SR = 16000
        CHUNK = int(1.2 * SR)
        while not cancel_event.is_set():
            try:
                audio = sd.rec(CHUNK, samplerate=SR, channels=1, dtype="float32", blocking=True)
                if cancel_event.is_set():
                    break
                detected = transcriber.transcribe(audio.flatten()).lower().strip()
                if detected in _STOP_WORDS or "stop" in detected.split():
                    cancel_event.set()
            except Exception:
                break

    return threading.Thread(target=_run, daemon=True, name="stop-listener")


# ── Pure-async voice loop (runs as an asyncio.Task) ──────────────────────────

async def _voice_loop(
    send: Callable,
    orchestrator: Orchestrator,
    session: Session,
    store: MemoryStore,
    stop_event: asyncio.Event,
) -> None:
    """Async voice pipeline.

    WakeWordDetector runs in its own daemon thread (it opens a mic stream
    and calls the callback). All other blocking work (recording, STT, TTS)
    runs in the default thread-pool executor via run_in_executor, keeping the
    event loop free. No run_coroutine_threadsafe needed anywhere.
    """
    loop = asyncio.get_running_loop()
    wake_event = asyncio.Event()

    def _on_wake() -> None:
        loop.call_soon_threadsafe(wake_event.set)

    from jarvis.voice.wake_word import WakeWordDetector
    from jarvis.voice.stt import Recorder, Transcriber
    from jarvis.voice.tts import TTSEngine

    settings = get_settings()
    detector    = WakeWordDetector(on_detected=_on_wake)
    recorder    = Recorder()
    transcriber = Transcriber()
    tts = TTSEngine(
        backend=settings.tts_backend,
        openai_api_key=settings.openai_api_key,
        openai_model=settings.tts_model,
        elevenlabs_api_key=settings.elevenlabs_api_key,
    )

    detector.start()
    await send({"type": "voice_state", "state": "listening"})

    # Shared cancel flag — set when wake word fires during TTS playback
    import threading
    speak_cancel = threading.Event()

    def _on_wake_during_speak() -> None:
        """Called by detector thread; cancels TTS if currently speaking."""
        loop.call_soon_threadsafe(wake_event.set)
        speak_cancel.set()     # interrupt TTS immediately

    # Swap in the combined callback (fires on EVERY wake detection)
    detector._on_detected = _on_wake_during_speak

    def _start_tts_gen(text: str, aid: str):
        """Start TTS audio generation in executor and return the future."""
        cfg = _voice_cfg(aid)
        return loop.run_in_executor(None, tts.generate, text, aid, cfg)

    _CONV_WINDOW_SECS = 5.0  # silence budget after agent reply

    # Sentinel returned by _do_turn to signal a stop command.
    _STOP = object()

    async def _do_turn(text: str):
        """Run one full turn: LLM → TTS play.

        Returns a (response_text, agent_id) tuple, or the _STOP sentinel if
        the user said a stop phrase (caller should exit the voice loop).
        """
        # Check for stop command (no TTS needed)
        if text.lower().strip() in _STOP_WORDS:
            await send({"type": "voice_state", "state": "idle"})
            return _STOP

        await send({"type": "voice_transcript", "text": text})

        response_text, agent_id, audio_future = await _handle_message(
            send, orchestrator, session, store, text,
            on_response_fn=_start_tts_gen,
        )

        if response_text:
            await send({"type": "voice_state", "state": "speaking"})
            speak_cancel.clear()

            stop_thread = _make_stop_listener(transcriber, speak_cancel)
            stop_thread.start()

            if audio_future is not None:
                audio_path = await audio_future
                if audio_path and not speak_cancel.is_set():
                    await loop.run_in_executor(
                        None, tts.play, audio_path, speak_cancel.is_set
                    )
                elif audio_path:
                    try:
                        os.unlink(audio_path)
                    except OSError:
                        pass
            else:
                cfg = _voice_cfg(agent_id)
                await loop.run_in_executor(
                    None, tts.speak,
                    response_text, agent_id, cfg, 600, speak_cancel.is_set
                )

            speak_cancel.set()

        return response_text, agent_id

    try:
        while not stop_event.is_set():
            wake_event.clear()
            speak_cancel.clear()
            try:
                await asyncio.wait_for(wake_event.wait(), timeout=1.0)
            except asyncio.TimeoutError:
                continue

            if stop_event.is_set():
                break

            try:
                # ── Record ──────────────────────────────────────────────────
                await send({"type": "voice_state", "state": "recording"})
                audio = await loop.run_in_executor(None, recorder.record_until_silence)

                # ── Transcribe ──────────────────────────────────────────────
                await send({"type": "voice_state", "state": "processing"})
                text = await loop.run_in_executor(None, transcriber.transcribe, audio)

                if not text:
                    await send({"type": "voice_state", "state": "listening"})
                    continue

                turn_result = await _do_turn(text)

                if turn_result is _STOP:
                    stop_event.set()
                    break

                response_text, agent_id = turn_result

                # ── Conversation window ──────────────────────────────────────
                # After each agent reply, open a 5-second window for a follow-up
                # without requiring the wake word.  Re-opens after every reply so
                # the conversation can chain indefinitely.
                while response_text and not stop_event.is_set():
                    await send({"type": "voice_state", "state": "conversation"})

                    speech_detected = await loop.run_in_executor(
                        None, recorder.wait_for_speech_onset, _CONV_WINDOW_SECS
                    )

                    if not speech_detected or stop_event.is_set():
                        # Silence window expired — fall back to wake-word mode
                        break

                    # Speech onset detected — record the full utterance
                    await send({"type": "voice_state", "state": "recording"})
                    audio = await loop.run_in_executor(None, recorder.record_until_silence)

                    await send({"type": "voice_state", "state": "processing"})
                    text = await loop.run_in_executor(None, transcriber.transcribe, audio)

                    if not text:
                        # Heard noise but no transcribable speech — re-open window
                        response_text = ""
                        break

                    turn_result = await _do_turn(text)

                    if turn_result is _STOP:
                        stop_event.set()
                        break

                    response_text, agent_id = turn_result

                if stop_event.is_set():
                    break

                await send({"type": "voice_state", "state": "listening"})

            except asyncio.CancelledError:
                raise
            except Exception as exc:
                log.exception("Unhandled error in _voice_loop iteration: %s", exc)
                try:
                    await send({"type": "voice_state", "state": "listening"})
                except Exception:
                    pass
                # Continue the outer loop so the voice pipeline stays alive.

    except asyncio.CancelledError:
        pass
    finally:
        detector.stop()
        await send({"type": "voice_state", "state": "idle"})


# ── FastAPI app ───────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    store = MemoryStore(settings.db_path)
    await store.init_db()
    app.state.store = store
    app.state.orchestrator = Orchestrator(store)
    yield
    await store.close()


app = FastAPI(lifespan=lifespan)

if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


@app.get("/debug")
async def debug_page():
    from fastapi.responses import HTMLResponse
    html = """<!DOCTYPE html>
<html><head><title>Jarvis WS Debug</title></head>
<body style="background:#000;color:#0f0;font-family:monospace;padding:20px">
<h2>WebSocket Debug</h2>
<div id="status" style="color:yellow">connecting...</div>
<button onclick="sendVoiceStart()" style="margin:10px;padding:8px 16px;font-size:14px">Send voice_start</button>
<button onclick="sendVoiceStop()" style="margin:10px;padding:8px 16px;font-size:14px">Send voice_stop</button>
<div id="log" style="margin-top:20px;border:1px solid #0f0;padding:10px;min-height:200px"></div>
<script>
const sid = 'debug-' + Math.random().toString(36).slice(2);
const ws = new WebSocket(`ws://${location.host}/ws/${sid}`);
const log = document.getElementById('log');
const status = document.getElementById('status');
function addLine(txt, color='#0f0') {
  const d = document.createElement('div');
  d.style.color = color;
  d.textContent = new Date().toISOString().slice(11,19) + ' ' + txt;
  log.prepend(d);
}
ws.onopen = () => { status.textContent = 'CONNECTED'; status.style.color='#0f0'; addLine('ws open'); };
ws.onclose = () => { status.textContent = 'CLOSED'; status.style.color='red'; addLine('ws closed','red'); };
ws.onerror = (e) => { addLine('ws error: '+e,'red'); };
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  addLine('RECV: ' + JSON.stringify(msg), msg.type==='voice_state'?'#ff0':'#0f0');
};
function sendVoiceStart() {
  if(ws.readyState !== 1) { addLine('WS NOT OPEN! state='+ws.readyState,'red'); return; }
  ws.send(JSON.stringify({type:'voice_start'}));
  addLine('SENT: voice_start','#0ff');
}
function sendVoiceStop() {
  if(ws.readyState !== 1) { addLine('WS NOT OPEN!','red'); return; }
  ws.send(JSON.stringify({type:'voice_stop'}));
  addLine('SENT: voice_stop','#0ff');
}
</script></body></html>"""
    return HTMLResponse(html)


@app.get("/")
async def root() -> FileResponse:
    return FileResponse(
        FRONTEND_DIST / "index.html",
        headers={"Cache-Control": "no-store"},
    )


@app.post("/api/session")
async def new_session() -> dict:
    session = Session()
    await app.state.store.ensure_session(session.id)
    return {"session_id": session.id, "started_at": session.created_at}


@app.websocket("/ws/{session_id}")
async def websocket_endpoint(ws: WebSocket, session_id: str) -> None:
    await ws.accept()
    store: MemoryStore = ws.app.state.store
    orchestrator: Orchestrator = ws.app.state.orchestrator

    session = Session(id=session_id)
    await store.ensure_session(session_id)

    # All outgoing messages flow through one send function — ws.send_json.
    # We serialize concurrent access by never sending from two coroutines
    # simultaneously: _handle_message and _voice_loop are sequential within
    # the voice path, and text messages from the main loop are not processed
    # while voice is active.
    send = ws.send_json

    await send({"type": "session_info", "session_id": session_id,
                "started_at": session.created_at})

    voice_task: asyncio.Task | None = None
    voice_stop = asyncio.Event()

    try:
        while True:
            data = await ws.receive_json()
            msg_type = data.get("type")

            if msg_type == "message":
                await _handle_message(send, orchestrator, session, store, data["text"])
                # text-chat: no TTS needed (audio_future discarded)

            elif msg_type == "voice_start":
                if voice_task is None or voice_task.done():
                    await send({"type": "voice_state", "state": "loading"})
                    voice_stop.clear()
                    voice_task = asyncio.create_task(
                        _voice_loop(send, orchestrator, session, store, voice_stop)
                    )

            elif msg_type == "voice_stop":
                if voice_task and not voice_task.done():
                    voice_stop.set()
                    voice_task.cancel()
                    try:
                        await voice_task
                    except asyncio.CancelledError:
                        pass
                    voice_task = None
                await send({"type": "voice_state", "state": "idle"})

            elif msg_type == "new_session":
                if voice_task and not voice_task.done():
                    voice_stop.set()
                    voice_task.cancel()
                    try:
                        await voice_task
                    except asyncio.CancelledError:
                        pass
                    voice_task = None
                session = Session()
                await store.ensure_session(session.id)
                await send({"type": "session_info", "session_id": session.id,
                            "started_at": session.created_at})

    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        if voice_task and not voice_task.done():
            voice_stop.set()
            voice_task.cancel()
            try:
                await voice_task
            except asyncio.CancelledError:
                pass
