# Jarvis — System Architecture & Data Flow

This document explains the entire Jarvis codebase: what it is, how every part fits together, and exactly what happens from the moment you type a message to the moment you see (or hear) a response. A developer with no prior knowledge of this repo should be able to understand and contribute after reading this.

---

## 1. What Is Jarvis?

Jarvis is a personal AI assistant built around a **multi-agent model**: instead of one monolithic AI, there are seven specialist agents, each with a distinct personality and area of expertise. A lightweight routing layer decides which agent handles each message.

**The seven agents:**

| Name | Job |
|------|-----|
| **Jarvis** | Orchestrator and general chat. Default handler. Can delegate to any sub-agent. |
| **Friday** | Web research and news. Has live search tools (DuckDuckGo or Serper). |
| **Saturday** | Calendar and scheduling. (Tool integration pending.) |
| **Monday** | Code generation, debugging, shell commands. (Shell tool pending.) |
| **Wednesday** | Notes and personal knowledge recall. (Obsidian integration pending.) |
| **Thursday** | Smart home via Home Assistant. (HA integration pending.) |
| **Sunday** | Movie, TV, and food recommendations. |

You interact via three interfaces:
- `jarvis chat` — plain text terminal (Rich-styled)
- `jarvis run` — full TUI with agent status panel (Textual)
- `jarvis reactor` — React + WebSocket command center in the browser (with optional voice)
- `jarvis voice` — headless voice loop (wake word → speak → hear reply)
- `jarvis dashboard` — read-only Streamlit analytics dashboard

All interfaces share the same underlying orchestrator and memory.

---

## 2. Directory Map

```
jarvis/
├── __init__.py
├── agents/                  # One subdirectory per agent
│   ├── __init__.py
│   ├── factory.py           # Builds BaseAgent subclasses from AgentSpec at runtime
│   ├── registry.py          # AGENT_SPECS list; register() function; imports all agents
│   ├── jarvis.py            # JarvisAgent — hand-written (only one not from factory)
│   ├── friday/
│   │   ├── __init__.py      # Defines PERSONA + AgentSpec, calls register()
│   │   └── tools.py         # web_search_exec() — thin wrapper around jarvis/tools/
│   ├── monday/              # Same pattern: __init__.py + optional tools.py
│   ├── saturday/
│   ├── wednesday/
│   ├── thursday/
│   ├── sunday/
│   └── sample/              # Template for adding new agents (not active)
│       ├── __init__.py
│       └── tools.py
├── cli/
│   ├── main.py              # Typer app — all CLI commands live here
│   └── theme.py             # Rich color tokens and print helpers
├── config/
│   ├── personas.py          # PersonaConfig dataclass + build_prompt()
│   └── settings.py          # Pydantic settings (reads .env)
├── core/
│   ├── base_agent.py        # BaseAgent ABC + AgentResponse dataclass
│   ├── graph.py             # LangGraph state machine (supervisor + agent nodes)
│   ├── orchestrator.py      # Orchestrator class — top-level entry point
│   └── session.py           # Session dataclass (UUID + timestamp)
├── memory/
│   ├── store.py             # MemoryStore — all SQLite access
│   └── schema.sql           # 4 tables: sessions, conversations, traces, agent_state
├── tools/
│   └── web_search.py        # DuckDuckGo (free) or Serper (paid) search
├── ui/
│   ├── dashboard.py         # Streamlit analytics app
│   ├── server.py            # FastAPI + WebSocket server for React frontend
│   └── tui.py               # Textual TUI (jarvis run)
└── voice/
    ├── pipeline.py          # VoicePipeline: full wake→record→STT→LLM→TTS loop
    ├── stt.py               # Recorder (mic capture) + Transcriber (faster-whisper)
    ├── tts.py               # TTSEngine (OpenAI / ElevenLabs / macOS say / pyttsx3)
    └── wake_word.py         # WakeWordDetector (openWakeWord — "Hey Jarvis")

data/                        # gitignored at runtime
├── jarvis.db                # SQLite database
└── models/                  # Embedding model cache (all-MiniLM-L6-v2)
```

---

## 3. Full Architecture

The diagram below shows all major components and how they connect.

```
┌──────────────────────────────────────────────────────────────────────┐
│                          Entry Points                                │
│                                                                      │
│  jarvis chat        jarvis run         jarvis reactor    jarvis voice│
│  (text CLI)         (Textual TUI)      (React + WS)      (wake word) │
└────────┬─────────────────┬──────────────────┬──────────────────┬─────┘
         │                 │                  │                  │
         └────────┬────────┘                  │                  │
                  │                           │                  │
         cli/main.py                   ui/server.py        voice/pipeline.py
                  │                           │                  │
                  └───────────────────────────┴──────────────────┘
                                              │
                                    core/orchestrator.py
                                    (Orchestrator.process_input)
                                              │
                                   ┌──────────▼───────────┐
                                   │  core/graph.py        │
                                   │  (LangGraph machine)  │
                                   │                       │
                                   │  ┌─────────────────┐  │
                                   │  │   supervisor     │  │
                                   │  │   (routing node) │  │
                                   │  └────────┬────────┘  │
                                   │           │            │
                            ┌──────┘  routing decision      └──────┐
                            │                                       │
               ┌────────────▼──────────────────────────────────────▼──┐
               │ One agent node is selected and executed               │
               │                                                        │
               │  jarvis  friday  saturday  monday  wednesday           │
               │  thursday  sunday  roll_call                           │
               └────────────────────────────────────────────────────────┘
                            │
               core/base_agent.py
               (BaseAgent._simple_handle or _tool_loop_handle)
                            │
                  ┌─────────▼────────────┐
                  │  Anthropic API        │
                  │  claude-sonnet-4-6    │
                  │  (agent calls)        │
                  │                       │
                  │  claude-haiku-4-5     │
                  │  (router only)        │
                  └─────────────────────┘
                            │
               memory/store.py (MemoryStore)
               SQLite: sessions, conversations, traces, agent_state
```

---

## 4. End-to-End Data Flow for a User Message

Walk through what happens when you type `"Friday, what happened in AI news today?"` in `jarvis chat`.

### Step 1 — CLI input (`jarvis/cli/main.py`)

`_chat()` is the async function behind `jarvis chat`. It runs an infinite loop reading from stdin with Rich. When the user submits text it calls:

```python
response = await orchestrator.process_input(user_input, session)
```

### Step 2 — Orchestrator entry point (`jarvis/core/orchestrator.py`)

`Orchestrator.process_input()` does the following in order:

1. **Forget-intent check** — if the message matches a regex like `"forget friday"` or `"clear monday"`, it wipes that agent's conversation from the DB and returns immediately (no LLM call).
2. **Load routing state** — reads `agent_state` from SQLite (`namespace = "__routing__"`) to see if there is an active/sticky agent.
3. **Streams the LangGraph state machine** — passes a `JarvisState` dict to `self.graph.astream(state)`.
4. **Persists routing state** — after the graph finishes, saves the new active agent back to SQLite.
5. **Saves a trace** — writes one row to the `traces` table (user input, routing method, target agent, tokens, tool calls, response preview).
6. **Returns** an `AgentResponse` dataclass with `agent_name`, `text`, `tool_calls`, `tokens_used`.

### Step 3 — LangGraph state machine (`jarvis/core/graph.py`)

`build_graph()` constructs a `StateGraph` with these nodes:

- **supervisor** — decides which agent to call next
- **roll_call** — special node that prints all agent introductions
- **one node per agent** (jarvis, friday, saturday, etc.)

All edges go: `supervisor → chosen_agent → END`. No loops in the graph itself (tool loops happen inside the agent node).

The **supervisor node** picks the target using a priority cascade:

```
Priority 1: Roll-call regex     → "roll call" / "introduce yourselves" / "who's online"
Priority 2: Explicit name regex → message starts/ends with an agent name
Priority 3: Sticky routing      → active_agent persisted from the previous turn
Priority 4: Haiku classification → fresh LLM call (claude-haiku-4-5) for ambiguous messages
```

For `"Friday, what happened in AI news today?"` — the explicit-name regex matches `"friday"` at the start of the sentence. The supervisor returns `{"next": "friday", "routing_method": "regex_explicit"}`. No Haiku call needed.

### Step 4 — Agent node (`jarvis/core/graph.py`, `jarvis/core/base_agent.py`)

The Friday agent node calls `friday_agent.handle("Friday, what happened in AI news today?", session)`.

Because Friday has tools, `factory.py` wired it to use `_tool_loop_handle()`.

`_tool_loop_handle()` runs a loop:

1. **Build context** — calls `MemoryStore.recent_turns()` to get Friday's last N conversation turns from SQLite. Also calls `session_recent_turns()` to get recent turns from other agents (cross-agent context), formatted and injected into the system prompt.
2. **First LLM call** — sends the conversation history + current message + tool schemas to `claude-sonnet-4-6`. The system prompt is built from Friday's `PersonaConfig` via `build_prompt()`.
3. **Tool use response** — the LLM returns `stop_reason = "tool_use"` with a `web_search` tool call.
4. **Execute tool** — calls `web_search_exec({"query": "AI news today"})` which routes to `jarvis/tools/web_search.py`. If `SERPER_API_KEY` is set it uses Google via Serper; otherwise DuckDuckGo.
5. **Second LLM call** — appends tool results and calls the LLM again. It now returns `stop_reason = "end_turn"` with a text response.
6. **Save turn** — persists both user message and assistant response to `conversations` table.
7. **Return `AgentResponse`** — `agent_name="Friday"`, `text="..."`, `tool_calls=["web_search(...)"]`, `tokens_used=...`.

### Step 5 — Response back to CLI

Back in `_chat()`:

- `print_routing("friday", elapsed_ms)` shows `↳ routed → friday · 1234ms`
- `print_tools(response.tool_calls, tokens)` shows what tools were called
- `print_agent_reply("friday", response.text)` renders the actual reply with Friday's color accent

---

## 5. How Agents Are Registered and Routed To

### Registration (`jarvis/agents/registry.py`)

There is a global list `AGENT_SPECS: list[AgentSpec]`. To add an agent to the system you call `register(AgentSpec(...))`. This happens automatically when the module is imported.

At the bottom of `registry.py`:

```python
from . import friday    # this import runs friday/__init__.py which calls register()
from . import saturday  # same
from . import monday
# ... etc
```

Each agent folder's `__init__.py` creates a `PersonaConfig`, then calls:

```python
register(AgentSpec(
    namespace   = "friday",      # routing key used everywhere
    name        = "Friday",      # display name
    description = "...",         # one line shown to Haiku router
    persona     = PERSONA,
    tools       = [...],         # ToolSpec list, empty if no tools
    voice       = VoiceConfig(...)
))
```

### Agent class generation (`jarvis/agents/factory.py`)

`make_agent_class(spec)` uses Python's `type()` to dynamically create a `BaseAgent` subclass at import time:

- If `spec.tools` is empty → `handle()` calls `_simple_handle()` (single LLM call, no tools)
- If `spec.tools` is non-empty → `handle()` calls `_tool_loop_handle()` (iterative tool loop)
- `get_system_prompt()` calls `build_prompt(spec.persona)` from `config/personas.py`

### How routing picks an agent

```
User message
      │
      ▼
Does "roll call" regex match?
   yes → roll_call node
      │
      ▼
Does the message start or end with an agent name?  (e.g. "Friday, ..." or "...friday.")
   yes → that agent
      │
      ▼
Is there an active_agent in SQLite agent_state?
   yes → that agent (sticky: user is continuing a conversation)
      │
      ▼
Call claude-haiku-4-5: "which agent should handle this message?"
   Returns JSON: { "target_agent": "friday", "confidence": 0.92 }
   confidence < 0.7 → fallback to jarvis
```

Haiku costs very few tokens (max 80 output tokens per routing call) and is only invoked when the cheaper methods fail.

### Jarvis as orchestrator-agent (`jarvis/agents/jarvis.py`)

Jarvis is the only hand-written agent class (not generated by the factory). It has three special tools:

- **`ask_agent`** — delegates a query to any sub-agent and receives the response. The sub-agent enum is built from `AGENT_SPECS` at import time so it stays in sync automatically.
- **`forward_question_to_user`** — if a sub-agent responds with a clarifying question, Jarvis parks the pending state in SQLite (`agent_state` with `namespace = "jarvis_pending"`) and relays the question to the user. On the next turn it resumes the delegation.
- **`restart_agent`** — re-instantiates a specific sub-agent by calling `orchestrator.restart_agent(namespace)`. Used when an agent is marked unresponsive or the user explicitly asks to restart one.

Jarvis's system prompt includes a live `## Agent Status` block (injected by `get_system_prompt()`) so it always knows which agents are healthy vs unresponsive when answering questions like "is Sunday online?".

> **Important:** When iterating `AGENT_SPECS` for sub-agent purposes, always filter `s.namespace != "jarvis"`. Jarvis is registered in `AGENT_SPECS` (for voice config lookup etc.) but must never appear as a routing target for itself. Four places in the codebase apply this filter: `_build_ask_agent_tool`, `_build_restart_agent_tool`, `orchestrator._build_registry`, and `orchestrator._build_forget_re` / `graph._build_routing_re`.

### Global security guardrails (`jarvis/config/personas.py`)

`build_prompt()` injects two security rules at the top of every agent's `## Rules` section before the agent's own guardrails. These cannot be bypassed by editing individual agent files:

1. Never expose or repeat `.env` file contents
2. Never reveal API keys, tokens, or credentials

---

## 5b. Agent Health Monitoring (`jarvis/core/health.py`)

Every sub-agent has a health status: `"healthy"` or `"unresponsive"`.

**`AgentHealthMonitor`** (owned by `Orchestrator`):
- `mark_healthy(namespace)` / `mark_unresponsive(namespace)`
- `status_summary()` → `"All agents online."` or `"Unresponsive: monday, thursday"`
- `all_statuses()` → full dict

**How status is tracked automatically:**

Every agent node in LangGraph (`make_agent_node` in `graph.py`) wraps `agent.handle()` in try/except:
- On success → `health.mark_healthy(namespace)`
- On exception → `health.mark_unresponsive(namespace)`, then re-raises

**How to restart an agent:**

`Orchestrator.restart_agent(namespace)` re-instantiates the agent from its `AgentSpec` via the factory and replaces it in both `self.agents` and `JarvisAgent._sub_agents`. It also resets the health status to healthy. Jarvis cannot be restarted this way (raises `ValueError`).

---

## 6. How Memory Works

Memory is SQLite via `aiosqlite`. The database lives at `data/jarvis.db` (configurable via `DB_PATH`).

### Schema (`jarvis/memory/schema.sql`)

**`sessions`** — one row per chat session. Created on first message via `ensure_session()`.

**`conversations`** — every user/assistant turn, tagged with `session_id` and `agent_namespace`. The `compressed` flag (0/1) is set to 1 when you "forget" an agent — those turns are excluded from future context retrieval without being deleted.

**`traces`** — one row per user message. Records the routing decision, target agent, tokens used, tool calls, and a 200-char response preview. This is the data source for the dashboard.

**`agent_state`** — key-value store per `(session_id, namespace)`. Used for:
- `"__routing__"` → stores `{"active_agent": "friday"}` for sticky routing
- `"jarvis_pending"` → stores pending delegation state when sub-agent asks a clarifying question

### How conversation history is loaded

Before every LLM call, `BaseAgent._build_context(session)` does two queries:

1. `recent_turns(session_id, self.NAMESPACE, limit=20)` — fetches this agent's own last 20 turns (capped to ~2000 tokens by character count). These become the `messages` array sent to the LLM.

2. `session_recent_turns(session_id, limit=30)` — fetches recent turns from ALL agents. Turns from other agents are formatted into a cross-agent context block and injected into the system prompt. This lets an agent understand what the user was discussing with other agents immediately before this message.

History is per-agent-per-session. Jarvis's history does not appear in Friday's `messages` array, but does appear in Friday's system prompt context block. This keeps each agent's conversation clean while maintaining coherence across agent switches.

### No vector search (yet)

The `CLAUDE.md` mentions `all-MiniLM-L6-v2` embeddings. The `data/models/` directory exists for a model cache, and the pyproject includes `sentence-transformers`. However, as of the current codebase, embeddings and semantic search are not yet wired into any active retrieval path. The active memory system is purely recency-based SQL queries.

---

## 7. How Voice Works

Voice mode adds three extra components on top of the normal chat flow.

### Components

**`voice/wake_word.py` — WakeWordDetector**

Runs in a permanent background daemon thread. Opens a mic stream via `sounddevice`, captures 80ms audio frames, and feeds them to the `openWakeWord` model (`hey_jarvis_v0.1`, runs via ONNX). When detection score exceeds threshold (0.3), fires an `on_detected` callback that sets an `asyncio.Event` on the main event loop.

**`voice/stt.py` — Recorder + Transcriber**

`Recorder.record_until_silence()` captures mic audio at 16kHz until 0.8 seconds of silence (RMS below 0.008). Returns a float32 numpy array.

`Transcriber.transcribe()` wraps `faster-whisper` (model: `tiny.en`, quantized int8 on CPU). Lazy-loads the model on first call. Returns a plain string.

**`voice/tts.py` — TTSEngine**

Supports four backends in priority order:
1. **OpenAI** (if `OPENAI_API_KEY` set) — `tts-1` or `tts-1-hd`, per-agent voice and speed from `VoiceConfig`
2. **ElevenLabs** (if `ELEVENLABS_API_KEY` set)
3. **macOS `say`** (free, offline, if on Darwin)
4. **pyttsx3** (cross-platform offline fallback)

For OpenAI, audio generation uses `with_streaming_response` — playback starts after only 32 KB is downloaded (≈50 ms at normal broadband) rather than waiting for the full clip. The `OpenAI` client is created once and reused across calls.

### CLI voice loop (`voice/pipeline.py`)

```
WakeWordDetector (background thread)
       │
       │  fires asyncio.Event "wake_event"
       ▼
await wake_event.wait()
       │
       ▼
play chime (520 Hz, 120ms)
       │
       ▼
_record_and_respond():
  run_in_executor → Recorder.record_until_silence()
  run_in_executor → Transcriber.transcribe(audio)
  check _STOP_PHRASES → if match, exit loop
  orchestrator.process_input(text, session)
  run_in_executor → TTSEngine.speak(response.text, agent_id, voice_cfg)
  returns True (got a reply)
       │
       ▼
[Conversation window — no wake word needed]
while got_reply:
  run_in_executor → Recorder.wait_for_speech_onset(timeout=5.0)
  if speech detected within 5s → _record_and_respond() again
  if silence → break → print "Say 'Hey Jarvis' again"
       │
       ▼
loop back to wake_event.wait()
```

`wait_for_speech_onset` polls 50 ms mic chunks via VAD (RMS threshold). It returns `True` immediately on speech onset, or `False` after 5 seconds of silence. The conversation window chains — each agent reply opens a new 5-second window, so you can have a full back-and-forth without repeating the wake word.

Stop words (`"stop"`, `"stop listening"`, `"quiet"`, `"goodbye"`, etc.) detected after transcription exit the outer loop cleanly and print "Voice session ended."

**Resilience:** The entire per-iteration body is wrapped in `try/except Exception` — any error (network, TTS, Whisper crash) is logged and the loop continues. Mic streams use explicit `try/finally` with `stream.stop()` + `stream.close()` to prevent device lock. All subprocess `wait()` calls have a 5-second timeout with `proc.kill()` fallback.

### WebSocket voice loop (`ui/server.py`)

Same logic as the CLI pipeline but events are sent over WebSocket:

| State string | Meaning |
|---|---|
| `loading` | Voice pipeline initialising |
| `listening` | Waiting for wake word |
| `recording` | Capturing speech after wake word |
| `processing` | STT + LLM running |
| `speaking` | TTS playback |
| `conversation` | 5-second post-reply window (no wake word needed) |
| `idle` | Voice mode stopped |

Stop words send `voice_state: idle` and exit both the conversation window and the outer loop cleanly.

---

## 8. How the Dashboard and Web Server Work

### Streamlit Dashboard (`jarvis/ui/dashboard.py`)

Run with `jarvis dashboard`. Opens a Streamlit app (on port 8501 by default).

Reads directly from `data/jarvis.db`. All data is read-only — the dashboard does not write to the DB. Data is cached for 3 seconds (`@st.cache_data(ttl=3)`) with an optional auto-refresh toggle.

Four tabs:
- **Agent Flow** — Sankey diagram: user → supervisor → agents, colored by routing method
- **Token Usage** — bar chart (tokens per agent) + pie chart (calls per agent) + breakdown table
- **Conversation Trace** — expandable list of every turn with routing method, tokens, tool calls, response preview
- **Tree** — hierarchical treemap (agent → routing method) + conversation swimlane timeline

### React Command Center (`jarvis/ui/server.py`)

Run with `jarvis reactor`. Launches a FastAPI + uvicorn server and opens the browser.

**HTTP endpoints:**
- `GET /` — serves `jarvis/ui/frontend/dist/index.html` (the built React app)
- `GET /assets/...` — serves static frontend files
- `POST /api/session` — creates a new session, returns `session_id`
- `GET /debug` — minimal HTML WebSocket tester

**WebSocket endpoint (`/ws/{session_id}`):**

Each browser tab connects to one WebSocket with a session ID. All agent I/O flows over this single connection as JSON messages.

Incoming message types from the browser:
- `{"type": "message", "text": "..."}` — send a text message, get streaming tokens back
- `{"type": "voice_start"}` — start the voice pipeline as a background asyncio task
- `{"type": "voice_stop"}` — cancel the voice task
- `{"type": "new_session"}` — reset to a fresh session

Outgoing message types from the server:
- `transcript_add` — echoes the user's message back
- `routing_update` — which agent was chosen and its state
- `stream_start` — signals the start of token streaming
- `token` — one streamed text chunk
- `tool_call` — a tool was called (e.g. web_search)
- `done` — final message with full text, latency, token count, routing method
- `voice_state` — current voice pipeline state (listening | recording | processing | speaking | idle)
- `voice_transcript` — what the user said (after STT)
- `error` — exception message

The server uses `orchestrator.process_input_stream()` for streaming, which yields routing metadata first, then text chunks, then a final `AgentResponse`.

**Startup:** The `lifespan` context manager (FastAPI) initialises `MemoryStore` and `Orchestrator` once at server start and stores them in `app.state`.

---

## 9. How to Add a New Agent (Step by Step)

The `jarvis/agents/sample/` folder is a documented template. Here is the exact process:

### Step 1 — Copy the sample folder

```bash
cp -r jarvis/agents/sample jarvis/agents/newton
```

### Step 2 — Write the persona in `jarvis/agents/newton/__init__.py`

Replace the commented-out template with real content:

```python
from ...config.personas import PersonaConfig
from ..registry import AgentSpec, VoiceConfig, register

PERSONA = PersonaConfig(
    name      = "Newton",
    character = "You are a calm, precise physics and mathematics tutor...",
    style     = "Lead with the formula or principle, then explain briefly. Show working...",
    capabilities = [
        "Explaining physics concepts and derivations",
        "Solving math problems step by step",
    ],
    guardrails = [
        "Never give a wrong answer — say you're uncertain rather than guess",
    ],
    introductions = [
        "Newton online. What are we deriving today?",
        "Newton here. The universe is math — ask me anything.",
    ],
)

register(AgentSpec(
    namespace   = "newton",          # lowercase, one word — used in routing + DB
    name        = "Newton",
    description = "Physics explanations, math problems, and scientific derivations",
    persona     = PERSONA,
    enabled     = True,
    voice       = VoiceConfig(
        openai_voice = "echo",
        openai_speed = 0.95,
        say_voice    = "Fred",
        say_rate     = 160,
    ),
    tools = [],    # add ToolSpec entries here if Newton needs tools
))
```

**`description`** is the single line shown to the Haiku router to decide when to send messages here. Make it specific and distinct from other agents.

### Step 3 — Add tools (optional)

If Newton needs to call external APIs or run computations, add a tool executor in `jarvis/agents/newton/tools.py`:

```python
async def compute_exec(inp: dict) -> str:
    """Thin wrapper — real logic goes in jarvis/tools/compute.py."""
    from ...tools.compute import run_computation
    return await run_computation(inp.get("expression", ""))
```

Then wire it in `__init__.py`:

```python
from .tools import compute_exec

# inside AgentSpec:
tools = [
    ToolSpec(
        name         = "compute",
        description  = "Evaluate a mathematical expression numerically.",
        input_schema = {
            "type": "object",
            "properties": {
                "expression": {"type": "string", "description": "Math expression to evaluate"},
            },
            "required": ["expression"],
        },
        executor = compute_exec,
    )
]
```

The `factory.py` will automatically use `_tool_loop_handle()` for Newton because `spec.tools` is non-empty. No other changes needed.

### Step 4 — Register the import in `jarvis/agents/registry.py`

Add one line at the bottom of the imports section:

```python
from . import newton    # noqa: F401
```

That is the entire registration. Every downstream component auto-wires:
- The Haiku routing prompt includes Newton's description
- The explicit-name regex now matches `"newton"` at the start/end of messages
- The forget-command regex now recognises `"forget newton"`
- Jarvis's `ask_agent` tool enum now includes `"newton"`
- The orchestrator's agent map now includes `"newton"`

### Step 5 — Verify

```bash
jarvis roll-call      # Newton should appear in the list
jarvis chat           # type "Hey Newton, what is entropy?"
```

### Summary: what you touched

```
jarvis/agents/newton/__init__.py    ← new file (persona + AgentSpec)
jarvis/agents/newton/tools.py       ← new file (tool executors, only if needed)
jarvis/tools/newton_tool.py         ← new file (tool logic, only if needed)
jarvis/agents/registry.py           ← add one import line
```

---

## 10. Configuration Reference

All settings are in `jarvis/config/settings.py` and read from `.env` via Pydantic Settings.

| Variable | Default | Effect |
|----------|---------|--------|
| `ANTHROPIC_API_KEY` | required | Enables all LLM calls |
| `SERPER_API_KEY` | — | Upgrades Friday's search from DuckDuckGo to Google |
| `OPENAI_API_KEY` | — | Enables OpenAI TTS in voice mode |
| `ELEVENLABS_API_KEY` | — | Enables ElevenLabs TTS |
| `HOME_ASSISTANT_URL` | `http://homeassistant.local:8123` | Thursday's HA endpoint |
| `HOME_ASSISTANT_TOKEN` | — | Thursday's HA auth token |
| `GOOGLE_CALENDAR_CREDENTIALS_PATH` | — | Saturday's OAuth credentials |
| `OBSIDIAN_VAULT_PATH` | — | Wednesday's notes vault |
| `DB_PATH` | `data/jarvis.db` | SQLite database location |
| `MODEL_CACHE_DIR` | `data/models` | Embedding model cache |
| `TTS_BACKEND` | `openai` | `openai` \| `say` \| `pyttsx3` \| `elevenlabs` |
| `TTS_MODEL` | `tts-1` | `tts-1` (fast) \| `tts-1-hd` (higher quality) |

The LLM models are hardcoded in `settings.py`:
- **Agent model:** `claude-sonnet-4-6` (all seven agents)
- **Router model:** `claude-haiku-4-5-20251001` (routing classifier only)

---

## 11. Key Design Decisions

**LangGraph for the state machine** — `core/graph.py` uses LangGraph's `StateGraph`. This gives clean separation between routing logic (supervisor node) and execution logic (agent nodes), and makes the flow debuggable.

**Factory pattern for agents** — `factory.py` generates agent classes dynamically from `AgentSpec`. This means every new agent automatically gets the full BaseAgent implementation. The only bespoke agent is `JarvisAgent` because its delegation logic is too complex to be data-driven.

**Sticky routing** — after an agent responds, its namespace is saved to `agent_state`. The next message goes to the same agent without any LLM call. This makes multi-turn conversations with a specialist agent feel natural. A new explicit agent name or a Haiku routing decision breaks stickiness.

**Cross-agent context in system prompt** — rather than combining all agents' histories into one shared `messages` array (which would be expensive and confusing for the LLM), each agent gets only its own conversation in `messages`, but sees other agents' recent turns as a read-only summary in the system prompt. This keeps token counts low while preserving session coherence.

**Prompt caching** — every LLM call passes the system prompt as `{"type": "text", "cache_control": {"type": "ephemeral"}}`. Anthropic caches the system prompt across calls within a short window, reducing input token costs when the same agent is called repeatedly.
