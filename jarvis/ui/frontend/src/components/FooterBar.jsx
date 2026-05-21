export function FooterBar() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 24,
      fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em',
      color: 'var(--fg-dim)', paddingTop: 8, borderTop: '1px solid var(--line)',
    }}>
      <span>◉ SEND&nbsp; <span style={{ color: 'var(--fg)' }}>ENTER</span></span>
      <span>◇ ROLL CALL&nbsp; <span style={{ color: 'var(--fg)' }}>type "roll call"</span></span>
      <span>◇ CLEAR&nbsp; <span style={{ color: 'var(--fg)' }}>forget friday</span></span>
      <span style={{ marginLeft: 'auto', color: 'var(--accent-2)' }}>haiku-4.5 · routing</span>
      <span style={{ color: 'var(--accent)' }}>sonnet-4.6 · agents</span>
      <span>SQLite · memory</span>
    </div>
  );
}
