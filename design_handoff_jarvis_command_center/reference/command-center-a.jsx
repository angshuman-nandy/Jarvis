// Variation A — ARC REACTOR
// Radial HUD. Central reactor / PTT with agent orbit; flanking telemetry rails.
// Sized for a 1440×900 artboard.

function CommandCenterA() {
  return (
    <div style={ccaStyles.root}>
      {/* Scanlines overlay */}
      <div style={ccaStyles.scan}/>
      {/* Top telemetry bar */}
      <TopBar/>
      <div style={ccaStyles.body}>
        <LeftRail/>
        <CenterStage/>
        <RightRail/>
      </div>
      <FooterBar/>
    </div>
  );
}

function TopBar() {
  return (
    <div style={ccaStyles.topBar}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={ccaStyles.brand}>
          <span style={{ color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.32em' }}>JARVIS</span>
          <span style={{ color: 'var(--fg-dim)', letterSpacing: '0.2em', fontSize: 10 }}>// COMMAND CENTER · v0.1.4</span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em' }}>
        <span style={{ color: 'var(--fg-dim)' }}>SESSION · <span style={{ color: 'var(--fg)' }}>S-2026-0518-1142</span></span>
        <span style={{ color: 'var(--fg-dim)' }}>UPTIME · <span style={{ color: 'var(--fg)' }}>02:47:12</span></span>
        <span style={{ color: 'var(--fg-dim)' }}>MODEL · <span style={{ color: 'var(--accent-2)' }}>SONNET-4.6 + HAIKU-4.5</span></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)' }}>
          <Dot color="var(--accent)" pulse/> ONLINE
        </span>
      </div>
    </div>
  );
}

function FooterBar() {
  return (
    <div style={ccaStyles.footer}>
      <span>◉ PTT  <span style={{ color: 'var(--fg)' }}>SPACE</span></span>
      <span>◇ ROLL CALL  <span style={{ color: 'var(--fg)' }}>⌘ R</span></span>
      <span>◇ ROUTE  <span style={{ color: 'var(--fg)' }}>⌘ K</span></span>
      <span>◇ MEMORY  <span style={{ color: 'var(--fg)' }}>⌘ M</span></span>
      <span style={{ marginLeft: 'auto', color: 'var(--accent-2)' }}>haiku-4.5 · routing</span>
      <span style={{ color: 'var(--accent)' }}>sonnet-4.6 · friday</span>
      <span>obsidian · linked</span>
    </div>
  );
}

function LeftRail() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Panel title="AGENT ROSTER" code="07 / 07 ONLINE" dense>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {AGENTS.map(a => <AgentRow key={a.id} agent={a}/>)}
        </div>
      </Panel>

      <Panel title="ROUTING TRACE" code="HAIKU · 47ms" dense accent="var(--accent-2)">
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.7 }}>
          <div style={{ color: 'var(--fg-dim)' }}>&gt; regex.match( "roll call" )</div>
          <div style={{ color: 'var(--fg-dim)' }}>  └─ <span style={{ color: '#FF8A6E' }}>miss</span></div>
          <div style={{ color: 'var(--fg-dim)' }}>&gt; haiku.classify(...)</div>
          <div style={{ color: 'var(--fg-dim)' }}>  └─ target: <span style={{ color: '#FFB85C' }}>friday</span></div>
          <div style={{ color: 'var(--fg-dim)' }}>  └─ confidence: <span style={{ color: 'var(--accent)' }}>0.92</span></div>
          <div style={{ color: 'var(--fg-dim)' }}>&gt; dispatch → <span style={{ color: '#FFB85C' }}>FRIDAY</span></div>
        </div>
      </Panel>
    </div>
  );
}

function AgentRow({ agent }) {
  const stateColor = {
    online: 'var(--accent)', busy: '#FFB85C', idle: 'var(--fg-dim)', indexing: '#FF7CC4',
  }[agent.state];
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '6px 8px',
      border: '1px solid transparent',
      background: agent.state === 'busy' ? `linear-gradient(90deg, ${agent.accent}11, transparent)` : 'transparent',
      borderLeft: `2px solid ${agent.accent}`,
    }}>
      <AgentBadge agent={agent} size={32}/>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.14em', color: agent.accent, fontWeight: 600 }}>{agent.name}</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)' }}>{agent.code}</span>
        </div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {agent.task}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Dot color={stateColor} pulse={agent.state === 'busy' || agent.state === 'indexing'}/>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: stateColor, letterSpacing: '0.1em' }}>
          {agent.state.toUpperCase()}
        </span>
      </div>
    </div>
  );
}

function CenterStage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      <ReactorCore/>
      <TranscriptPanel/>
    </div>
  );
}

function ReactorCore() {
  // 7 agents orbit at evenly-spaced angles around the core.
  const orbitR = 168;
  const cx = 290, cy = 200;
  const [activeId, setActiveId] = React.useState('friday');
  return (
    <Panel title="REACTOR · VOICE LINK" code={`${(AGENTS.find(a => a.id === activeId) || AGENTS[0]).name} · ACTIVE`} accent="var(--accent)" glow style={{ flex: '0 0 auto', height: 420 }}>
      <style>{`
        @keyframes arc-rotate-cw  { from { transform: rotate(0deg); }   to { transform: rotate(360deg); } }
        @keyframes arc-rotate-ccw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
        @keyframes arc-breathe {
          0%, 100% {
            box-shadow: 0 0 50px -6px var(--accent), 0 0 90px -20px var(--accent),
                        inset 0 0 30px rgba(0,0,0,0.4), inset 0 4px 14px rgba(255,255,255,0.18);
            transform: scale(1);
          }
          50% {
            box-shadow: 0 0 80px -2px var(--accent), 0 0 140px -10px var(--accent),
                        inset 0 0 30px rgba(0,0,0,0.4), inset 0 4px 14px rgba(255,255,255,0.28);
            transform: scale(1.02);
          }
        }
        @keyframes arc-sweep {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes arc-pulse-soft {
          0%, 100% { opacity: 0.35; }
          50%      { opacity: 0.7; }
        }
        @keyframes arc-shimmer {
          0%, 100% { opacity: 0.5; filter: brightness(1); }
          50%      { opacity: 1;   filter: brightness(1.4); }
        }
      `}</style>
      <div style={{ position: 'relative', height: 380, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
        {/* Left: reactor disc */}
        <div style={{ position: 'relative', width: 380, height: 380, flex: '0 0 380px' }}>
          {/* Radar sweep — conic gradient rotating slowly behind everything */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            background: 'conic-gradient(from 0deg, transparent 0deg, color-mix(in oklab, var(--accent) 22%, transparent) 30deg, transparent 60deg, transparent 360deg)',
            mixBlendMode: 'screen',
            animation: 'arc-sweep 6s linear infinite',
            pointerEvents: 'none',
          }}/>
          <Reticle size={380} color="var(--accent)"/>
          {/* Two orbit rings — counter-rotating */}
          <svg width={380} height={380} viewBox="0 0 380 380" style={{
            position: 'absolute', inset: 0,
            animation: 'arc-rotate-cw 50s linear infinite',
            transformOrigin: '50% 50%',
          }}>
            <circle cx="190" cy="190" r={orbitR} fill="none" stroke="var(--accent)" strokeOpacity="0.22" strokeWidth="0.6" strokeDasharray="2 5"/>
          </svg>
          <svg width={380} height={380} viewBox="0 0 380 380" style={{
            position: 'absolute', inset: 0,
            animation: 'arc-rotate-ccw 80s linear infinite',
            transformOrigin: '50% 50%',
          }}>
            <circle cx="190" cy="190" r={orbitR - 8} fill="none" stroke="var(--accent)" strokeOpacity="0.10" strokeWidth="0.5" strokeDasharray="1 8"/>
            <circle cx="190" cy="190" r={orbitR + 10} fill="none" stroke="var(--accent)" strokeOpacity="0.12" strokeWidth="0.4" strokeDasharray="6 14"/>
          </svg>
          {/* Orbiting data packets — small bright dots traveling the orbit */}
          <svg width={380} height={380} viewBox="0 0 380 380" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <defs>
              <radialGradient id="packet-glow">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="1"/>
                <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.4"/>
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0"/>
              </radialGradient>
            </defs>
            {[0, 0.33, 0.66].map((offset, i) => (
              <g key={i}>
                <circle r="3" fill="url(#packet-glow)">
                  <animateMotion dur={`${9 + i * 2}s`} repeatCount="indefinite" rotate="auto" begin={`${-offset * 9}s`}
                    path={`M ${190 + orbitR} 190 A ${orbitR} ${orbitR} 0 1 1 ${190 - orbitR} 190 A ${orbitR} ${orbitR} 0 1 1 ${190 + orbitR} 190`}/>
                </circle>
                <circle r="1.4" fill="var(--accent)">
                  <animateMotion dur={`${9 + i * 2}s`} repeatCount="indefinite" rotate="auto" begin={`${-offset * 9}s`}
                    path={`M ${190 + orbitR} 190 A ${orbitR} ${orbitR} 0 1 1 ${190 - orbitR} 190 A ${orbitR} ${orbitR} 0 1 1 ${190 + orbitR} 190`}/>
                </circle>
              </g>
            ))}
            {/* Inner ticking ring — 12 ticks rotating */}
            <g style={{ transformOrigin: '190px 190px', animation: 'arc-rotate-cw 24s steps(12) infinite' }}>
              {Array.from({ length: 12 }).map((_, i) => {
                const a = (i / 12) * Math.PI * 2;
                const r1 = 78, r2 = 84;
                const x1 = 190 + Math.cos(a) * r1, y1 = 190 + Math.sin(a) * r1;
                const x2 = 190 + Math.cos(a) * r2, y2 = 190 + Math.sin(a) * r2;
                return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--accent)" strokeOpacity={i === 0 ? 0.9 : 0.3} strokeWidth="0.8"/>;
              })}
            </g>
          </svg>
          {/* Connection beams — from core to the currently-active agent */}
          <svg width={380} height={380} viewBox="0 0 380 380" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {AGENTS.map((a, i) => {
              if (a.id !== activeId || a.id === 'jarvis') return null;
              const angle = (i / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
              const x2 = 190 + Math.cos(angle) * (orbitR - 8);
              const y2 = 190 + Math.sin(angle) * (orbitR - 8);
              return (
                <g key={a.id}>
                  <line x1="190" y1="190" x2={x2} y2={y2}
                        stroke={a.accent} strokeOpacity="0.7" strokeWidth="1" strokeDasharray="4 3"
                        style={{ animation: 'arc-shimmer 1.4s ease-in-out infinite' }}/>
                  {/* moving pulse along the beam */}
                  <circle r="2.5" fill={a.accent} style={{ filter: `drop-shadow(0 0 4px ${a.accent})` }}>
                    <animateMotion dur="1.8s" repeatCount="indefinite"
                      path={`M 190 190 L ${x2} ${y2}`}/>
                  </circle>
                </g>
              );
            })}
          </svg>
          {/* Agent nodes around orbit */}
          {AGENTS.map((a, i) => {
            const angle = (i / AGENTS.length) * Math.PI * 2 - Math.PI / 2;
            const x = (cx - 100) + Math.cos(angle) * orbitR - 18;
            const y = (cy - 10) + Math.sin(angle) * orbitR - 18;
            const active = a.id === activeId;
            return (
              <div
                key={a.id}
                onClick={() => setActiveId(a.id)}
                title={`Activate ${a.name}`}
                style={{ position: 'absolute', left: x, top: y, width: 36, height: 36, cursor: 'pointer' }}
              >
                <AgentBadge agent={a} size={36} glow/>
                {active && (
                  <div style={{
                    position: 'absolute', inset: -6, border: `1px solid ${a.accent}`,
                    boxShadow: `0 0 16px ${a.accent}aa`,
                    clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
                    animation: 'hud-pulse 1.6s ease-in-out infinite',
                    pointerEvents: 'none',
                  }}/>
                )}
              </div>
            );
          })}
          {/* Center — BRAIN FIGURE */}
          <div style={{
            position: 'absolute', left: cx - 100 - 90, top: cy - 10 - 90,
            width: 180, height: 180,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
            onClick={() => setActiveId('jarvis')}
            title="Activate Jarvis (orchestrator)"
          >
            <BrainFigure activeId={activeId} size={180}/>
          </div>
          {/* HOLD · SPACE hint under the brain */}
          <div style={{
            position: 'absolute',
            left: 0, right: 0, bottom: 4, textAlign: 'center',
            fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.28em',
            color: 'var(--fg-dim)', pointerEvents: 'none',
          }}>
            HOLD · SPACE
          </div>
        </div>

        {/* Right: live transcription + waveform */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, paddingRight: 6 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.18em', color: 'var(--fg-dim)' }}>STT · LIVE</div>
          <div style={{
            fontFamily: 'var(--mono)', fontSize: 16, lineHeight: 1.5,
            color: 'var(--fg)', letterSpacing: '0.02em', minHeight: 80,
          }}>
            "Jarvis, ask Friday what's new on
            <span style={{ color: 'var(--accent)', textShadow: '0 0 12px var(--accent)' }}> Go concurrency </span>
            this week<span style={{ animation: 'hud-blink 1s steps(2) infinite' }}>▌</span>"
          </div>
          <Waveform bars={56} height={56} color="var(--accent)" active/>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.1em' }}>
            <span>WHISPER · LOCAL</span>
            <span>−14 dB</span>
            <span>1.2s</span>
            <span style={{ color: 'var(--accent)' }}>● REC</span>
          </div>
          <div style={{ height: 1, background: 'var(--line)', margin: '4px 0' }}/>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <KV k="ROUTED TO" v={(() => { const a = AGENTS.find(x => x.id === activeId) || AGENTS[0]; return <span style={{ color: a.accent }}>{a.name} · {a.code}</span>; })()}/>
            <KV k="CONFIDENCE" v={<span style={{ color: 'var(--accent)' }}>0.92</span>}/>
            <KV k="LATENCY" v="320 ms"/>
            <KV k="MODE" v={<span style={{ color: 'var(--accent-2)' }}>VOICE → TEXT</span>}/>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function TranscriptPanel() {
  return (
    <Panel title="TRANSCRIPT" code="LAST 4 TURNS" dense style={{ flex: 1, minHeight: 0 }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, lineHeight: 1.65, maxHeight: 220, overflow: 'hidden' }}>
        <TranscriptLine when="11:38:02" agent={AGENTS[0]} kind="user" text="Initiate a roll call."/>
        <TranscriptLine when="11:38:02" agent={AGENTS[0]} kind="system" text="◇ regex match → orchestrator._roll_call()  ·  0 tokens"/>
        <TranscriptLine when="11:38:03" agent={AGENTS[0]} kind="agent" text="All agents reporting. Friday, Saturday, Monday, Wednesday, Thursday, Sunday — online."/>
        <TranscriptLine when="11:41:18" agent={AGENTS[1]} kind="user" text="Friday, what's new on Go concurrency this week?"/>
        <TranscriptLine when="11:41:19" agent={AGENTS[1]} kind="tool" text="web_search(q=&quot;go concurrency 2026 may&quot;) → 8 results · 412 tokens"/>
        <TranscriptLine when="11:41:22" agent={AGENTS[1]} kind="agent" text="Three notable items: a draft proposal for structured concurrency in 1.25, a new sync.OnceValue idiom gaining traction, and…" truncated/>
      </div>
    </Panel>
  );
}

function TranscriptLine({ when, agent, kind, text, truncated }) {
  const kindStyles = {
    user:   { tag: 'YOU', color: '#fff' },
    agent:  { tag: agent.name, color: agent.accent },
    tool:   { tag: 'TOOL', color: 'var(--accent-2)' },
    system: { tag: 'SYS', color: 'var(--fg-dim)' },
  }[kind];
  return (
    <div style={{ display: 'flex', gap: 10, padding: '3px 0', borderBottom: '1px dashed rgba(255,255,255,0.03)' }}>
      <span style={{ color: 'var(--fg-dim)', flex: '0 0 60px' }}>{when}</span>
      <span style={{
        color: kindStyles.color, flex: '0 0 88px', letterSpacing: '0.1em', fontWeight: 600,
        textShadow: kind === 'agent' ? `0 0 10px ${kindStyles.color}88` : 'none',
      }}>{kindStyles.tag}</span>
      <span style={{ flex: 1, color: kind === 'system' ? 'var(--fg-dim)' : 'var(--fg)', opacity: kind === 'tool' ? 0.85 : 1 }}>
        {kind === 'tool' && '$ '}{text}{truncated && <span style={{ color: 'var(--fg-dim)' }}> …</span>}
      </span>
    </div>
  );
}

function RightRail() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Panel title="TOKEN METER" code="SESSION" dense accent="var(--accent-2)">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 28, color: 'var(--accent-2)', textShadow: '0 0 14px var(--accent-2)', fontWeight: 600, letterSpacing: '0.04em' }}>
            18,420
          </span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.16em' }}>TOK · $0.142</span>
        </div>
        <Meter value={1850} max={2000} color="var(--accent-2)" label="CONTEXT BUDGET" sublabel="1,850 / 2,000"/>
        <div style={{ height: 8 }}/>
        <Meter value={68} max={100} color="var(--accent)" label="CACHE HIT RATE" sublabel="68%"/>
        <div style={{ height: 10 }}/>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {AGENTS.filter(a => a.tokens > 0).map(a => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--mono)', fontSize: 10 }}>
              <Dot color={a.accent} size={5}/>
              <span style={{ flex: 1, color: 'var(--fg)' }}>{a.name}</span>
              <span style={{ color: 'var(--fg-dim)' }}>{a.tokens.toLocaleString()}</span>
              <div style={{ width: 60, height: 4, background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ height: '100%', width: `${(a.tokens / 1500) * 100}%`, background: a.accent, boxShadow: `0 0 6px ${a.accent}` }}/>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="MEMORY INSPECTOR" code="TIER · 1·2·3" dense>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.08em' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--fg-dim)', marginBottom: 6 }}>
            <span>SLOT</span><span>CAP</span><span>USED</span><span>HITS</span>
          </div>
          <MemoryRow tier="T1" label="RECENT (friday)" cap={800} used={612} hits={4}/>
          <MemoryRow tier="T2" label="SEMANTIC (friday)" cap={600} used={488} hits={3}/>
          <MemoryRow tier="T3" label="FACTS (wednesday)" cap={300} used={221} hits={8}/>
          <MemoryRow tier="T4" label="SESSION SUMMARY" cap={200} used={142} hits={1}/>
          <MemoryRow tier="T5" label="AGENT STATE" cap={100} used={48} hits={0}/>
        </div>
        <div style={{ height: 8 }}/>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.1em' }}>TOP HIT · cosine 0.81</div>
        <div style={{ marginTop: 6, padding: '8px 10px', border: '1px solid var(--line)', background: 'rgba(124,231,255,0.04)', fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.5, color: 'var(--fg)' }}>
          <span style={{ color: 'var(--accent-2)' }}>[wednesday]</span> "User prefers Go over Rust for backend services; cites concurrency model and tooling…"
        </div>
      </Panel>

      <Panel title="SECOND BRAIN" code="OBSIDIAN · LINKED" dense accent="#FF7CC4">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <QuickBtn label="SAVE TURN" hint="⌘ S" color="#FF7CC4"/>
          <QuickBtn label="SEARCH NOTES" hint="⌘ /" color="#FF7CC4"/>
          <QuickBtn label="INJECT FACT" hint="⌘ I" color="#FF7CC4"/>
          <QuickBtn label="OPEN VAULT" hint="⌘ O" color="#FF7CC4"/>
        </div>
        <div style={{ height: 10 }}/>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.1em', marginBottom: 4 }}>RECENT NOTES · 248 indexed</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, lineHeight: 1.7 }}>
          <NoteRow>go-concurrency-patterns.md</NoteRow>
          <NoteRow>weekly-review-2026-W20.md</NoteRow>
          <NoteRow>jarvis-skill-template.md</NoteRow>
        </div>
      </Panel>

      <Panel title="SKILLS DIRECTORY" code="07 INSTALLED · 3 AVAILABLE" dense accent="#5CFFAE">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'var(--mono)', fontSize: 10.5 }}>
          <SkillRow name="docs.write" status="available"/>
          <SkillRow name="calendar.caldav" status="available"/>
          <SkillRow name="finance.tracker" status="available"/>
        </div>
        <div style={{ marginTop: 8, padding: '6px 8px', border: '1px dashed #5CFFAE55', color: '#5CFFAE', fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em', textAlign: 'center' }}>
          + DROP NEW SKILL
        </div>
      </Panel>
    </div>
  );
}

function MemoryRow({ tier, label, cap, used, hits }) {
  const pct = (used / cap) * 100;
  return (
    <div style={{ padding: '4px 0', borderBottom: '1px dashed rgba(255,255,255,0.04)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 3 }}>
        <span><span style={{ color: 'var(--accent)' }}>{tier}</span> <span style={{ color: 'var(--fg)' }}>{label}</span></span>
        <span style={{ color: 'var(--fg-dim)' }}>{used}/{cap} · {hits}</span>
      </div>
      <div style={{ height: 3, background: 'rgba(255,255,255,0.04)' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', boxShadow: '0 0 4px var(--accent)' }}/>
      </div>
    </div>
  );
}

function QuickBtn({ label, hint, color }) {
  return (
    <div style={{
      padding: '8px 10px', border: `1px solid ${color}44`,
      background: `linear-gradient(135deg, ${color}11, transparent)`,
      fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em',
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      cursor: 'pointer',
    }}>
      <span style={{ color }}>{label}</span>
      <span style={{ color: 'var(--fg-dim)', fontSize: 9 }}>{hint}</span>
    </div>
  );
}

function NoteRow({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--fg)' }}>
      <span style={{ color: '#FF7CC4' }}>◆</span>
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    </div>
  );
}

function SkillRow({ name, status }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 6px', border: '1px solid var(--line)' }}>
      <span style={{ color: '#5CFFAE' }}>▸</span>
      <span style={{ flex: 1, color: 'var(--fg)' }}>{name}</span>
      <span style={{ color: 'var(--fg-dim)', fontSize: 9, letterSpacing: '0.12em' }}>{status.toUpperCase()}</span>
    </div>
  );
}

const ccaStyles = {
  root: {
    width: 1440, height: 900,
    background: 'var(--bg)',
    color: 'var(--fg)',
    fontFamily: 'var(--sans)',
    position: 'relative',
    overflow: 'hidden',
    padding: '14px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    backgroundImage: `
      radial-gradient(circle at 20% 30%, color-mix(in oklab, var(--accent) 14%, transparent), transparent 50%),
      radial-gradient(circle at 80% 70%, color-mix(in oklab, var(--accent-2) 10%, transparent), transparent 55%),
      var(--bg)
    `,
  },
  scan: {
    position: 'absolute', inset: 0, pointerEvents: 'none',
    backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 3px)',
    mixBlendMode: 'screen', zIndex: 0,
  },
  topBar: {
    position: 'relative', zIndex: 1,
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '6px 4px 10px',
    borderBottom: '1px solid var(--line)',
  },
  body: {
    position: 'relative', zIndex: 1,
    display: 'grid',
    gridTemplateColumns: '320px 1fr 360px',
    gap: 14,
    flex: 1,
    minHeight: 0,
  },
  footer: {
    position: 'relative', zIndex: 1,
    display: 'flex', alignItems: 'center', gap: 24,
    fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em',
    color: 'var(--fg-dim)',
    paddingTop: 8,
    borderTop: '1px solid var(--line)',
  },
  brand: {
    display: 'flex', alignItems: 'center', gap: 12,
    fontFamily: 'var(--mono)', fontSize: 13,
  },
};

window.CommandCenterA = CommandCenterA;
