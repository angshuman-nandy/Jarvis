// Shared agent registry — color + glyph identity for each day-named agent.
// Glyphs are tiny geometric SVGs, kept intentionally simple.

const AGENTS = [
  {
    id: 'jarvis', name: 'JARVIS', code: 'J-00',
    role: 'Orchestrator · Command Router',
    accent: '#7CE7FF', accentDim: '#0F3A4A',
    state: 'online', task: 'standby · awaiting input',
    intro: 'I am your primary interface and command router.',
    tokens: 142, hits: 0,
  },
  {
    id: 'friday', name: 'FRIDAY', code: 'F-05',
    role: 'Web Research · News',
    accent: '#FFB85C', accentDim: '#3A2A0F',
    state: 'busy', task: 'web_search: "concurrency in Go"',
    intro: 'I handle web research and news summaries.',
    tokens: 1240, hits: 4,
  },
  {
    id: 'saturday', name: 'SATURDAY', code: 'S-06',
    role: 'Schedule · Reminders',
    accent: '#C58CFF', accentDim: '#2A1A4A',
    state: 'idle', task: '—',
    intro: 'I manage your schedule and reminders.',
    tokens: 0, hits: 0,
  },
  {
    id: 'monday', name: 'MONDAY', code: 'M-01',
    role: 'Code · Shell',
    accent: '#5CFFAE', accentDim: '#0F3A28',
    state: 'idle', task: 'last: run_shell · ok (200ms)',
    intro: 'I write code and run shell commands.',
    tokens: 380, hits: 2,
  },
  {
    id: 'wednesday', name: 'WEDNESDAY', code: 'W-03',
    role: 'Notes · Personal Facts',
    accent: '#FF7CC4', accentDim: '#3A0F2A',
    state: 'indexing', task: 'embed · 12 new notes',
    intro: 'I store and recall your notes and personal facts.',
    tokens: 88, hits: 8,
  },
  {
    id: 'thursday', name: 'THURSDAY', code: 'T-04',
    role: 'Smart Home · HA',
    accent: '#7CB8FF', accentDim: '#0F2A4A',
    state: 'online', task: 'ha · 14 entities synced',
    intro: 'I control your smart home devices.',
    tokens: 0, hits: 0,
  },
  {
    id: 'sunday', name: 'SUNDAY', code: 'Su-07',
    role: 'Recs · Film, Series, Food',
    accent: '#FF8A6E', accentDim: '#3A180F',
    state: 'idle', task: '—',
    intro: 'I recommend movies, series, and food.',
    tokens: 0, hits: 0,
  },
];

// Tiny geometric glyph per agent — drawn into a square viewBox 24×24.
// Just strokes, no fills. Style with currentColor.
function AgentGlyph({ id, size = 22 }) {
  const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (id) {
    case 'jarvis':
      return <svg {...props}><polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5"/><circle cx="12" cy="12" r="2.5"/></svg>;
    case 'friday':
      return <svg {...props}><circle cx="12" cy="12" r="8"/><path d="M4 12 H20"/><path d="M12 4 Q7 12 12 20 Q17 12 12 4"/></svg>;
    case 'saturday':
      return <svg {...props}><circle cx="12" cy="12" r="8"/><path d="M12 8 V12 L15 14"/></svg>;
    case 'monday':
      return <svg {...props}><path d="M9 7 L4 12 L9 17"/><path d="M15 7 L20 12 L15 17"/></svg>;
    case 'wednesday':
      return <svg {...props}><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9 H16 M8 12 H16 M8 15 H13"/></svg>;
    case 'thursday':
      return <svg {...props}><path d="M4 11 L12 4 L20 11 V20 H4 Z"/><path d="M10 20 V14 H14 V20"/></svg>;
    case 'sunday':
      return <svg {...props}><circle cx="12" cy="12" r="4"/><path d="M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22 M5 5 L7 7 M17 17 L19 19 M5 19 L7 17 M17 7 L19 5"/></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="6"/></svg>;
  }
}

// Compact "badge" — framed glyph + initial pair. Used in lists and pickers.
function AgentBadge({ agent, size = 40, glow = true }) {
  return (
    <div style={{
      width: size, height: size, position: 'relative',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: agent.accent,
      background: `linear-gradient(140deg, ${agent.accentDim}99 0%, transparent 70%)`,
      border: `1px solid ${agent.accent}55`,
      boxShadow: glow ? `0 0 12px -2px ${agent.accent}66, inset 0 0 12px -6px ${agent.accent}` : 'none',
      clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
    }}>
      <AgentGlyph id={agent.id} size={Math.round(size * 0.55)} />
    </div>
  );
}

Object.assign(window, { AGENTS, AgentGlyph, AgentBadge });
