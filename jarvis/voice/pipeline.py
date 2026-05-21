from __future__ import annotations

import asyncio
import logging
import time

import numpy as np
import sounddevice as sd

from ..cli.theme import ACCENT, FG_DIM, console, print_agent_reply, print_routing, print_tools
from ..core.orchestrator import Orchestrator
from ..core.session import Session
from ..memory.store import MemoryStore
from .stt import Recorder, Transcriber
from .tts import TTSEngine
from .wake_word import WakeWordDetector

log = logging.getLogger(__name__)

_STOP_PHRASES = {"stop", "stop listening", "goodbye", "cancel", "quiet", "be quiet", "stop talking", "shut up"}

_CHIME_FREQ = 520.0
_CHIME_SECS = 0.12
_CHIME_SR   = 16000


def _play_chime() -> None:
    t = np.linspace(0, _CHIME_SECS, int(_CHIME_SR * _CHIME_SECS), endpoint=False)
    wave = (np.sin(2 * np.pi * _CHIME_FREQ * t) * 0.28).astype(np.float32)
    sd.play(wave, samplerate=_CHIME_SR)
    sd.wait()


class VoicePipeline:
    """Full voice loop: wake word → record → STT → orchestrate → TTS.

    Runs as a long-lived async task. Blocking I/O (record, transcribe, speak)
    is offloaded to a thread pool via run_in_executor so the event loop stays free.
    """

    def __init__(
        self,
        store: MemoryStore,
        orchestrator: Orchestrator,
        session: Session,
        tts_backend: str = "openai",
        openai_api_key: str = "",
        openai_model: str = "tts-1",
        elevenlabs_api_key: str = "",
    ) -> None:
        self.store = store
        self.orchestrator = orchestrator
        self.session = session
        self.recorder = Recorder()
        self.transcriber = Transcriber()
        self.tts = TTSEngine(
            backend=tts_backend,
            openai_api_key=openai_api_key,
            openai_model=openai_model,
            elevenlabs_api_key=elevenlabs_api_key,
        )
        self._total_tokens = 0
        self._start_time = time.monotonic()

    async def run(self) -> None:
        loop = asyncio.get_running_loop()
        wake_event = asyncio.Event()

        def _on_wake() -> None:
            loop.call_soon_threadsafe(wake_event.set)

        detector = WakeWordDetector(on_detected=_on_wake)
        detector.start()

        console.print(
            f"\n[bold {ACCENT}]◉[/] [{FG_DIM}]Voice mode active — "
            f"say [bold]'Hey Jarvis'[/bold] to begin…[/]"
        )

        _CONV_WINDOW_SECS = 5.0  # silence budget after agent reply

        # Sentinel returned by _record_and_respond to signal a stop command.
        _STOP = object()

        async def _record_and_respond():
            """Record one utterance, run it through the orchestrator, speak the reply.

            Returns True if a reply was generated (conversation window should stay
            open), False if nothing was heard, or the _STOP sentinel if the user
            said a stop phrase (caller should exit the voice loop).
            """
            console.print(f"\n[{ACCENT}]◆[/] [{FG_DIM}]listening…[/]", end=" ")

            audio = await loop.run_in_executor(
                None, self.recorder.record_until_silence
            )

            console.print(f"[{FG_DIM}]  transcribing…[/]")
            text = await loop.run_in_executor(
                None, self.transcriber.transcribe, audio
            )

            if not text:
                console.print(f"[{FG_DIM}]  (nothing heard)[/]")
                return False

            console.print(f"\n[{ACCENT}]◆[/] [{FG_DIM}]you ›[/] {text}")

            # ── Stop-word check ──────────────────────────────────────────────
            if text.lower().strip() in _STOP_PHRASES:
                console.print(f"[{FG_DIM}]  Stop command detected — exiting voice mode.[/]")
                return _STOP

            t0 = time.monotonic()
            response = await self.orchestrator.process_input(text, self.session)
            elapsed_ms = int((time.monotonic() - t0) * 1000)
            self._total_tokens += response.tokens_used or 0

            console.print()
            print_routing(response.agent_name.lower(), elapsed_ms)
            print_tools(response.tool_calls or [], response.tokens_used or 0)
            console.print()
            print_agent_reply(response.agent_name.lower(), response.text)

            agent_id = response.agent_name.lower()
            from ..agents.registry import AGENT_SPECS
            cfg = next((s.voice for s in AGENT_SPECS if s.namespace == agent_id), None)
            await loop.run_in_executor(
                None, self.tts.speak, response.text, agent_id, cfg
            )
            return True

        try:
            while True:
                # ── Wait for wake word ───────────────────────────────────────
                wake_event.clear()
                await wake_event.wait()

                try:
                    # Chime + first turn
                    await loop.run_in_executor(None, _play_chime)
                    got_reply = await _record_and_respond()

                    if got_reply is _STOP:
                        break

                    # ── Conversation window ──────────────────────────────────
                    # After each agent reply, listen up to 5 s for a follow-up.
                    # The window re-opens after every reply so the conversation
                    # can chain indefinitely without the wake word.
                    while got_reply:
                        console.print(
                            f"[{FG_DIM}]  Listening for follow-up "
                            f"({int(_CONV_WINDOW_SECS)} s)…[/]"
                        )
                        speech_detected = await loop.run_in_executor(
                            None,
                            self.recorder.wait_for_speech_onset,
                            _CONV_WINDOW_SECS,
                        )
                        if not speech_detected:
                            # Silence window expired — back to wake-word mode
                            break
                        got_reply = await _record_and_respond()
                        if got_reply is _STOP:
                            break

                    if got_reply is _STOP:
                        break

                    console.print(
                        f"[{FG_DIM}]  Say 'Hey Jarvis' for next command…[/]"
                    )

                except (asyncio.CancelledError, KeyboardInterrupt):
                    raise
                except Exception as exc:
                    log.exception("Unhandled error in voice loop iteration: %s", exc)
                    console.print(
                        f"[{FG_DIM}]  (voice error — resuming)[/]"
                    )
                    # Continue the outer loop so the wake-word listener stays active.

        except (asyncio.CancelledError, KeyboardInterrupt):
            pass
        finally:
            detector.stop()
            console.print(f"\n[{FG_DIM}]Voice session ended.[/]")
