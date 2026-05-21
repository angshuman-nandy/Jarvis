import { memo } from 'react';
import { AGENTS } from '../data/agents.js';
import { BrainFigure } from './BrainFigure.jsx';
import { AgentBadge } from './AgentBadge.jsx';

const ORBIT_R = 168;
const CX = 190;
const CY = 190;
const BADGE_SIZE = 36;

// Circular path for animateMotion
const PACKET_PATH = `M ${CX + ORBIT_R} ${CY} A ${ORBIT_R} ${ORBIT_R} 0 1 1 ${CX - ORBIT_R} ${CY} A ${ORBIT_R} ${ORBIT_R} 0 1 1 ${CX + ORBIT_R} ${CY}`;

function Reticle() {
  const mainTicks = [0, 90, 180, 270].map(a => (
    <g key={a} transform={`rotate(${a} 50 50)`}>
      <path d="M50 4 L50 10" stroke="var(--accent)" strokeWidth="0.6" />
      <path d="M50 2 L52 6 L48 6 Z" fill="var(--accent)" />
    </g>
  ));
  const smallTicks = [45, 135, 225, 315].map(a => (
    <g key={a} transform={`rotate(${a} 50 50)`}>
      <path d="M50 6 L50 9" stroke="var(--accent)" strokeOpacity="0.6" strokeWidth="0.4" />
    </g>
  ));
  return (
    <svg width="380" height="380" viewBox="0 0 100 100"
      style={{ position: 'absolute', inset: 0, margin: 'auto', pointerEvents: 'none' }}>
      <defs>
        <radialGradient id="ret-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.25" />
          <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#ret-glow)" />
      <circle cx="50" cy="50" r="46" fill="none" stroke="var(--accent)" strokeOpacity="0.18" strokeWidth="0.4" />
      <circle cx="50" cy="50" r="38" fill="none" stroke="var(--accent)" strokeOpacity="0.35" strokeWidth="0.3" strokeDasharray="0.6 1.2" />
      {mainTicks}{smallTicks}
      <circle cx="50" cy="50" r="30" fill="none" stroke="var(--accent)" strokeOpacity="0.4" strokeWidth="0.3" strokeDasharray="2 3">
        <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="40s" repeatCount="indefinite" />
      </circle>
      <circle cx="50" cy="50" r="22" fill="none" stroke="var(--accent)" strokeOpacity="0.5" strokeWidth="0.3" strokeDasharray="1 4">
        <animateTransform attributeName="transform" type="rotate" from="360 50 50" to="0 50 50" dur="60s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

export const ReactorDisc = memo(function ReactorDisc({ activeId, agentStates, onSelectAgent }) {
  const activeAgent = AGENTS.find(a => a.id === activeId) || AGENTS[0];

  const tickLines = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return (
      <line key={i}
        x1={CX + Math.cos(a) * 78} y1={CY + Math.sin(a) * 78}
        x2={CX + Math.cos(a) * 84} y2={CY + Math.sin(a) * 84}
        stroke="var(--accent)" strokeOpacity={i === 0 ? 0.9 : 0.3} strokeWidth="0.8"
      />
    );
  });

  return (
    <div style={{ position: 'relative', width: 380, height: 380, flexShrink: 0 }}>

      {/* Radar sweep */}
      <div style={{
        position: 'absolute', inset: 0, borderRadius: '50%',
        background: 'conic-gradient(from 0deg,transparent 0deg,color-mix(in oklab,var(--accent) 22%,transparent) 30deg,transparent 60deg,transparent 360deg)',
        mixBlendMode: 'screen',
        animation: 'arc-sweep 6s linear infinite',
        pointerEvents: 'none',
      }} />

      <Reticle />

      {/* Orbit ring CW */}
      <svg width="380" height="380" viewBox="0 0 380 380"
        style={{ position: 'absolute', inset: 0, animation: 'arc-rotate-cw 50s linear infinite', transformOrigin: '50% 50%' }}>
        <circle cx={CX} cy={CY} r={ORBIT_R} fill="none" stroke="var(--accent)" strokeOpacity="0.22" strokeWidth="0.6" strokeDasharray="2 5" />
      </svg>

      {/* Inner/outer faint rings CCW */}
      <svg width="380" height="380" viewBox="0 0 380 380"
        style={{ position: 'absolute', inset: 0, animation: 'arc-rotate-ccw 80s linear infinite', transformOrigin: '50% 50%' }}>
        <circle cx={CX} cy={CY} r={ORBIT_R - 8} fill="none" stroke="var(--accent)" strokeOpacity="0.10" strokeWidth="0.5" strokeDasharray="1 8" />
        <circle cx={CX} cy={CY} r={ORBIT_R + 10} fill="none" stroke="var(--accent)" strokeOpacity="0.12" strokeWidth="0.4" strokeDasharray="6 14" />
      </svg>

      {/* Orbiting packets + tick ring */}
      <svg width="380" height="380" viewBox="0 0 380 380" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <radialGradient id="pkt-glow">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="1" />
            <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {[0, 0.33, 0.66].map((offset, i) => (
          <g key={i}>
            <circle r="3" fill="url(#pkt-glow)">
              <animateMotion dur={`${9 + i * 2}s`} repeatCount="indefinite" rotate="auto"
                begin={`${-offset * 9}s`} path={PACKET_PATH} />
            </circle>
            <circle r="1.4" fill="var(--accent)">
              <animateMotion dur={`${9 + i * 2}s`} repeatCount="indefinite" rotate="auto"
                begin={`${-offset * 9}s`} path={PACKET_PATH} />
            </circle>
          </g>
        ))}
        {/* Step-rotating tick ring */}
        <g style={{ transformOrigin: `${CX}px ${CY}px`, animation: 'arc-rotate-cw 24s steps(12) infinite' }}>
          {tickLines}
        </g>
      </svg>

      {/* Active beam */}
      {activeId !== 'jarvis' && (() => {
        const idx = AGENTS.findIndex(a => a.id === activeId);
        const angle = (idx / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
        const x2 = CX + Math.cos(angle) * (ORBIT_R - 8);
        const y2 = CY + Math.sin(angle) * (ORBIT_R - 8);
        return (
          <svg width="380" height="380" viewBox="0 0 380 380" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <line x1={CX} y1={CY} x2={x2} y2={y2}
              stroke={activeAgent.accent} strokeOpacity="0.7" strokeWidth="1" strokeDasharray="4 3"
              style={{ animation: 'arc-shimmer 1.4s ease-in-out infinite' }}
            />
            <circle r="2.5" fill={activeAgent.accent} style={{ filter: `drop-shadow(0 0 4px ${activeAgent.accent})` }}>
              <animateMotion dur="1.8s" repeatCount="indefinite"
                path={`M ${CX} ${CY} L ${x2} ${y2}`} />
            </circle>
          </svg>
        );
      })()}

      {/* Agent badges around orbit */}
      {AGENTS.map((agent, i) => {
        const angle = (i / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
        const bx = CX + Math.cos(angle) * ORBIT_R - BADGE_SIZE / 2;
        const by = CY + Math.sin(angle) * ORBIT_R - BADGE_SIZE / 2;
        const isActive = agent.id === activeId;
        const isBusy = agentStates?.[agent.id]?.state === 'busy';
        return (
          <div key={agent.id}
            onClick={() => onSelectAgent?.(agent.id)}
            style={{ position: 'absolute', left: bx, top: by, width: BADGE_SIZE, height: BADGE_SIZE, cursor: 'pointer' }}>
            <AgentBadge agent={agent} size={BADGE_SIZE} active={isActive || isBusy} />
          </div>
        );
      })}

      {/* Brain figure at center */}
      <div style={{ position: 'absolute', left: CX - 90, top: CY - 90, width: 180, height: 180 }}>
        <BrainFigure activeId={activeId} agentStates={agentStates} />
      </div>

      {/* HOLD · SPACE hint */}
      <div style={{
        position: 'absolute', left: 0, right: 0, bottom: 4, textAlign: 'center',
        fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.28em',
        color: 'var(--fg-dim)', pointerEvents: 'none',
      }}>
        HOLD · SPACE
      </div>
    </div>
  );
});
