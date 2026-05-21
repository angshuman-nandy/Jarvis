import { memo } from 'react';
import { GLYPHS } from '../data/agents.js';

export const AgentBadge = memo(function AgentBadge({ agent, size = 36, active = false }) {
  const clip = 8;
  const glyphSize = Math.round(size * 0.55);
  return (
    <div style={{
      position: 'relative', width: size, height: size, flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: agent.accent,
      background: `linear-gradient(140deg,${agent.accentDim}99 0%,transparent 70%)`,
      border: `1px solid ${agent.accent}55`,
      boxShadow: `0 0 12px -2px ${agent.accent}66,inset 0 0 12px -6px ${agent.accent}`,
      clipPath: `polygon(${clip}px 0,100% 0,100% calc(100% - ${clip}px),calc(100% - ${clip}px) 100%,0 100%,0 ${clip}px)`,
    }}>
      <svg
        width={glyphSize} height={glyphSize} viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: GLYPHS[agent.id] || '<circle cx="12" cy="12" r="6"/>' }}
      />
      {active && (
        <div style={{
          position: 'absolute', inset: -6,
          border: `1px solid ${agent.accent}`,
          boxShadow: `0 0 16px ${agent.accent}aa`,
          clipPath: `polygon(${clip}px 0,100% 0,100% calc(100% - ${clip}px),calc(100% - ${clip}px) 100%,0 100%,0 ${clip}px)`,
          animation: 'hud-pulse 1.6s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
      )}
    </div>
  );
});
