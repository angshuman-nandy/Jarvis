from __future__ import annotations

import threading
from typing import Callable

import numpy as np
import sounddevice as sd

SAMPLE_RATE = 16000
CHUNK_SAMPLES = 1280  # 80ms at 16kHz — openWakeWord's expected frame size


class WakeWordDetector:
    """Always-on background listener that fires a callback when 'Hey Jarvis' is heard.

    Uses openWakeWord's pretrained hey_jarvis_v0.1 model. Runs in a daemon
    thread so it never blocks the async event loop.
    """

    def __init__(
        self,
        on_detected: Callable[[], None],
        model_name: str = "hey_jarvis_v0.1",
        threshold: float = 0.3,
    ):
        self._on_detected = on_detected
        self._model_name = model_name
        self._threshold = threshold
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._model = None

    def _load(self) -> None:
        from openwakeword.utils import download_models
        from openwakeword.model import Model
        download_models()  # no-op if already cached
        self._model = Model(
            wakeword_models=[self._model_name],
            inference_framework="onnx",
        )

    def _listen(self) -> None:
        self._load()
        buffer = np.zeros(0, dtype=np.int16)

        def _callback(indata: np.ndarray, frames: int, time, status) -> None:
            nonlocal buffer
            chunk = (indata[:, 0] * 32767).astype(np.int16)
            buffer = np.concatenate([buffer, chunk])

            while len(buffer) >= CHUNK_SAMPLES and not self._stop.is_set():
                frame, buffer = buffer[:CHUNK_SAMPLES], buffer[CHUNK_SAMPLES:]
                scores = self._model.predict(frame)
                if any(v >= self._threshold for v in scores.values()):
                    try:
                        self._model.reset()
                    except AttributeError:
                        pass
                    self._on_detected()
                    return

        with sd.InputStream(
            samplerate=SAMPLE_RATE,
            channels=1,
            dtype="float32",
            blocksize=CHUNK_SAMPLES,
            callback=_callback,
        ):
            self._stop.wait()

    def start(self) -> None:
        self._stop.clear()
        self._thread = threading.Thread(target=self._listen, daemon=True, name="wakeword")
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=3)
