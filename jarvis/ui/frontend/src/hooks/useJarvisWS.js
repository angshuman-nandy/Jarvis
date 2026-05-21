import { useReducer, useEffect, useRef, useCallback } from 'react';
import { AGENTS, AGENT_MAP } from '../data/agents.js';

const initialAgentStates = Object.fromEntries(
  AGENTS.map(a => [a.id, { state: 'online', task: 'standby · awaiting input' }])
);

const initialState = {
  activeId: 'jarvis',
  agentStates: initialAgentStates,
  transcript: [],
  routingLines: [],
  sessionTokens: 0,
  tokenByAgent: Object.fromEntries(AGENTS.map(a => [a.id, 0])),
  latencyMs: 0,
  confidence: '—',
  isProcessing: false,
  lastInput: '',
  sessionInfo: { id: '', startedAt: Date.now() / 1000 },
  wsStatus: 'connecting',
  voiceState: 'idle',   // idle | listening | recording | processing | speaking
};

function ts() {
  return new Date().toTimeString().slice(0, 8);
}

function reducer(state, action) {
  const msg = action.msg;

  switch (msg.type) {
    case 'session_info':
      return {
        ...state,
        sessionInfo: { id: msg.session_id, startedAt: msg.started_at },
        wsStatus: 'open',
      };

    case 'transcript_add':
      return {
        ...state,
        transcript: [...state.transcript, msg.turn],
        lastInput: msg.turn.kind === 'user' ? msg.turn.text : state.lastInput,
        isProcessing: msg.turn.kind === 'user',
      };

    case 'routing_update': {
      const newStates = { ...state.agentStates };
      // Reset previous busy agent
      for (const id in newStates) {
        if (newStates[id].state === 'busy') {
          newStates[id] = { ...newStates[id], state: 'online' };
        }
      }
      newStates[msg.agent_id] = {
        ...(newStates[msg.agent_id] || {}),
        state: 'busy',
        task: 'processing…',
      };
      return { ...state, activeId: msg.agent_id, agentStates: newStates };
    }

    case 'stream_start': {
      const streamingTurn = {
        ts: msg.ts || ts(),
        kind: 'agent',
        agent: msg.agent_id,
        text: '',
        streaming: true,
      };
      return {
        ...state,
        activeId: msg.agent_id,
        transcript: [...state.transcript, streamingTurn],
      };
    }

    case 'token': {
      const transcript = [...state.transcript];
      const last = transcript[transcript.length - 1];
      if (last && last.streaming) {
        transcript[transcript.length - 1] = { ...last, text: last.text + msg.text };
        return { ...state, transcript };
      }
      return state;
    }

    case 'tool_call': {
      const turn = {
        ts: msg.ts || ts(),
        kind: 'tool',
        agent: msg.agent_id,
        text: msg.call,
      };
      return { ...state, transcript: [...state.transcript, turn] };
    }

    case 'done': {
      const newTokenByAgent = { ...state.tokenByAgent };
      const aid = msg.turn.agent;
      newTokenByAgent[aid] = (newTokenByAgent[aid] || 0) + (msg.tokens || 0);

      const newAgentStates = { ...state.agentStates };
      newAgentStates[aid] = {
        ...(newAgentStates[aid] || {}),
        state: 'online',
        task: `replied · ${msg.tokens || 0} tok`,
      };

      // Replace streaming turn if present, otherwise append
      const prevTranscript = state.transcript;
      const lastIdx = prevTranscript.length - 1;
      const newTranscript =
        lastIdx >= 0 && prevTranscript[lastIdx].streaming
          ? [...prevTranscript.slice(0, lastIdx), { ...msg.turn }]
          : [...prevTranscript, msg.turn];

      return {
        ...state,
        transcript: newTranscript,
        agentStates: newAgentStates,
        sessionTokens: state.sessionTokens + (msg.tokens || 0),
        tokenByAgent: newTokenByAgent,
        latencyMs: msg.latency_ms || 0,
        confidence: '0.92',
        isProcessing: false,
        routingLines: msg.routing_lines || state.routingLines,
      };
    }

    case 'error':
      return {
        ...state,
        isProcessing: false,
        transcript: [
          ...state.transcript,
          { ts: ts(), kind: 'system', agent: 'jarvis', text: `Error: ${msg.message}` },
        ],
      };

    case 'voice_state':
      return { ...state, voiceState: msg.state || 'idle' };

    case 'voice_transcript':
      return {
        ...state,
        lastInput: msg.text,
      };

    case 'ws_status':
      return { ...state, wsStatus: msg.status };

    case 'set_active':
      return { ...state, activeId: msg.agentId };

    default:
      return state;
  }
}

export function useJarvisWS(sessionId) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  useEffect(() => {
    let destroyed = false;

    function connect() {
      if (destroyed) return;
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws/${sessionId}`;
      console.log('[jarvis] connecting to', url);
      const ws = new WebSocket(url);

      ws.onopen = () => {
        console.log('[jarvis] ws open');
        dispatch({ msg: { type: 'ws_status', status: 'open' } });
      };
      ws.onclose = () => {
        console.log('[jarvis] ws closed — reconnecting in 2s');
        dispatch({ msg: { type: 'ws_status', status: 'closed' } });
        dispatch({ msg: { type: 'voice_state', state: 'idle' } });
        if (!destroyed) reconnectTimer.current = setTimeout(connect, 2000);
      };
      ws.onerror = (e) => {
        console.error('[jarvis] ws error', e);
        dispatch({ msg: { type: 'ws_status', status: 'error' } });
      };
      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          console.log('[jarvis] recv:', msg.type, msg.state ?? '');
          dispatch({ msg });
        } catch (err) {
          console.error('[jarvis] parse error', err);
        }
      };

      wsRef.current = ws;
    }

    connect();

    return () => {
      destroyed = true;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [sessionId]);

  const send = useCallback((msg) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const setActiveAgent = useCallback((agentId) => {
    dispatch({ msg: { type: 'set_active', agentId } });
  }, []);

  const toggleVoice = useCallback((enable) => {
    send({ type: enable ? 'voice_start' : 'voice_stop' });
  }, [send]);

  return { state, send, setActiveAgent, toggleVoice };
}
