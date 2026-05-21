import { memo } from 'react';
import { AGENTS } from '../data/agents.js';
import { HudPanel } from './HudPanel.jsx';

function Meter({ value, max, color, label, sublabel }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ width: '100%', marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.1em' }}>
        <span style={{ color: 'var(--fg-dim)' }}>{label}</span>
        <span style={{ color }}>{sublabel}</span>
      </div>
      <div style={{ width: '100%', height: 6, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--line)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: `linear-gradient(90deg,${color},${color}aa)`, boxShadow: `0 0 8px -1px ${color}` }} />
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),var(--line) calc(10% - 1px) 10%)', opacity: 0.5 }} />
      </div>
    </div>
  );
}

export const TokenMeter = memo(function TokenMeter({ sessionTokens, tokenByAgent }) {
  const agents = AGENTS.filter(a => (tokenByAgent?.[a.id] || 0) > 0);
  const maxTok = Math.max(...agents.map(a => tokenByAgent[a.id]), 1);
  const usd = (sessionTokens * 0.000003).toFixed(3);
  const contextCap = 2000;
  const contextUsed = Math.min(Math.floor(sessionTokens / 4), contextCap);

  return (
    <HudPanel title="TOKEN METER" code="SESSION" accent="var(--accent-2)">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 28, color: 'var(--accent-2)', textShadow: '0 0 14px var(--accent-2)', fontWeight: 600, letterSpacing: '0.04em' }}>
          {sessionTokens.toLocaleString()}
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.16em' }}>
          TOK · ${usd}
        </span>
      </div>
      <Meter value={contextUsed} max={contextCap} color="var(--accent-2)" label="CONTEXT BUDGET" sublabel={`${contextUsed.toLocaleString()} / ${contextCap.toLocaleString()}`} />
      <Meter value={0} max={100} color="var(--accent)" label="CACHE HIT RATE" sublabel="—" />
      {agents.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
          {agents.map(a => {
            const tok = tokenByAgent[a.id] || 0;
            const pct = Math.min(100, (tok / maxTok) * 100);
            return (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--mono)', fontSize: 10 }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: a.accent, boxShadow: `0 0 6px ${a.accent}`, flexShrink: 0 }} />
                <span style={{ flex: 1, color: 'var(--fg)' }}>{a.name}</span>
                <span style={{ color: 'var(--fg-dim)' }}>{tok.toLocaleString()}</span>
                <div style={{ width: 60, height: 4, background: 'rgba(255,255,255,0.04)' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: a.accent, boxShadow: `0 0 6px ${a.accent}` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </HudPanel>
  );
});
