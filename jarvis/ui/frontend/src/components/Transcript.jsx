import { memo, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { AGENTS, AGENT_MAP } from '../data/agents.js';
import { HudPanel } from './HudPanel.jsx';

function AgentText({ text, accent }) {
  return (
    <div className="agent-md" style={{ '--agent-accent': accent }}>
      <ReactMarkdown
        components={{
          p:      ({ children }) => <p>{children}</p>,
          ul:     ({ children }) => <ul>{children}</ul>,
          ol:     ({ children }) => <ol>{children}</ol>,
          li:     ({ children }) => <li>{children}</li>,
          strong: ({ children }) => <strong>{children}</strong>,
          em:     ({ children }) => <em>{children}</em>,
          code:   ({ inline, children }) =>
            inline
              ? <code className="inline-code">{children}</code>
              : <code>{children}</code>,
          pre:    ({ children }) => <pre>{children}</pre>,
          hr:     () => <hr />,
          a:      ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

function TurnLine({ turn }) {
  const agent = AGENT_MAP[turn.agent] || AGENTS[0];
  let tag, color, shadow = '';
  if (turn.kind === 'agent') {
    tag = agent.name; color = agent.accent;
    shadow = `0 0 10px ${agent.accent}88`;
  } else if (turn.kind === 'user') {
    tag = 'YOU'; color = '#ffffff';
  } else if (turn.kind === 'tool') {
    tag = 'TOOL'; color = 'var(--accent-2)';
  } else {
    tag = 'SYS'; color = 'var(--fg-dim)';
  }
  const textColor = turn.kind === 'system' ? 'var(--fg-dim)' : 'var(--fg)';
  const prefix = turn.kind === 'tool' ? '$ ' : '';
  return (
    <div style={{ display: 'flex', gap: 10, padding: '5px 0', borderBottom: '1px dashed rgba(255,255,255,0.04)' }}>
      <span style={{ color: 'var(--fg-dim)', flex: '0 0 60px', fontSize: 11, paddingTop: 2 }}>{turn.ts}</span>
      <span style={{ color, flex: '0 0 88px', letterSpacing: '0.1em', fontWeight: 600, textShadow: shadow, paddingTop: 2 }}>
        {tag}
      </span>
      <div style={{ flex: 1, color: textColor, minWidth: 0 }}>
        {turn.kind === 'agent'
          ? <AgentText text={turn.text} accent={agent.accent} />
          : <span style={{ wordBreak: 'break-word' }}>{prefix}{turn.text}</span>
        }
      </div>
    </div>
  );
}

export const Transcript = memo(function Transcript({ transcript }) {
  const bottomRef = useRef(null);

  const lastText = transcript.length > 0 ? transcript[transcript.length - 1].text : '';
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript.length, lastText]);

  return (
    <HudPanel
      title="TRANSCRIPT"
      code={`${transcript.length} TURNS`}
      style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
    >
      <div style={{
        fontFamily: 'var(--mono)', fontSize: 11.5, lineHeight: 1.65,
        overflowY: 'auto', flex: 1, minHeight: 0,
        maxHeight: 280,
      }}>
        {transcript.length === 0 ? (
          <div style={{ color: 'var(--fg-dim)', opacity: 0.5, padding: '8px 0' }}>
            No messages yet — type below to start.
          </div>
        ) : (
          transcript.map((turn, i) => <TurnLine key={i} turn={turn} />)
        )}
        <div ref={bottomRef} />
      </div>
    </HudPanel>
  );
});
