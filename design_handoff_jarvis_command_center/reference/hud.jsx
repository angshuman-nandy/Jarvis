// Shared HUD primitives — corner brackets, framed panels, scan lines,
// reticles, waveform. All read from CSS variables on :root so the Tweaks
// theme switcher can recolor everything globally.
//
// Theme tokens (set on document.documentElement):
//   --bg, --bg2, --fg, --fg-dim, --accent, --accent-2, --grid, --line

function Bracket({ corner, size = 12, color }) {
  // corner: tl | tr | bl | br
  const c = color || 'var(--accent)';
  const lines = {
    tl: ['M0 8 V0 H8', 0, 0],
    tr: ['M0 0 H8 V8', 'auto', 0],
    bl: ['M0 0 V8 H8', 0, 'auto'],
    br: ['M0 8 H8 V0', 'auto', 'auto'],
  }[corner];
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" style={{
      position: 'absolute', top: lines[1] === 0 ? -1 : 'auto', bottom: lines[1] === 'auto' ? -1 : 'auto',
      left: lines[2] === 0 ? -1 : 'auto', right: lines[2] === 'auto' ? -1 : 'auto',
      pointerEvents: 'none',
    }}>
      <path d={lines[0]} fill="none" stroke={c} strokeWidth="1.25"/>
    </svg>
  );
}

// A framed HUD panel — corner brackets, a small title strip, optional code
// readout in the top-right. Children render inside the frame.
function Panel({ title, code, accent, children, style, dense = false, scan = false, glow = false }) {
  const a = accent || 'var(--accent)';
  return (
    <div style={{
      position: 'relative',
      border: '1px solid var(--line)',
      background: 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0) 60%), var(--bg2)',
      padding: dense ? '10px 12px 12px' : '14px 16px 16px',
      ...style,
    }}>
      <Bracket corner="tl" color={a}/>
      <Bracket corner="tr" color={a}/>
      <Bracket corner="bl" color={a}/>
      <Bracket corner="br" color={a}/>
      {scan && <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 3px)',
        mixBlendMode: 'screen',
      }}/>}
      {(title || code) && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, marginBottom: dense ? 8 : 12,
          paddingBottom: 6, borderBottom: '1px dashed var(--line)',
        }}>
          {title && (
            <div style={{
              fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.18em',
              color: a, textShadow: glow ? `0 0 12px ${a}aa` : 'none', fontWeight: 600,
            }}>{title}</div>
          )}
          <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${a}33, transparent)` }}/>
          {code && (
            <div style={{
              fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.12em',
              color: 'var(--fg-dim)',
            }}>{code}</div>
          )}
        </div>
      )}
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );
}

// Decorative reticle for big focus points (PTT button, central core).
function Reticle({ size = 220, color, animate = true }) {
  const c = color || 'var(--accent)';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, margin: 'auto', pointerEvents: 'none' }}>
      <defs>
        <radialGradient id="ret-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c} stopOpacity="0.25"/>
          <stop offset="60%" stopColor={c} stopOpacity="0.06"/>
          <stop offset="100%" stopColor={c} stopOpacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#ret-glow)"/>
      <circle cx="50" cy="50" r="46" fill="none" stroke={c} strokeOpacity="0.18" strokeWidth="0.4"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="0.3" strokeDasharray="0.6 1.2"/>
      {[0, 90, 180, 270].map(a => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <path d="M50 4 L50 10" stroke={c} strokeWidth="0.6"/>
          <path d="M50 2 L52 6 L48 6 Z" fill={c}/>
        </g>
      ))}
      {[45, 135, 225, 315].map(a => (
        <g key={a} transform={`rotate(${a} 50 50)`}>
          <path d="M50 6 L50 9" stroke={c} strokeOpacity="0.6" strokeWidth="0.4"/>
        </g>
      ))}
      {animate && (
        <g>
          <circle cx="50" cy="50" r="30" fill="none" stroke={c} strokeOpacity="0.4" strokeWidth="0.3"
                  strokeDasharray="2 3">
            <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="40s" repeatCount="indefinite"/>
          </circle>
          <circle cx="50" cy="50" r="22" fill="none" stroke={c} strokeOpacity="0.5" strokeWidth="0.3"
                  strokeDasharray="1 4">
            <animateTransform attributeName="transform" type="rotate" from="360 50 50" to="0 50 50" dur="60s" repeatCount="indefinite"/>
          </circle>
        </g>
      )}
    </svg>
  );
}

// Bar-style waveform (fixed seed so it's stable). Animates a subtle pulse.
function Waveform({ bars = 64, height = 60, color, active = true }) {
  const c = color || 'var(--accent)';
  // Pseudo-random but stable
  const seed = (i) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height, width: '100%' }}>
      {Array.from({ length: bars }).map((_, i) => {
        const base = 0.18 + seed(i) * 0.82;
        const env = Math.sin((i / bars) * Math.PI) * 0.8 + 0.2;
        const h = base * env * 100;
        return (
          <div key={i} style={{
            flex: 1, height: `${h}%`, minHeight: 2,
            background: `linear-gradient(180deg, ${c} 0%, ${c}88 60%, ${c}22 100%)`,
            boxShadow: active ? `0 0 6px -1px ${c}88` : 'none',
            animation: active ? `wave-${i % 6} ${1.6 + (i % 5) * 0.2}s ease-in-out infinite alternate` : 'none',
            opacity: active ? 1 : 0.35,
          }}/>
        );
      })}
      <style>{`
        @keyframes wave-0 { from { transform: scaleY(0.7); } to { transform: scaleY(1.1); } }
        @keyframes wave-1 { from { transform: scaleY(1.0); } to { transform: scaleY(0.5); } }
        @keyframes wave-2 { from { transform: scaleY(0.6); } to { transform: scaleY(1.2); } }
        @keyframes wave-3 { from { transform: scaleY(1.1); } to { transform: scaleY(0.4); } }
        @keyframes wave-4 { from { transform: scaleY(0.8); } to { transform: scaleY(1.0); } }
        @keyframes wave-5 { from { transform: scaleY(0.5); } to { transform: scaleY(1.3); } }
      `}</style>
    </div>
  );
}

// Tiny horizontal data bar, used for token meters etc.
function Meter({ value, max = 100, color, label, sublabel, height = 6 }) {
  const c = color || 'var(--accent)';
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div style={{ width: '100%' }}>
      {(label || sublabel) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.1em' }}>
          <span style={{ color: 'var(--fg-dim)' }}>{label}</span>
          <span style={{ color: c }}>{sublabel}</span>
        </div>
      )}
      <div style={{
        width: '100%', height, background: 'rgba(255,255,255,0.04)',
        border: '1px solid var(--line)', position: 'relative', overflow: 'hidden',
      }}>
        <div style={{
          width: `${pct}%`, height: '100%',
          background: `linear-gradient(90deg, ${c}, ${c}aa)`,
          boxShadow: `0 0 8px -1px ${c}`,
        }}/>
        {/* tick marks */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), var(--line) calc(10% - 1px) 10%)',
          opacity: 0.5,
        }}/>
      </div>
    </div>
  );
}

// Generic key-value line styled as a HUD telemetry readout
function KV({ k, v, color, mono = true }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      fontFamily: mono ? 'var(--mono)' : 'inherit', fontSize: 11,
      padding: '3px 0',
    }}>
      <span style={{ color: 'var(--fg-dim)', letterSpacing: '0.08em' }}>{k}</span>
      <span style={{ color: color || 'var(--fg)' }}>{v}</span>
    </div>
  );
}

// Status dot
function Dot({ color, pulse = false, size = 6 }) {
  return (
    <span style={{
      display: 'inline-block', width: size, height: size, borderRadius: '50%',
      background: color, boxShadow: `0 0 8px ${color}`,
      animation: pulse ? 'hud-pulse 1.4s ease-in-out infinite' : 'none',
    }}/>
  );
}

Object.assign(window, { Bracket, Panel, Reticle, Waveform, Meter, KV, Dot });
