import { memo } from 'react';
import { AGENTS } from '../data/agents.js';

function seed(i) {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function makeBrainDots() {
  const RINGS = [
    { r: 8,  count: 6 },  { r: 16, count: 12 }, { r: 24, count: 18 },
    { r: 32, count: 22 }, { r: 40, count: 26 },  { r: 48, count: 30 },
    { r: 56, count: 32 }, { r: 63, count: 28 },
  ];
  const dots = [];
  let id = 0;
  for (let ri = 0; ri < RINGS.length; ri++) {
    const { r, count } = RINGS[ri];
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2 + (seed(id) - 0.5) * 0.18;
      const rr = r + (seed(id + 1000) - 0.5) * 3.5;
      const x = Math.cos(angle) * rr * 1.06;
      const y = Math.sin(angle) * rr * 0.92;
      if (Math.abs(x) < 2.5 && rr > 14 && rr < 56) { id++; continue; }
      const region = ri <= 1 ? 0 : Math.min(
        Math.floor(((Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI * 2 / 6)) + 1,
        6,
      );
      const isHub = seed(id + 2000) > 0.86;
      dots.push({ x, y, region, size: ri === 0 ? 1.8 : (isHub ? 1.7 : 0.95), ri, hub: isHub, id });
      id++;
    }
  }
  return dots;
}

const DOTS = makeBrainDots();

export const BrainFigure = memo(function BrainFigure({ activeId, agentStates }) {
  const activeIdx = AGENTS.findIndex(a => a.id === activeId);
  const activeAgent = AGENTS[activeIdx] || AGENTS[0];

  // Halo position
  let haloEl;
  if (activeIdx === 0) {
    haloEl = <circle cx="0" cy="0" r="36" fill="url(#brain-core)"
      style={{ animation: 'brain-halo 2.4s ease-in-out infinite' }} />;
  } else {
    const sc = ((activeIdx - 1) + 0.5) * (Math.PI * 2 / 6);
    haloEl = <circle cx={Math.sin(sc) * 38} cy={-Math.cos(sc) * 38} r="34"
      fill={`url(#bh-${activeAgent.id})`}
      style={{ animation: 'brain-halo 2.4s ease-in-out infinite' }} />;
  }

  // Connection lines for hub dots in active sector
  const hubs = DOTS.filter(d => d.region === activeIdx && d.hub);

  return (
    <div style={{ position: 'relative', width: 180, height: 180, flexShrink: 0 }}>
      <svg width="180" height="180" viewBox="-80 -80 160 160" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          {AGENTS.map(a => (
            <radialGradient key={a.id} id={`bh-${a.id}`}>
              <stop offset="0%" stopColor={a.accent} stopOpacity="0.55" />
              <stop offset="60%" stopColor={a.accent} stopOpacity="0.12" />
              <stop offset="100%" stopColor={a.accent} stopOpacity="0" />
            </radialGradient>
          ))}
          <radialGradient id="brain-core">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {haloEl}

        {/* Central fissure */}
        <line x1="0" y1="-58" x2="0" y2="58"
          stroke="var(--fg-dim)" strokeWidth="0.4" strokeDasharray="1 3" opacity="0.4" />

        {/* Connection lines in active sector */}
        {hubs.map((d, i) => (
          <line key={i}
            x1={d.x * 0.15} y1={d.y * 0.15} x2={d.x} y2={d.y}
            stroke={activeAgent.accent} strokeOpacity="0.35" strokeWidth="0.4"
            style={{ animation: `brain-pulse-slow ${(1.2 + (i % 4) * 0.2).toFixed(1)}s ease-in-out infinite` }}
          />
        ))}

        {/* Dots */}
        {DOTS.map((d, i) => {
          const agent = AGENTS[d.region];
          if (!agent) return null;
          const isActive = agent.id === activeId;
          const st = agentStates?.[agent.id]?.state || 'online';
          const opacity = isActive ? 1 : st === 'indexing' ? 0.45 : st === 'online' ? 0.22 : 0.10;
          const r = isActive ? d.size * 1.15 : d.size;
          return (
            <circle key={i} cx={d.x} cy={d.y} r={r}
              fill={agent.accent} opacity={opacity}
              style={isActive ? {
                animation: `brain-pulse-fast ${(1.0 + (i % 7) * 0.13).toFixed(2)}s ease-in-out infinite`,
                filter: `drop-shadow(0 0 2.5px ${agent.accent})`,
              } : { transition: 'opacity 0.6s' }}
            />
          );
        })}

        {/* Orchestrator boundary ring */}
        <circle cx="0" cy="0" r="11" fill="none"
          stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="0.5" strokeDasharray="1 2" />
      </svg>

      {/* JARVIS label */}
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        pointerEvents: 'none',
      }}>
        <div style={{
          fontSize: 9, fontWeight: 700, letterSpacing: '0.28em', fontFamily: 'var(--mono)',
          color: activeId === 'jarvis' ? 'var(--accent)' : 'var(--fg)',
          textShadow: activeId === 'jarvis' ? '0 0 10px var(--accent)' : '0 0 6px rgba(0,0,0,0.6)',
        }}>
          JARVIS
        </div>
      </div>
    </div>
  );
});
