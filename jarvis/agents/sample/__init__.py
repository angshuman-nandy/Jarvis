"""
Sample agent — DEV REFERENCE ONLY.  Not registered (enabled=False).

HOW TO ADD A NEW AGENT
──────────────────────
1.  Copy this folder:   cp -r jarvis/agents/sample jarvis/agents/<name>
2.  Rename & fill in:   replace every "Sample"/"sample" with your agent's name
3.  Define persona:     add a PersonaConfig inline in __init__.py (see template below)
4.  Add tools (opt):    implement executors in tools.py (see sample/tools.py)
5.  Set VoiceConfig:    pick an OpenAI voice + speed that fits the character
6.  Activate:           flip enabled=True and uncomment the import in registry.py

That's it — routing, Haiku classification, and Jarvis delegation wire themselves.
"""

# ── Uncomment and fill in to activate ─────────────────────────────────────────

# from ...config.personas import PersonaConfig
# from ..registry import AgentSpec, ToolSpec, VoiceConfig, register
# from .tools import sample_tool_exec
#
# PERSONA = PersonaConfig(
#     name     = "Sample",
#     character= (
#         "Brief personality description — who this agent is and how they carry themselves."
#     ),
#     style    = (
#         "How they communicate: tone, format preferences, length, explicit do/don't rules."
#     ),
#     capabilities = [
#         "Primary thing this agent is good at",
#         "Secondary capability",
#     ],
#     guardrails = [
#         "Hard limit — what this agent must never do",
#         "Another guardrail if needed",
#     ],
#     introductions = [
#         "Sample online. Ready when you are.",
#         "Sample here. What do you need?",
#     ],
# )
#
# register(AgentSpec(
#     namespace   = "sample",           # lowercase, one word — used in routing + DB
#     name        = "Sample",           # display name shown in the UI
#     description = (
#         "One-line description shown to the Haiku router to decide when to delegate here."
#     ),
#     persona     = PERSONA,
#     enabled     = True,               # set False to keep defined but inactive
#
#     # ── Voice ──────────────────────────────────────────────────────────────
#     # openai_voice : alloy | echo | fable | onyx | nova | shimmer
#     # openai_speed : 0.25–4.0  (1.0 = normal pace)
#     # say_voice    : macOS `say -v` name — used when OpenAI key is not set
#     # say_rate     : words per minute for macOS `say -r`
#     voice       = VoiceConfig(
#         openai_voice  = "alloy",      # neutral, balanced
#         openai_speed  = 1.0,
#         say_voice     = "Samantha",
#         say_rate      = 175,
#     ),
#
#     # ── Tools (optional) ───────────────────────────────────────────────────
#     tools       = [
#         ToolSpec(
#             name         = "sample_tool",
#             description  = "What this tool does (shown to the LLM to decide when to call it).",
#             input_schema = {
#                 "type": "object",
#                 "properties": {
#                     "param": {
#                         "type": "string",
#                         "description": "Meaning of this parameter.",
#                     },
#                 },
#                 "required": ["param"],
#             },
#             executor = sample_tool_exec,
#         ),
#         # Add more ToolSpec entries here for additional tools.
#     ],
# ))
