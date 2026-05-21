// Variation B — BRIDGE GRID
// Linear telemetry HUD. Vertical agent rail on the left, big transcript center
// stage, dense data column right, horizontal PTT bar across the bottom.

function CommandCenterB() {
  return (
    <div style={ccbStyles.root}>
      <div style={ccbStyles.scan}/>
      <BridgeHeader/>
      <div style={ccbStyles.body}>
        <BridgeAgentRail/>
        <BridgeCenter/>
        <BridgeRightCol/>
      </div>
      <BridgePttBar/>
    </div>
  );
}

function BridgeHeader() {
  return (
    <div style={ccbStyles.header}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 22, height: 22, border: '1.5px solid var(--accent)', boxShadow: '0 0 12px -2px var(--accent)', transform: 'rotate(45deg)' }}/>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 13, letterSpacing: '0.32em', color: 'var(--accent)', fontWeight: 700 }}>JARVIS</span>
        </div>
        <span style={{ color: 'var(--fg-dim)', fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.2em' }}>COMMAND CENTER / BRIDGE</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 0, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.12em' }}>
        <HeaderStat label="SESSION" value="S-2026-0518-1142"/>
        <HeaderStat label="UPTIME" value="02:47:12"/>
        <HeaderStat label="ROUTER" value="HAIKU-4.5" color="var(--accent-2)"/>
        <HeaderStat label="AGENT" value="SONNET-4.6" color="var(--accent)"/>
        <HeaderStat label="TOKENS" value="18,420" color="var(--accent-2)"/>
        <HeaderStat label="$ SPEND" value="0.142"/>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', border: '1px solid var(--accent)', background: 'rgba(124,231,255,0.08)' }}>
          <Dot color="var(--accent)" pulse size={7}/>
          <span style={{ color: 'var(--accent)', letterSpacing: '0.2em' }}>ONLINE</span>
        </div>
      </div>
    </div>
  );
}

function HeaderStat({ label, value, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '0 18px', borderRight: '1px solid var(--line)', minWidth: 110 }}>
      <span style={{ color: 'var(--fg-dim)', fontSize: 9 }}>{label}</span>
      <span style={{ color: color || 'var(--fg)', fontSize: 11, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function BridgeAgentRail() {
  return (
    <Panel title="ROSTER" code="07 ONLINE" dense style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {AGENTS.map(a => <BridgeAgentTile key={a.id} agent={a}/>)}
      </div>
      <div style={{ height: 1, background: 'var(--line)', margin: '8px 0' }}/>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.12em', textAlign: 'center', padding: 4 }}>
        + ADD SKILL
      </div>
    </Panel>
  );
}

function BridgeAgentTile({ agent }) {
  const stateColor = { online: 'var(--accent)', busy: '#FFB85C', idle: 'var(--fg-dim)', indexing: '#FF7CC4' }[agent.state];
  const isActive = agent.state === 'busy';
  return (
    <div style={{
      position: 'relative',
      padding: '10px 10px 10px 12px',
      borderLeft: `3px solid ${agent.accent}`,
      background: isActive
        ? `linear-gradient(90deg, ${agent.accent}22 0%, transparent 100%)`
        : 'rgba(255,255,255,0.015)',
      border: `1px solid ${isActive ? agent.accent + '55' : 'var(--line)'}`,
      borderLeftWidth: 3, borderLeftColor: agent.accent,
      display: 'flex', flexDirection: 'column', gap: 4,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <AgentBadge agent={agent} size={28}/>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.16em', color: agent.accent, fontWeight: 700, textShadow: isActive ? `0 0 10px ${agent.accent}` : 'none' }}>
            {agent.name}
          </div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', letterSpacing: '0.08em' }}>
            {agent.code} · {agent.role}
          </div>
        </div>
        <Dot color={stateColor} pulse={isActive || agent.state === 'indexing'}/>
      </div>
      {isActive && (
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg)', paddingLeft: 36, marginTop: 2 }}>
          ↳ {agent.task}
        </div>
      )}
    </div>
  );
}

function BridgeCenter() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, minHeight: 0 }}>
      <Panel title="TRANSCRIPT" code="SESSION · 12 TURNS" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <BridgeTurn agent={AGENTS[0]} who="user" time="11:38:02">
            Initiate a roll call.
          </BridgeTurn>
          <BridgeTurn agent={AGENTS[0]} who="system" time="11:38:02">
            <span style={{ color: 'var(--accent-2)' }}>regex.match("roll call")</span> → orchestrator._roll_call() · <span style={{ color: 'var(--accent)' }}>0 tokens</span>
          </BridgeTurn>
          <BridgeTurn agent={AGENTS[0]} who="agent" time="11:38:03">
            All hands. <span style={{ color: AGENTS[1].accent }}>Friday</span>, <span style={{ color: AGENTS[2].accent }}>Saturday</span>, <span style={{ color: AGENTS[3].accent }}>Monday</span>, <span style={{ color: AGENTS[4].accent }}>Wednesday</span>, <span style={{ color: AGENTS[5].accent }}>Thursday</span>, <span style={{ color: AGENTS[6].accent }}>Sunday</span> — online and standing by.
          </BridgeTurn>
          <BridgeTurn agent={AGENTS[1]} who="user" time="11:41:18">
            Friday, what's new on Go concurrency this week?
          </BridgeTurn>
          <BridgeTurn agent={AGENTS[1]} who="tool" time="11:41:19">
            <div style={{ padding: '8px 12px', border: '1px solid var(--line)', background: 'rgba(255,184,92,0.04)', fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.6 }}>
              <div style={{ color: 'var(--accent-2)', marginBottom: 4 }}>$ web_search</div>
              <div style={{ color: 'var(--fg-dim)' }}>q = "go concurrency proposals may 2026"</div>
              <div style={{ color: 'var(--fg-dim)' }}>→ 8 results · 412 tokens · 1.8s</div>
            </div>
          </BridgeTurn>
          <BridgeTurn agent={AGENTS[1]} who="agent" time="11:41:22">
            Three notable items this week: a draft proposal for <em style={{ color: AGENTS[1].accent, fontStyle: 'normal' }}>structured concurrency</em> in Go 1.25, a <em style={{ color: AGENTS[1].accent, fontStyle: 'normal' }}>sync.OnceValue</em> idiom gaining traction across the standard library, and a deep-dive blog from the runtime team on scheduler fairness…
          </BridgeTurn>
        </div>
      </Panel>
    </div>
  );
}

function BridgeTurn({ agent, who, time, children }) {
  const wMeta = {
    user:   { label: 'YOU',         color: '#FFFFFF',     bg: 'transparent' },
    agent:  { label: agent.name,    color: agent.accent,   bg: `${agent.accent}08` },
    tool:   { label: 'TOOL · ' + agent.name, color: 'var(--accent-2)', bg: 'transparent' },
    system: { label: 'SYS',         color: 'var(--fg-dim)', bg: 'transparent' },
  }[who];
  return (
    <div style={{ display: 'flex', gap: 14 }}>
      <div style={{ flex: '0 0 100px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, paddingTop: 2 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: wMeta.color, letterSpacing: '0.16em', fontWeight: 700, textShadow: who === 'agent' ? `0 0 8px ${wMeta.color}66` : 'none' }}>
          {wMeta.label}
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', letterSpacing: '0.1em' }}>{time}</span>
      </div>
      <div style={{ flex: '0 0 1px', background: 'var(--line)' }}/>
      <div style={{ flex: 1, paddingTop: 1, fontSize: 13.5, lineHeight: 1.55, color: who === 'system' ? 'var(--fg-dim)' : 'var(--fg)', fontFamily: who === 'tool' ? 'var(--mono)' : 'var(--sans)' }}>
        {children}
      </div>
    </div>
  );
}

function BridgeRightCol() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
      {/* Token meter — large display */}
      <Panel title="TOKEN METER" code="SESSION · 24H" dense accent="var(--accent-2)">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
          <BigStat value="18,420" label="TOTAL TOKENS" color="var(--accent-2)"/>
          <BigStat value="$0.142" label="SESSION SPEND" color="var(--accent)"/>
        </div>
        <Meter value={1850} max={2000} color="var(--accent-2)" label="CONTEXT" sublabel="1,850 / 2,000"/>
        <div style={{ height: 6 }}/>
        <Meter value={68} max={100} color="var(--accent)" label="CACHE HIT" sublabel="68% · −12k tok"/>
        <div style={{ height: 8 }}/>
        {/* Per-agent micro bars */}
        <div style={{ display: 'flex', height: 30, gap: 1, border: '1px solid var(--line)' }}>
          {AGENTS.map(a => (
            <div key={a.id} style={{
              flex: a.tokens > 0 ? a.tokens : 30,
              background: `linear-gradient(180deg, ${a.accent}, ${a.accent}66)`,
              opacity: a.tokens > 0 ? 1 : 0.15,
              position: 'relative',
            }} title={`${a.name}: ${a.tokens}`}/>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', marginTop: 4, letterSpacing: '0.1em' }}>
          <span>J</span><span>F</span><span>Sa</span><span>M</span><span>W</span><span>T</span><span>Su</span>
        </div>
      </Panel>

      {/* Memory inspector */}
      <Panel title="MEMORY · CONTEXT BUILDER" code="2,000 TOK" dense>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, lineHeight: 1.6 }}>
          <MemTier idx="T1" label="recent · friday"      cap={800} used={612} c="var(--accent)"/>
          <MemTier idx="T2" label="semantic · friday"    cap={600} used={488} c="var(--accent)"/>
          <MemTier idx="T3" label="facts · wednesday"    cap={300} used={221} c="#FF7CC4"/>
          <MemTier idx="T4" label="session summary"      cap={200} used={142} c="var(--accent-2)"/>
          <MemTier idx="T5" label="agent state"          cap={100} used={48}  c="var(--fg-dim)"/>
        </div>
        <div style={{ marginTop: 8, padding: '8px 10px', border: '1px solid var(--accent)55', background: 'rgba(124,231,255,0.05)' }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--accent)', letterSpacing: '0.16em', marginBottom: 4 }}>◆ TOP HIT · 0.81</div>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 10.5, lineHeight: 1.5, color: 'var(--fg)' }}>
            <span style={{ color: '#FF7CC4' }}>[wednesday]</span> "User prefers Go over Rust for backend services; cites concurrency model and tooling."
          </div>
        </div>
      </Panel>

      {/* Second brain + Skills row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Panel title="2ND BRAIN" code="248 NOTES" dense accent="#FF7CC4">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'var(--mono)', fontSize: 10.5 }}>
            <BridgeNote>go-concurrency.md</BridgeNote>
            <BridgeNote>weekly-W20.md</BridgeNote>
            <BridgeNote>skill-template.md</BridgeNote>
          </div>
          <div style={{ marginTop: 8, display: 'flex', gap: 4 }}>
            <MiniBtn color="#FF7CC4">SAVE</MiniBtn>
            <MiniBtn color="#FF7CC4">FIND</MiniBtn>
          </div>
        </Panel>
        <Panel title="SKILLS" code="07 · +3" dense accent="#5CFFAE">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'var(--mono)', fontSize: 10.5 }}>
            <BridgeSkill>docs.write</BridgeSkill>
            <BridgeSkill>calendar.caldav</BridgeSkill>
            <BridgeSkill>finance.track</BridgeSkill>
          </div>
          <div style={{ marginTop: 8, padding: '6px 8px', border: '1px dashed #5CFFAE55', color: '#5CFFAE', fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.16em', textAlign: 'center' }}>
            + DROP SKILL
          </div>
        </Panel>
      </div>
    </div>
  );
}

function BigStat({ value, label, color }) {
  return (
    <div style={{ padding: '8px 10px', border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 22, color: color, fontWeight: 600, textShadow: `0 0 12px ${color}`, letterSpacing: '0.02em' }}>{value}</div>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', letterSpacing: '0.16em', marginTop: 2 }}>{label}</div>
    </div>
  );
}

function MemTier({ idx, label, cap, used, c }) {
  const pct = (used / cap) * 100;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '24px 1fr 56px', alignItems: 'center', gap: 8, padding: '3px 0' }}>
      <span style={{ color: c, fontWeight: 600 }}>{idx}</span>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--fg)', marginBottom: 2 }}>
          <span>{label}</span>
        </div>
        <div style={{ height: 3, background: 'rgba(255,255,255,0.04)' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: c, boxShadow: `0 0 6px ${c}` }}/>
        </div>
      </div>
      <span style={{ color: 'var(--fg-dim)', textAlign: 'right', fontSize: 10 }}>{used}/{cap}</span>
    </div>
  );
}

function BridgeNote({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--fg)' }}>
      <span style={{ color: '#FF7CC4' }}>◆</span>
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    </div>
  );
}

function BridgeSkill({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 6px', border: '1px solid var(--line)' }}>
      <span style={{ color: '#5CFFAE' }}>▸</span>
      <span style={{ flex: 1, color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{children}</span>
    </div>
  );
}

function MiniBtn({ children, color }) {
  return (
    <div style={{
      flex: 1, padding: '5px 8px', border: `1px solid ${color}55`,
      background: `${color}11`, color, fontFamily: 'var(--mono)',
      fontSize: 9, letterSpacing: '0.16em', textAlign: 'center', cursor: 'pointer',
    }}>{children}</div>
  );
}

function BridgePttBar() {
  return (
    <div style={ccbStyles.pttBar}>
      <Bracket corner="tl" color="var(--accent)"/>
      <Bracket corner="tr" color="var(--accent)"/>
      <Bracket corner="bl" color="var(--accent)"/>
      <Bracket corner="br" color="var(--accent)"/>
      {/* Big PTT button */}
      <div style={{
        flex: '0 0 96px', height: 96, position: 'relative',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{
          width: 88, height: 88, borderRadius: '50%',
          background: 'radial-gradient(circle at 35% 30%, var(--accent), var(--accent-deep) 70%, #000 100%)',
          boxShadow: '0 0 40px -2px var(--accent), inset 0 0 20px rgba(0,0,0,0.4), inset 0 3px 10px rgba(255,255,255,0.2)',
          border: '1.5px solid var(--accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#000', fontFamily: 'var(--mono)', fontWeight: 700,
        }}>
          <div style={{ textAlign: 'center', textShadow: '0 0 6px rgba(255,255,255,0.5)' }}>
            <div style={{ fontSize: 18, letterSpacing: '0.1em' }}>PTT</div>
            <div style={{ fontSize: 7, letterSpacing: '0.24em', opacity: 0.7 }}>SPACE</div>
          </div>
        </div>
      </div>

      {/* Transcription */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.16em' }}>
          <span style={{ color: 'var(--accent)' }}>● REC</span>
          <span style={{ color: 'var(--fg-dim)' }}>WHISPER · LOCAL</span>
          <span style={{ color: 'var(--fg-dim)' }}>1.2s · −14 dB</span>
          <span style={{ marginLeft: 'auto', color: 'var(--accent-2)' }}>→ ROUTING TO <span style={{ color: AGENTS[1].accent, textShadow: `0 0 10px ${AGENTS[1].accent}` }}>FRIDAY</span> · conf 0.92</span>
        </div>
        <div style={{
          fontFamily: 'var(--mono)', fontSize: 17, lineHeight: 1.4, color: 'var(--fg)',
          letterSpacing: '0.01em',
        }}>
          "Jarvis, ask Friday what's new on
          <span style={{ color: 'var(--accent)', textShadow: '0 0 14px var(--accent)' }}> Go concurrency </span>
          this week<span style={{ animation: 'hud-blink 1s steps(2) infinite' }}>▌</span>"
        </div>
        <Waveform bars={80} height={26} color="var(--accent)" active/>
      </div>

      {/* Active agent badge */}
      <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, paddingLeft: 14, borderLeft: '1px solid var(--line)' }}>
        <AgentBadge agent={AGENTS[1]} size={52} glow/>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.16em', color: AGENTS[1].accent, fontWeight: 700, textShadow: `0 0 10px ${AGENTS[1].accent}88` }}>
          FRIDAY
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 9, color: 'var(--fg-dim)', letterSpacing: '0.12em' }}>
          ACTIVE · F-05
        </span>
      </div>
    </div>
  );
}

const ccbStyles = {
  root: {
    width: 1440, height: 900,
    background: 'var(--bg)',
    color: 'var(--fg)',
    fontFamily: 'var(--sans)',
    position: 'relative',
    overflow: 'hidden',
    padding: '14px 18px',
    display: 'flex', flexDirection: 'column', gap: 12,
    backgroundImage: `
      linear-gradient(180deg, color-mix(in oklab, var(--accent) 6%, transparent), transparent 40%),
      radial-gradient(ellipse at 50% 100%, color-mix(in oklab, var(--accent-2) 12%, transparent), transparent 50%),
      var(--bg)
    `,
  },
  scan: {
    position: 'absolute', inset: 0, pointerEvents: 'none',
    backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 3px)',
    mixBlendMode: 'screen', zIndex: 0,
  },
  header: {
    position: 'relative', zIndex: 1,
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '4px 4px 12px',
    borderBottom: '1px solid var(--line)',
  },
  body: {
    position: 'relative', zIndex: 1,
    display: 'grid',
    gridTemplateColumns: '280px 1fr 380px',
    gap: 14,
    flex: 1,
    minHeight: 0,
  },
  pttBar: {
    position: 'relative', zIndex: 1,
    border: '1px solid var(--accent)',
    background: 'linear-gradient(90deg, rgba(124,231,255,0.06), rgba(124,231,255,0.02))',
    padding: '14px 18px',
    display: 'flex', alignItems: 'center', gap: 22,
  },
};

window.CommandCenterB = CommandCenterB;
