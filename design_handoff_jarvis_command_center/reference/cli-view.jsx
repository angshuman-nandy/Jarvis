// CLI / Terminal view — text-mode Jarvis. Same color palette but in a pure
// terminal aesthetic. Matches the dashboard so users running headless or
// over SSH get the same identity system.

function CliView() {
  return (
    <div style={cliStyles.root}>
      {/* Terminal chrome */}
      <div style={cliStyles.chrome}>
        <div style={{ display: 'flex', gap: 6 }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#FF5F57' }}/>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#FEBC2E' }}/>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#28C840' }}/>
        </div>
        <span style={{ flex: 1, textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: '0.16em' }}>
          jarvis — python -m jarvis.cli — 132×40
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>⌘T</span>
      </div>

      <div style={cliStyles.screen}>
        <div style={cliStyles.scan}/>
        <div style={cliStyles.content}>
          {/* Boot banner */}
          <CliBlock>
            <CliLine c="var(--accent)">{`     ▒▒▒▒▒▒  ▒▒▒▒▒▒  ▒▒▒▒▒▒  ▒▒  ▒▒  ▒▒  ▒▒▒▒▒▒`}</CliLine>
            <CliLine c="var(--accent)">{`        ▒▒  ▒▒  ▒▒  ▒▒  ▒▒  ▒▒  ▒▒  ▒▒  ▒▒`}</CliLine>
            <CliLine c="var(--accent)">{`        ▒▒  ▒▒▒▒▒▒  ▒▒▒▒▒▒  ▒▒  ▒▒  ▒▒  ▒▒▒▒▒▒`}</CliLine>
            <CliLine c="var(--accent)">{`     ▒▒ ▒▒  ▒▒  ▒▒  ▒▒  ▒▒  ▒▒▒▒▒▒▒▒▒▒  ▒▒`}</CliLine>
            <CliLine c="var(--accent)">{`      ▒▒▒   ▒▒  ▒▒  ▒▒  ▒▒    ▒▒  ▒▒    ▒▒▒▒▒▒`}</CliLine>
            <CliLine c="var(--fg-dim)">{`  v0.1.4  ·  session S-2026-0518-1142  ·  obsidian: linked  ·  whisper: local`}</CliLine>
          </CliBlock>

          <CliBlock>
            <CliLine>
              <CliPrompt sym="◆" color="var(--accent)"/>
              <span style={{ color: 'var(--fg-dim)' }}>orchestrator › </span>
              <span style={{ color: 'var(--fg)' }}>boot.complete()</span>
            </CliLine>
            <CliLine c="var(--fg-dim)">  ├─ memory.store        <CliOk/>  sqlite · 248 facts · 1,420 turns</CliLine>
            <CliLine c="var(--fg-dim)">  ├─ embeddings          <CliOk/>  all-MiniLM-L6-v2 · 384-dim</CliLine>
            <CliLine c="var(--fg-dim)">  ├─ router              <CliOk/>  regex + haiku-4.5</CliLine>
            <CliLine c="var(--fg-dim)">  ├─ voice.stt           <CliOk/>  faster-whisper · base.en</CliLine>
            <CliLine c="var(--fg-dim)">  ├─ voice.tts           <CliOk/>  pyttsx3 · 1 voice</CliLine>
            <CliLine c="var(--fg-dim)">  └─ second_brain        <CliOk/>  obsidian → ~/vault/jarvis</CliLine>
          </CliBlock>

          <CliBlock>
            <CliLine>
              <CliPrompt sym="◆" color="var(--accent)"/>
              <span style={{ color: 'var(--fg-dim)' }}>you › </span>
              <span style={{ color: 'var(--fg)' }}>jarvis initiate a roll call</span>
            </CliLine>
            <CliLine c="var(--fg-dim)">  ↳ <span style={{ color: 'var(--accent-2)' }}>regex.match("roll call")</span> → <span style={{ color: 'var(--accent)' }}>orchestrator._roll_call()</span>  <span style={{ color: 'var(--fg-dim)' }}>· 0 tokens · 2ms</span></CliLine>
          </CliBlock>

          <CliBlock>
            {AGENTS.map(a => (
              <CliLine key={a.id}>
                <CliAgentTag agent={a}/>
                <span style={{ color: 'var(--fg)' }}>{a.intro}</span>
              </CliLine>
            ))}
          </CliBlock>

          <CliBlock>
            <CliLine>
              <CliPrompt sym="◆" color="var(--accent)"/>
              <span style={{ color: 'var(--fg-dim)' }}>you › </span>
              <span style={{ color: 'var(--fg)' }}>friday — what's new on go concurrency this week?</span>
            </CliLine>
            <CliLine c="var(--fg-dim)">  ↳ <span style={{ color: 'var(--accent-2)' }}>haiku.classify</span> → target <span style={{ color: AGENTS[1].accent }}>friday</span> · conf <span style={{ color: 'var(--accent)' }}>0.92</span> · 47ms</CliLine>
            <CliLine c="var(--fg-dim)">  ↳ context: <span style={{ color: 'var(--accent)' }}>1,850 / 2,000 tok</span> [T1 612 · T2 488 · T3 221 · T4 142 · T5 48]</CliLine>
            <CliLine c="var(--fg-dim)">  ↳ tool: <span style={{ color: 'var(--accent-2)' }}>web_search(q="go concurrency 2026 may") → 8 results · 412 tok · 1.8s</span></CliLine>
          </CliBlock>

          <CliBlock>
            <CliLine>
              <CliAgentTag agent={AGENTS[1]}/>
              <span style={{ color: 'var(--fg)' }}>Three notable items this week:</span>
            </CliLine>
            <CliLine c="var(--fg)">{`         1. A draft proposal for `}<em style={{ color: AGENTS[1].accent, fontStyle: 'normal' }}>structured concurrency</em>{` in Go 1.25.`}</CliLine>
            <CliLine c="var(--fg)">{`         2. The `}<em style={{ color: AGENTS[1].accent, fontStyle: 'normal' }}>sync.OnceValue</em>{` idiom is being adopted across stdlib.`}</CliLine>
            <CliLine c="var(--fg)">{`         3. A runtime-team deep-dive on goroutine scheduler fairness.`}</CliLine>
            <CliLine c="var(--fg-dim)">         <span style={{ color: '#FF7CC4' }}>◆</span> saved to second-brain → vault/jarvis/2026-W20/go-concurrency.md</CliLine>
          </CliBlock>

          {/* Status bar at bottom */}
          <div style={{ flex: 1 }}/>
          <CliBlock noSpace>
            <CliLine>
              <CliPrompt sym="▌" color="var(--accent)" blink/>
              <span style={{ color: 'var(--fg-dim)' }}>you › </span>
              <span style={{ color: 'var(--fg)' }}>_</span>
            </CliLine>
          </CliBlock>

          <div style={cliStyles.statusBar}>
            <span style={{ color: 'var(--accent)' }}>● ONLINE</span>
            <span><span style={{ color: 'var(--fg-dim)' }}>SESSION</span> 02:47:12</span>
            <span><span style={{ color: 'var(--fg-dim)' }}>TOKENS</span> 18,420 · $0.142</span>
            <span><span style={{ color: 'var(--fg-dim)' }}>CONTEXT</span> 1,850/2,000</span>
            <span><span style={{ color: 'var(--fg-dim)' }}>ACTIVE</span> <span style={{ color: AGENTS[1].accent }}>FRIDAY</span></span>
            <span style={{ marginLeft: 'auto', color: 'var(--fg-dim)' }}>SPACE: PTT · ⌘R: roll call · ⌘K: route · ⌘Q: quit</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CliBlock({ children, noSpace }) {
  return (
    <div style={{ marginBottom: noSpace ? 0 : 14, display: 'flex', flexDirection: 'column' }}>
      {children}
    </div>
  );
}

function CliLine({ children, c }) {
  return (
    <div style={{
      fontFamily: 'var(--mono)', fontSize: 13, lineHeight: 1.55,
      color: c || 'var(--fg)', whiteSpace: 'pre-wrap',
    }}>
      {children}
    </div>
  );
}

function CliPrompt({ sym, color, blink }) {
  return (
    <span style={{
      color, marginRight: 8,
      textShadow: `0 0 8px ${color}`,
      animation: blink ? 'hud-blink 1.1s steps(2) infinite' : 'none',
    }}>{sym}</span>
  );
}

function CliOk() {
  return <span style={{ color: 'var(--accent)', margin: '0 8px' }}>✓</span>;
}

function CliAgentTag({ agent }) {
  return (
    <span style={{
      display: 'inline-block', minWidth: 130,
      color: agent.accent, fontWeight: 700,
      textShadow: `0 0 8px ${agent.accent}88`,
      letterSpacing: '0.06em',
    }}>
      [{agent.name.padEnd(9)}]
    </span>
  );
}

const cliStyles = {
  root: {
    width: 1100, height: 720,
    background: 'transparent',
    fontFamily: 'var(--sans)',
    color: 'var(--fg)',
    display: 'flex', flexDirection: 'column',
    border: '1px solid var(--line)',
    boxShadow: '0 30px 80px -20px rgba(0,0,0,0.6), 0 0 80px -20px var(--accent)',
  },
  chrome: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '8px 14px',
    background: '#0c0f12',
    borderBottom: '1px solid var(--line)',
  },
  screen: {
    flex: 1, minHeight: 0, position: 'relative',
    background: 'var(--bg)',
    overflow: 'hidden',
    backgroundImage: `
      radial-gradient(ellipse at 50% 0%, color-mix(in oklab, var(--accent) 8%, transparent), transparent 50%),
      var(--bg)
    `,
  },
  scan: {
    position: 'absolute', inset: 0, pointerEvents: 'none',
    backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.022) 0 1px, transparent 1px 3px)',
    mixBlendMode: 'screen', zIndex: 0,
  },
  content: {
    position: 'relative', zIndex: 1,
    padding: '20px 26px 0',
    display: 'flex', flexDirection: 'column',
    height: '100%',
  },
  statusBar: {
    marginTop: 12,
    padding: '8px 14px',
    display: 'flex', gap: 22, alignItems: 'center',
    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.1em',
    color: 'var(--fg)',
    background: 'linear-gradient(90deg, rgba(124,231,255,0.05), transparent)',
    borderTop: '1px solid var(--line)',
    marginLeft: -26, marginRight: -26,
  },
};

window.CliView = CliView;
