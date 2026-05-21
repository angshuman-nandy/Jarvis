import { memo } from 'react';

function Bracket({ corner, color }) {
  const paths = {
    tl: ['M0 8 V0 H8', 'top:-1px;left:-1px'],
    tr: ['M0 0 H8 V8', 'top:-1px;right:-1px'],
    bl: ['M0 0 V8 H8', 'bottom:-1px;left:-1px'],
    br: ['M0 8 H8 V0', 'bottom:-1px;right:-1px'],
  };
  const [d, pos] = paths[corner];
  return (
    <svg width="12" height="12" viewBox="0 0 8 8"
      style={{ position: 'absolute', pointerEvents: 'none', ...styleFromStr(pos) }}>
      <path d={d} fill="none" stroke={color} strokeWidth="1.25" />
    </svg>
  );
}

function styleFromStr(s) {
  return Object.fromEntries(s.split(';').filter(Boolean).map(p => {
    const [k, v] = p.split(':');
    return [k.trim(), v.trim()];
  }));
}

export const HudPanel = memo(function HudPanel({
  title, code, accent = 'var(--accent)', dense = true, style, children,
}) {
  const pad = dense ? '10px 12px 12px' : '14px 16px 16px';
  const mb  = dense ? '8px' : '12px';
  return (
    <div style={{
      position: 'relative',
      border: '1px solid var(--line)',
      background: 'linear-gradient(180deg,rgba(255,255,255,0.02),rgba(255,255,255,0) 60%),var(--bg2)',
      padding: pad,
      overflow: 'visible',
      ...style,
    }}>
      <Bracket corner="tl" color={accent} />
      <Bracket corner="tr" color={accent} />
      <Bracket corner="bl" color={accent} />
      <Bracket corner="br" color={accent} />
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        marginBottom: mb, paddingBottom: 6, borderBottom: '1px dashed var(--line)',
      }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.18em', color: accent, fontWeight: 600 }}>
          {title}
        </div>
        <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg,${accent}33,transparent)` }} />
        <div style={{ fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.12em', color: 'var(--fg-dim)' }}>
          {code}
        </div>
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );
});
