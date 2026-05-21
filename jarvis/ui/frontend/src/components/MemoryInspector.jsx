import { memo } from 'react';
import { HudPanel } from './HudPanel.jsx';

const TIERS = [
  { tier: 'T1', label: 'RECENT',           cap: 800, used: 0, hits: 0 },
  { tier: 'T2', label: 'SEMANTIC',          cap: 600, used: 0, hits: 0 },
  { tier: 'T3', label: 'FACTS (wednesday)', cap: 300, used: 0, hits: 0 },
  { tier: 'T4', label: 'SESSION SUMMARY',   cap: 200, used: 0, hits: 0 },
  { tier: 'T5', label: 'AGENT STATE',       cap: 100, used: 0, hits: 0 },
];

export const MemoryInspector = memo(function MemoryInspector() {
  return (
    <HudPanel title="MEMORY INSPECTOR" code="TIER · 1·2·3">
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.08em' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--fg-dim)', marginBottom: 6 }}>
          <span>SLOT</span><span>CAP</span><span>USED</span><span>HITS</span>
        </div>
        {TIERS.map(m => {
          const pct = m.cap > 0 ? (m.used / m.cap) * 100 : 0;
          return (
            <div key={m.tier} style={{ padding: '4px 0', borderBottom: '1px dashed rgba(255,255,255,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 3 }}>
                <span>
                  <span style={{ color: 'var(--accent)' }}>{m.tier}</span>{' '}
                  <span style={{ color: 'var(--fg)' }}>{m.label}</span>
                </span>
                <span style={{ color: 'var(--fg-dim)' }}>{m.used}/{m.cap} · {m.hits}</span>
              </div>
              <div style={{ height: 3, background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', boxShadow: '0 0 4px var(--accent)' }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ height: 8 }} />
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)' }}>CONTEXT STORE · SQLite</div>
      <div style={{ marginTop: 6, padding: '8px 10px', border: '1px solid var(--line)', background: 'rgba(124,231,255,0.04)', fontFamily: 'var(--mono)', fontSize: 10, lineHeight: 1.5, color: 'var(--fg-dim)', opacity: 0.6 }}>
        Tiered semantic retrieval coming soon…
      </div>
    </HudPanel>
  );
});
