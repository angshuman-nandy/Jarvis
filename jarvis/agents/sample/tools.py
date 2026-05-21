"""
Sample tool executor — DEV REFERENCE ONLY.

HOW TO ADD A TOOL
─────────────────
1.  Implement the heavy logic in jarvis/tools/<name>.py
2.  Import it here and call it from the executor below
3.  Wire the ToolSpec in __init__.py

The executor signature is always:
    async def <name>_exec(inp: dict) -> str

`inp` is the raw tool_use input dict from the LLM.
Return a plain string — it is fed back as the tool_result content.
"""

# ── Uncomment and fill in to activate ─────────────────────────────────────────

# async def sample_tool_exec(inp: dict) -> str:
#     """Thin wrapper — put the real logic in jarvis/tools/sample_tool.py."""
#     from ...tools.sample_tool import run_sample_tool
#     param = inp.get("param", "")
#     return await run_sample_tool(param)
