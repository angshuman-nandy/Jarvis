import json
import time
from pathlib import Path
from typing import Optional

import aiosqlite


class MemoryStore:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self._db: Optional[aiosqlite.Connection] = None

    async def init_db(self):
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        schema = (Path(__file__).parent / "schema.sql").read_text()
        self._db = await aiosqlite.connect(self.db_path)
        self._db.row_factory = aiosqlite.Row
        await self._db.executescript(schema)
        await self._db.commit()

    @property
    def db(self) -> aiosqlite.Connection:
        if self._db is None:
            raise RuntimeError("Call init_db() first")
        return self._db

    async def ensure_session(self, session_id: str, metadata: dict = None):
        await self.db.execute(
            "INSERT OR IGNORE INTO sessions(id, created_at, metadata) VALUES (?, ?, ?)",
            (session_id, time.time(), json.dumps(metadata or {})),
        )
        await self.db.commit()

    async def save_turn(self, session_id: str, namespace: str, role: str, text: str) -> int:
        cursor = await self.db.execute(
            "INSERT INTO conversations(session_id, agent_namespace, role, text, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (session_id, namespace, role, text, time.time()),
        )
        await self.db.commit()
        return cursor.lastrowid

    async def session_recent_turns(
        self, session_id: str, limit: int = 20
    ) -> list[dict]:
        """Recent turns across ALL agent namespaces — for cross-agent context."""
        cursor = await self.db.execute(
            "SELECT role, text, agent_namespace FROM conversations "
            "WHERE session_id=? AND compressed=0 "
            "ORDER BY created_at DESC LIMIT ?",
            (session_id, limit),
        )
        rows = await cursor.fetchall()
        return [dict(r) for r in reversed(rows)]

    async def recent_turns(
        self, session_id: str, namespace: str, limit: int = 20
    ) -> list[dict]:
        cursor = await self.db.execute(
            "SELECT role, text FROM conversations "
            "WHERE session_id=? AND agent_namespace=? AND compressed=0 "
            "ORDER BY created_at DESC LIMIT ?",
            (session_id, namespace, limit),
        )
        rows = await cursor.fetchall()
        return [dict(r) for r in reversed(rows)]

    async def save_trace(
        self,
        session_id: str,
        user_input: str,
        routing_method: str,
        target_agent: str,
        tokens_used: int = 0,
        tool_calls: list = None,
        response_preview: str = "",
    ):
        import json
        await self.db.execute(
            "INSERT INTO traces(session_id, user_input, routing_method, target_agent, "
            "tokens_used, tool_calls, response_preview, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (
                session_id,
                user_input[:300],
                routing_method,
                target_agent,
                tokens_used,
                json.dumps(tool_calls or []),
                response_preview[:200],
                time.time(),
            ),
        )
        await self.db.commit()

    async def get_traces(
        self, session_id: str = None, limit: int = 200
    ) -> list[dict]:
        if session_id:
            cursor = await self.db.execute(
                "SELECT * FROM traces WHERE session_id=? ORDER BY created_at DESC LIMIT ?",
                (session_id, limit),
            )
        else:
            cursor = await self.db.execute(
                "SELECT * FROM traces ORDER BY created_at DESC LIMIT ?", (limit,)
            )
        rows = await cursor.fetchall()
        return [dict(r) for r in rows]

    async def get_sessions(self) -> list[dict]:
        cursor = await self.db.execute(
            "SELECT s.id, s.created_at, COUNT(t.id) as trace_count "
            "FROM sessions s LEFT JOIN traces t ON s.id=t.session_id "
            "GROUP BY s.id ORDER BY s.created_at DESC"
        )
        rows = await cursor.fetchall()
        return [dict(r) for r in rows]

    async def get_trace_stats(self, session_id: str = None) -> dict:
        """Aggregated stats for the dashboard."""
        import json
        where = "WHERE session_id=?" if session_id else ""
        args = (session_id,) if session_id else ()

        cursor = await self.db.execute(
            f"SELECT target_agent, routing_method, SUM(tokens_used) as tokens, COUNT(*) as calls "
            f"FROM traces {where} GROUP BY target_agent, routing_method",
            args,
        )
        rows = [dict(r) for r in await cursor.fetchall()]

        agents: dict[str, dict] = {}
        for r in rows:
            a = r["target_agent"]
            if a not in agents:
                agents[a] = {"calls": 0, "tokens": 0, "by_method": {}}
            agents[a]["calls"] += r["calls"]
            agents[a]["tokens"] += r["tokens"] or 0
            agents[a]["by_method"][r["routing_method"]] = r["calls"]

        return {"by_agent": agents, "raw": rows}

    async def clear_namespace_turns(self, session_id: str, namespace: str) -> int:
        """Mark all turns for a namespace as compressed.
        Excluded from recent_turns and session_recent_turns automatically.
        Returns the number of turns cleared.
        """
        cursor = await self.db.execute(
            "UPDATE conversations SET compressed=1 "
            "WHERE session_id=? AND agent_namespace=? AND compressed=0",
            (session_id, namespace),
        )
        await self.db.commit()
        return cursor.rowcount

    async def get_agent_state(self, session_id: str, namespace: str) -> dict:
        cursor = await self.db.execute(
            "SELECT data FROM agent_state WHERE session_id=? AND namespace=?",
            (session_id, namespace),
        )
        row = await cursor.fetchone()
        return json.loads(row["data"]) if row else {}

    async def set_agent_state(self, session_id: str, namespace: str, data: dict):
        await self.db.execute(
            "INSERT OR REPLACE INTO agent_state(session_id, namespace, data, updated_at) "
            "VALUES (?, ?, ?, ?)",
            (session_id, namespace, json.dumps(data), time.time()),
        )
        await self.db.commit()

    async def close(self):
        if self._db:
            await self._db.close()
            self._db = None
