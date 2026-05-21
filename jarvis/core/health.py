from __future__ import annotations


class AgentHealthMonitor:
    def __init__(self, namespaces: list[str]):
        # all agents start healthy
        self._statuses: dict[str, str] = {ns: "healthy" for ns in namespaces}

    def mark_healthy(self, namespace: str) -> None:
        self._statuses[namespace] = "healthy"

    def mark_unresponsive(self, namespace: str) -> None:
        self._statuses[namespace] = "unresponsive"

    def all_statuses(self) -> dict[str, str]:
        return dict(self._statuses)

    def status_summary(self) -> str:
        bad = [ns for ns, s in self._statuses.items() if s != "healthy"]
        if not bad:
            return "All agents online."
        return "Unresponsive: " + ", ".join(sorted(bad))
