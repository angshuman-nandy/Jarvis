"""Friday's tool executors."""


async def web_search_exec(inp: dict) -> str:
    from ...tools.web_search import web_search
    return await web_search(inp.get("query", ""))
