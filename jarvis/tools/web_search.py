from ..config.settings import get_settings

_RESULT_LIMIT = 3
_TOKEN_CAP = 500  # ~2000 chars


def _truncate(text: str) -> str:
    return text[: _TOKEN_CAP * 4] if len(text) > _TOKEN_CAP * 4 else text


async def web_search(query: str) -> str:
    settings = get_settings()
    if settings.serper_api_key:
        return await _serper(query, settings.serper_api_key)
    return await _ddg(query)


async def _serper(query: str, api_key: str) -> str:
    import httpx

    async with httpx.AsyncClient(timeout=10.0) as client:
        r = await client.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            json={"q": query, "num": _RESULT_LIMIT},
        )
        r.raise_for_status()
        data = r.json()

    parts = []
    for item in data.get("organic", [])[:_RESULT_LIMIT]:
        title = item.get("title", "")
        snippet = _truncate(item.get("snippet", ""))
        link = item.get("link", "")
        parts.append(f"**{title}**\n{snippet}\n{link}")

    return "\n\n".join(parts) if parts else "No results found."


async def _ddg(query: str) -> str:
    from duckduckgo_search import DDGS

    parts = []
    with DDGS() as ddgs:
        for r in ddgs.text(query, max_results=_RESULT_LIMIT):
            body = _truncate(r.get("body", ""))
            parts.append(f"**{r['title']}**\n{body}\n{r['href']}")

    return "\n\n".join(parts) if parts else "No results found."
