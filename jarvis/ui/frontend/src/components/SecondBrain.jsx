import { memo } from 'react';
import { HudPanel } from './HudPanel.jsx';

const C = '#FF7CC4';

function QBtn({ label, hint }) {
  return (
    <div style={{ padding: '8px 10px', border: `1px solid ${C}44`, background: `linear-gradient(135deg,${C}11,transparent)`, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
      <span style={{ color: C }}>{label}</span>
      <span style={{ color: 'var(--fg-dim)', fontSize: 9 }}>{hint}</span>
    </div>
  );
}

export const SecondBrain = memo(function SecondBrain() {
  return (
    <HudPanel title="SECOND BRAIN" code="OBSIDIAN" accent={C}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <QBtn label="SAVE TURN"    hint="⌘ S" />
        <QBtn label="SEARCH NOTES" hint="⌘ /" />
        <QBtn label="INJECT FACT"  hint="⌘ I" />
        <QBtn label="OPEN VAULT"   hint="⌘ O" />
      </div>
      <div style={{ height: 10 }} />
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', marginBottom: 4 }}>
        OBSIDIAN · NOT CONFIGURED
      </div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', opacity: 0.45 }}>
        Set OBSIDIAN_VAULT_PATH in .env to link.
      </div>
    </HudPanel>
  );
});
