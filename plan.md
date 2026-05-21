# Jarvis Multi-Agent AI Assistant — Implementation Plan

## Context

Building a personal AI assistant ("Jarvis") that responds to natural language commands and delegates work to a team of named, persona-driven sub-agents. The primary goals are:

- Natural command interface: `"Jarvis, initiate a roll call"`, `"What's Friday up to today"`
- Minimal token usage via tiered memory retrieval and prompt caching
- Text CLI + voice (STT input, TTS output) from day one
- Extensible agent registry so new agents can be added without changing the orchestrator

### Flavor: AI Operator Lab Patterns

This build incorporates patterns from AI Operator Lab to make it practical, not theoretical:

- **Jarvis UI Command Center**: Real-time dashboard showing agent state, active tasks, token usage, memory hits—visual feedback loop
- **Second Brain Integration**: All agents feed into a persistent knowledge base (Obsidian vault or linked notes); facts flow between contexts automatically
- **Operating-System Style Skills**: Agents are modular "skills" with clear contracts—each is a self-contained, copyable unit
- **Code Drops & Walkthroughs**: Every agent and subsystem documented with "how to copy/adapt this" guides + runnable examples
- **Shared Memory Semantics**: Single memory layer all agents tap into; cross-agent pattern learning via embeddings

---

## Stack

| Layer | Choice | Reason |
|---|---|---|
| Language | Python 3.11+ | Best AI/agent ecosystem |
| LLM | Claude Sonnet 4.6 (agents), Haiku 4.5 (routing + compression) | Cost tiering |
| Embeddings | `all-MiniLM-L6-v2` via sentence-transformers | Local, 384-dim, no API cost |
| Storage | SQLite via aiosqlite | Zero infra, sufficient for single-user |
| STT | faster-whisper (local) | Privacy, no API cost |
| TTS | pyttsx3 (local default) / ElevenLabs (optional) | Free default |
| CLI | Typer + Rich | Clean terminal UX |
| UI Dashboard | FastAPI + React/HTMX | Real-time command center |
| Second Brain | Obsidian API / local JSON | Knowledge base integration |

---

## Jarvis Command Center (UI)

A real-time dashboard showing system state, inspired by AI Operator Lab command-center concept:

- **Agent Status Panel**: Shows each agent online/idle/busy, current task, time spent
- **Memory Inspector**: Live view into what context is being injected—which memories hit, token budget remaining
- **Token Meter**: Running tab of tokens used this session, cost breakdown per agent
- **Transcript**: All turns logged with highlights (tool calls, API costs, memory retrievals)
- **Skills Directory**: Browse/manage all available agents, add new skills by dropping code
- **Second Brain Link**: Quick buttons to save turn to Obsidian, search knowledge base, inject facts

**Tech:** FastAPI backend (WebSocket for live updates), lightweight frontend (HTMX or simple React). No complex infra — serves on localhost:8000.

---

## Project Structure

```
jarvis/
├── pyproject.toml
├── .env.example
├── jarvis/
│   ├── core/
│   │   ├── base_agent.py        # BaseAgent ABC + AgentResponse dataclass
│   │   ├── orchestrator.py      # Agent registry, dispatch, roll call
│   │   ├── router.py            # Intent classification (regex + Haiku)
│   │   ├── session.py           # Session lifecycle
│   │   └── context_builder.py  # Assembles token-budgeted context
│   ├── agents/
│   │   ├── jarvis.py            # Orchestrator persona (general chat)
│   │   ├── friday.py            # Research / news
│   │   ├── saturday.py          # Schedule / reminders
│   │   ├── monday.py            # Code + shell
│   │   ├── wednesday.py         # Personal knowledge store
│   │   ├── thursday.py          # Home Assistant control
│   │   └── sunday.py            # Movies, series, food recommendations
│   ├── memory/
│   │   ├── store.py             # SQLite R/W + cosine search
│   │   ├── embeddings.py        # Encode text → float32 blob
│   │   ├── retriever.py         # Tiered context assembly
│   │   ├── compressor.py        # Background summarization (Haiku)
│   │   └── schema.sql           # DDL
│   ├── voice/
│   │   ├── stt.py               # faster-whisper wrapper
│   │   ├── tts.py               # pyttsx3 / ElevenLabs wrapper
│   │   └── ptt.py               # Push-to-talk loop
│   ├── tools/
│   │   ├── web_search.py        # DuckDuckGo (default) / Serper.dev (optional)
│   │   ├── shell_runner.py      # Sandboxed subprocess
│   │   ├── home_assistant.py    # HA REST client
│   │   └── calendar_client.py  # Google Calendar / CalDAV
│   ├── integrations/
│   │   ├── obsidian.py          # Obsidian vault API: save notes, search
│   │   ├── second_brain.py      # Knowledge base sync (embeddings → vault)
│   │   └── skill_registry.py    # Publish/import skills (code drops)
│   ├── ui/
│   │   ├── api.py               # FastAPI app + WebSocket server
│   │   ├── static/
│   │   │   ├── index.html       # Command center dashboard
│   │   │   ├── app.js           # Real-time updates via WebSocket
│   │   │   └── style.css
│   │   └── handlers/            # WebSocket/HTTP handlers (agents, memory, skills)
│   ├── config/
│   │   ├── settings.py          # Pydantic BaseSettings
│   │   ├── personas.py          # System prompts for every agent
│   │   └── skills/              # Skill templates (code drops for agents)
│   └── cli/
│       └── main.py              # Typer entry point
├── data/
│   ├── jarvis.db                # SQLite (gitignored)
│   ├── models/                  # Embedding model cache
│   └── obsidian/                # Optional: local Obsidian vault
└── tests/
```

---

## Agents & Personas

| Name | Namespace | Role | Tools |
|---|---|---|---|
| Jarvis | `jarvis` | Orchestrator, general chat | None (routes) |
| Friday | `friday` | Web research, local news | `web_search` |
| Saturday | `saturday` | Events, reminders | `list_events`, `create_event` |
| Monday | `monday` | Code generation, shell | `run_shell`, `write_file`, `read_file` |
| Wednesday | `wednesday` | Personal notes, facts | `save_note`, `search_notes` |
| Thursday | `thursday` | Smart home (HA) | `ha_get_state`, `ha_call_service` |
| Sunday | `sunday` | Movies, series, food recommendations | None (LLM knowledge) |

---

## BaseAgent Interface

```python
class BaseAgent(ABC):
    NAME: str          # "Friday"
    DESCRIPTION: str   # used by router for agent selection
    NAMESPACE: str     # "friday" — memory partition key

    @abstractmethod
    def get_system_prompt(self) -> str: ...

    @abstractmethod
    async def handle(self, message: str, session: Session) -> AgentResponse: ...

    @abstractmethod
    def introduce(self) -> str: ...  # deterministic, no LLM call

    # Provided by base:
    async def _call_llm(...) -> Message  # with prompt cache headers
    def _build_context(session, budget=2000) -> list[dict]
    async def _save_turn(session, user_msg, response) -> None
```

`AgentResponse` carries: `agent_name`, `text`, `tool_calls`, `tokens_used`, `memory_hits`, `should_speak`.

---

## Routing Logic

**Two-stage, cheapest-first:**

1. **Regex pre-check** — matches `roll call`, `introduce yourselves`, etc. → zero tokens, instant dispatch
2. **Haiku classification** — sends user message + agent descriptors (~200 tokens), returns structured JSON: `{target_agent, confidence, is_roll_call}`
3. If `confidence < 0.7` → escalate to Sonnet for clarification
4. If `unknown` → Jarvis asks the user to rephrase

---

## Roll Call Flow

`"Jarvis, initiate a roll call"` →

1. Regex triggers immediately (no LLM call)
2. `Orchestrator._roll_call()` iterates registered agents
3. Each agent's `introduce()` returns a hardcoded one-liner
4. Assembled into a single `AgentResponse` with zero API tokens consumed
5. TTS speaks each line with a brief pause between agents

**introduce() strings (hardcoded):**
- Jarvis: *"Jarvis online. I am your primary interface and command router."*
- Friday: *"Friday online. I handle web research and news summaries."*
- Saturday: *"Saturday online. I manage your schedule and reminders."*
- Monday: *"Monday online. I write code and run shell commands."*
- Wednesday: *"Wednesday online. I store and recall your notes and personal facts."*
- Thursday: *"Thursday online. I control your smart home devices."*
- Sunday: *"Sunday online. I recommend movies, series, and food — just ask."*

---

## Memory Schema (SQLite)

**`conversations`** — all turns, per session + agent namespace
**`facts`** — structured knowledge (Memo agent's primary store)
**`embeddings`** — `float32` blob per row in conversations/facts, 384-dim
**`agent_state`** — KV store per agent (ephemeral config)
**`sessions`** — session metadata

---

## Token-Minimization Strategy

### Context Budget: 2000 tokens per request

| Priority | Slot | Cap | Source |
|---|---|---|---|
| 1 | Recent turns (same agent) | 800 | SQL `ORDER BY created_at DESC` |
| 2 | Semantic hits (same agent) | 600 | Cosine search on embeddings |
| 3 | Cross-agent facts (Wednesday NS) | 300 | Cosine search, wednesday namespace |
| 4 | Session summary | 200 | Latest compression summary |
| 5 | Agent state KV | 100 | `agent_state` table |

### Prompt Caching
- Each agent's system prompt tagged with `cache_control: ephemeral`
- First call in session pays full cost; subsequent calls hit cache (~80% input token reduction)

### Background Compression
- `apscheduler` task runs every 30 min
- Conversations older than 24h + over 500 tokens → summarized by Haiku (100-150 word output)
- Summary row inserted with `is_summary=1`; originals flagged `compressed=1` but not deleted

### Other rules
- Tool outputs truncated at 500 tokens
- Code blocks from prior turns stored as description only
- Memo agent deduplicates facts before writing

---

## Voice Interface

- **Input:** `sounddevice` captures audio → `faster-whisper` transcribes → text handed to orchestrator
- **Output:** `AgentResponse.text` → `pyttsx3.speak()` (or ElevenLabs if configured)
- **Mode:** Push-to-talk (hold key) for v1; wake word optional later
- **Fallback:** Pure text CLI works without any audio hardware

---

## Request Data Flow

```
User speaks / types
  → STT (faster-whisper) → text
  → Orchestrator.process_input(text)
      → Router.classify()           [Haiku, ~50 tokens]
      → agent.handle(text, session)
          → ContextBuilder.build()  [SQL + cosine, no tokens]
          → _call_llm()             [Sonnet, cached system prompt]
          → tool loop if needed
          → _save_turn()            [async: SQL + embed]
      → AgentResponse
  → TTS.speak() or rich.print()
```

---

## Second Brain Integration (Obsidian + Knowledge Base)

Jarvis learns and remembers via a persistent knowledge base:

- **Auto-save turns**: Each turn can be logged to Obsidian vault (markdown files, frontmatter with metadata)
- **Semantic indexing**: All Obsidian notes get embedded, indexed in SQLite, searchable by agents
- **Fact injection**: When an agent asks about something relevant to your notes, top-matching notes are auto-injected into context
- **Bi-directional sync**: Agents can write findings back to vault; you can manually add notes and agents read them
- **Obsidian setup**: Optional—if `OBSIDIAN_VAULT_PATH` is set, integration auto-activates; otherwise memory stays in SQLite only

**Example flow:**
```
User asks: "What have I learned about Go concurrency?"
  → Memo agent searches vault + memory embeddings
  → Top 5 notes + prior conversations retrieved
  → Injected into context (max 300 tokens, Tier 3 budget)
  → Agent synthesizes from your personal notes
```

---

## Skills as Code Drops (Operating-System Style)

Each agent is designed as a standalone, copy-paste skill. New agents follow this template:

```python
# agents/my_skill.py — copy this, adapt the system prompt + tools
class MySkill(BaseAgent):
    NAME = "AgentName"
    DESCRIPTION = "One-liner for routing"
    NAMESPACE = "agent_name"
    
    def get_system_prompt(self) -> str:
        return """You are ..."""
    
    async def handle(self, message: str, session: Session) -> AgentResponse:
        context = self._build_context(session)
        response = await self._call_llm(context)
        # ... process response ...
        await self._save_turn(session, message, response.text)
        return AgentResponse(...)
    
    def introduce(self) -> str:
        return "AgentName online. I handle ..."
```

**To add a new skill:**
1. Copy `agents/template.py` → `agents/my_skill.py`
2. Edit system prompt + tools
3. Register in `orchestrator.py` → `AGENT_REGISTRY["my_namespace"] = MySkill(...)`
4. Restart Jarvis—no code changes needed elsewhere

This design lets you copy skills between projects, share them, or adapt existing ones without touching the orchestrator.

---

## Implementation Order

1. **`memory/schema.sql` + `memory/store.py`** — SQLite foundation
2. **`memory/embeddings.py` + `memory/retriever.py`** — embedding + tiered retrieval
3. **`core/base_agent.py`** — BaseAgent ABC + AgentResponse
4. **`core/router.py`** — routing logic (regex + Haiku)
5. **`core/orchestrator.py`** — registry + dispatch + roll call
6. **`agents/jarvis.py` + `agents/friday.py`** — first two agents, validate flow end-to-end
7. **`cli/main.py`** — text CLI loop (core working, now add voice + UI)
8. **`voice/stt.py` + `voice/tts.py` + `voice/ptt.py`** — voice layer
9. **`ui/api.py`** — FastAPI dashboard + WebSocket server for real-time updates
10. **`integrations/obsidian.py` + `integrations/second_brain.py`** — Obsidian vault integration
11. **Remaining agents:** `saturday.py`, `monday.py`, `wednesday.py`, `thursday.py`
12. **`memory/compressor.py`** — background compression
13. **Skill templates + docs** — code drops for each agent, how-to guides
14. **Tests** — memory, routing, agent integration

---

## Key Dependencies (`pyproject.toml`)

```toml
dependencies = [
    # Core LLM
    "anthropic>=0.40.0",
    
    # Embeddings
    "sentence-transformers>=3.0.0",
    "numpy>=1.26.0",
    
    # Voice
    "faster-whisper>=1.0.0",
    "pyttsx3>=2.90",
    "sounddevice>=0.4.6",
    
    # CLI + UI
    "typer>=0.12.0",
    "rich>=13.0.0",
    "fastapi>=0.104.0",
    "uvicorn>=0.24.0",
    "websockets>=12.0.0",
    
    # Config
    "pydantic>=2.6.0",
    "pydantic-settings>=2.2.0",
    "python-dotenv>=1.0.0",
    
    # Data + Search
    "tiktoken>=0.7.0",
    "httpx>=0.27.0",
    "duckduckgo-search>=6.0.0",
    "aiosqlite>=0.20.0",
    
    # Second Brain
    "python-frontmatter>=1.1.0",  # Parse markdown frontmatter
    "obsidian-export>=2.0.0",      # Optional: Obsidian vault export
    
    # Scheduling
    "apscheduler>=3.10.0",
    
    # Async utilities
    "anyio>=4.4.0",
]
```

---

## Code Drops & Walkthroughs (Documentation Philosophy)

Following AI Operator Lab patterns, every major system has a "code drop"—not just API docs, but:

1. **Walkthrough**: A step-by-step markdown explaining the component, why it works, common gotchas
2. **Runnable example**: Copy-paste snippet that works in isolation (e.g., how to call an agent directly)
3. **Adaptation template**: "To modify this for your use case, change X and Y"
4. **Full source**: Cleanly written, well-commented code meant to be copied

**Examples:**
- `docs/agents/create-a-new-agent.md` — How to write an agent (template + example)
- `docs/memory/tiered-retrieval.md` — Understanding the memory system (why it works + tweaking context budget)
- `docs/voice/setup-tts.md` — Configuring voice output (pyttsx3 vs ElevenLabs trade-offs)
- `docs/skills/`` — Copies of each agent as standalone skills (import directly into your own projects)

This is the opposite of a black-box API. Everything is inspectable, copyable, and adaptable.

---

## Verification

- **Roll call test:** run CLI, type `"Jarvis initiate a roll call"` → all 7 agents respond, 0 API tokens consumed for the roll call itself
- **Routing test:** type `"what's friday up to"` → Friday agent is invoked, web search fires
- **Memory test:** state a fact, clear context, ask about it → Memo namespace retrieval brings it back
- **Token budget test:** log context assembly, confirm injected tokens ≤ 2000
- **Voice test:** hold PTT key, speak a command → STT transcribes, TTS responds
- **Compression test:** run compressor manually, verify summary rows created, old rows flagged
