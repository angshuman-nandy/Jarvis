from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import time
from typing import Callable

# Fallback voice maps (used when no VoiceConfig on the AgentSpec)
_OPENAI_VOICE_MAP: dict[str, str] = {
    "jarvis":    "onyx",
    "friday":    "nova",
    "saturday":  "shimmer",
    "monday":    "fable",
    "wednesday": "echo",
    "thursday":  "alloy",
    "sunday":    "nova",
}
_SAY_VOICE_MAP: dict[str, str] = {
    "jarvis":    "Daniel",
    "friday":    "Samantha",
    "saturday":  "Victoria",
    "monday":    "Tom",
    "wednesday": "Karen",
    "thursday":  "Moira",
    "sunday":    "Tessa",
}
_SAY_RATE_MAP: dict[str, int] = {
    "jarvis":    155,
    "friday":    195,
    "saturday":  170,
    "monday":    185,
    "wednesday": 160,
    "thursday":  175,
    "sunday":    168,
}
_OPENAI_SPEED_MAP: dict[str, float] = {
    "jarvis":    1.0,   # was 0.92 — bumped to 1.0 to reduce audio duration
    "friday":    1.12,
    "saturday":  1.0,
    "monday":    1.05,
    "wednesday": 1.0,   # was 0.90 — bumped to 1.0 to reduce audio duration
    "thursday":  1.0,
    "sunday":    0.95,
}
_EL_VOICE_MAP: dict[str, str] = {
    "jarvis":    "Daniel",
    "friday":    "Rachel",
    "saturday":  "Domi",
    "monday":    "Adam",
    "wednesday": "Elli",
    "thursday":  "Antoni",
    "sunday":    "Bella",
}
_PYTTSX3_RATE = 175


class TTSEngine:
    """Per-agent text-to-speech with interruptible playback.

    Backends (in priority order):
      openai     — OpenAI TTS API (natural neural voices)
      elevenlabs — ElevenLabs API
      say        — macOS `say` command (free, offline)
      pyttsx3    — cross-platform offline fallback

    Key design: generation and playback are separated so the caller can
    start audio generation in parallel with other work (e.g. sending the
    UI response), then play the pre-generated audio immediately.
    """

    def __init__(
        self,
        backend: str = "openai",
        openai_api_key: str = "",
        openai_model: str = "tts-1",
        elevenlabs_api_key: str = "",
    ) -> None:
        self._openai_key = openai_api_key
        self._openai_model = openai_model
        self._el_key = elevenlabs_api_key

        if backend == "openai" and openai_api_key:
            self._backend = "openai"
        elif backend == "elevenlabs" and elevenlabs_api_key:
            self._backend = "elevenlabs"
        elif sys.platform == "darwin":
            self._backend = "say"
        else:
            self._backend = "pyttsx3"

        self._engine = None
        self._voice_ids: dict[str, str | None] = {}
        self._openai_client = None  # lazy-initialised, then reused

    # ── Public API ────────────────────────────────────────────────────────────

    def generate(
        self,
        text: str,
        agent: str = "jarvis",
        voice_config=None,
        max_chars: int = 600,
    ) -> str | None:
        """Generate audio and return a temp-file path (OpenAI backend only).

        Returns None for backends that synthesise and play in one step
        (say, pyttsx3). In that case, use speak() directly.
        """
        text = self._truncate(text, max_chars)
        agent = agent.lower()
        if self._backend == "openai":
            return self._generate_openai(text, agent, voice_config)
        return None

    def play(
        self,
        audio_path: str,
        cancel_fn: Callable[[], bool] | None = None,
    ) -> None:
        """Play a pre-generated audio file.

        Polls cancel_fn() every 50ms; terminates playback immediately if it
        returns True. Deletes the temp file when done (or on cancel).
        """
        try:
            if sys.platform == "darwin":
                proc = subprocess.Popen(["afplay", audio_path])
                while proc.poll() is None:
                    if cancel_fn and cancel_fn():
                        proc.terminate()
                        try:
                            proc.wait(timeout=5)
                        except subprocess.TimeoutExpired:
                            proc.kill()
                            proc.wait()
                        return
                    time.sleep(0.05)
            else:
                self._play_file(audio_path, cancel_fn)
        finally:
            try:
                os.unlink(audio_path)
            except OSError:
                pass

    def speak(
        self,
        text: str,
        agent: str = "jarvis",
        voice_config=None,
        max_chars: int = 600,
        cancel_fn: Callable[[], bool] | None = None,
    ) -> None:
        """Generate and play in one blocking call.

        For OpenAI: generates the file first, then plays it (interruptible).
        For say/pyttsx3: synthesises and plays directly (interruptible).
        """
        text = self._truncate(text, max_chars)
        agent = agent.lower()

        if self._backend == "openai":
            if sys.platform == "darwin":
                # Streaming path: launch afplay before the download finishes.
                self._generate_openai_streaming(text, agent, voice_config, cancel_fn)
            else:
                path = self._generate_openai(text, agent, voice_config)
                if path:
                    self.play(path, cancel_fn)
        elif self._backend == "elevenlabs":
            self._speak_elevenlabs(text, agent, voice_config)
        elif self._backend == "say":
            self._speak_say(text, agent, voice_config, cancel_fn)
        else:
            self._speak_pyttsx3(text, agent, voice_config)

    # ── Helpers ───────────────────────────────────────────────────────────────

    @staticmethod
    def _truncate(text: str, max_chars: int) -> str:
        if len(text) > max_chars:
            return text[:max_chars].rsplit(" ", 1)[0] + "…"
        return text

    def _cfg_val(self, cfg, openai=True):
        """Return (openai_voice_or_say_voice, speed_or_rate) from config or maps."""
        return cfg if cfg else None

    # ── OpenAI ────────────────────────────────────────────────────────────────

    def _get_openai_client(self):
        """Return a cached OpenAI client (avoids re-init overhead on every call)."""
        if self._openai_client is None:
            from openai import OpenAI
            self._openai_client = OpenAI(api_key=self._openai_key)
        return self._openai_client

    # Minimum bytes to accumulate before handing the file to afplay so it has
    # enough of an MP3 header + frames to start decoding without stalling.
    _AFPLAY_PREBUFFER = 32 * 1024  # 32 KB — roughly 1–2 seconds of tts-1 MP3

    def _generate_openai(self, text: str, agent: str, cfg) -> str | None:
        """Stream TTS audio to a temp file and return its path.

        Uses with_streaming_response so the first network bytes land on disk
        immediately.  Returns as soon as the download is complete so the caller
        can hand the file to afplay.
        """
        voice = (cfg.openai_voice if cfg else None) or _OPENAI_VOICE_MAP.get(agent, "alloy")
        speed = (cfg.openai_speed if cfg else None) or _OPENAI_SPEED_MAP.get(agent, 1.0)
        client = self._get_openai_client()
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as f:
            tmp = f.name
        try:
            with client.audio.speech.with_streaming_response.create(
                model=self._openai_model,
                voice=voice,
                input=text,
                speed=speed,
            ) as streamed:
                streamed.stream_to_file(tmp)
            return tmp
        except Exception:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            return None

    def _generate_openai_streaming(
        self,
        text: str,
        agent: str,
        cfg,
        cancel_fn: "Callable[[], bool] | None" = None,
    ) -> None:
        """Stream TTS audio directly to afplay without waiting for the full download.

        Writes chunks to a temp file and launches afplay as soon as
        _AFPLAY_PREBUFFER bytes have accumulated, so playback begins while the
        remainder of the audio is still downloading.  Falls back to the
        standard path on non-macOS.
        """
        import threading

        voice = (cfg.openai_voice if cfg else None) or _OPENAI_VOICE_MAP.get(agent, "alloy")
        speed = (cfg.openai_speed if cfg else None) or _OPENAI_SPEED_MAP.get(agent, 1.0)
        client = self._get_openai_client()

        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as f:
            tmp = f.name

        proc = None
        player_started = threading.Event()

        def _download():
            nonlocal proc
            try:
                written = 0
                with open(tmp, "wb") as fout:
                    with client.audio.speech.with_streaming_response.create(
                        model=self._openai_model,
                        voice=voice,
                        input=text,
                        speed=speed,
                    ) as streamed:
                        for chunk in streamed.iter_bytes(chunk_size=4096):
                            if cancel_fn and cancel_fn():
                                break
                            fout.write(chunk)
                            fout.flush()
                            written += len(chunk)
                            # Launch afplay once we have enough data to start
                            if not player_started.is_set() and written >= self._AFPLAY_PREBUFFER:
                                proc = subprocess.Popen(["afplay", tmp])
                                player_started.set()
            finally:
                # If we never crossed the prebuffer threshold (very short clip),
                # launch afplay now so the audio isn't lost.
                if not player_started.is_set():
                    if not (cancel_fn and cancel_fn()):
                        proc = subprocess.Popen(["afplay", tmp])
                    player_started.set()

        dl_thread = threading.Thread(target=_download, daemon=True)
        dl_thread.start()

        # Wait for playback to start (or download to finish for short clips)
        player_started.wait()

        # Poll until afplay finishes, respecting cancellation
        while proc is not None and proc.poll() is None:
            if cancel_fn and cancel_fn():
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
                break
            time.sleep(0.05)

        # Ensure download thread exits cleanly
        dl_thread.join(timeout=5)

        try:
            os.unlink(tmp)
        except OSError:
            pass

    def _play_file(self, path: str, cancel_fn=None) -> None:
        """Cross-platform file playback fallback."""
        try:
            import soundfile as sf
            import sounddevice as sd
            data, sr = sf.read(path)
            sd.play(data, sr)
            while sd.get_stream().active:
                if cancel_fn and cancel_fn():
                    sd.stop()
                    return
                time.sleep(0.05)
            sd.wait()
        except Exception:
            proc = subprocess.Popen(["ffplay", "-nodisp", "-autoexit", path])
            while proc.poll() is None:
                if cancel_fn and cancel_fn():
                    proc.terminate()
                    return
                time.sleep(0.05)

    # ── macOS say ─────────────────────────────────────────────────────────────

    def _speak_say(self, text: str, agent: str, cfg, cancel_fn=None) -> None:
        voice = (cfg.say_voice if cfg else None) or _SAY_VOICE_MAP.get(agent, "Samantha")
        rate  = (cfg.say_rate  if cfg else None) or _SAY_RATE_MAP.get(agent, 175)
        proc = subprocess.Popen(["say", "-v", voice, "-r", str(rate), text])
        while proc.poll() is None:
            if cancel_fn and cancel_fn():
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
                return
            time.sleep(0.05)

    # ── pyttsx3 ───────────────────────────────────────────────────────────────

    def _init_pyttsx3(self) -> None:
        if self._engine is not None:
            return
        import pyttsx3
        self._engine = pyttsx3.init()
        self._engine.setProperty("rate", _PYTTSX3_RATE)
        voices = self._engine.getProperty("voices")
        for ag, target in _SAY_VOICE_MAP.items():
            matched = next(
                (v.id for v in voices if target.lower() in v.name.lower()),
                voices[0].id if voices else None,
            )
            self._voice_ids[ag] = matched

    def _speak_pyttsx3(self, text: str, agent: str, cfg) -> None:
        self._init_pyttsx3()
        vid = self._voice_ids.get(agent)
        if vid:
            self._engine.setProperty("voice", vid)
        rate = (cfg.say_rate if cfg else None) or _SAY_RATE_MAP.get(agent, _PYTTSX3_RATE)
        self._engine.setProperty("rate", rate)
        self._engine.say(text)
        self._engine.runAndWait()

    # ── ElevenLabs ────────────────────────────────────────────────────────────

    def _speak_elevenlabs(self, text: str, agent: str, cfg) -> None:
        try:
            from elevenlabs.client import ElevenLabs
            from elevenlabs import play
        except ImportError as exc:
            raise ImportError("pip install elevenlabs to use ElevenLabs TTS") from exc
        voice = _EL_VOICE_MAP.get(agent, "Rachel")
        client = ElevenLabs(api_key=self._el_key)
        audio = client.generate(text=text, voice=voice, model="eleven_turbo_v2")
        play(audio)
