# J.A.R.V.I.S.
### *Just A Rather Very Intelligent System*

> A personal multi-agent AI assistant — seven specialist agents, one voice, zero compromises.

---

```
  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
  ░                                                         ░
  ░   Good morning. All systems online. How can I help?    ░
  ░                                                         ░
  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
                          ↑ Jarvis
```

---

## What Is This?

Jarvis is a personal AI assistant built around a **multi-agent model**. Instead of one monolithic AI trying to do everything, there are **seven named specialists** — each with a distinct personality, area of expertise, and voice. A lightweight routing layer decides, in milliseconds, which agent handles your message.

You interact via text, a full terminal TUI, a React web command center, or entirely by voice.

All interfaces share the same orchestrator, memory, and agent fleet.

---

## The Fleet

| Agent | Specialty | Personality |
|---|---|---|
| **Jarvis** | Orchestrator & general chat | Calm, precise, always in control |
| **Friday** | Web research & live news | Sharp, efficient, cites sources |
| **Saturday** | Calendar & scheduling | Organised, never misses a beat |
| **Monday** | Code & shell commands | Terse, technical, ships fast |
| **Wednesday** | Notes & knowledge recall | Thoughtful, loves deep dives |
| **Thursday** | Smart home via Home Assistant | Practical, low-latency |
| **Sunday** | Movies, shows & food | Enthusiastic, opinionated |

---

## Architecture

```
╔══════════════════════════════════════════════════════════════════╗
║                         ENTRY POINTS                             ║
║                                                                  ║
║   jarvis chat      jarvis run     jarvis reactor   jarvis voice  ║
║   (text CLI)    (Textual TUI)   (React + WS)    (wake word)      ║
╚══════╤═══════════════╤═════════════════╤═════════════╤══════════╝
       │               │                 │             │
       └───────┬────────┘                │             │
               │                         │             │
        cli/main.py               ui/server.py   voice/pipeline.py
               │                         │             │
               └─────────────────────────┴─────────────┘
                                         │
                              ┌──────────▼──────────┐
                              │   core/orchestrator  │
                              │  process_input()     │
                              └──────────┬───────────┘
                                         │
                              ┌──────────▼──────────┐
                              │    core/graph.py     │
                              │  (LangGraph machine) │
                              │                      │
                              │  ┌────────────────┐  │
                              │  │   supervisor   │  │
                              │  │ (routing node) │  │
                              │  └───────┬────────┘  │
                              └──────────┼────────────┘
                                         │
              ┌──────────────────────────▼────────────────────────┐
              │              Agent Fleet (one is selected)         │
              │                                                    │
              │  Jarvis · Friday · Saturday · Monday · Wednesday  │
              │             Thursday · Sunday                      │
              └──────────────────────────┬────────────────────────┘
                                         │
                              ┌──────────▼──────────┐
                              │   core/base_agent   │
                              │  _simple_handle()   │
                              │  _tool_loop_handle()│
                              └──────────┬───────────┘
                                         │
                     ┌───────────────────┴──────────────────┐
                     │                                       │
          ┌──────────▼──────────┐              ┌────────────▼──────────┐
          │    Anthropic API     │              │    memory/store.py    │
          │  claude-sonnet-4-6  │              │  SQLite (aiosqlite)   │
          │  claude-haiku-4-5   │              │  sessions             │
          │  (router only)      │              │  conversations        │
          └─────────────────────┘              │  traces               │
                                               │  agent_state          │
                                               └───────────────────────┘
```

---

## Message Flow — End to End

> *"Friday, what happened in AI news today?"*

```
You type ──────────────────────────────────────────────────────────────┐
                                                                       │
                              cli/main.py                              │
                     orchestrator.process_input()                      │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │         Routing Cascade       │                   │
                    │                               │                   │
                    │  1. Roll-call regex?   no ──► │                   │
                    │  2. Agent name match?  YES ──►│ "friday" found    │
                    │     (skip Haiku call)         │                   │
                    └──────────────┬────────────────┘                  │
                                   │                                   │
                         Friday agent node                             │
                    base_agent._tool_loop_handle()                     │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │  Load conversation history   │                   │
                    │  (SQLite: last 20 turns)      │                   │
                    │  + cross-agent context block  │                   │
                    └──────────────┬────────────────┘                  │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │    LLM call #1               │                   │
                    │    claude-sonnet-4-6         │                   │
                    │    → stop_reason: tool_use   │                   │
                    │    → tool: web_search(...)   │                   │
                    └──────────────┬────────────────┘                  │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │    tools/web_search.py        │                   │
                    │    DuckDuckGo / Serper.dev    │                   │
                    └──────────────┬────────────────┘                  │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │    LLM call #2               │                   │
                    │    claude-sonnet-4-6         │                   │
                    │    → stop_reason: end_turn   │                   │
                    │    → full text response       │                   │
                    └──────────────┬────────────────┘                  │
                                   │                                   │
                    Save turn to SQLite ─────────────────────────────► │
                                   │                                   │
                         AgentResponse returned                        │
                                   │                                   │
                    ┌──────────────▼──────────────┐                   │
                    │  CLI renders with Rich:       │                   │
                    │  ↳ routed → friday · 812ms   │                   │
                    │  [tool] web_search(...)       │◄──────────────────┘
                    │  Friday: "Here's what's new" │
                    └──────────────────────────────┘
```

---

## Voice Pipeline

```
   Background daemon
  ┌──────────────────┐
  │  wake_word.py    │  "Hey Jarvis" detected
  │  (openWakeWord)  │──────────────────────────────────┐
  └──────────────────┘                                  │
                                                        ▼
                                               play chime (520 Hz)
                                                        │
                                                        ▼
                                    ┌───────────────────────────────┐
                                    │   stt.py — Recorder           │
                                    │   16kHz mic capture           │
                                    │   silence detection (0.8s)    │
                                    └───────────────┬───────────────┘
                                                    │
                                                    ▼
                                    ┌───────────────────────────────┐
                                    │   stt.py — Transcriber        │
                                    │   faster-whisper (tiny.en)    │
                                    │   quantized int8, local CPU   │
                                    └───────────────┬───────────────┘
                                                    │
                                                    ▼
                                         orchestrator.process_input()
                                         (same path as text chat)
                                                    │
                                                    ▼
                                    ┌───────────────────────────────┐
                                    │   tts.py — TTSEngine          │
                                    │   OpenAI → ElevenLabs →       │
                                    │   macOS say → pyttsx3         │
                                    │   Streaming: plays at 32KB    │
                                    │   prebuffer (~50ms latency)   │
                                    └───────────────┬───────────────┘
                                                    │
                                                    ▼
                                    ┌───────────────────────────────┐
                                    │   Conversation Window (5s)    │
                                    │   No wake word needed for     │
                                    │   follow-up questions         │
                                    └───────────────────────────────┘
```

---

## Routing Logic

The supervisor picks the right agent using a four-tier cascade — cheapest method first:

```
  Your message
       │
       ▼
  ┌─────────────────────────────────────────┐
  │ 1. Roll-call?  "introduce yourselves"   │──► roll_call node
  └──────────────────────┬──────────────────┘
                         │ no
                         ▼
  ┌─────────────────────────────────────────┐
  │ 2. Explicit name? "Friday, ..."         │──► friday node
  │    (regex, zero tokens)                 │
  └──────────────────────┬──────────────────┘
                         │ no
                         ▼
  ┌─────────────────────────────────────────┐
  │ 3. Sticky routing? same agent as before │──► that agent
  │    (SQLite read, zero tokens)           │
  └──────────────────────┬──────────────────┘
                         │ no
                         ▼
  ┌─────────────────────────────────────────┐
  │ 4. Haiku classification                 │
  │    claude-haiku-4-5 (max 80 tokens)     │
  │    → { "target_agent": "friday",        │──► friday node
  │        "confidence": 0.92 }             │
  │    confidence < 0.7 → fallback: jarvis  │
  └─────────────────────────────────────────┘
```

---

## Memory Model

```
  SQLite: data/jarvis.db
  ┌──────────────────────────────────────────────┐
  │                                              │
  │  sessions          one row per chat session  │
  │                                              │
  │  conversations     every user/assistant turn │
  │                    tagged by agent namespace │
  │                    "compressed" flag for     │
  │                    soft-delete on "forget"   │
  │                                              │
  │  traces            routing decision, tokens, │
  │                    tool calls per message    │
  │                    (powers the dashboard)    │
  │                                              │
  │  agent_state       key-value per session:    │
  │                    __routing__ → sticky agent│
  │                    jarvis_pending → parked   │
  │                    delegation state          │
  └──────────────────────────────────────────────┘

  Each agent sees:
    messages[]     → its own last 20 turns (clean context)
    system prompt  → other agents' recent turns (read-only)
```

---

## Project Structure

```
jarvis/
├── agents/
│   ├── factory.py        # Builds agent classes from AgentSpec at runtime
│   ├── registry.py       # AGENT_SPECS list + register()
│   ├── jarvis.py         # Hand-written orchestrator agent (ask_agent, restart_agent)
│   ├── friday/           # One folder per specialist agent
│   ├── saturday/
│   ├── monday/
│   ├── wednesday/
│   ├── thursday/
│   └── sunday/
├── core/
│   ├── base_agent.py     # BaseAgent ABC + AgentResponse
│   ├── graph.py          # LangGraph state machine
│   ├── health.py         # AgentHealthMonitor
│   ├── orchestrator.py   # Top-level entry point + agent lifecycle
│   └── session.py        # Session dataclass
├── memory/
│   ├── store.py          # All SQLite access (aiosqlite)
│   └── schema.sql        # 4 tables: sessions, conversations, traces, agent_state
├── tools/
│   └── web_search.py     # DuckDuckGo (free) or Serper.dev (paid)
├── config/
│   ├── personas.py       # PersonaConfig + build_prompt() with global guardrails
│   └── settings.py       # Pydantic settings from .env
├── voice/
│   ├── pipeline.py       # Full wake→record→STT→LLM→TTS loop
│   ├── stt.py            # Recorder + Transcriber (faster-whisper)
│   ├── tts.py            # TTSEngine (OpenAI / ElevenLabs / say / pyttsx3)
│   └── wake_word.py      # WakeWordDetector (openWakeWord, "Hey Jarvis")
├── ui/
│   ├── server.py         # FastAPI + WebSocket (React command center)
│   ├── tui.py            # Textual TUI
│   └── dashboard.py      # Streamlit analytics
└── cli/
    └── main.py           # Typer entry point

data/                     # gitignored
├── jarvis.db             # SQLite database
└── models/               # Embedding model cache
```

---

## Setup

```bash
# 1. Clone and install
git clone <repo-url> && cd jarvis
pip install -e .

# 2. Configure credentials
cp .env.example .env
# Required:
#   ANTHROPIC_API_KEY=sk-...
# Optional (enable features):
#   OPENAI_API_KEY=sk-...        → OpenAI TTS voices
#   SERPER_API_KEY=...           → Google search for Friday
#   ELEVENLABS_API_KEY=...       → ElevenLabs TTS
#   HOME_ASSISTANT_URL=...       → Thursday smart home
#   HOME_ASSISTANT_TOKEN=...     → Thursday HA auth
#   GOOGLE_CALENDAR_CREDENTIALS_PATH=... → Saturday calendar
#   OBSIDIAN_VAULT_PATH=...      → Wednesday notes
```

---

## Running

```bash
# Text chat (simplest)
jarvis chat

# Full TUI with agent status panel
jarvis run

# React web command center (with optional voice)
jarvis reactor

# Headless voice loop (wake word: "Hey Jarvis")
jarvis voice

# Analytics dashboard (reads from jarvis.db)
jarvis dashboard

# List all agents (zero API tokens)
jarvis roll-call
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude API — powers all agents |
| `OPENAI_API_KEY` | No | Enables per-agent TTS voices |
| `SERPER_API_KEY` | No | Upgrades Friday's search to Google |
| `ELEVENLABS_API_KEY` | No | Alternative TTS backend |
| `HOME_ASSISTANT_URL` | No | Thursday's smart home endpoint |
| `HOME_ASSISTANT_TOKEN` | No | Thursday's HA auth token |
| `GOOGLE_CALENDAR_CREDENTIALS_PATH` | No | Saturday's OAuth credentials |
| `OBSIDIAN_VAULT_PATH` | No | Wednesday's notes vault |
| `DB_PATH` | No | SQLite path (default: `data/jarvis.db`) |
| `MODEL_CACHE_DIR` | No | Embedding model cache |
| `TTS_BACKEND` | No | `openai` \| `elevenlabs` \| `say` \| `pyttsx3` |

---

## Adding a New Agent

Four files, one import line:

```bash
cp -r jarvis/agents/sample jarvis/agents/newton
```

Edit `jarvis/agents/newton/__init__.py` — define persona + `register(AgentSpec(...))`.

Add one line to `jarvis/agents/registry.py`:
```python
from . import newton
```

That's it. Routing, memory, voice, health monitoring, and the Jarvis orchestrator all auto-wire.

```bash
jarvis roll-call   # Newton appears
jarvis chat        # "Hey Newton, explain entropy"
```

---

## Stack

| Layer | Technology |
|---|---|
| LLM (agents) | Claude Sonnet 4.6 |
| LLM (routing) | Claude Haiku 4.5 |
| Orchestration | LangGraph |
| CLI | Typer + Rich |
| TUI | Textual |
| Web backend | FastAPI + WebSocket |
| STT | faster-whisper (local) |
| TTS | OpenAI / ElevenLabs / macOS say |
| Wake word | openWakeWord |
| Storage | SQLite via aiosqlite |
| Embeddings | all-MiniLM-L6-v2 (local) |
| Web search | DuckDuckGo / Serper.dev |

---

*Built for one person. Designed to feel like ten.*
