# Jarvis — Build Progress

Status key: `[ ]` not started · `[~]` in progress · `[x]` done

---

## Phase 0 — Project Setup ✅

- [x] `pyproject.toml` — dependencies + entry point; includes `faster-whisper`, `pyttsx3`, `sounddevice`, `langgraph`, `streamlit`, `plotly`, `textual`, `openwakeword`, `openai`
- [x] `.env.example` — all environment variables documented
- [x] `.gitignore` — ignores `data/`, `.env`, `__pycache__`, `.venv`
- [x] `plan.md` — full implementation plan
- [x] `CLAUDE.md` — project overview, agent roster, setup guide, env var reference
- [x] `progress.md` — this file
- [x] `pip install -e .` — package installed via uv (`uv.lock` present)

---

## Phase 1 — Memory Foundation ✅

- [x] `jarvis/memory/__init__.py`
- [x] `jarvis/memory/schema.sql` — `sessions`, `conversations`, `agent_state`, `traces` tables + indexes
- [x] `jarvis/memory/store.py` — `MemoryStore`: `init_db`, `save_turn`, `recent_turns`, `cosine_search`, `get/set_agent_state`, `save_trace`, `get_traces`, `get_trace_stats`, `get_sessions`, `clear_namespace_turns`, `ensure_session`, `close`

---

## Phase 2 — Core Framework ✅

- [x] `jarvis/core/__init__.py`
- [x] `jarvis/core/session.py` — `Session` dataclass: id (uuid4), created_at, metadata
- [x] `jarvis/core/base_agent.py` — `BaseAgent` ABC + `AgentResponse` dataclass; `_call_llm` (prompt caching), `_save_turn`, `_build_context`, `_simple_handle`, `_tool_loop_handle`
- [x] `jarvis/core/graph.py` — LangGraph `StateGraph`: supervisor node (regex → sticky → Haiku), agent nodes, roll-call node, `build_graph()`; `JarvisState` TypedDict; routing priority: roll-call regex → explicit name → sticky → Haiku classify
- [x] `jarvis/core/orchestrator.py` — `Orchestrator`: `_build_registry` (JarvisAgent + sub-agents via factory), `process_input` (forget handler, graph stream, trace save, sticky state persist), `on_status` callback wired through to JarvisAgent

---

## Phase 3 — Config ✅

- [x] `jarvis/config/__init__.py`
- [x] `jarvis/config/settings.py` — `Settings(BaseSettings)`: all env keys + model names + `openai_api_key`, `tts_backend`, `tts_model`; `get_settings()` singleton
- [x] `jarvis/config/personas.py` — `PersonaConfig` dataclass + `build_prompt()`; system prompts for all 7 agents

---

## Phase 4 — Tools ✅

- [x] `jarvis/tools/__init__.py`
- [x] `jarvis/tools/web_search.py` — `web_search()`: DuckDuckGo default (no key), Serper.dev if `SERPER_API_KEY` set; top-3 results, truncated

---

## Phase 5 — Agent Registry & Factory ✅

- [x] `jarvis/agents/__init__.py`
- [x] `jarvis/agents/registry.py` — `VoiceConfig` + `AgentSpec` + `ToolSpec` dataclasses; `AGENT_SPECS` list; `register()` function; auto-imports all agent subfolders
- [x] `jarvis/agents/factory.py` — `make_agent_class()`: generates `BaseAgent` subclasses from `AgentSpec`

---

## Phase 6 — Agents ✅

- [x] `jarvis/agents/jarvis.py` — Orchestrator/general-chat; `ask_agent` + `forward_question_to_user` tools; multi-agent delegation with clarification parking; `set_on_status` callbacks; `JarvisAgent`
- [x] `jarvis/agents/friday/__init__.py` + `tools.py` — Research agent; `web_search` ToolSpec; full tool loop
- [x] `jarvis/agents/saturday/__init__.py` — Calendar stub
- [x] `jarvis/agents/monday/__init__.py` — Code/shell stub
- [x] `jarvis/agents/wednesday/__init__.py` — Notes stub
- [x] `jarvis/agents/thursday/__init__.py` — Smart home stub
- [x] `jarvis/agents/sunday/__init__.py` — Recommendations agent; LLM knowledge, full memory
- [x] `jarvis/agents/sample/__init__.py` + `tools.py` — Template for new agents (disabled); includes `VoiceConfig` example

All agents now carry a `VoiceConfig` in their `AgentSpec` — see Phase 11.

---

## Phase 7 — CLI ✅

- [x] `jarvis/cli/__init__.py`
- [x] `jarvis/cli/theme.py` — HUD Cyan design system: color tokens, `AGENTS` registry, `get_agent()`, ASCII wordmark, Rich print helpers
- [x] `jarvis/cli/main.py` — Typer app:
  - `jarvis chat` — Rich REPL; session resume; token/latency display
  - `jarvis roll-call` — one-shot agent introductions (0 API tokens)
  - `jarvis run` — launches Textual TUI
  - `jarvis dashboard` — launches Streamlit trace dashboard
  - `jarvis reactor` — launches React Arc Reactor (FastAPI + WebSocket + Vite build); `--build` flag, `--port` flag
  - `jarvis voice` — standalone voice mode (wake word loop, no UI)

---

## Phase 8 — Package ✅

- [x] `jarvis/__init__.py`

---

## Phase 9 — Completed Features

### 9a — Textual TUI Command Center ✅

- [x] `jarvis/ui/tui.py` — `JarvisApp` (Textual `App`): `AgentPanel` left rail, `RichLog` chat pane, `Input` row; `on_status` callback wires agent panel to orchestrator events; `Ctrl+C / Ctrl+Q` to quit

### 9b — Streamlit Trace Dashboard ✅

- [x] `jarvis/ui/dashboard.py` — 4-tab Streamlit dashboard: Agent Flow (Sankey), Token Usage (bar + pie), Conversation Trace (expandable cards), Tree (Treemap + swimlane timeline); session filter sidebar; 3s cache

### 9c — LangGraph Multi-Agent Router ✅

- [x] `jarvis/core/graph.py` — `make_supervisor()`: 4-priority routing (roll-call regex → explicit name → sticky → Haiku classify); `build_graph()` wires all nodes; routing methods: `regex_roll_call`, `regex_explicit`, `sticky`, `haiku`, `forget`

### 9d — Jarvis Multi-Agent Delegation ✅

- [x] `jarvis/agents/jarvis.py` — `ask_agent` tool, `forward_question_to_user` tool, `_park_and_relay()`, `_resume_delegation()`; full clarification round-trip via SQLite-persisted state

---

## Phase 10 — Voice (CLI mode) ✅

- [x] `jarvis/voice/__init__.py`
- [x] `jarvis/voice/wake_word.py` — `WakeWordDetector`: openWakeWord `hey_jarvis_v0.1` ONNX model; 80ms mic chunks; threshold 0.3; fires `on_detected` via `loop.call_soon_threadsafe`; auto-downloads models on first run
- [x] `jarvis/voice/stt.py` — `Recorder`: 50ms chunks, RMS VAD (1.2s silence → stop, 12s max); `Transcriber`: lazy-load `faster-whisper tiny.en int8`
- [x] `jarvis/voice/tts.py` — `TTSEngine`: accepts `voice_config` (per-agent `VoiceConfig`); backends: OpenAI TTS (neural, default), macOS `say` (free offline), pyttsx3 (cross-platform), ElevenLabs (optional); 600-char truncation
- [x] `jarvis/voice/pipeline.py` — `VoicePipeline.run()`: full async loop; wake → chime → record → STT → orchestrate → print → TTS; blocking I/O in `run_in_executor`
- [x] `jarvis/cli/main.py` — `jarvis voice` command; settings wired to pipeline

**Voice flow:**
```
"Hey Jarvis" → [openWakeWord] → chime → record → [faster-whisper] → text
→ [Orchestrator] → agent reply → [OpenAI TTS / say] → spoken response
```

---

## Phase 11 — Per-Agent Voice Config ✅

- [x] `jarvis/agents/registry.py` — `VoiceConfig` dataclass: `openai_voice`, `openai_speed`, `say_voice`, `say_rate`; added as `voice` field to `AgentSpec`
- [x] `jarvis/voice/tts.py` — `TTSEngine.speak()` accepts `voice_config`; uses it for voice selection and speed; falls back to built-in maps if not provided
- [x] All 6 registered agents updated with individual `VoiceConfig`:

| Agent | OpenAI Voice | Speed | macOS Voice | Rate |
|---|---|---|---|---|
| Jarvis | onyx | 0.92 | Daniel | 155 wpm |
| Friday | nova | 1.12 | Samantha | 195 wpm |
| Saturday | shimmer | 1.0 | Victoria | 170 wpm |
| Monday | fable | 1.05 | Tom | 185 wpm |
| Wednesday | echo | 0.90 | Karen | 160 wpm |
| Thursday | alloy | 1.0 | Moira | 175 wpm |
| Sunday | nova | 0.95 | Tessa | 168 wpm |

- [x] `jarvis/agents/sample/__init__.py` — template updated with `VoiceConfig` example and full comments
- [x] `jarvis/ui/server.py` + `jarvis/voice/pipeline.py` — look up `VoiceConfig` from `AGENT_SPECS` at TTS call time

To change an agent's voice: edit `voice = VoiceConfig(...)` in its `__init__.py`. No other files need changing.

---

## Phase 12 — React Arc Reactor ✅

- [x] `jarvis/ui/frontend/` — Vite + React app (built, dist served by FastAPI):
  - **Top bar** — session ID, uptime, WS status, model names
  - **Left rail** — `AgentRoster` (7 agents, live state/task, accent colors) + `RoutingTrace` (step-by-step routing log per turn)
  - **Center** — `ReactorDisc` SVG (orbit ring, agent badges, brain figure, rotating packets, active agent glow) + STT readout + live waveform + `Transcript` (markdown-rendered turns, tool call lines) + `ChatInput`
  - **Right rail** — `TokenMeter` (session total, USD cost, context budget, per-agent bars) + `MemoryInspector` + `SecondBrain` + `Skills`
  - 3 themes: cyan / amber / phosphor (persisted to localStorage)
  - Auto-reconnect WebSocket with 2s retry
- [x] `jarvis/ui/server.py` — FastAPI + WebSocket backend (fully rewritten):
  - Single `asyncio.Task` per voice session (`_voice_loop`) — no thread-based message passing
  - `send` queue pattern — all outgoing messages via one coroutine, no race conditions
  - WebSocket events: `session_info`, `transcript_add`, `routing_update`, `tool_call`, `done`, `error`, `voice_state`, `voice_transcript`
  - Client events: `message`, `voice_start`, `voice_stop`, `new_session`
  - `GET /debug` — standalone WebSocket diagnostic page
  - `Cache-Control: no-store` on `index.html`
- [x] Voice wired into React UI:
  - `🎤 OFF / ON` toggle in center panel
  - Live status banner: `⟳ LOADING MODEL…` → `◉ LISTENING` → `● RECORDING` → `⟳ PROCESSING` → `▶ SPEAKING`
  - Waveform intensity reacts to voice state
  - `MODE` indicator flips `TEXT → LLM` / `VOICE → LLM`
- [x] `jarvis/ui/hooks/useJarvisWS.js` — reducer handles `voice_state` + `voice_transcript`; auto-reconnect on close

---

## Planned (Future Sessions)

- [ ] **Obsidian integration** — `integrations/obsidian.py`, `integrations/second_brain.py`
- [ ] **Saturday full** — Google Calendar / CalDAV tools (`tools/calendar_client.py`)
- [ ] **Monday full** — sandboxed shell runner, file read/write (`tools/shell_runner.py`)
- [ ] **Wednesday full** — save/search notes tools, fact deduplication
- [ ] **Thursday full** — Home Assistant REST client (`tools/home_assistant.py`)
- [ ] **Memory embeddings** — `memory/embeddings.py` (all-MiniLM-L6-v2), `memory/retriever.py` (tiered semantic retrieval)
- [ ] **Memory compressor** — `memory/compressor.py` background Haiku summarization (apscheduler, every 30 min)
- [ ] **Multi-clarification loop** — allow sub-agents to ask more than one clarifying question
- [ ] **Skill registry** — `integrations/skill_registry.py` — add agents by dropping files
- [ ] **Tests** — `tests/` — memory layer, routing, agent integration, delegation flow
- [ ] **React frontend polish** — MemoryInspector live data, Second Brain Obsidian wiring, Skills dynamic loading, streaming token output

---

## End-to-End Verification Checklist

- [x] `jarvis roll-call` → all 7 agents introduce themselves, tokens: 0
- [x] `jarvis chat` → "research the latest Claude models" → Friday invoked, web search fires
- [x] `jarvis chat` → "recommend a movie" → Sunday responds
- [x] `jarvis run` → Textual TUI opens; agent panel updates live
- [x] `jarvis dashboard` → 4 tabs render with trace data
- [x] `jarvis reactor` → React HUD opens; chat works; routing trace updates; voice toggle activates wake word listener; agents speak in distinct voices
- [x] `jarvis voice` → terminal voice mode; say "Hey Jarvis" → chime → record → agent responds in voice
- [ ] Memory recall: state a fact → exit → restart same session → fact recalled
- [ ] Delegation: "hey jarvis, get movie recommendations from sunday and pick one" → clarification + synthesis
- [ ] `forget friday` → context cleared, sticky reset, 0 tokens
