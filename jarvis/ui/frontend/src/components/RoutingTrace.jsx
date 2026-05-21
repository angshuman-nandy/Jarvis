import { memo } from 'react';
import { HudPanel } from './HudPanel.jsx';

export const RoutingTrace = memo(function RoutingTrace({ lines }) {
  return (
    <HudPanel title="ROUTING TRACE" code="LAST TURN" accent="var(--accent-2)">
      {lines.length === 0 ? (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', opacity: 0.5, lineHeight: 2 }}>
          awaiting first message…
        </div>
      ) : (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.7 }}>
          {lines.map((line, i) => (
            <div key={i} dangerouslySetInnerHTML={{ __html: line }} />
          ))}
        </div>
      )}
    </HudPanel>
  );
});
