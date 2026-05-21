CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    created_at REAL NOT NULL,
    metadata TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    agent_namespace TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    text TEXT NOT NULL,
    is_summary INTEGER DEFAULT 0,
    compressed INTEGER DEFAULT 0,
    created_at REAL NOT NULL,
    FOREIGN KEY(session_id) REFERENCES sessions(id)
);

CREATE INDEX IF NOT EXISTS idx_conv_session_ns
    ON conversations(session_id, agent_namespace, created_at DESC);

CREATE TABLE IF NOT EXISTS traces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    user_input TEXT NOT NULL,
    routing_method TEXT NOT NULL,
    target_agent TEXT NOT NULL,
    tokens_used INTEGER DEFAULT 0,
    tool_calls TEXT DEFAULT '[]',
    response_preview TEXT DEFAULT '',
    created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_traces_session ON traces(session_id, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_state (
    session_id TEXT NOT NULL,
    namespace TEXT NOT NULL,
    data TEXT NOT NULL DEFAULT '{}',
    updated_at REAL NOT NULL,
    PRIMARY KEY(session_id, namespace),
    FOREIGN KEY(session_id) REFERENCES sessions(id)
);
