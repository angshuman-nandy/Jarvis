"""
Jarvis Agent Tracing Dashboard
Run with: jarvis dashboard
"""
from __future__ import annotations

import asyncio
import json
import time
from datetime import datetime
from pathlib import Path

import plotly.graph_objects as go
import streamlit as st

# ── DB path ───────────────────────────────────────────────────────────────────

_DEFAULT_DB = str(Path(__file__).parent.parent.parent / "data" / "jarvis.db")


def _db_path() -> str:
    import sys
    args = sys.argv
    try:
        idx = args.index("--db")
        return args[idx + 1]
    except (ValueError, IndexError):
        return _DEFAULT_DB


# ── Async DB helpers (run sync via asyncio) ───────────────────────────────────

def _run(coro):
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            import concurrent.futures
            with concurrent.futures.ThreadPoolExecutor() as pool:
                future = pool.submit(asyncio.run, coro)
                return future.result()
        return loop.run_until_complete(coro)
    except RuntimeError:
        return asyncio.run(coro)


@st.cache_data(ttl=3)
def load_sessions(db: str):
    from jarvis.memory.store import MemoryStore
    store = MemoryStore(db)
    async def _():
        await store.init_db()
        rows = await store.get_sessions()
        await store.close()
        return rows
    return _run(_())


@st.cache_data(ttl=3)
def load_traces(db: str, session_id: str | None):
    from jarvis.memory.store import MemoryStore
    store = MemoryStore(db)
    async def _():
        await store.init_db()
        rows = await store.get_traces(session_id=session_id or None, limit=300)
        await store.close()
        return rows
    return _run(_())


@st.cache_data(ttl=3)
def load_stats(db: str, session_id: str | None):
    from jarvis.memory.store import MemoryStore
    store = MemoryStore(db)
    async def _():
        await store.init_db()
        stats = await store.get_trace_stats(session_id=session_id or None)
        await store.close()
        return stats
    return _run(_())


# ── Colour maps ───────────────────────────────────────────────────────────────

_AGENT_COLORS = {
    "jarvis":    "#6366f1",
    "friday":    "#f59e0b",
    "saturday":  "#10b981",
    "monday":    "#3b82f6",
    "wednesday": "#8b5cf6",
    "thursday":  "#ef4444",
    "sunday":    "#ec4899",
    "roll_call": "#64748b",
}

_METHOD_COLORS = {
    "haiku":           "#3b82f6",
    "sticky":          "#10b981",
    "regex_explicit":  "#f59e0b",
    "regex_roll_call": "#8b5cf6",
    "forget":          "#ef4444",
}

_METHOD_LABELS = {
    "haiku":           "🤖 Haiku",
    "sticky":          "🔗 Sticky",
    "regex_explicit":  "📛 Explicit name",
    "regex_roll_call": "📣 Roll call",
    "forget":          "🗑 Forget",
}

_ALL_AGENTS = ["jarvis", "friday", "saturday", "monday", "wednesday", "thursday", "sunday"]


# ── Sankey diagram ────────────────────────────────────────────────────────────

def _sankey(stats: dict) -> go.Figure:
    node_labels = ["You", "Supervisor"] + [a.capitalize() for a in _ALL_AGENTS]
    node_colors = (
        ["#94a3b8", "#1e293b"]
        + [_AGENT_COLORS.get(a, "#94a3b8") for a in _ALL_AGENTS]
    )

    agent_idx = {a: i + 2 for i, a in enumerate(_ALL_AGENTS)}
    supervisor_idx = 1
    user_idx = 0

    sources, targets, values, link_colors, link_labels = [], [], [], [], []

    by_agent = stats.get("by_agent", {})
    total_calls = sum(v["calls"] for v in by_agent.values())

    # User → Supervisor
    if total_calls:
        sources.append(user_idx)
        targets.append(supervisor_idx)
        values.append(total_calls)
        link_colors.append("rgba(148,163,184,0.4)")
        link_labels.append(f"{total_calls} messages")

    # Supervisor → each agent, coloured by dominant routing method
    for agent, data in by_agent.items():
        idx = agent_idx.get(agent)
        if idx is None:
            continue
        for method, count in data.get("by_method", {}).items():
            color = _METHOD_COLORS.get(method, "#94a3b8")
            r, g, b = int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)
            sources.append(supervisor_idx)
            targets.append(idx)
            values.append(count)
            link_colors.append(f"rgba({r},{g},{b},0.5)")
            link_labels.append(f"{method} → {agent} ({count}×)")

    fig = go.Figure(go.Sankey(
        arrangement="snap",
        node=dict(
            pad=20,
            thickness=24,
            line=dict(color="black", width=0.5),
            label=node_labels,
            color=node_colors,
        ),
        link=dict(
            source=sources,
            target=targets,
            value=values,
            color=link_colors,
            label=link_labels,
        ),
    ))
    fig.update_layout(
        margin=dict(l=0, r=0, t=10, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        font=dict(size=13),
        height=420,
    )
    return fig


# ── Token bar chart ───────────────────────────────────────────────────────────

def _token_chart(stats: dict) -> go.Figure:
    by_agent = stats.get("by_agent", {})
    agents = sorted(by_agent.keys(), key=lambda a: by_agent[a]["tokens"], reverse=True)
    tokens = [by_agent[a]["tokens"] for a in agents]
    colors = [_AGENT_COLORS.get(a, "#94a3b8") for a in agents]

    fig = go.Figure(go.Bar(
        x=tokens,
        y=[a.capitalize() for a in agents],
        orientation="h",
        marker_color=colors,
        text=tokens,
        textposition="outside",
    ))
    fig.update_layout(
        margin=dict(l=0, r=60, t=10, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        xaxis_title="Tokens used",
        height=max(200, len(agents) * 52),
        showlegend=False,
    )
    return fig


# ── Call count pie ────────────────────────────────────────────────────────────

def _call_pie(stats: dict) -> go.Figure:
    by_agent = stats.get("by_agent", {})
    agents = [a for a in by_agent if by_agent[a]["calls"] > 0]
    counts = [by_agent[a]["calls"] for a in agents]
    colors = [_AGENT_COLORS.get(a, "#94a3b8") for a in agents]

    fig = go.Figure(go.Pie(
        labels=[a.capitalize() for a in agents],
        values=counts,
        marker_colors=colors,
        hole=0.45,
        textinfo="label+percent",
    ))
    fig.update_layout(
        margin=dict(l=0, r=0, t=10, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        showlegend=False,
        height=320,
    )
    return fig


# ── Agent treemap ────────────────────────────────────────────────────────────

def _treemap(stats: dict) -> go.Figure:
    """Hierarchical treemap: All → Agent → Routing Method, sized by call count."""
    by_agent = stats.get("by_agent", {})

    ids = ["__root__"]
    labels = ["All Messages"]
    parents = [""]
    values = [0]
    colors = ["#1e293b"]

    for agent, data in by_agent.items():
        if not data["calls"]:
            continue
        agent_id = f"a::{agent}"
        ids.append(agent_id)
        labels.append(agent.capitalize())
        parents.append("__root__")
        values.append(data["calls"])
        colors.append(_AGENT_COLORS.get(agent, "#94a3b8"))

        for method, count in data.get("by_method", {}).items():
            if not count:
                continue
            ids.append(f"m::{agent}::{method}")
            labels.append(_METHOD_LABELS.get(method, method))
            parents.append(agent_id)
            values.append(count)
            colors.append(_METHOD_COLORS.get(method, "#94a3b8"))

    fig = go.Figure(go.Treemap(
        ids=ids,
        labels=labels,
        parents=parents,
        values=values,
        marker=dict(colors=colors, line=dict(width=2, color="#0f172a")),
        textinfo="label+value+percent parent",
        branchvalues="total",
        hovertemplate="<b>%{label}</b><br>Calls: %{value}<br>%{percentParent:.1%} of parent<extra></extra>",
    ))
    fig.update_layout(
        margin=dict(l=0, r=0, t=10, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        height=480,
    )
    return fig


# ── Conversation swimlane tree ────────────────────────────────────────────────

def _conversation_tree(traces: list[dict]) -> go.Figure:
    """Swimlane timeline — each turn is a node in its agent's lane, connected in order."""
    if not traces:
        return go.Figure()

    ordered = list(reversed(traces))  # oldest first
    agent_x = {a: i for i, a in enumerate(_ALL_AGENTS)}

    node_x, node_y, node_color, node_hover = [], [], [], []
    edge_x, edge_y = [], []
    prev = None

    for i, t in enumerate(ordered):
        agent = t["target_agent"]
        x = agent_x.get(agent, len(_ALL_AGENTS))
        y = -i
        node_x.append(x)
        node_y.append(y)
        node_color.append(_AGENT_COLORS.get(agent, "#94a3b8"))

        ts = datetime.fromtimestamp(t["created_at"]).strftime("%H:%M:%S")
        method_label = _METHOD_LABELS.get(t["routing_method"], t["routing_method"])
        preview = t["user_input"][:60] + ("…" if len(t["user_input"]) > 60 else "")
        resp = t.get("response_preview", "")
        resp_line = (
            f"<br><b>Reply:</b> {resp[:80]}…" if len(resp) > 80
            else (f"<br><b>Reply:</b> {resp}" if resp else "")
        )
        node_hover.append(
            f"<b>{agent.capitalize()}</b>  {ts}<br>"
            f"Routing: {method_label} · {t['tokens_used']} tokens<br>"
            f"<b>You:</b> {preview}{resp_line}"
        )

        if prev is not None:
            edge_x += [prev[0], x, None]
            edge_y += [prev[1], y, None]
        prev = (x, y)

    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=edge_x, y=edge_y,
        mode="lines",
        line=dict(color="#475569", width=1.5, dash="dot"),
        hoverinfo="none",
        showlegend=False,
    ))
    fig.add_trace(go.Scatter(
        x=node_x, y=node_y,
        mode="markers",
        marker=dict(size=18, color=node_color, line=dict(width=2, color="#0f172a")),
        hovertext=node_hover,
        hoverinfo="text",
        showlegend=False,
    ))

    fig.update_xaxes(
        tickmode="array",
        tickvals=list(range(len(_ALL_AGENTS))),
        ticktext=[a.capitalize() for a in _ALL_AGENTS],
        showgrid=True,
        gridcolor="#1e293b",
        zeroline=False,
        fixedrange=True,
        range=[-0.5, len(_ALL_AGENTS) - 0.5],
    )
    fig.update_yaxes(visible=False)
    fig.update_layout(
        margin=dict(l=10, r=10, t=40, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(15,23,42,0.4)",
        height=max(300, len(ordered) * 40 + 80),
        hovermode="closest",
    )
    return fig


# ── App ───────────────────────────────────────────────────────────────────────

def main():
    st.set_page_config(
        page_title="Jarvis — Agent Tracer",
        page_icon="⬡",
        layout="wide",
    )

    db = _db_path()

    # ── Sidebar ───────────────────────────────────────────────────────────────
    with st.sidebar:
        st.markdown("## ⬡ Jarvis Tracer")
        st.caption(f"`{db}`")
        st.divider()

        sessions = load_sessions(db)
        session_options = {"All sessions": None}
        for s in sessions:
            dt = datetime.fromtimestamp(s["created_at"]).strftime("%b %d %H:%M")
            label = f"{s['id'][:8]}… · {dt} · {s['trace_count']} calls"
            session_options[label] = s["id"]

        chosen_label = st.selectbox("Session", list(session_options.keys()))
        session_id = session_options[chosen_label]

        st.divider()
        auto_refresh = st.toggle("Auto-refresh (3s)", value=False)
        if st.button("↺ Refresh now"):
            st.cache_data.clear()
            st.rerun()

        st.divider()
        st.markdown("**Routing method colours**")
        for method, label in _METHOD_LABELS.items():
            color = _METHOD_COLORS[method]
            st.markdown(
                f'<span style="color:{color}">■</span> {label}',
                unsafe_allow_html=True,
            )

    if auto_refresh:
        time.sleep(3)
        st.cache_data.clear()
        st.rerun()

    # ── Load data ─────────────────────────────────────────────────────────────
    traces = load_traces(db, session_id)
    stats = load_stats(db, session_id)

    if not traces:
        st.info("No traces yet — start a conversation with `jarvis run`.")
        return

    by_agent = stats.get("by_agent", {})
    total_calls = sum(v["calls"] for v in by_agent.values())
    total_tokens = sum(v["tokens"] for v in by_agent.values())
    top_agent = max(by_agent, key=lambda a: by_agent[a]["calls"]) if by_agent else "—"

    # ── Stat cards ────────────────────────────────────────────────────────────
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Total calls", total_calls)
    c2.metric("Total tokens", f"{total_tokens:,}")
    c3.metric("Most active agent", top_agent.capitalize())
    c4.metric("Sessions", len(sessions))

    st.divider()

    # ── Tabs ──────────────────────────────────────────────────────────────────
    tab1, tab2, tab3, tab4 = st.tabs(["🔀 Agent Flow", "📊 Token Usage", "📋 Conversation Trace", "🌲 Tree"])

    with tab1:
        st.subheader("Agent routing flow")
        st.caption(
            "Thickness = call frequency · Colour = routing method "
            "(blue=Haiku, green=Sticky, orange=Explicit name, purple=Roll call, red=Forget)"
        )
        st.plotly_chart(_sankey(stats), use_container_width=True)

        st.subheader("Routing method breakdown")
        method_counts: dict[str, int] = {}
        for data in by_agent.values():
            for m, c in data.get("by_method", {}).items():
                method_counts[m] = method_counts.get(m, 0) + c
        cols = st.columns(len(method_counts) or 1)
        for i, (method, count) in enumerate(sorted(method_counts.items(), key=lambda x: -x[1])):
            cols[i].metric(_METHOD_LABELS.get(method, method), count)

    with tab2:
        col_a, col_b = st.columns([3, 2])
        with col_a:
            st.subheader("Tokens per agent")
            st.plotly_chart(_token_chart(stats), use_container_width=True)
        with col_b:
            st.subheader("Calls per agent")
            st.plotly_chart(_call_pie(stats), use_container_width=True)

        st.subheader("Per-agent breakdown")
        rows = []
        for agent, data in sorted(by_agent.items(), key=lambda x: -x[1]["calls"]):
            rows.append({
                "Agent": agent.capitalize(),
                "Calls": data["calls"],
                "Tokens": data["tokens"],
                "Avg tokens/call": round(data["tokens"] / data["calls"]) if data["calls"] else 0,
            })
        if rows:
            st.dataframe(rows, use_container_width=True, hide_index=True)

    with tab3:
        st.subheader("Conversation trace")
        st.caption(f"Showing {len(traces)} most recent turns")

        for t in traces:
            ts = datetime.fromtimestamp(t["created_at"]).strftime("%H:%M:%S")
            agent = t["target_agent"]
            method = t["routing_method"]
            agent_color = _AGENT_COLORS.get(agent, "#94a3b8")
            method_color = _METHOD_COLORS.get(method, "#94a3b8")
            tool_calls = json.loads(t.get("tool_calls") or "[]")

            with st.expander(
                f"`{ts}` · "
                f"**{t['user_input'][:60]}{'…' if len(t['user_input']) > 60 else ''}**",
                expanded=False,
            ):
                col1, col2 = st.columns([1, 2])
                with col1:
                    st.markdown(
                        f'<span style="background:{agent_color};color:white;padding:2px 8px;'
                        f'border-radius:4px;font-size:0.85em">{agent.capitalize()}</span>&nbsp;'
                        f'<span style="background:{method_color};color:white;padding:2px 8px;'
                        f'border-radius:4px;font-size:0.85em">{_METHOD_LABELS.get(method, method)}</span>',
                        unsafe_allow_html=True,
                    )
                    st.caption(f"🪙 {t['tokens_used']} tokens")
                    if tool_calls:
                        st.caption(f"🔍 Searched: {', '.join(tool_calls)}")
                with col2:
                    st.markdown(f"**You:** {t['user_input']}")
                    if t.get("response_preview"):
                        preview = t["response_preview"]
                        st.markdown(f"**{agent.capitalize()}:** {preview}{'…' if len(preview) >= 200 else ''}")


    with tab4:
        st.subheader("Agent hierarchy tree")
        st.caption(
            "Click any agent to drill into its routing methods. "
            "Rectangle size = number of calls."
        )
        st.plotly_chart(_treemap(stats), use_container_width=True)

        st.divider()

        st.subheader("Conversation timeline")
        st.caption(
            "Each ● is a turn, connected in order. "
            "Columns = agent lanes. Hover a node for details."
        )
        st.plotly_chart(_conversation_tree(traces), use_container_width=True)


if __name__ == "__main__":
    main()
