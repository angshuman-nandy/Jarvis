import { useState, useEffect, useCallback } from 'react';
import { useJarvisWS } from './hooks/useJarvisWS.js';
import { TopBar } from './components/TopBar.jsx';
import { FooterBar } from './components/FooterBar.jsx';
import { AgentRoster } from './components/AgentRoster.jsx';
import { RoutingTrace } from './components/RoutingTrace.jsx';
import { ReactorDisc } from './components/ReactorDisc.jsx';
import { Transcript } from './components/Transcript.jsx';
import { TokenMeter } from './components/TokenMeter.jsx';
import { MemoryInspector } from './components/MemoryInspector.jsx';
import { SecondBrain } from './components/SecondBrain.jsx';
import { Skills } from './components/Skills.jsx';
import { ChatInput } from './components/ChatInput.jsx';
import { HudPanel } from './components/HudPanel.jsx';
import { AGENT_MAP } from './data/agents.js';

// Generate a stable session ID for this page load
const SESSION_ID = crypto.randomUUID();

// Seed PRNG for waveform bars (same seed function as reference)
function seedRng(i) {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function Waveform({ bars = 56, height = 56, intensity = 0.35 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height, width: '100%' }}>
      {Array.from({ length: bars }, (_, i) => {
        const base = 0.18 + seedRng(i) * 0.82;
        const env = Math.sin((i / bars) * Math.PI) * 0.8 + 0.2;
        const h = base * env * 100 * intensity;
        const dur = Math.max(0.5, 1.6 - intensity * 0.9 + (i % 5) * 0.15).toFixed(2);
        return (
          <div key={i} style={{
            flex: 1, height: `${h}%`, minHeight: 2,
            background: 'linear-gradient(180deg,var(--accent) 0%,var(--accent)88 60%,var(--accent)22 100%)',
            boxShadow: `0 0 ${4 + Math.round(intensity * 8)}px -1px var(--accent)88`,
            animation: `wave-${i % 6} ${dur}s ease-in-out infinite alternate`,
          }} />
        );
      })}
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('jarvis-theme') || 'cyan');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const { state, send, setActiveAgent, toggleVoice } = useJarvisWS(SESSION_ID);

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('jarvis-theme', theme);
  }, [theme]);

  const handleSend = useCallback((text) => {
    send({ type: 'message', text });
  }, [send]);

  const handleVoiceToggle = useCallback(() => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    toggleVoice(next);
  }, [voiceEnabled, toggleVoice]);

  const handleSelectAgent = useCallback((agentId) => {
    setActiveAgent(agentId);
  }, [setActiveAgent]);

  const {
    activeId, agentStates, transcript, routingLines,
    sessionTokens, tokenByAgent, latencyMs, confidence,
    isProcessing, lastInput, sessionInfo, wsStatus, voiceState,
  } = state;

  const activeAgent = AGENT_MAP[activeId] || AGENT_MAP['jarvis'];

  // Reactor panel right-side STT readout
  const sttText = lastInput
    ? (lastInput.length > 80 ? lastInput.slice(0, 80) + '…' : lastInput)
    : 'awaiting input…';

  return (
    <div className="app">
      <div className="scanlines" />

      {/* Theme switcher — top right corner */}
      <div style={{ position: 'fixed', top: 12, right: 80, zIndex: 1000, display: 'flex', gap: 6 }}>
        {['cyan', 'amber', 'phosphor'].map(t => (
          <button key={t} onClick={() => setTheme(t)} style={{
            fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.12em',
            background: theme === t ? 'var(--accent)22' : 'transparent',
            border: `1px solid ${theme === t ? 'var(--accent)' : 'var(--line)'}`,
            color: theme === t ? 'var(--accent)' : 'var(--fg-dim)',
            padding: '3px 8px', cursor: 'pointer',
          }}>
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      <TopBar sessionInfo={sessionInfo} wsStatus={wsStatus} />

      <div className="body">
        {/* ── Left rail ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
          <AgentRoster activeId={activeId} agentStates={agentStates} onSelect={handleSelectAgent} />
          <RoutingTrace lines={routingLines} />
        </div>

        {/* ── Center stage ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {/* Reactor panel */}
          <HudPanel
            title="REACTOR · VOICE LINK"
            code={`${activeAgent.name} · ACTIVE`}
            dense={false}
          >
            <div style={{ position: 'relative', height: 380, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
              <ReactorDisc activeId={activeId} agentStates={agentStates} onSelectAgent={handleSelectAgent} />

              {/* STT / input readout */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0, paddingRight: 6 }}>

                {/* Voice status banner */}
                {voiceEnabled && (
                  <div style={{
                    padding: '6px 10px',
                    border: `1px solid ${voiceState === 'recording' ? '#FF7CC4' : voiceState === 'speaking' ? '#7CE7FF' : '#5CFFAE'}`,
                    background: voiceState === 'recording' ? '#FF7CC422' : voiceState === 'speaking' ? '#7CE7FF22' : '#5CFFAE11',
                    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: '0.14em',
                    color: voiceState === 'recording' ? '#FF7CC4' : voiceState === 'speaking' ? '#7CE7FF' : '#5CFFAE',
                    animation: voiceState !== 'idle' ? 'hud-pulse 1.4s ease-in-out infinite' : 'none',
                    display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <span style={{ fontSize: 14 }}>
                      {voiceState === 'loading' ? '⟳' : voiceState === 'listening' ? '◉' : voiceState === 'recording' ? '●' : voiceState === 'processing' ? '⟳' : voiceState === 'speaking' ? '▶' : '○'}
                    </span>
                    {voiceState === 'loading'    && 'LOADING MODEL…'}
                    {voiceState === 'listening'  && 'LISTENING — say "Hey Jarvis"'}
                    {voiceState === 'recording'  && 'RECORDING — speak now…'}
                    {voiceState === 'processing' && 'PROCESSING…'}
                    {voiceState === 'speaking'   && 'SPEAKING…'}
                  </div>
                )}

                <div style={{ fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.18em', color: 'var(--fg-dim)' }}>
                  INPUT · LAST
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 14, lineHeight: 1.5, color: 'var(--fg)', letterSpacing: '0.02em', minHeight: 64 }}>
                  "{sttText}
                  {isProcessing && <span style={{ animation: 'hud-blink 1s steps(2) infinite' }}>▌</span>}"
                </div>
                <Waveform intensity={
                  voiceState === 'recording' ? 1.0 :
                  voiceState === 'processing' ? 0.7 :
                  voiceState === 'listening' ? 0.45 : 0.3
                } />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--fg-dim)', letterSpacing: '0.1em' }}>
                  <span>WHISPER · LOCAL</span>
                  <span>faster-whisper</span>
                  {voiceEnabled && voiceState !== 'idle'
                    ? <span style={{ color: '#5CFFAE', animation: 'hud-pulse 1.2s ease-in-out infinite' }}>◉ {voiceState.toUpperCase()}</span>
                    : <span>○ STANDBY</span>
                  }
                  <button onClick={handleVoiceToggle} style={{
                    fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.12em',
                    background: voiceEnabled ? 'var(--accent)22' : 'transparent',
                    border: `1px solid ${voiceEnabled ? 'var(--accent)' : 'var(--line)'}`,
                    color: voiceEnabled ? 'var(--accent)' : 'var(--fg-dim)',
                    padding: '2px 8px', cursor: 'pointer',
                  }}>
                    🎤 {voiceEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div style={{ height: 1, background: 'var(--line)', margin: '4px 0' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px', fontFamily: 'var(--mono)', fontSize: 11 }}>
                  {[
                    ['ROUTED TO', <span style={{ color: activeAgent.accent }}>{activeAgent.name} · {activeAgent.code}</span>],
                    ['CONFIDENCE', <span style={{ color: 'var(--accent)' }}>{confidence}</span>],
                    ['LATENCY', <span style={{ color: 'var(--fg)' }}>{latencyMs ? `${latencyMs} ms` : '—'}</span>],
                    ['MODE', <span style={{ color: 'var(--accent-2)' }}>{voiceEnabled ? 'VOICE → LLM' : 'TEXT → LLM'}</span>],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                      <span style={{ color: 'var(--fg-dim)', letterSpacing: '0.08em' }}>{k}</span>
                      {v}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </HudPanel>

          <Transcript transcript={transcript} />

          <ChatInput onSend={handleSend} disabled={isProcessing} />
        </div>

        {/* ── Right rail ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflow: 'hidden' }}>
          <TokenMeter sessionTokens={sessionTokens} tokenByAgent={tokenByAgent} />
          <MemoryInspector />
          <SecondBrain />
          <Skills />
        </div>
      </div>

      <FooterBar />
    </div>
  );
}
