# Jarvis — AI Assistant

A personal multi-agent AI assistant with persona-driven sub-agents, tiered memory, and a text CLI (voice + dashboard planned).

## Stack

- **LLM:** Claude Sonnet 4.6 (agents), Haiku 4.5 (routing)
- **Embeddings:** `all-MiniLM-L6-v2` (local, no API cost)
- **Storage:** SQLite via `aiosqlite`
- **Web search:** DuckDuckGo (default, free) / Serper.dev (optional)
- **CLI:** Typer + Rich
- **Voice:** faster-whisper (STT) + pyttsx3 (TTS) — planned
- **Dashboard:** FastAPI + WebSocket — planned

## Agents

| Name | Role |
|---|---|
| Jarvis | Orchestrator, general chat, command routing |
| Friday | Web research and news |
| Saturday | Calendar and scheduling |
| Monday | Code generation and shell commands |
| Wednesday | Personal notes and knowledge recall |
| Thursday | Smart home (Home Assistant) |
| Sunday | Movie, series, and food recommendations |

## Setup

```bash
# Install dependencies
pip install -e .

# Copy and fill in credentials
cp .env.example .env
# Required: ANTHROPIC_API_KEY
# Optional: SERPER_API_KEY, ELEVENLABS_API_KEY, HOME_ASSISTANT_TOKEN, etc.
```

## Running

```bash
# Interactive chat
jarvis chat

# Roll call (lists all agents, 0 API tokens)
jarvis roll-call
```

## Project Structure

```
jarvis/
├── agents/       # One file per agent
├── core/         # Orchestrator, router, base agent, session
├── memory/       # SQLite store, embeddings, tiered retriever
├── tools/        # Web search, shell runner, HA client, calendar client
├── config/       # Settings (Pydantic), agent personas
├── voice/        # STT, TTS, push-to-talk (planned)
├── ui/           # FastAPI dashboard (planned)
└── cli/          # Typer entry point
data/             # jarvis.db + model cache (gitignored)
```

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `SERPER_API_KEY` | No | Serper.dev — upgrades search to Google results |
| `ELEVENLABS_API_KEY` | No | ElevenLabs TTS voice |
| `HOME_ASSISTANT_URL` | No | Home Assistant base URL |
| `HOME_ASSISTANT_TOKEN` | No | HA long-lived access token |
| `GOOGLE_CALENDAR_CREDENTIALS_PATH` | No | Path to Google OAuth credentials JSON |
| `OBSIDIAN_VAULT_PATH` | No | Obsidian vault for second-brain integration |
| `DB_PATH` | No | SQLite path (default: `data/jarvis.db`) |
| `MODEL_CACHE_DIR` | No | Embedding model cache (default: `data/models`) |
