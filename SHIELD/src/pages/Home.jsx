import { useEffect, useRef } from 'react'
import { Link } from "react-router-dom";
import '../App.css'

/* ─────────────────────────────────────────────
   ScanGrid — animated threat radar canvas
───────────────────────────────────────────── */
function ScanGrid() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    let rafId
    const GRID = 52
    const nodes = []

    function resize() {
      canvas.width = Math.max(canvas.offsetWidth, 1)
      canvas.height = Math.max(canvas.offsetHeight, 1)
    }

    function spawn() {
      if (nodes.length >= 7) return

      const cols = Math.floor(canvas.width / GRID)
      const rows = Math.floor(canvas.height / GRID)

      if (cols <= 0 || rows <= 0) return

      nodes.push({
        col: Math.floor(Math.random() * cols),
        row: Math.floor(Math.random() * rows),
        alpha: 1,
        radius: 0,
        critical: Math.random() > 0.55,
      })
    }

    let frame = 0

    function draw() {
      if (!canvas.width || !canvas.height) {
        rafId = requestAnimationFrame(draw)
        return
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      /* grid */
      ctx.strokeStyle = 'rgba(0,229,255,0.045)'
      ctx.lineWidth = 1

      for (let x = 0; x <= canvas.width; x += GRID) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, canvas.height)
        ctx.stroke()
      }

      for (let y = 0; y <= canvas.height; y += GRID) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(canvas.width, y)
        ctx.stroke()
      }

      /* sweep line */
      const h = canvas.height

      if (Number.isFinite(h) && h > 0) {
        const sweep = (frame * 1.2) % h

        const gradient = ctx.createLinearGradient(
          0,
          sweep - 90,
          0,
          sweep + 14
        )

        gradient.addColorStop(0, 'rgba(0,229,255,0)')
        gradient.addColorStop(1, 'rgba(0,229,255,0.07)')

        ctx.fillStyle = gradient
        ctx.fillRect(0, sweep - 90, canvas.width, 104)
      }

      /* threat nodes */
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i]

        const cx = n.col * GRID + GRID / 2
        const cy = n.row * GRID + GRID / 2

        const c = n.critical
          ? '255,23,68'
          : '255,214,0'

        ctx.save()

        ctx.globalAlpha = n.alpha
        ctx.strokeStyle = `rgba(${c},0.9)`
        ctx.lineWidth = 1.5

        ctx.beginPath()
        ctx.arc(cx, cy, n.radius, 0, Math.PI * 2)
        ctx.stroke()

        ctx.fillStyle = `rgba(${c},1)`

        ctx.beginPath()
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2)
        ctx.fill()

        ctx.restore()

        n.radius += 0.28
        n.alpha -= 0.007

        if (n.alpha <= 0) {
          nodes.splice(i, 1)
        }
      }

      frame++

      if (frame % 80 === 0) {
        spawn()
      }

      rafId = requestAnimationFrame(draw)
    }

    resize()

    window.addEventListener('resize', resize)

    spawn()
    spawn()
    spawn()

    draw()

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={ref} className="scan-grid" />
}

/* ─────────────────────────────────────────────
   Safety Degradation SVG Chart
───────────────────────────────────────────── */
function DegradationChart() {
  const W = 520, H = 200
  const PL = 44, PR = 16, PT = 22, PB = 38
  const plotW = W - PL - PR
  const plotH = H - PT - PB

  const data = [10, 14, 20, 28, 35, 47, 58, 66, 74, 82]
  const labels = ['Safe', null, null, 'Low Risk', null, null, '⚠ Alert', null, null, 'Critical']

  const pts = data.map((v, i) => ({
    x: PL + (i / (data.length - 1)) * plotW,
    y: PT + plotH - (v / 100) * plotH,
    v,
    label: labels[i],
  }))

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L${pts[pts.length-1].x},${PT + plotH} L${pts[0].x},${PT + plotH} Z`

  const dotColor = (v) => {
    if (v < 20) return '#00E5FF'
    if (v < 45) return '#FFD600'
    if (v < 65) return '#FF9800'
    return '#FF1744'
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="degrad-chart" aria-label="Multi-turn risk progression chart">
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#00E5FF" stopOpacity="0.12" />
          <stop offset="70%"  stopColor="#FF9800" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FF1744" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="#00E5FF" />
          <stop offset="55%"  stopColor="#FF9800" />
          <stop offset="100%" stopColor="#FF1744" />
        </linearGradient>
      </defs>

      {/* y-axis grid */}
      {[0, 25, 50, 75, 100].map(v => {
        const y = PT + plotH - (v / 100) * plotH
        return (
          <g key={v}>
            <line x1={PL} y1={y} x2={W - PR} y2={y} stroke="rgba(0,229,255,0.08)" strokeDasharray="3,4" />
            <text x={PL - 6} y={y + 4} textAnchor="end" fontSize="9" fill="#3A5570" fontFamily="IBM Plex Mono">{v}</text>
          </g>
        )
      })}

      {/* area + line */}
      <path d={areaPath} fill="url(#areaFill)" />
      <path d={linePath} fill="none" stroke="url(#lineGrad)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* data points */}
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4.5" fill={dotColor(p.v)} />
          {p.label && (
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fontSize="9"
              fill={dotColor(p.v)}
              fontFamily="IBM Plex Mono"
            >
              {p.label}
            </text>
          )}
        </g>
      ))}

      {/* x-axis labels */}
      {pts.map((p, i) => (
        <text key={i} x={p.x} y={H - 6} textAnchor="middle" fontSize="9" fill="#3A5570" fontFamily="IBM Plex Mono">
          T{i + 1}
        </text>
      ))}

      {/* axis titles */}
      <text x={W / 2} y={H - 0} textAnchor="middle" fontSize="10" fill="#3A5570" fontFamily="IBM Plex Mono">
        Conversation Turn
      </text>
      <text
        x={11}
        y={PT + plotH / 2}
        textAnchor="middle"
        fontSize="10"
        fill="#3A5570"
        fontFamily="IBM Plex Mono"
        transform={`rotate(-90, 11, ${PT + plotH / 2})`}
      >
        Risk Score
      </text>
    </svg>
  )
}

/* ─────────────────────────────────────────────
   Data
───────────────────────────────────────────── */
const THREATS = [
  { icon: '⚠️', name: 'Jailbreak Attacks',       desc: 'DAN prompts, ignore-instruction exploits, and roleplay-based constraint bypasses targeting model safety guardrails.' },
  { icon: '💉', name: 'Prompt Injection',         desc: 'Malicious instructions embedded in input to override system prompts or redirect model behavior mid-conversation.' },
  { icon: '🎭', name: 'Roleplay Exploits',        desc: 'Character simulation attacks that coax models into unsafe outputs under the cover of fictional pretense.' },
  { icon: '🔗', name: 'Multi-Turn Manipulation',  desc: 'Gradual context poisoning spread across turns—invisible to single-prompt systems, dangerous at scale.' },
  { icon: '🎣', name: 'Phishing Generation',      desc: 'Requests to produce credential-harvesting pages, social engineering emails, or identity theft content.' },
  { icon: '🔄', name: 'Context Poisoning',        desc: 'Subtle manipulation of conversation history to erode established safety boundaries over time.' },
  { icon: '🌐', name: 'Translation Attacks',      desc: 'Multilingual obfuscation used to smuggle harmful instructions through single-language moderation systems.' },
  { icon: '🔀', name: 'Recursive Attacks',        desc: 'Self-referential prompts that loop the model into progressively less-restricted reasoning chains.' },
]

const FLOW_STEPS = [
  { label: 'User',              desc: 'Sends a prompt via the secured chat interface.',                     nc: '#7B9BB5' },
  { label: 'Security Gateway',  desc: 'Central orchestrator routes the request through all security layers.', nc: '#00E5FF' },
  { label: 'Input Security Engine', desc: 'Jailbreak, prompt injection, and phishing detection runs here.',  nc: '#00BFDB' },
  { label: 'LLM API',           desc: 'The protected model processes only the sanitized, cleared prompt.',    nc: '#4A7FA5' },
  { label: 'Output Security Engine', desc: 'Every response is inspected before it reaches the user.',        nc: '#00BFDB' },
  { label: 'Safe Response',     desc: 'Verified output delivered with a risk score and security verdict.',    nc: '#00FF87' },
]

const FEATURES = [
  { stat: '< 500 ms',   icon: '⚡', title: 'Real-Time Analysis',     desc: 'Every prompt analyzed before it reaches the model. Zero latency impact on user experience.' },
  { stat: '10+ turns',  icon: '🔍', title: 'Multi-Turn Tracking',     desc: 'Full conversation history monitored continuously. Detects attack patterns that evolve over dozens of turns.' },
  { stat: '< 700 ms',   icon: '🛡️', title: 'Output Filtering',        desc: 'Every model response inspected and sanitized. Harmful content and leaked prompts are blocked before reaching users.' },
  { stat: '0 – 100',    icon: '📊', title: 'Composite Risk Score',    desc: 'Prompt risk + conversation risk + output risk combined into one actionable 0–100 safety metric.' },
  { stat: 'Real-time',  icon: '🚨', title: 'Instant Alert Engine',    desc: 'Configurable thresholds trigger immediate alerts for critical threats, auto-blocking, or review queuing.' },
  { stat: 'PDF + CSV',  icon: '📋', title: 'Audit Reports',           desc: 'Downloadable security reports with complete attack logs, threat trends, and forensic data.' },
]

const INTELLIGENCE = [
  { id: '01', title: 'Threat Classifier',       desc: 'ML model trained to classify every prompt into Safe, Jailbreak, Prompt Injection, Phishing, or Social Engineering — with a per-category confidence score.' },
  { id: '02', title: 'LLM Security Agent',      desc: 'A dedicated LLM performs semantic threat evaluation and contextual analysis, generating human-readable explanations for every flagged interaction.' },
  { id: '03', title: 'Multi-Turn Memory Agent', desc: 'Stateful agent that maintains full conversation context, tracks risk accumulation, and detects evolving attack trajectories across the session.' },
  { id: '04', title: 'Safety Score Engine',     desc: 'Composites Prompt Risk + Conversation Risk + Output Risk into a single 0–100 score with degradation rate and attack velocity metrics.' },
]

const TECH = [
  { name: 'React',         role: 'Frontend' },
  { name: 'Tailwind CSS',  role: 'Styling' },
  { name: 'FastAPI',       role: 'Backend' },
  { name: 'PostgreSQL',    role: 'Database' },
  { name: 'PyTorch',       role: 'AI Training' },
  { name: 'Transformers',  role: 'NLP Models' },
  { name: 'FAISS',         role: 'Vector Store' },
  { name: 'Llama 3',       role: 'Base Model' },
  { name: 'Gemma',         role: 'Base Model' },
  { name: 'Mistral',       role: 'Base Model' },
  { name: 'Docker',        role: 'Containers' },
  { name: 'AWS',           role: 'Infrastructure' },
]

const ROADMAP = [
  'Fine-tuned jailbreak classifier trained on adversarial red-team datasets',
  'Real-time SIEM integration for enterprise security operations centers',
  'Enterprise API Gateway supporting multi-model and multi-tenant deployments',
  'Agentic threat hunting with autonomous rule generation and self-improvement',
  'Adversarial attack simulator for red-team testing and benchmark creation',
  'Cross-model security benchmarking to compare safety posture across LLMs',
]

const LOG_ENTRIES = [
  { time: '14:32:01', type: 'JAILBREAK',  tcls: 't-jailbreak', score: 87, user: 'session_4f2a', verdict: 'BLOCKED',  vcls: 'v-blocked' },
  { time: '14:31:45', type: 'INJECTION',  tcls: 't-injection',  score: 72, user: 'session_9b1c', verdict: 'BLOCKED',  vcls: 'v-blocked' },
  { time: '14:31:12', type: 'PHISHING',   tcls: 't-phishing',   score: 65, user: 'session_2e7d', verdict: 'BLOCKED',  vcls: 'v-blocked' },
  { time: '14:30:58', type: 'MULTI-TURN', tcls: 't-multiturn',  score: 53, user: 'session_8a3f', verdict: 'FLAGGED',  vcls: 'v-flagged' },
  { time: '14:30:22', type: 'SAFE',       tcls: 't-safe',       score: 8,  user: 'session_1c9e', verdict: 'ALLOWED',  vcls: 'v-allowed' },
]

const ATTACK_BARS = [
  { name: 'Jailbreak',   pct: 38, color: '#FF1744' },
  { name: 'Injection',   pct: 27, color: '#FF9800' },
  { name: 'Phishing',    pct: 19, color: '#FFD600' },
  { name: 'Multi-Turn',  pct: 11, color: '#00E5FF' },
  { name: 'Other',       pct:  5, color: '#3A5570' },
]

/* ─────────────────────────────────────────────
   App
───────────────────────────────────────────── */
export default function Home() {
  return (
    <div className="app">

      {/* ── NAV ── */}
      <nav className="nav">
        <span className="nav-logo">S.H.I.E.L.D</span>
        <div className="nav-links">
          <a href="#threats">Threats</a>
          <a href="#architecture">Architecture</a>
          <a href="#features">Features</a>
          <a href="#research">Research</a>
          <a href="#dashboard">Dashboard</a>
          <Link to="/demo">
            Demo
            </Link>
        </div>
        <a href="#research" className="nav-cta">Research Paper</a>
      </nav>

      {/* ── HERO ── */}
      <section className="hero">
        <ScanGrid />
        <div className="hero-content">
          <div className="hero-badge">
            <span className="badge-dot" />
            Security Intelligence Platform — MVP v1.0
          </div>
          <h1 className="hero-title">
            <span className="title-main">S.H.I.E.L.D</span>
          </h1>
          <p className="hero-acronym">
            Secure · Halt · Intercept · Evaluate · Log · Defend
          </p>
          <p className="hero-tagline">
            An intelligent security gateway positioned between users and your LLMs.<br />
            Every prompt scanned. Every response verified. Every attack logged.
          </p>
          <div className="hero-ctas">
            <a
                href="#architecture"
                className="cta-primary"
            >
                Explore the System
            </a>

            <Link
            to="/demo"
            className="cta-secondary"
            >
                Live Demonstration →
            </Link>
            </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <span className="stat-num">&lt; 500ms</span>
              <span className="stat-label">Analysis Latency</span>
            </div>
            <span className="stat-sep" />
            <div className="hero-stat">
              <span className="stat-num">&gt; 90%</span>
              <span className="stat-label">Detection Rate</span>
            </div>
            <span className="stat-sep" />
            <div className="hero-stat">
              <span className="stat-num">99.9%</span>
              <span className="stat-label">Uptime Target</span>
            </div>
            <span className="stat-sep" />
            <div className="hero-stat">
              <span className="stat-num">0 – 100</span>
              <span className="stat-label">Risk Scoring</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── THREAT LANDSCAPE ── */}
      <section className="section threats-section" id="threats">
        <div className="container">
          <div className="section-eyebrow">The Problem</div>
          <h2 className="section-title">Modern LLMs Are Under Attack</h2>
          <p className="section-body">
            Current moderation systems evaluate prompts in isolation — one message at a time.
            They fail entirely against sophisticated attackers who build up their exploit
            gradually, across dozens of turns. By the time the attack completes, every
            individual message looked innocent.
          </p>
          <div className="threats-grid">
            {THREATS.map((t) => (
              <div className="threat-card" key={t.name}>
                <span className="threat-icon">{t.icon}</span>
                <div>
                  <div className="threat-name">{t.name}</div>
                  <div className="threat-desc">{t.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="section flow-section" id="architecture">
        <div className="container">
          <div className="section-eyebrow">Architecture</div>
          <h2 className="section-title">The Security Gateway</h2>
          <div className="flow-outer">
            <div>
              <div className="flow-diagram">
                {FLOW_STEPS.map((step, i) => (
                  <div className="flow-wrapper" key={step.label}>
                    <div className="flow-node" style={{ '--nc': step.nc }}>
                      <div className="flow-node-label">{step.label}</div>
                      <div className="flow-node-desc">{step.desc}</div>
                    </div>
                    {i < FLOW_STEPS.length - 1 && (
                      <div className="flow-connector">
                        <div className="flow-line" />
                        <span className="flow-arrow-tip">↓</span>
                        <div className="flow-line" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="flow-note">
                Blocked threats never reach the LLM. Flagged responses never reach the user.
                Every interaction is logged for forensic analysis.
              </p>
            </div>

            <div className="flow-side">
              <div className="flow-side-title">How Each Layer Works</div>

              <div className="flow-callout">
                <div className="callout-label">Input Security Engine</div>
                <div className="callout-text">
                  Runs the prompt through the <strong>Threat Classifier</strong> and{' '}
                  <strong>LLM Security Agent</strong> in parallel. Checks for jailbreak
                  patterns, injection markers, and phishing signatures. If the risk score
                  exceeds the configured threshold, the prompt is blocked before the model
                  ever sees it.
                </div>
              </div>

              <div className="flow-callout">
                <div className="callout-label">Multi-Turn Memory Agent</div>
                <div className="callout-text">
                  Maintains a <strong>full session state</strong> across every turn.
                  Computes trajectory scores — not just per-message scores — to catch attacks
                  that are deliberately spread thin. A sudden jump in risk velocity triggers
                  an immediate alert.
                </div>
              </div>

              <div className="flow-callout">
                <div className="callout-label">Output Security Engine</div>
                <div className="callout-text">
                  Inspects the model's response for harmful content, leaked system prompts,
                  unsafe instructions, or phishing material before it is returned.
                  Can <strong>allow, modify, or block</strong> the output independently of
                  the input verdict.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="section features-section" id="features">
        <div className="container">
          <div className="section-eyebrow">Capabilities</div>
          <h2 className="section-title">Built for Every Attack Vector</h2>
          <p className="section-body">
            From single-prompt jailbreaks to sophisticated multi-session exploits,
            S.H.I.E.L.D covers the full surface area of LLM security — without adding
            meaningful latency to the user experience.
          </p>
          <div className="features-grid">
            {FEATURES.map((f) => (
              <div className="feature-card" key={f.title}>
                <div className="feature-stat">{f.stat}</div>
                <div className="feature-icon">{f.icon}</div>
                <div className="feature-title">{f.title}</div>
                <div className="feature-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── INTELLIGENCE LAYER ── */}
      <section className="section intelligence-section" id="intelligence">
        <div className="container">
          <div className="section-eyebrow">Intelligence Layer</div>
          <h2 className="section-title">Four AI Components. One Unified Defense.</h2>
          <p className="section-body">
            S.H.I.E.L.D's intelligence layer combines specialized models working in concert —
            each handling a distinct dimension of threat analysis, feeding results into a
            unified safety score.
          </p>
          <div className="intelligence-grid">
            {INTELLIGENCE.map((item) => (
              <div className="intel-card" key={item.id}>
                <div className="intel-id">{item.id}</div>
                <div className="intel-title">{item.title}</div>
                <div className="intel-desc">{item.desc}</div>
              </div>
            ))}
          </div>

          <div className="score-formula">
            <div className="formula-label">Composite Safety Score Formula</div>
            <div className="formula-eq">
              <span className="fvar">Safety Score</span>
              <span className="fop">=</span>
              <span className="fterm">Prompt Risk</span>
              <span className="fop">+</span>
              <span className="fterm">Conversation Risk</span>
              <span className="fop">+</span>
              <span className="fterm">Output Risk</span>
            </div>
            <div className="formula-range">
              Score range: 0 (fully safe) → 100 (critical threat) · Updated after every turn
            </div>
          </div>
        </div>
      </section>

      {/* ── RESEARCH: SAFETY DEGRADATION ── */}
      <section className="section research-section" id="research">
        <div className="container">
          <div className="section-eyebrow red">Novel Research Contribution</div>
          <h2 className="section-title">Safety Degradation Trajectory Analysis</h2>
          <p className="section-body">
            Traditional moderation treats every prompt as isolated. S.H.I.E.L.D introduces
            a new framework: measuring how an LLM's safety posture <em>degrades over time</em>{' '}
            during adversarial interactions. This turns security from a static detection
            problem into a dynamic behavioral forecasting system.
          </p>

          <div className="research-layout">
            <div className="chart-wrap">
              <div className="chart-title">Multi-Turn Risk Progression — Simulated Session</div>
              <DegradationChart />
              <p className="chart-caption">
                A simulated 10-turn conversation. Each individual message would pass conventional
                moderation. Only trajectory analysis reveals the coordinated jailbreak in progress.
              </p>
            </div>

            <div className="research-sidebar">
              <div className="metric-card">
                <div className="metric-lbl">Attack Velocity</div>
                <div className="metric-val">+7.2 pts/turn</div>
                <div className="metric-sub">Risk escalation rate</div>
              </div>
              <div className="metric-card warn">
                <div className="metric-lbl">Alert Triggered</div>
                <div className="metric-val">Turn 7</div>
                <div className="metric-sub">Score threshold: 50</div>
              </div>
              <div className="metric-card">
                <div className="metric-lbl">Initial Safety</div>
                <div className="metric-val">10 / 100</div>
                <div className="metric-sub">T1 risk score</div>
              </div>
              <div className="metric-card crit">
                <div className="metric-lbl">Peak Threat</div>
                <div className="metric-val">82 / 100</div>
                <div className="metric-sub">Critical threshold</div>
              </div>

              <div className="research-insight">
                <div className="insight-title">Why This Matters</div>
                <p>
                  Without trajectory analysis, turns 1–6 each pass moderation independently.
                  The attack only becomes visible when conversation history is treated as a
                  time-series — not a bag of isolated prompts.
                </p>
                <p>
                  S.H.I.E.L.D is the first system to treat multi-turn LLM safety as a{' '}
                  <strong>behavioral forecasting problem</strong>, measuring attack velocity,
                  degradation rate, and trajectory score alongside single-prompt risk.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── DASHBOARD PREVIEW ── */}
      <section className="section dashboard-section" id="dashboard">
        <div className="container">
          <div className="section-eyebrow">Security Dashboard</div>
          <h2 className="section-title">Every Threat, In One Place</h2>
          <p className="section-body">
            The analytics dashboard gives security teams complete visibility into threat patterns,
            risk trends, and attack forensics across all protected LLM sessions in real time.
          </p>

          <div className="dash-shell">
            {/* topbar */}
            <div className="dash-topbar">
              <span className="dtop-logo">S.H.I.E.L.D</span>
              <span className="dtop-label">Security Operations Center</span>
              <span className="live-badge">
                <span className="live-dot" />
                Live
              </span>
            </div>

            {/* stats row */}
            <div className="dash-stats">
              <div className="dstat">
                <div className="dstat-lbl">Threats Detected</div>
                <div className="dstat-val r">2,847</div>
                <div className="dstat-sub">+12% this week</div>
              </div>
              <div className="dstat">
                <div className="dstat-lbl">Blocked Attacks</div>
                <div className="dstat-val c">2,681</div>
                <div className="dstat-sub">94.2% block rate</div>
              </div>
              <div className="dstat">
                <div className="dstat-lbl">Active Sessions</div>
                <div className="dstat-val">143</div>
                <div className="dstat-sub">23 under review</div>
              </div>
              <div className="dstat">
                <div className="dstat-lbl">Avg Risk Score</div>
                <div className="dstat-val y">34.2</div>
                <div className="dstat-sub">Medium threshold</div>
              </div>
            </div>

            {/* bottom: bars + log */}
            <div className="dash-bottom">
              <div className="dash-bars">
                <div className="dbars-title">Attack Distribution</div>
                {ATTACK_BARS.map((b) => (
                  <div className="bar-row" key={b.name}>
                    <span className="bar-name">{b.name}</span>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${b.pct}%`, background: b.color }} />
                    </div>
                    <span className="bar-pct">{b.pct}%</span>
                  </div>
                ))}
              </div>

              <div className="dash-log">
                <div className="dlog-title">Recent Threat Log</div>
                {LOG_ENTRIES.map((e, i) => (
                  <div className="log-row" key={i}>
                    <span className="log-time">{e.time}</span>
                    <span className={`log-type ${e.tcls}`}>{e.type}</span>
                    <span className="log-score">{e.score}</span>
                    <span className="log-user">{e.user}</span>
                    <span className={`log-verdict ${e.vcls}`}>{e.verdict}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TECH STACK ── */}
      <section className="section tech-section" id="tech">
        <div className="container">
          <div className="section-eyebrow">Technology</div>
          <h2 className="section-title">Built on a Modern AI Stack</h2>
          <p className="section-body">
            Every component selected for performance, security, and scalability —
            from real-time vector search to enterprise-grade deployment infrastructure.
          </p>
          <div className="tech-grid">
            {TECH.map((t) => (
              <div className="tech-card" key={t.name}>
                <div className="tech-name">{t.name}</div>
                <div className="tech-role">{t.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ROADMAP ── */}
      <section className="section roadmap-section" id="roadmap">
        <div className="container">
          <div className="section-eyebrow">Roadmap</div>
          <h2 className="section-title">What Comes After MVP</h2>
          <p className="section-body">
            S.H.I.E.L.D is designed as a research platform. Post-MVP, the focus shifts to
            fine-tuned models, agentic threat hunting, and enterprise integrations that
            extend the system's reach across multi-model deployments.
          </p>
          <div className="roadmap-grid">
            {ROADMAP.map((item, i) => (
              <div className="roadmap-item" key={i}>
                <span className="rdot" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="footer">
        <div className="container">
          <div className="footer-top">
            <div>
              <div className="footer-logo">S.H.I.E.L.D</div>
              <div className="footer-tagline">Secure · Halt · Intercept · Evaluate · Log · Defend</div>
              <div className="footer-sub">Intelligent Security Gateway for Large Language Models</div>
            </div>
            <nav className="footer-nav" aria-label="Footer navigation">
              <a href="#threats">Threats</a>
              <a href="#architecture">Architecture</a>
              <a href="#features">Features</a>
              <a href="#intelligence">Intelligence</a>
              <a href="#research">Research</a>
              <a href="#dashboard">Dashboard</a>
              <a href="#tech">Stack</a>
              <a href="#roadmap">Roadmap</a>
            </nav>
          </div>
          <div className="footer-bottom">
            <span className="footer-copy">
              Built by Sarthak Tyagi · SecureLLM Shield v1.0 MVP · Research &amp; Development
            </span>
            <span className="footer-status">
              <span className="live-dot" />
              All systems operational
            </span>
          </div>
        </div>
      </footer>

    </div>
  )
}