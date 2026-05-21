// BrainFigure — dotted neural cluster at the heart of the Arc Reactor.
//
// 7 sectors total, one per agent. Jarvis (the orchestrator) owns the
// innermost core; the 6 other agents own 60° outer wedges. The wedge that
// belongs to the currently-active agent lights up in that agent's accent
// color while the others stay dim — like neurons firing in a brain region.
//
// Layout is deterministic (seeded pseudo-random for organic distribution).

function makeBrainDots() {
  const dots = [];
  const seed = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  let id = 0;
  // Concentric rings — count tuned for even density
  const RINGS = [
    { r: 8,  count: 6  },
    { r: 16, count: 12 },
    { r: 24, count: 18 },
    { r: 32, count: 22 },
    { r: 40, count: 26 },
    { r: 48, count: 30 },
    { r: 56, count: 32 },
    { r: 63, count: 28 },  // thinner outer halo
  ];
  for (let ri = 0; ri < RINGS.length; ri++) {
    const { r, count } = RINGS[ri];
    for (let k = 0; k < count; k++) {
      const baseAngle = (k / count) * Math.PI * 2;
      const jitterA = (seed(id) - 0.5) * 0.18;
      const jitterR = (seed(id + 1000) - 0.5) * 3.5;
      const angle = baseAngle + jitterA;
      // squash slightly into a horizontal oval (brain-ish)
      const ox = 1.06, oy = 0.92;
      const rr = r + jitterR;
      const x = Math.cos(angle) * rr * ox;
      const y = Math.sin(angle) * rr * oy;

      // Hemisphere fissure: slim gap along the vertical center line
      if (Math.abs(x) < 2.5 && rr > 14 && rr < 56) { id++; continue; }

      // Region:
      //  ringIdx 0..1  → Jarvis (center)
      //  ringIdx >=2   → 6 outer sectors by angle (60° each), from top clockwise
      let region;
      if (ri <= 1) {
        region = 0;
      } else {
        // Angle measured clockwise from top. atan2(y,x) returns -π..π with 0 at right.
        const fromTop = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
        const sectorIdx = Math.floor((fromTop / (Math.PI * 2)) * 6);
        region = sectorIdx + 1; // shift past Jarvis (index 0)
      }

      // Size: occasional "hub" dots are larger
      const isHub = seed(id + 2000) > 0.86;
      const size = ri === 0 ? 1.8 : (isHub ? 1.7 : 0.95);

      dots.push({ x, y, region, size, ringIdx: ri, hub: isHub });
      id++;
    }
  }
  return dots;
}

// Cache dots — same every render
const BRAIN_DOTS = (typeof window !== 'undefined') ? makeBrainDots() : [];

function BrainFigure({ activeId, size = 180 }) {
  // Map id -> agent for opacity / glow
  const stateOpacity = (agentId) => {
    if (agentId === activeId) return 1.0;
    // ambient: agents with `online` state show faintly, idle is barely visible
    const a = AGENTS.find(x => x.id === agentId);
    if (!a) return 0.12;
    if (a.state === 'indexing') return 0.45;
    if (a.state === 'online') return 0.22;
    return 0.10;
  };

  const vb = 80;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <style>{`
        @keyframes brain-pulse-fast {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%      { opacity: 0.55; transform: scale(0.92); }
        }
        @keyframes brain-pulse-slow {
          0%, 100% { opacity: 0.9; }
          50%      { opacity: 0.55; }
        }
        @keyframes brain-halo {
          0%, 100% { opacity: 0.25; transform: scale(1); }
          50%      { opacity: 0.55; transform: scale(1.08); }
        }
        @keyframes brain-fissure {
          0%, 100% { opacity: 0.35; }
          50%      { opacity: 0.7; }
        }
      `}</style>

      <svg
        width={size} height={size}
        viewBox={`${-vb} ${-vb} ${vb*2} ${vb*2}`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          {AGENTS.map(a => (
            <radialGradient key={a.id} id={`brain-halo-${a.id}`}>
              <stop offset="0%"  stopColor={a.accent} stopOpacity="0.55"/>
              <stop offset="60%" stopColor={a.accent} stopOpacity="0.12"/>
              <stop offset="100%" stopColor={a.accent} stopOpacity="0"/>
            </radialGradient>
          ))}
          <radialGradient id="brain-core">
            <stop offset="0%"  stopColor="var(--accent)" stopOpacity="0.35"/>
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/>
          </radialGradient>
        </defs>

        {/* Halo behind the active sector */}
        {(() => {
          const a = AGENTS.find(x => x.id === activeId);
          if (!a) return null;
          const idx = AGENTS.indexOf(a);
          if (idx === 0) {
            // Jarvis at center
            return <circle cx="0" cy="0" r="36" fill="url(#brain-core)" style={{ animation: 'brain-halo 2.4s ease-in-out infinite' }}/>;
          }
          // sectorIdx = idx - 1 (0..5)
          const sectorCenterFromTop = ((idx - 1) + 0.5) * (Math.PI * 2 / 6);
          // Convert to SVG coords: 0° from top is up (-y).
          const hx = Math.sin(sectorCenterFromTop) * 38;
          const hy = -Math.cos(sectorCenterFromTop) * 38;
          return (
            <circle
              cx={hx} cy={hy} r="34"
              fill={`url(#brain-halo-${a.id})`}
              style={{ animation: 'brain-halo 2.4s ease-in-out infinite' }}
            />
          );
        })()}

        {/* Faint central fissure */}
        <line x1="0" y1="-58" x2="0" y2="58" stroke="var(--fg-dim)" strokeWidth="0.4" strokeDasharray="1 3" opacity="0.4"/>

        {/* Connection lines: in the active sector, draw faint lines from center outward to hub dots */}
        {(() => {
          const a = AGENTS.find(x => x.id === activeId);
          if (!a) return null;
          const idx = AGENTS.indexOf(a);
          const hubs = BRAIN_DOTS.filter(d => d.region === idx && d.hub);
          return hubs.map((d, i) => (
            <line
              key={i}
              x1={d.x * 0.15} y1={d.y * 0.15}
              x2={d.x} y2={d.y}
              stroke={a.accent} strokeOpacity="0.35" strokeWidth="0.4"
              style={{ animation: `brain-pulse-slow ${1.2 + (i % 4) * 0.2}s ease-in-out infinite` }}
            />
          ));
        })()}

        {/* Dots */}
        {BRAIN_DOTS.map((d, i) => {
          const agent = AGENTS[d.region];
          if (!agent) return null;
          const isActive = agent.id === activeId;
          const opacity = stateOpacity(agent.id);
          return (
            <circle
              key={i}
              cx={d.x} cy={d.y}
              r={isActive ? d.size * 1.15 : d.size}
              fill={isActive ? agent.accent : agent.accent}
              opacity={opacity}
              style={{
                animation: isActive
                  ? `brain-pulse-fast ${1.0 + (i % 7) * 0.13}s ease-in-out infinite`
                  : 'none',
                filter: isActive ? `drop-shadow(0 0 2.5px ${agent.accent})` : 'none',
                transition: 'opacity 0.6s, r 0.4s',
              }}
            />
          );
        })}

        {/* Inner clear ring border — a hint of the orchestrator boundary */}
        <circle cx="0" cy="0" r="11" fill="none" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="0.5" strokeDasharray="1 2"/>
      </svg>

      {/* Center label */}
      <div style={{
        position: 'absolute', inset: 0, display: 'flex',
        alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
      }}>
        <div style={{
          fontSize: 9, fontWeight: 700, letterSpacing: '0.28em',
          fontFamily: 'var(--mono)',
          color: activeId === 'jarvis' ? 'var(--accent)' : 'var(--fg)',
          textShadow: activeId === 'jarvis' ? '0 0 10px var(--accent)' : '0 0 6px rgba(0,0,0,0.6)',
        }}>
          JARVIS
        </div>
      </div>
    </div>
  );
}

window.BrainFigure = BrainFigure;
