import { useState, useRef, useEffect } from 'react';

export function ChatInput({ onSend, disabled }) {
  const [text, setText] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey && text.trim()) {
      e.preventDefault();
      onSend(text.trim());
      setText('');
    }
  }

  return (
    <div style={{
      display: 'flex', gap: 10, alignItems: 'center',
      padding: '10px 14px',
      background: 'var(--bg2)',
      border: '1px solid var(--line)',
      position: 'relative',
    }}>
      {/* corner brackets */}
      {['tl','tr','bl','br'].map(c => <Bracket key={c} corner={c} />)}

      <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--accent)', letterSpacing: '0.12em' }}>
        ◆
      </span>
      <input
        ref={ref}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={handleKey}
        disabled={disabled}
        placeholder={disabled ? 'processing…' : 'Message Jarvis…'}
        style={{
          flex: 1,
          background: 'transparent',
          border: 'none',
          outline: 'none',
          fontFamily: 'var(--mono)',
          fontSize: 13,
          color: disabled ? 'var(--fg-dim)' : 'var(--fg)',
          letterSpacing: '0.02em',
        }}
      />
      {disabled && (
        <span style={{
          fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--accent)',
          letterSpacing: '0.12em', animation: 'hud-pulse 1s ease-in-out infinite',
        }}>
          ● PROCESSING
        </span>
      )}
      {!disabled && text.trim() && (
        <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', letterSpacing: '0.1em' }}>
          ENTER ↵
        </span>
      )}
    </div>
  );
}

function Bracket({ corner }) {
  const paths = {
    tl: ['M0 8 V0 H8', 'top:-1px;left:-1px'],
    tr: ['M0 0 H8 V8', 'top:-1px;right:-1px'],
    bl: ['M0 0 V8 H8', 'bottom:-1px;left:-1px'],
    br: ['M0 8 H8 V0', 'bottom:-1px;right:-1px'],
  };
  const [d, posStr] = paths[corner];
  const pos = Object.fromEntries(posStr.split(';').filter(Boolean).map(p => p.split(':')));
  return (
    <svg width="10" height="10" viewBox="0 0 8 8"
      style={{ position: 'absolute', pointerEvents: 'none', ...pos }}>
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.25" />
    </svg>
  );
}
