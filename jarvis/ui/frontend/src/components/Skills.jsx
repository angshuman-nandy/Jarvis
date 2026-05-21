import { memo } from 'react';
import { HudPanel } from './HudPanel.jsx';

const C = '#5CFFAE';
const SKILLS = ['web_search', 'shell_exec', 'ha_control'];

export const Skills = memo(function Skills() {
  return (
    <HudPanel title="SKILLS DIRECTORY" code="3 ACTIVE" accent={C}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'var(--mono)', fontSize: 10.5 }}>
        {SKILLS.map(name => (
          <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 6px', border: '1px solid var(--line)' }}>
            <span style={{ color: C }}>▸</span>
            <span style={{ flex: 1, color: 'var(--fg)' }}>{name}</span>
            <span style={{ color: 'var(--fg-dim)', fontSize: 9, letterSpacing: '0.12em' }}>AVAILABLE</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 8, padding: '6px 8px', border: `1px dashed ${C}55`, color: C, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em', textAlign: 'center' }}>
        + DROP NEW SKILL
      </div>
    </HudPanel>
  );
});
