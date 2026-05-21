# Handoff: Jarvis Command Center

## Overview

The Jarvis Command Center is the primary UI surface for a personal multi-agent AI assistant. It is a real-time dashboard that visualises:

- A team of 7 day-named agents (Jarvis, Friday, Saturday, Monday, Wednesday, Thursday, Sunday), each with a distinct role and identity
- Which agent is currently being called and what tool calls / memory hits are active
- Token usage, context budget, and per-agent activity
- A live voice loop: push-to-talk → STT → routing → agent reply → TTS
- Memory inspector, Second Brain (Obsidian) integration, and a skills directory

The flagship visual is an **animated arc-reactor** centerpiece: a dotted neural cluster representing the AI brain, divided into 7 sectors (one per agent). The sector belonging to the currently-active agent lights up while a beam fires from the core to that agent on the orbit ring.

Target framework, per the project owner: **Streamlit** (Python). The reference is a Babel-in-browser React prototype — see "How to port to Streamlit" below.

## About the Design Files

The files in `reference/` are **design references created in HTML/JSX** — runnable prototypes showing intended look and behavior. They are not production code to copy verbatim.

The task is to **recreate these designs in the target codebase's environment**. The owner has stated the target is Streamlit, but the design system is framework-agnostic and can be implemented in any UI stack (Streamlit + `st.markdown(unsafe_allow_html=True)`, plain HTML + WebSocket, React, etc.) using its established patterns and libraries.

Open `reference/index.html` in a browser (with the rest of `reference/` adjacent — files are loaded by relative path via `<script>` tags) to interact with the live prototype.

## Fidelity

**High-fidelity (hifi).** The prototype uses final colors, typography, spacing, and animations. Match it pixel-perfectly where the target framework permits. Where Streamlit's primitives can't reach pixel parity, prioritise (in order):

1. The agent identity system (7 colors, glyphs, codes)
2. The dotted-brain centerpiece and its sector-lighting behavior
3. The HUD typography & framing (monospace, corner brackets, dashed dividers, glow)
4. Live telemetry layout (3-column grid: roster · reactor + transcript · right rail)

---

## Design System

### Typography

| Token | Font | Where |
|---|---|---|
| `--mono` | `JetBrains Mono` 400/500/600/700 | All telemetry, agent names, code values, transcripts |
| `--sans` | `Space Grotesk` 400/500/600/700 | Body copy in transcripts, agent reply text |

Letter-spacing matters for the HUD feel — monospace strings are tracked out by `0.10em–0.32em` depending on context.

Sizes (px):

- Agent name (large): **13** weight 700, letter-spacing 0.32em
- Agent name (rail): **11** weight 700, letter-spacing 0.16em
- Agent code (F-05 etc): **9** weight 400, letter-spacing 0.08em
- KV labels: **10** weight 400, letter-spacing 0.16em
- Transcript body: **13.5** weight 400, line-height 1.55
- Number readouts (token meter): **22–28** weight 600, with text-shadow glow

### Color Themes

Three themes are supported, swapped by setting `data-theme` on `<html>`. All other styles read from CSS custom properties on `:root` — no hardcoded theme colors anywhere except per-agent accents.

**HUD Cyan (default)**
```css
--bg:         #07090c;
--bg2:        #0c1116;
--fg:         #d8e6ed;
--fg-dim:     #5b6b78;
--accent:     #7CE7FF;
--accent-deep:#1B4F62;
--accent-2:   #FFB85C;
--line:       rgba(124,231,255,0.14);
```

**HUD Amber (`data-theme="amber"`)**
```css
--bg:         #0a0805;
--bg2:        #11100a;
--fg:         #f0e2c8;
--fg-dim:     #7a6b50;
--accent:     #FFB85C;
--accent-deep:#5a3c10;
--accent-2:   #7CE7FF;
--line:       rgba(255,184,92,0.16);
```

**Phosphor Green (`data-theme="phosphor"`)**
```css
--bg:         #020403;
--bg2:        #060a07;
--fg:         #c6f5d4;
--fg-dim:     #44604c;
--accent:     #5CFF8A;
--accent-deep:#0e3a1c;
--accent-2:   #FFB85C;
--line:       rgba(92,255,138,0.14);
```

### Agent Identity

7 agents. Each one has: id, display name, code (used like a callsign), role, accent color, accent-dim color (used for badge gradient), glyph SVG, default state, current task, and intro string.

| ID | Name | Code | Role | Accent | Accent Dim | Glyph |
|---|---|---|---|---|---|---|
| `jarvis` | JARVIS | J-00 | Orchestrator · Command Router | `#7CE7FF` | `#0F3A4A` | hexagon + center dot |
| `friday` | FRIDAY | F-05 | Web Research · News | `#FFB85C` | `#3A2A0F` | globe wireframe |
| `saturday` | SATURDAY | S-06 | Schedule · Reminders | `#C58CFF` | `#2A1A4A` | clock face |
| `monday` | MONDAY | M-01 | Code · Shell | `#5CFFAE` | `#0F3A28` | `< >` brackets |
| `wednesday` | WEDNESDAY | W-03 | Notes · Personal Facts | `#FF7CC4` | `#3A0F2A` | document w/ lines |
| `thursday` | THURSDAY | T-04 | Smart Home · HA | `#7CB8FF` | `#0F2A4A` | house outline |
| `sunday` | SUNDAY | Su-07 | Recs · Film, Series, Food | `#FF8A6E` | `#3A180F` | sun w/ rays |

Glyph SVGs are defined in `reference/agents.jsx` (`AgentGlyph` component) — copy these directly. They are all stroked (`fill="none"`), 24×24 viewBox, 1.5px stroke width.

Agent states (drives intensity & animation):

- `online` — agent is up but idle
- `busy` — currently handling a request (pulses, accent border, full intensity)
- `indexing` — background work (Wednesday embedding notes, etc.)
- `idle` — not engaged

### Spacing & Frames

- Page padding: **14px × 18px**
- Column gap: **14px**
- Panel internal padding: **14px 16px 16px** (or `10px 12px 12px` for `dense`)
- All telemetry panels share a frame style — see "Panel" component below

### Panel (the framed HUD card)

Every panel has:

1. A **1px solid line border** in `var(--line)`
2. **4 corner brackets** (8×8 SVG L-shapes) in the panel's accent color, sitting on top of the border at each corner
3. A subtle vertical gradient background: `linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0) 60%), var(--bg2)`
4. An optional title strip: title text in accent color (10px mono, 0.18em tracking, optional text-shadow glow), a fading horizontal rule, and an optional right-aligned "code" readout in `--fg-dim`
5. Title strip ends with a `1px dashed var(--line)` bottom rule

Source: `reference/hud.jsx` → `Panel`, `Bracket`.

---

## Screens / Views

The reference contains three artboards. The primary deliverable is **Variation A — Arc Reactor**. Variation B and the CLI view are bundled as alternates.

### Screen 1 — Arc Reactor Dashboard (PRIMARY, `command-center-a.jsx`)

**Purpose**: The default Jarvis screen. The user speaks via PTT, watches the brain figure light up the sector of the called agent, and reads/scans the live transcript + telemetry.

**Frame**: 1440 × 900 (16:10). Should scale gracefully to laptop/desktop viewports — preserve the 3-column grid down to ~1200px wide, then stack.

**Layout** (top to bottom):

1. **Top bar** — 44px tall, full width. Left: "JARVIS" wordmark (mono, 0.32em tracking, accent color) + version + tagline "// COMMAND CENTER · v0.1.4". Right: SESSION id, UPTIME, MODEL string, and a pulsing ONLINE pill.
2. **Body** — `display: grid; grid-template-columns: 320px 1fr 360px; gap: 14px;`
   - **Left rail (320px)**: Agent Roster panel (lists all 7 agents) + Routing Trace panel.
   - **Center column**: Reactor panel (420px tall, contains the brain + STT readout) + Transcript panel (flexes).
   - **Right rail (360px)**: Token Meter + Memory Inspector + Second Brain + Skills Directory (all dense panels).
3. **Footer bar** — 28px tall, shortcut hints in mono, plus active model badges.

**Background**: `var(--bg)` plus two radial-gradient washes:

```css
background-image:
  radial-gradient(circle at 20% 30%, color-mix(in oklab, var(--accent) 14%, transparent), transparent 50%),
  radial-gradient(circle at 80% 70%, color-mix(in oklab, var(--accent-2) 10%, transparent), transparent 55%),
  var(--bg);
```

Plus a full-bleed scanline overlay (`mix-blend-mode: screen`):

```css
background-image: repeating-linear-gradient(180deg, rgba(255,255,255,0.018) 0 1px, transparent 1px 3px);
```

#### 1a. Reactor Panel (the centerpiece)

**Frame**: 420px tall, full width of the center column. Title: `REACTOR · VOICE LINK`. Right code reads `{ACTIVE_AGENT_NAME} · ACTIVE` and updates as the user activates different agents.

**Inner layout**: 2-column flex. Left = 380×380 reactor disc. Right = transcription stack.

**Reactor disc (380×380)**, layered front-to-back:

1. **Conic radar sweep** — a `conic-gradient` from 0° rotating around the disc:
   ```css
   background: conic-gradient(from 0deg, transparent 0deg,
     color-mix(in oklab, var(--accent) 22%, transparent) 30deg,
     transparent 60deg, transparent 360deg);
   mix-blend-mode: screen;
   animation: arc-sweep 6s linear infinite;
   ```
2. **Reticle** — `Reticle` component: a 4-arrow circular reticle with concentric dashed rings and two slowly counter-rotating SVG rings (40s / 60s). Tick marks at N/E/S/W, smaller marks at corners.
3. **Two counter-rotating orbit rings** — outer dashed circle (radius 168) rotating clockwise 50s, plus two inner/outer faint rings rotating counter-clockwise 80s.
4. **3 orbiting "data packets"** — small glowing dots traveling the orbit ring at different speeds (9–13s each) using SVG `<animateMotion>` along a circular `<path>`. Each packet has a fuzzy halo + a sharp 1.4px core dot.
5. **12-tick step-rotating ring** — small ticks at radius 78–84 around the inner zone, rotating in 12 discrete steps over 24s (clock-like). First tick is brighter.
6. **Active beam** — when an agent is active (and is not Jarvis), a dashed line is drawn from `(190,190)` to the agent's badge on the orbit, in the agent's accent color, animated with a `shimmer` effect (opacity + brightness pulse, 1.4s). A solid dot animates along the line every 1.8s.
7. **Agent badges around the orbit** — each of the 7 agents placed at `angle = (i/7) * 2π - π/2` (starting from top, going clockwise) at radius 168 from the center. Each badge is a 36px `AgentBadge` (see below). Click to set that agent as active. The currently active agent gets a pulsing accent-colored frame (`hud-pulse` animation, 1.6s).
8. **BRAIN FIGURE** at the very center, 180×180. (see Brain Figure section below).
9. **HOLD · SPACE** hint label below the brain (9px mono, 0.28em, `--fg-dim`).

**Right column of reactor panel**:

- 10px mono "STT · LIVE" label, `--fg-dim`, 0.18em tracking
- Live transcription line in 16px mono, 1.5 line-height. Topic keywords highlighted in `--accent` with text-shadow glow. Trailing block cursor `▌` blinks via `hud-blink` 1s steps(2) infinite.
- **Waveform**: 56 bars, 56px tall. Each bar's height is deterministically seeded; bars animate via 6 staggered keyframes (`wave-0` ... `wave-5`, each 1.6–2.8s, alternating).
- A footer row: `WHISPER · LOCAL` · `−14 dB` · `1.2s` · `● REC` (in accent color).
- A 1px `var(--line)` separator.
- 2-column KV grid:
  - `ROUTED TO` → active agent name in their accent color
  - `CONFIDENCE` → 0.92 (accent)
  - `LATENCY` → 320 ms
  - `MODE` → VOICE → TEXT (accent-2)

#### 1b. Brain Figure (the dotted neural cluster — CRITICAL)

**Source**: `reference/brain-figure.jsx`.

**Dimensions**: 180×180px container with a viewBox of `-80 -80 160 160`. Dots are positioned in this coordinate space.

**Dot generation** (deterministic, seeded — call once and cache):

```
RINGS = [
  { r: 8,  count: 6  },
  { r: 16, count: 12 },
  { r: 24, count: 18 },
  { r: 32, count: 22 },
  { r: 40, count: 26 },
  { r: 48, count: 30 },
  { r: 56, count: 32 },
  { r: 63, count: 28 },
]
```

For each `(ringIdx, k)`:
- baseAngle = `(k / count) * 2π`
- jitterA = `(seed(id) - 0.5) * 0.18`
- jitterR = `(seed(id+1000) - 0.5) * 3.5`
- angle = `baseAngle + jitterA`, rr = `r + jitterR`
- `x = cos(angle) * rr * 1.06`, `y = sin(angle) * rr * 0.92`  (slight horizontal oval)
- **Hemisphere fissure**: skip dot if `|x| < 2.5 && 14 < rr < 56` — creates a faint vertical gap
- Hub flag: 14% of dots are larger ("hub neurons", radius 1.7 vs 0.95)

`seed(i)`: `let x = sin(i * 12.9898) * 43758.5453; return x - floor(x);` — deterministic pseudo-random.

**Region assignment** per dot:
- `ringIdx <= 1` → region 0 (Jarvis, inner core)
- `ringIdx >= 2` → 6 outer wedges of 60° each, measured clockwise from top:
  ```
  fromTop = (atan2(y, x) + π/2 + 2π) mod 2π
  sectorIdx = floor(fromTop / (2π/6))          // 0..5
  region = sectorIdx + 1                        // 1..6 → Friday..Sunday
  ```

**Per-dot rendering**:

- fill: `AGENTS[region].accent`
- opacity by state, with `transition: opacity 0.6s, r 0.4s`:
  - if `region === activeAgent` → `opacity 1.0`, radius × 1.15, `filter: drop-shadow(0 0 2.5px accent)`, animated via `brain-pulse-fast` (1.0s + (i%7)*0.13s staggered)
  - else if `state === 'indexing'` → `opacity 0.45`
  - else if `state === 'online'` → `opacity 0.22`
  - else `opacity 0.10`

**Halo behind the active sector**: a radial-gradient `<circle>` of radius 34, animated via `brain-halo` (2.4s, opacity 0.25 → 0.55, scale 1 → 1.08). Positioned at:
- Jarvis (idx 0): center (0,0), uses a generic core gradient
- Other agents (idx 1..6): sector center at radius 38, angle from top = `(sectorIdx + 0.5) * (2π/6)` where `sectorIdx = idx - 1`. In SVG coords: `cx = sin(angle) * 38`, `cy = -cos(angle) * 38`.

**Connection lines** in the active sector: for each "hub" dot in that sector, draw a thin line from `(d.x*0.15, d.y*0.15)` to `(d.x, d.y)` in the agent's accent at 35% opacity, with `brain-pulse-slow` animation (1.2–2.0s staggered).

**Inner ring outline**: a `circle r=11` dashed (`1 2` dash), accent color at 0.35 opacity — hints at the orchestrator boundary.

**Central fissure line**: a 1-3 dashed line from `(0, -58)` to `(0, 58)` in `--fg-dim` at 0.4 opacity.

**Center label**: "JARVIS" text overlaid in the absolute center, 9px mono, 0.28em tracking, color `--fg` (or `--accent` if Jarvis is active), text-shadow glow when Jarvis active.

#### 1c. Agent Roster Panel (left rail)

Vertical list of all 7 agents. Each row is 42px tall:

- 32px `AgentBadge` on the left (hexagonal clipped frame, glyph in center, accent border + glow)
- Name (mono 11px 0.14em accent) + code (mono 9px dim) on one line
- Current task on the next line (mono 10px dim, ellipsised)
- Right side: status dot (6px circle, pulsing if busy/indexing) + state label (mono 9px 0.1em)
- Left border: 2px solid in the agent's accent color
- Background tint for busy agents: `linear-gradient(90deg, ${accent}11, transparent)`

#### 1d. Routing Trace Panel (left rail)

Mono terminal-style trace:
```
> regex.match( "roll call" )
  └─ miss
> haiku.classify(...)
  └─ target: friday
  └─ confidence: 0.92
> dispatch → FRIDAY
```

Each line 11px mono, dim base, with agent names / values colored. Accent for the panel: `--accent-2` (amber by default).

#### 1e. Token Meter Panel (right rail)

- Large display: **18,420 TOK** (28px mono accent-2, text-shadow glow) + small `· $0.142` subtitle
- Two stacked progress bars: `CONTEXT BUDGET` 1,850/2,000 (accent-2), `CACHE HIT RATE` 68% (accent)
- Per-agent token list — for each agent with `tokens > 0`: dot · name · token count · mini bar (60×4 px) in agent color

Meter component: 6px tall bar with 1px border, 10% tick marks rendered as a repeating-linear-gradient overlay at 0.5 opacity. Fill is a left-to-right gradient with a glow.

#### 1f. Memory Inspector Panel (right rail)

Tiered context budget. Header row: `SLOT · CAP · USED · HITS`. Five rows:

| Tier | Slot | Cap | Used | Hits |
|---|---|---|---|---|
| T1 | RECENT (friday) | 800 | 612 | 4 |
| T2 | SEMANTIC (friday) | 600 | 488 | 3 |
| T3 | FACTS (wednesday) | 300 | 221 | 8 |
| T4 | SESSION SUMMARY | 200 | 142 | 1 |
| T5 | AGENT STATE | 100 | 48 | 0 |

Each row: 3px tall fill bar in `--accent` with glow, dashed-bottom-border separator.

Then a `TOP HIT · cosine 0.81` callout in a `var(--accent)` framed card:

> [wednesday] "User prefers Go over Rust for backend services; cites concurrency model and tooling…"

#### 1g. Second Brain Panel (right rail)

Accent: `#FF7CC4` (Wednesday's pink). 2×2 grid of quick buttons:
- SAVE TURN ⌘S
- SEARCH NOTES ⌘/
- INJECT FACT ⌘I
- OPEN VAULT ⌘O

Each button: `1px solid ${accent}44` border, `linear-gradient(135deg, ${accent}11, transparent)` bg, mono 10px label + 9px hint.

Below: a list of recent indexed notes (3 visible), `◆` bullet in pink, filename in `--fg`.

#### 1h. Skills Directory Panel (right rail)

Accent: `#5CFFAE` (Monday's green). List of 3 available skills with `▸` bullet, name in fg, status pill (AVAILABLE). Each row in a `1px solid var(--line)` frame.

Footer: `+ DROP NEW SKILL` button, dashed border in skill green.

#### 1i. Transcript Panel

A scrollable mono-style log of turns. Each line:

- Timestamp (`11:38:02`, dim, fixed 60px col)
- Speaker tag (88px col, agent accent w/ glow for agent turns, white for user, accent-2 for tool, dim for system)
- Body (flex 1)

Tool lines start with `$` and use `--accent-2`. System lines `--fg-dim`. Lines have dashed bottom borders at ~3% opacity.

#### 1j. Footer Bar

```
◉ PTT [SPACE]    ◇ ROLL CALL [⌘R]    ◇ ROUTE [⌘K]    ◇ MEMORY [⌘M]    [haiku-4.5 · routing]    [sonnet-4.6 · friday]    [obsidian · linked]
```

10px mono, 0.12em tracking, separator labels in dim, keys in `--fg`, model badges in their respective accents.

### Screen 2 — Bridge Grid Dashboard (ALTERNATE, `command-center-b.jsx`)

A second exploration: instead of a radial reactor, agents live in a **vertical left rail of tall cards**, and a **full-width PTT bar across the bottom** holds the central button + waveform + active agent badge. The center column is a clean transcript stage with tool-call cards. Right column stacks Token Meter, Memory Inspector, and a 2×1 Second Brain / Skills row.

Use this only if the radial design proves impractical in Streamlit — Variation A is the preferred direction.

### Screen 3 — CLI / Terminal View (`cli-view.jsx`)

A headless text-mode version of Jarvis, in case a developer wants to run it over SSH or in a terminal pane. Same colors & identity, rendered as ANSI-style monospace output:

- Boot banner with ASCII wordmark
- Subsystem boot trace with `✓` ok markers
- Roll-call output: each agent intro on its own line, `[NAME    ]` tag in their accent color
- Routing trace, context budget breakdown, tool call result, agent reply
- Bottom status bar with session, tokens, context, active agent, shortcut hints

Window chrome is a macOS-style title bar with three traffic-light dots. Background gets the same scanline overlay.

---

## Interactions & Behavior

### Voice loop (the canonical flow)

1. User holds **SPACE** → PTT activates → mic captures audio
2. Brain figure pulses, ONLINE dot pulses faster
3. Audio streams to `faster-whisper` (or remote STT) → transcription appears live in the STT readout, accent-color highlights on detected entities
4. On release, router classifies → routing trace panel updates → target agent sector lights up in the brain → beam fires from core to that agent's orbit position
5. Agent badge pulses, agent's status changes to `busy`, current task updates
6. If a tool is invoked, transcript adds a tool-call card with timing/tokens
7. Agent reply streams into the transcript; token meter ticks up; memory inspector shows which tiers hit
8. Reply is spoken via TTS; brain returns to ambient

### Click interactions on the prototype

- **Click an orbit agent** → set that agent active. Brain sector lights, beam reroutes, "ROUTED TO" KV updates, panel header code updates.
- **Click the brain itself** → activate Jarvis (cyan core glow lights, beam disappears since Jarvis is the orchestrator).
- **Top-right Tweaks toggle** → cycle theme (cyan / amber / phosphor).

### Animations (all CSS / SVG, no JS animation loop)

| Animation | Duration | Easing | Where |
|---|---|---|---|
| `hud-pulse` | 1.4–1.6s | ease-in-out | Status dots, active agent frames |
| `hud-blink` | 1s steps(2) | — | Cursor block in STT readout |
| `arc-rotate-cw` | 14s / 24s / 50s | linear | Inner core ring / tick ring / outer orbit ring |
| `arc-rotate-ccw` | 60s / 80s | linear | Reticle inner rings / inner+outer faint rings |
| `arc-sweep` | 6s | linear | Conic radar sweep |
| `arc-breathe` | 3.2s | ease-in-out | Reactor core glow (legacy; brain replaced it but keep for fallback) |
| `arc-shimmer` | 1.4s | ease-in-out | Active beam shimmer (opacity + brightness) |
| `brain-pulse-fast` | 1.0–1.9s staggered | ease-in-out | Dots in the active sector (opacity 1 ↔ 0.55, scale 1 ↔ 0.92) |
| `brain-pulse-slow` | 1.2–2.0s | ease-in-out | Connection lines in active sector |
| `brain-halo` | 2.4s | ease-in-out | Active sector halo (opacity 0.25 ↔ 0.55, scale 1 ↔ 1.08) |
| `wave-0..5` | 1.6–2.8s | ease-in-out alternate | Waveform bar heights |
| Orbiting packets | 9 / 11 / 13s | linear | SVG `<animateMotion>` on 3 dots traveling the orbit ring |

---

## State Management

State variables needed at runtime:

| State | Shape | Updated by |
|---|---|---|
| `session` | `{ id, started_at, uptime_s }` | Wallclock; written at boot |
| `agents[]` | array of `{ id, state, current_task, tokens, hits }` | Orchestrator on dispatch/return |
| `active_agent_id` | string | Router decision; also user click on orbit |
| `transcript[]` | array of `{ ts, who: user\|agent\|tool\|system, agent_id, text, meta }` | Each turn |
| `tokens` | `{ session_total, by_agent, context_used, context_cap, cache_hit_pct }` | After each LLM call |
| `memory_tiers` | `{ T1..T5: { cap, used, hits } }` | ContextBuilder after each retrieval |
| `routing_trace` | array of `{ step, result, ms }` | Router emits per request |
| `top_hit` | `{ namespace, text, cosine }` | Retriever after each search |
| `voice` | `{ recording: bool, level_db, duration_s }` | PTT layer |
| `obsidian` | `{ linked: bool, vault_path, note_count, recent: [...] }` | Boot + on each save |
| `theme` | `'cyan' \| 'amber' \| 'phosphor'` | Tweaks panel; persisted |

For Streamlit specifically: store these in `st.session_state`. Use a small WebSocket (or `streamlit-autorefresh` with a polling loop) to push live updates from the orchestrator into session state and trigger reruns.

---

## How to port to Streamlit (target framework)

Streamlit is HTML-under-the-hood, so the visual design is reproducible to ~95% fidelity. Strategy:

1. **Inject the theme + base CSS once at the top of the app** using `st.markdown('<style>...</style>', unsafe_allow_html=True)`. Copy the `:root { ... }` blocks and the keyframes from `reference/index.html`.

2. **Render each panel via a helper function** that returns a single `st.markdown(unsafe_allow_html=True)` block containing the panel frame + content. This is much faster and more predictable than nesting Streamlit containers for visual structure.

   ```python
   def hud_panel(title, code, accent, body_html, dense=False):
       return st.markdown(f"""
       <div class="hud-panel{' dense' if dense else ''}" style="--panel-accent: {accent};">
         <span class="bracket tl"></span>...
         <div class="hud-panel-title">{title}<div class="hud-panel-code">{code}</div></div>
         <div class="hud-panel-body">{body_html}</div>
       </div>
       """, unsafe_allow_html=True)
   ```

3. **Use `st.columns([320, 1, 360])` for the body grid.** Each column is a sequence of panel calls.

4. **The brain figure**: keep the dot-generation logic in Python (it's deterministic — port `make_brain_dots()` 1:1), then render as inline SVG inside a `st.markdown`. Re-render only when `active_agent_id` changes. CSS keyframes do all the animation; no Python animation loop needed.

5. **For the live voice loop**: use `streamlit-webrtc` (or `audio-recorder-streamlit`) for PTT. Run STT in a worker thread, push partial transcripts into `st.session_state` and call `st.rerun()` on each update.

6. **For live telemetry refresh** (transcript, token meter, waveform): use `streamlit-autorefresh` at ~250ms when an agent is busy, longer when idle. Or wire a WebSocket → SSE → `streamlit_javascript` to push targeted DOM updates.

7. **For the Tweaks panel**: skip the custom drag UI; use `st.sidebar` with `st.radio` for theme, and toggle the `data-theme` attribute on the document root via a small JS injection.

Variation B (Bridge Grid) is easier in Streamlit because it's a pure grid with no radial geometry. Use it as a fallback if the radial reactor proves too expensive to render at 60fps inside Streamlit's iframe model.

---

## Files

```
reference/
├── index.html              # Entry point; theme CSS variables; loads all JSX files
├── design-canvas.jsx       # Canvas wrapper for browsing the variants (not part of the app)
├── tweaks-panel.jsx        # Theme switcher
├── agents.jsx              # AGENTS registry + AgentGlyph + AgentBadge components
├── hud.jsx                 # Panel, Bracket, Reticle, Waveform, Meter, KV, Dot primitives
├── brain-figure.jsx        # The dotted neural cluster — THE CENTERPIECE
├── command-center-a.jsx    # Variation A — Arc Reactor (PRIMARY)
├── command-center-b.jsx    # Variation B — Bridge Grid (alternate)
└── cli-view.jsx            # CLI / terminal mode
```

Open `reference/index.html` directly in a browser to interact with the live prototype. The Tweaks panel in the top-right cycles the theme; orbit agents in Variation A are clickable to demonstrate the brain-sector lighting.

---

## Design Tokens (quick reference)

```css
/* HUD Cyan */
--bg: #07090c;      --bg2: #0c1116;
--fg: #d8e6ed;      --fg-dim: #5b6b78;
--accent: #7CE7FF;  --accent-deep: #1B4F62;  --accent-2: #FFB85C;
--line: rgba(124,231,255,0.14);

/* Spacing */
4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 22 · 28 · 40 px

/* Type */
--mono: "JetBrains Mono", ui-monospace, monospace;
--sans: "Space Grotesk", system-ui, sans-serif;

/* Border radii: 0 everywhere (HUDs have sharp corners) */

/* Common shadows */
ring-glow:    0 0 12px -2px <accent>66, inset 0 0 12px -6px <accent>
text-glow:    0 0 12px <accent>aa
panel-shadow: 0 30px 80px -20px rgba(0,0,0,0.6), 0 0 80px -20px <accent>
```

---

## Assets

No raster images. All visuals are SVG (agent glyphs, reticle, brain dots, waveform bars) or pure CSS (gradients, scanlines, panel frames). Two Google Fonts: **JetBrains Mono** and **Space Grotesk** — load via `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?...">`.
