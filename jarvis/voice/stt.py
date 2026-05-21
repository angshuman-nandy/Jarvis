from __future__ import annotations

import numpy as np
import sounddevice as sd

SAMPLE_RATE = 16000
CHUNK_SECS = 0.05          # 50ms capture chunks
CHUNK_SAMPLES = int(SAMPLE_RATE * CHUNK_SECS)


class Recorder:
    """Captures mic audio until the user stops speaking."""

    def wait_for_speech_onset(
        self,
        timeout_secs: float = 5.0,
        silence_threshold: float = 0.008,
    ) -> bool:
        """Block for up to *timeout_secs* waiting for speech activity.

        Returns True as soon as a chunk whose RMS exceeds *silence_threshold*
        is detected (speech onset).  Returns False if the window expires with
        only silence.  Does NOT consume/return audio — call record_until_silence
        immediately after a True return to capture the full utterance.
        """
        max_chunks = int(timeout_secs / CHUNK_SECS)
        stream = sd.InputStream(samplerate=SAMPLE_RATE, channels=1, dtype="float32")
        try:
            stream.start()
            for _ in range(max_chunks):
                chunk, _ = stream.read(CHUNK_SAMPLES)
                rms = float(np.sqrt(np.mean(chunk ** 2)))
                if rms >= silence_threshold:
                    return True
        finally:
            stream.stop()
            stream.close()
        return False

    def record_until_silence(
        self,
        max_seconds: float = 12.0,
        silence_threshold: float = 0.008,
        silence_duration: float = 0.8,
    ) -> np.ndarray:
        """Block until silence is detected, return float32 audio array at 16kHz."""
        frames: list[np.ndarray] = []
        silent_chunks = 0
        silent_needed = int(silence_duration / CHUNK_SECS)
        max_chunks = int(max_seconds / CHUNK_SECS)

        stream = sd.InputStream(samplerate=SAMPLE_RATE, channels=1, dtype="float32")
        try:
            stream.start()
            for _ in range(max_chunks):
                chunk, _ = stream.read(CHUNK_SAMPLES)
                frames.append(chunk.copy())
                rms = float(np.sqrt(np.mean(chunk ** 2)))
                silent_chunks = silent_chunks + 1 if rms < silence_threshold else 0
                if silent_chunks >= silent_needed:
                    break
        finally:
            stream.stop()
            stream.close()

        return np.concatenate(frames).flatten()


class Transcriber:
    """Wraps faster-whisper — lazy-loaded on first call."""

    def __init__(self) -> None:
        self._model = None

    def _load(self) -> None:
        if self._model is None:
            from faster_whisper import WhisperModel
            self._model = WhisperModel(
                "tiny.en", device="cpu", compute_type="int8"
            )

    def transcribe(self, audio: np.ndarray) -> str:
        """Return transcribed text, stripping leading/trailing whitespace."""
        self._load()
        segments, _ = self._model.transcribe(audio, language="en", beam_size=1)
        return " ".join(s.text.strip() for s in segments).strip()
