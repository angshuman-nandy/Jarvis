import { useState, useEffect } from 'react';

function fmt(s) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
}

export function TopBar({ sessionInfo, wsStatus }) {
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    const startedAt = sessionInfo?.startedAt || Date.now() / 1000;
    const tick = () => setUptime(Math.floor(Date.now() / 1000 - startedAt));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sessionInfo?.startedAt]);

  const sid = sessionInfo?.id ? sessionInfo.id.slice(0, 16) : '—';
  const dotColor = wsStatus === 'open' ? 'var(--accent)' : wsStatus === 'error' ? '#FF8A6E' : 'var(--fg-dim)';

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      paddingBottom: 10, borderBottom: '1px solid var(--line)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: 'var(--mono)', fontSize: 13 }}>
        <span style={{ color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.32em' }}>JARVIS</span>
        <span style={{ color: 'var(--fg-dim)', letterSpacing: '0.2em', fontSize: 10 }}>
          // COMMAND CENTER · v0.1.4
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em' }}>
        <span style={{ color: 'var(--fg-dim)' }}>SESSION · <span style={{ color: 'var(--fg)' }}>{sid}</span></span>
        <span style={{ color: 'var(--fg-dim)' }}>UPTIME · <span style={{ color: 'var(--fg)' }}>{fmt(uptime)}</span></span>
        <span style={{ color: 'var(--fg-dim)' }}>MODEL · <span style={{ color: 'var(--accent-2)' }}>SONNET-4.6 + HAIKU-4.5</span></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor, boxShadow: `0 0 8px ${dotColor}`, animation: wsStatus === 'open' ? 'hud-pulse 1.4s ease-in-out infinite' : 'none', display: 'inline-block' }} />
          {wsStatus === 'open' ? 'ONLINE' : wsStatus === 'connecting' ? 'CONNECTING…' : 'OFFLINE'}
        </span>
      </div>
    </div>
  );
}
