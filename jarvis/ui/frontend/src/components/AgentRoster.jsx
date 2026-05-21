import { memo } from 'react';
import { AGENTS } from '../data/agents.js';
import { HudPanel } from './HudPanel.jsx';
import { AgentBadge } from './AgentBadge.jsx';

function StatusDot({ state }) {
  const colors = { online: 'var(--accent)', busy: '#FFB85C', idle: 'var(--fg-dim)', indexing: '#FF7CC4' };
  const color = colors[state] || 'var(--fg-dim)';
  return (
    <span style={{
      display: 'inline-block', width: 6, height: 6, borderRadius: '50%',
      background: color, boxShadow: `0 0 8px ${color}`, flexShrink: 0,
      animation: (state === 'busy' || state === 'indexing') ? 'hud-pulse 1.4s ease-in-out infinite' : 'none',
    }} />
  );
}

export const AgentRoster = memo(function AgentRoster({ activeId, agentStates, onSelect }) {
  return (
    <HudPanel title="AGENT ROSTER" code="07 / 07">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {AGENTS.map(agent => {
          const rs = agentStates?.[agent.id] || {};
          const state = rs.state || 'online';
          const task = rs.task || '—';
          const isActive = agent.id === activeId;
          const isBusy = state === 'busy';
          const stateColors = { online: 'var(--accent)', busy: '#FFB85C', idle: 'var(--fg-dim)', indexing: '#FF7CC4' };
          const sc = stateColors[state] || 'var(--fg-dim)';
          return (
            <div key={agent.id}
              onClick={() => onSelect?.(agent.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '6px 8px', cursor: 'pointer',
                background: (isBusy || isActive) ? `linear-gradient(90deg,${agent.accent}11,transparent)` : 'transparent',
                borderLeft: `2px solid ${agent.accent}`,
                transition: 'background 0.3s',
              }}>
              <AgentBadge agent={agent} size={32} active={isActive} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.14em', color: agent.accent, fontWeight: 600 }}>
                    {agent.name}
                  </span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)' }}>{agent.code}</span>
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {task}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <StatusDot state={state} />
                <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: sc, letterSpacing: '0.1em' }}>
                  {state.toUpperCase()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </HudPanel>
  );
});
