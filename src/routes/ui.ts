// src/routes/ui.ts
import { FastifyInstance } from "fastify";

function escapeHtml(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#039;";
      default: return ch;
    }
  });
}

function landingHtml() {
  // NOTE: No external dependencies (CDN-free). Fast, production-safe.
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Quantrich — Premium Algo Trading Platform</title>
  <meta name="description" content="Quantrich: a premium algo trading platform with live strategies, risk controls, and real-time monitoring." />
  <link rel="stylesheet" href="/assets/ui.css" />
</head>
<body>
  <div class="topbar">
    <div class="brand">
      <div class="logo">Q</div>
      <div>
        <div class="brand-title">Quantrich</div>
        <div class="brand-sub">Premium Algo Trading</div>
      </div>
    </div>
    <div class="top-actions">
      <button class="btn ghost" id="themeBtn" type="button" title="Toggle theme">Theme</button>
      <a class="btn" href="/app">Open App</a>
    </div>
  </div>

  <main class="landing">
    <section class="hero">
      <div class="hero-bg" aria-hidden="true"></div>
      <div class="hero-inner">
        <div class="kicker">LIVE + PAPER • RISK-FIRST • AUDITABLE</div>
        <h1>Trade with confidence.<br/>Automate with guardrails.</h1>
        <p class="hero-sub">
          Quantrich is built for serious traders: strategy cards, live monitoring, kill switch,
          circuit breakers, and a clean operator-grade console.
        </p>
        <div class="hero-cta">
          <a class="btn big" href="/app">Launch Dashboard</a>
          <a class="btn big ghost" href="#features">See Features</a>
        </div>

        <div class="hero-metrics">
          <div class="metric">
            <div class="metric-val">Kill Switch</div>
            <div class="metric-sub">Fail-safe live blocking</div>
          </div>
          <div class="metric">
            <div class="metric-val">Circuit Breaker</div>
            <div class="metric-sub">Daily max loss lock</div>
          </div>
          <div class="metric">
            <div class="metric-val">Live Timeline</div>
            <div class="metric-sub">SSE real-time events</div>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="section">
      <h2>Built like a professional trading terminal</h2>
      <div class="grid3">
        <div class="card">
          <div class="card-title">Strategy Cards</div>
          <div class="card-sub">Enable/disable, mode, health, quick actions.</div>
        </div>
        <div class="card">
          <div class="card-title">Admin Panel</div>
          <div class="card-sub">Kill switch, flatten, breakers, safety controls.</div>
        </div>
        <div class="card">
          <div class="card-title">Monitoring</div>
          <div class="card-sub">Timeline, alerts, signals, trades — in one view.</div>
        </div>
      </div>

      <div class="divider"></div>

      <div class="grid2">
        <div class="card">
          <div class="card-title">Fast UI, no bloat</div>
          <div class="card-sub">
            Zero CDN dependencies, instant load, theme toggle, responsive layout.
          </div>
        </div>
        <div class="card">
          <div class="card-title">Parallax (lightweight)</div>
          <div class="card-sub">
            Hero-only parallax with CSS transform + requestAnimationFrame (no jank).
          </div>
        </div>
      </div>

      <div class="footer-cta">
        <a class="btn big" href="/app">Open App</a>
      </div>
    </section>
  </main>

  <script src="/assets/ui.js"></script>
</body>
</html>`;
}

function appHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Quantrich — Dashboard</title>
  <meta name="robots" content="noindex" />
  <link rel="stylesheet" href="/assets/ui.css" />
</head>
<body class="app">
  <div class="shell">
    <aside class="sidebar">
      <div class="brand side">
        <div class="logo">Q</div>
        <div>
          <div class="brand-title">Quantrich</div>
          <div class="brand-sub">Operator Console</div>
        </div>
      </div>

      <nav class="nav">
        <button class="nav-item active" data-tab="overview" type="button">Overview</button>
        <button class="nav-item" data-tab="strategies" type="button">Strategies</button>
        <button class="nav-item" data-tab="timeline" type="button">Live Timeline</button>
        <button class="nav-item" data-tab="admin" type="button">Admin</button>
      </nav>

      <div class="side-bottom">
        <button class="btn ghost w100" id="themeBtn" type="button">Toggle Theme</button>
        <a class="btn w100" href="/">Landing</a>
        <div class="muted small">Backend: <span id="backendStatus">…</span></div>
      </div>
    </aside>

    <main class="main">
      <header class="main-header">
        <div>
          <div class="h-title">Dashboard</div>
          <div class="h-sub" id="subtitle">Live monitoring & controls</div>
        </div>
        <div class="header-actions">
          <button class="btn ghost" id="refreshBtn" type="button">Refresh</button>
        </div>
      </header>

      <section class="content">
        <!-- OVERVIEW -->
        <div class="tab" id="tab-overview">
          <div class="grid2">
            <div class="card">
              <div class="card-title">Runner</div>
              <div class="kv">
                <div class="k">Status</div><div class="v" id="runnerStatus">…</div>
                <div class="k">Interval</div><div class="v" id="runnerInterval">…</div>
              </div>
              <div class="row-gap"></div>
              <div class="inline">
                <button class="btn ghost" id="openTimelineBtn" type="button">Open Timeline</button>
                <button class="btn ghost" id="openAdminBtn" type="button">Open Admin</button>
              </div>
            </div>

            <div class="card">
              <div class="card-title">Portfolio (Paper + Live merged)</div>
              <div class="kv">
                <div class="k">Net PnL</div><div class="v" id="pnlNet">…</div>
                <div class="k">Trades</div><div class="v" id="pnlTrades">…</div>
                <div class="k">Win Rate</div><div class="v" id="pnlWinrate">…</div>
              </div>
              <div class="muted small">Source: /dashboard/summary</div>
            </div>
          </div>

          <div class="row-gap"></div>

          <div class="card">
            <div class="card-title">Strategies (Enabled)</div>
            <div class="card-sub">Fast glance: enabled strategies only.</div>
            <div class="row-gap"></div>
            <div id="enabledStrategies" class="cards"></div>
          </div>
        </div>

        <!-- STRATEGIES -->
        <div class="tab hidden" id="tab-strategies">
          <div class="card">
            <div class="card-title">All Strategies</div>
            <div class="card-sub">Enable/disable & view mode. (Multi-broker ready later.)</div>
            <div class="row-gap"></div>
            <div id="allStrategies" class="cards"></div>
          </div>
        </div>

        <!-- TIMELINE -->
        <div class="tab hidden" id="tab-timeline">
          <div class="card">
            <div class="card-title">Live Timeline</div>
            <div class="card-sub">
              Real-time stream (SSE) + latest snapshot.
            </div>
            <div class="row-gap"></div>

            <div class="inline">
              <button class="btn ghost" id="connectSseBtn" type="button">Connect SSE</button>
              <button class="btn ghost" id="disconnectSseBtn" type="button">Disconnect</button>
              <button class="btn" id="loadTimelineBtn" type="button">Load Snapshot</button>
            </div>

            <div class="row-gap"></div>

            <div class="timeline" id="timeline"></div>
            <div class="muted small">Endpoint: /live/timeline and /live/timeline/stream</div>
          </div>
        </div>

        <!-- ADMIN -->
        <div class="tab hidden" id="tab-admin">
          <div class="grid2">
            <div class="card">
              <div class="card-title">Admin Key</div>
              <div class="card-sub">
                Stored only in this browser session (sessionStorage).
              </div>
              <div class="row-gap"></div>
              <input class="input" id="adminKey" placeholder="Paste X-ADMIN-KEY" />
              <div class="row-gap"></div>
              <div class="inline">
                <button class="btn" id="saveAdminKeyBtn" type="button">Save</button>
                <button class="btn ghost" id="clearAdminKeyBtn" type="button">Clear</button>
              </div>
              <div class="muted small" id="adminKeyStatus">Not set</div>
            </div>

            <div class="card">
              <div class="card-title">Safety</div>
              <div class="kv">
                <div class="k">Kill Switch</div><div class="v" id="ksStatus">…</div>
                <div class="k">Circuit Breaker</div><div class="v" id="cbStatus">…</div>
                <div class="k">Strategy Breaker</div><div class="v" id="sbStatus">…</div>
              </div>
              <div class="row-gap"></div>
              <div class="inline">
                <button class="btn danger" id="killEnableBtn" type="button">Enable Kill</button>
                <button class="btn ghost" id="killDisableBtn" type="button">Disable Kill</button>
              </div>
              <div class="row-gap"></div>
              <div class="inline">
                <button class="btn ghost" id="flattenPreviewBtn" type="button">Flatten Preview</button>
                <button class="btn danger" id="flattenExecuteBtn" type="button">Flatten EXECUTE</button>
              </div>
              <div class="row-gap"></div>
              <div class="muted small">Flatten uses your existing /admin/flatten/preview and /admin/flatten/execute.</div>
            </div>
          </div>

          <div class="row-gap"></div>

          <div class="card">
            <div class="card-title">Admin Console Output</div>
            <div class="card-sub">Shows responses from admin actions.</div>
            <div class="row-gap"></div>
            <pre class="pre" id="adminOut">(none)</pre>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script src="/assets/app.js"></script>
</body>
</html>`;
}

export async function uiRoutes(app: FastifyInstance) {
  app.get("/", async (_, reply) => {
    reply.type("text/html; charset=utf-8");
    return landingHtml();
  });

  app.get("/app", async (_, reply) => {
    reply.type("text/html; charset=utf-8");
    return appHtml();
  });

  // CSS
  app.get("/assets/ui.css", async (_, reply) => {
    reply.type("text/css; charset=utf-8");
    return UI_CSS;
  });

  // landing script
  app.get("/assets/ui.js", async (_, reply) => {
    reply.type("application/javascript; charset=utf-8");
    return UI_JS;
  });

  // dashboard script
  app.get("/assets/app.js", async (_, reply) => {
    reply.type("application/javascript; charset=utf-8");
    return APP_JS;
  });
}

const UI_CSS = `
:root{
  --bg:#0b0d10; --panel:#0f1318; --card:#121822; --card2:#0f141d;
  --text:#e9eef7; --muted:#96a2b4; --line:#1e2a3a;
  --brand:#7c5cff; --brand2:#21d4fd; --danger:#ff3b6a; --ok:#35d07f;
  --shadow: 0 12px 40px rgba(0,0,0,.35);
  --radius:18px;
  --font: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, "Apple Color Emoji", "Segoe UI Emoji";
}
:root[data-theme="light"]{
  --bg:#f6f8fb; --panel:#ffffff; --card:#ffffff; --card2:#f3f6fb;
  --text:#0b1220; --muted:#5b677a; --line:#e5eaf2;
  --shadow: 0 10px 30px rgba(14,20,40,.08);
}
*{box-sizing:border-box}
html,body{height:100%}
body{
  margin:0; font-family:var(--font); color:var(--text);
  background: radial-gradient(1200px 700px at 20% -10%, rgba(124,92,255,.25), transparent 55%),
              radial-gradient(900px 500px at 90% 0%, rgba(33,212,253,.18), transparent 55%),
              var(--bg);
}
a{color:inherit; text-decoration:none}
.muted{color:var(--muted)}
.small{font-size:12px}
.row-gap{height:14px}
.inline{display:flex; gap:10px; flex-wrap:wrap}
.w100{width:100%}

.btn{
  display:inline-flex; align-items:center; justify-content:center;
  gap:8px; padding:10px 14px; border-radius:12px;
  border:1px solid var(--line);
  background: linear-gradient(180deg, rgba(124,92,255,.95), rgba(124,92,255,.75));
  color:white; cursor:pointer; box-shadow: var(--shadow);
  transition: transform .12s ease, filter .12s ease;
  user-select:none;
}
.btn:hover{transform: translateY(-1px); filter:brightness(1.02)}
.btn:active{transform: translateY(0px)}
.btn.ghost{
  background: rgba(255,255,255,.02);
  color: var(--text);
  box-shadow:none;
}
.btn.big{padding:12px 16px; border-radius:14px}
.btn.danger{
  background: linear-gradient(180deg, rgba(255,59,106,.95), rgba(255,59,106,.78));
  border-color: rgba(255,59,106,.35);
}
.input{
  width:100%;
  padding:12px 12px;
  border-radius:12px;
  border:1px solid var(--line);
  background: rgba(255,255,255,.03);
  color: var(--text);
  outline:none;
}
:root[data-theme="light"] .input{background: var(--card2)}

.topbar{
  position:sticky; top:0; z-index:20;
  display:flex; align-items:center; justify-content:space-between;
  padding:14px 18px;
  backdrop-filter: blur(12px);
  background: rgba(10,12,16,.55);
  border-bottom: 1px solid rgba(255,255,255,.06);
}
:root[data-theme="light"] .topbar{
  background: rgba(246,248,251,.75);
  border-bottom: 1px solid var(--line);
}
.brand{display:flex; gap:12px; align-items:center}
.brand.side{padding:12px 10px}
.logo{
  width:40px; height:40px; border-radius:12px;
  display:grid; place-items:center; font-weight:800;
  background: radial-gradient(16px 16px at 30% 20%, rgba(33,212,253,.9), rgba(124,92,255,.9));
  box-shadow: var(--shadow);
}
.brand-title{font-weight:800; letter-spacing:.2px}
.brand-sub{font-size:12px; color:var(--muted)}
.top-actions{display:flex; gap:10px; align-items:center}

.landing{padding:0}
.hero{
  position:relative;
  padding: 90px 18px 40px;
  overflow:hidden;
}
.hero-inner{max-width:1100px; margin:0 auto; position:relative; z-index:2}
.hero-bg{
  position:absolute; inset:-40px;
  background:
    radial-gradient(900px 400px at 20% 10%, rgba(124,92,255,.35), transparent 60%),
    radial-gradient(700px 360px at 80% 0%, rgba(33,212,253,.22), transparent 60%),
    linear-gradient(180deg, rgba(255,255,255,.04), transparent 30%);
  transform: translate3d(0,0,0);
  will-change: transform;
  z-index:1;
}
.kicker{
  display:inline-flex;
  padding:6px 10px;
  border:1px solid rgba(255,255,255,.10);
  border-radius:999px;
  background: rgba(255,255,255,.03);
  color: var(--muted);
  font-size:12px;
}
.hero h1{
  margin:14px 0 8px;
  font-size: clamp(36px, 4vw, 56px);
  line-height: 1.02;
  letter-spacing: -0.8px;
}
.hero-sub{max-width:720px; color:var(--muted); font-size:16px; line-height:1.6}
.hero-cta{margin-top:18px; display:flex; gap:12px; flex-wrap:wrap}
.hero-metrics{
  margin-top:26px;
  display:grid; grid-template-columns: repeat(3, minmax(0,1fr));
  gap:12px;
}
.metric{
  padding:14px;
  border-radius: var(--radius);
  border: 1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.03);
}
:root[data-theme="light"] .metric{border:1px solid var(--line)}
.metric-val{font-weight:800}
.metric-sub{color:var(--muted); font-size:12px; margin-top:6px}

.section{max-width:1100px; margin:0 auto; padding: 10px 18px 70px}
.section h2{font-size:26px; margin: 10px 0 16px}
.grid3{display:grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap:12px}
.grid2{display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:12px}
@media (max-width: 900px){
  .hero-metrics{grid-template-columns: 1fr}
  .grid3,.grid2{grid-template-columns: 1fr}
}
.card{
  border-radius: var(--radius);
  border:1px solid rgba(255,255,255,.08);
  background: linear-gradient(180deg, rgba(255,255,255,.04), rgba(255,255,255,.02));
  padding:16px;
  box-shadow: var(--shadow);
}
:root[data-theme="light"] .card{
  border:1px solid var(--line);
  background: linear-gradient(180deg, #ffffff, var(--card2));
}
.card-title{font-weight:800}
.card-sub{color:var(--muted); margin-top:6px; line-height:1.5}
.divider{height:1px; background: var(--line); margin:18px 0}
.footer-cta{margin-top:18px}

/* APP layout */
.shell{display:flex; min-height:100vh}
.sidebar{
  width: 290px;
  border-right:1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.02);
  padding: 12px;
  position: sticky; top:0; height:100vh;
}
:root[data-theme="light"] .sidebar{border-right:1px solid var(--line)}
.nav{display:flex; flex-direction:column; gap:8px; margin-top:12px}
.nav-item{
  text-align:left;
  padding:10px 12px;
  border-radius: 14px;
  border:1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.02);
  color: var(--text);
  cursor:pointer;
}
:root[data-theme="light"] .nav-item{border:1px solid var(--line)}
.nav-item.active{
  background: linear-gradient(180deg, rgba(124,92,255,.18), rgba(33,212,253,.10));
  border-color: rgba(124,92,255,.35);
}
.side-bottom{margin-top:auto; display:flex; flex-direction:column; gap:10px}
.main{flex:1; padding: 18px}
.main-header{display:flex; justify-content:space-between; align-items:flex-end; gap:12px}
.h-title{font-size:20px; font-weight:900}
.h-sub{color:var(--muted); font-size:13px}
.content{margin-top:14px}
.tab.hidden{display:none}
.cards{display:grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap:12px}
@media (max-width: 1100px){ .cards{grid-template-columns: 1fr 1fr} }
@media (max-width: 800px){
  .sidebar{display:none}
  .cards{grid-template-columns: 1fr}
}

.kv{
  display:grid;
  grid-template-columns: 120px 1fr;
  gap:10px 14px;
  margin-top:12px;
}
.k{color:var(--muted); font-size:12px}
.v{font-weight:800}
.pre{
  margin:0;
  padding: 12px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,.08);
  background: rgba(0,0,0,.25);
  overflow:auto;
  max-height: 320px;
}
:root[data-theme="light"] .pre{background: var(--card2); border:1px solid var(--line)}
.timeline{
  border-radius: 14px;
  border:1px solid rgba(255,255,255,.08);
  padding: 10px;
  background: rgba(255,255,255,.02);
  max-height: 520px;
  overflow:auto;
}
:root[data-theme="light"] .timeline{border:1px solid var(--line)}
.t-item{
  padding:10px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,.08);
  background: rgba(255,255,255,.02);
  margin-bottom:10px;
}
:root[data-theme="light"] .t-item{border:1px solid var(--line)}
.t-top{display:flex; justify-content:space-between; gap:10px}
.t-title{font-weight:900}
.t-meta{color:var(--muted); font-size:12px}
.badge{
  font-size:11px;
  padding:4px 8px;
  border-radius:999px;
  border: 1px solid rgba(255,255,255,.12);
  color: var(--muted);
}
.badge.ok{border-color: rgba(53,208,127,.35); color: var(--ok)}
.badge.err{border-color: rgba(255,59,106,.35); color: var(--danger)}
`;

const UI_JS = `
// /assets/ui.js
(function(){
  // Theme
  const root = document.documentElement;
  const stored = localStorage.getItem("qtx_theme");
  if (stored === "light" || stored === "dark") root.dataset.theme = stored;

  const btn = document.getElementById("themeBtn");
  if (btn) {
    btn.addEventListener("click", () => {
      const next = (root.dataset.theme === "light") ? "dark" : "light";
      root.dataset.theme = next;
      localStorage.setItem("qtx_theme", next);
    });
  }

  // Lightweight parallax (hero only)
  const bg = document.querySelector(".hero-bg");
  if (!bg) return;

  let raf = 0;
  function onScroll(){
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const y = window.scrollY || 0;
      // tiny movement only (safe for perf)
      bg.style.transform = "translate3d(0," + (y * 0.08).toFixed(1) + "px,0)";
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
`;

const APP_JS = `
// /assets/app.js
(function(){
  const root = document.documentElement;
  const stored = localStorage.getItem("qtx_theme");
  if (stored === "light" || stored === "dark") root.dataset.theme = stored;

  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = (root.dataset.theme === "light") ? "dark" : "light";
      root.dataset.theme = next;
      localStorage.setItem("qtx_theme", next);
    });
  }

  // Tabs
  const tabs = ["overview","strategies","timeline","admin"];
  function showTab(name){
    for (const t of tabs){
      const el = document.getElementById("tab-" + t);
      if (!el) continue;
      el.classList.toggle("hidden", t !== name);
    }
    document.querySelectorAll(".nav-item").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-tab") === name);
    });
    const subtitle = document.getElementById("subtitle");
    if (subtitle) {
      subtitle.textContent =
        name === "overview" ? "Live monitoring & controls" :
        name === "strategies" ? "Manage strategies" :
        name === "timeline" ? "Real-time operator feed" :
        "Emergency controls";
    }
  }
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => showTab(btn.getAttribute("data-tab")));
  });

  const openTimelineBtn = document.getElementById("openTimelineBtn");
  if (openTimelineBtn) openTimelineBtn.addEventListener("click", () => showTab("timeline"));
  const openAdminBtn = document.getElementById("openAdminBtn");
  if (openAdminBtn) openAdminBtn.addEventListener("click", () => showTab("admin"));

  // Admin key session storage
  const adminKeyInput = document.getElementById("adminKey");
  const adminKeyStatus = document.getElementById("adminKeyStatus");
  const savedKey = sessionStorage.getItem("qtx_admin_key") || "";
  if (adminKeyInput) adminKeyInput.value = savedKey;
  if (adminKeyStatus) adminKeyStatus.textContent = savedKey ? "Key set" : "Not set";

  function getAdminKey(){
    return sessionStorage.getItem("qtx_admin_key") || "";
  }
  function setAdminKey(v){
    sessionStorage.setItem("qtx_admin_key", v);
    if (adminKeyStatus) adminKeyStatus.textContent = v ? "Key set" : "Not set";
  }

  const saveAdminKeyBtn = document.getElementById("saveAdminKeyBtn");
  if (saveAdminKeyBtn) saveAdminKeyBtn.addEventListener("click", () => {
    const v = (adminKeyInput && adminKeyInput.value || "").trim();
    setAdminKey(v);
  });
  const clearAdminKeyBtn = document.getElementById("clearAdminKeyBtn");
  if (clearAdminKeyBtn) clearAdminKeyBtn.addEventListener("click", () => {
    if (adminKeyInput) adminKeyInput.value = "";
    setAdminKey("");
  });

  // HTTP helpers
  async function jget(url){
    const r = await fetch(url, { method:"GET" });
    const t = await r.text();
    let data = null;
    try { data = t ? JSON.parse(t) : null; } catch { data = { raw: t }; }
    if (!r.ok) throw new Error((data && data.error && data.error.message) || (data && data.message) || ("HTTP " + r.status));
    return data;
  }

  async function jpost(url, body, admin){
    const headers = { "Content-Type":"application/json" };
    if (admin){
      const k = getAdminKey();
      if (!k) throw new Error("Admin key missing. Set it in Admin panel first.");
      headers["X-ADMIN-KEY"] = k;
    }
    const r = await fetch(url, { method:"POST", headers, body: JSON.stringify(body || {}) });
    const t = await r.text();
    let data = null;
    try { data = t ? JSON.parse(t) : null; } catch { data = { raw: t }; }
    if (!r.ok) throw new Error((data && data.error && data.error.message) || (data && data.message) || ("HTTP " + r.status));
    return data;
  }

  function fmt(n){
    if (n == null) return "—";
    const x = Number(n);
    if (!Number.isFinite(x)) return String(n);
    return x.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  // Render strategy cards
  function strategyCard(s){
    const enabled = !!s.enabled;
    const mode = s.executionMode || s.mode || "PAPER";
    const badge = enabled ? '<span class="badge ok">ENABLED</span>' : '<span class="badge">DISABLED</span>';
    const m = (mode === "LIVE") ? '<span class="badge err">LIVE</span>' : '<span class="badge">PAPER</span>';

    return \`
      <div class="t-item">
        <div class="t-top">
          <div class="t-title">\${s.name || s.id || "Strategy"}</div>
          <div class="inline">\${badge} \${m}</div>
        </div>
        <div class="t-meta">ID: \${s.id || "—"} • Token: \${s.instrumentToken || "—"} • Qty: \${s.qty ?? "—"}</div>
        <div class="row-gap"></div>
        <div class="inline">
          <button class="btn ghost" data-act="toggle" data-id="\${s.id}">\${enabled ? "Disable" : "Enable"}</button>
          <button class="btn ghost" data-act="mode" data-id="\${s.id}" data-mode="\${mode}">Mode: \${mode}</button>
        </div>
      </div>\`;
  }

  async function loadSummary(){
    try{
      const backendStatus = document.getElementById("backendStatus");
      if (backendStatus) backendStatus.textContent = "online";

      const summary = await jget("/dashboard/summary?limit=12");
      const data = summary.data || summary;

      // runner
      const runner = data.runner || {};
      const rs = document.getElementById("runnerStatus");
      const ri = document.getElementById("runnerInterval");
      if (rs) rs.textContent = runner.running ? "RUNNING" : "STOPPED";
      if (ri) ri.textContent = (runner.intervalMs != null) ? (runner.intervalMs + " ms") : "—";

      // portfolio
      const portfolio = data.portfolio || {};
      const pnlNet = document.getElementById("pnlNet");
      const pnlTrades = document.getElementById("pnlTrades");
      const pnlWinrate = document.getElementById("pnlWinrate");

      if (pnlNet) pnlNet.textContent = fmt(portfolio.totalPnl ?? portfolio.pnl ?? 0);
      if (pnlTrades) pnlTrades.textContent = fmt(portfolio.totalTrades ?? portfolio.trades ?? 0);
      if (pnlWinrate) pnlWinrate.textContent = (portfolio.winRate != null) ? (fmt(portfolio.winRate * 100) + "%") : "—";

      // enabled strategies
      const enabled = (data.strategies || []).filter(x => x && x.enabled);
      const enabledWrap = document.getElementById("enabledStrategies");
      if (enabledWrap) enabledWrap.innerHTML = enabled.map(strategyCard).join("");

      // all strategies (if endpoint exists via /strategies)
      await loadStrategies();

      // admin status panels
      await loadAdminStatus();

    }catch(e){
      const backendStatus = document.getElementById("backendStatus");
      if (backendStatus) backendStatus.textContent = "offline";
      console.error(e);
    }
  }

  async function loadStrategies(){
    const allWrap = document.getElementById("allStrategies");
    if (!allWrap) return;

    try{
      const r = await jget("/strategies");
      const list = (r.data || r) || [];
      const arr = Array.isArray(list) ? list : (list.strategies || list.data?.strategies || []);
      allWrap.innerHTML = (arr || []).map(strategyCard).join("");

      // wire actions
      allWrap.querySelectorAll("button[data-act]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const act = btn.getAttribute("data-act");
          const id = btn.getAttribute("data-id");
          if (!id) return;

          if (act === "toggle"){
            // PATCH /strategies/:id with { enabled: boolean } (your routes support PATCH)
            const card = btn.closest(".t-item");
            btn.textContent = "Working...";
            btn.disabled = true;
            try{
              const curEnabled = (btn.textContent || "").toLowerCase().includes("disable");
              await fetch("/strategies/" + encodeURIComponent(id), {
                method:"PATCH",
                headers:{ "Content-Type":"application/json" },
                body: JSON.stringify({ enabled: !curEnabled })
              });
              await loadSummary();
            }catch(e){
              console.error(e);
            }finally{
              btn.disabled = false;
            }
          }

          if (act === "mode"){
            // For now: show info only. Switching modes is a separate deliberate action.
            alert("Mode switching UI is next. Current mode shown only.");
          }
        });
      });

    }catch(e){
      allWrap.innerHTML = '<div class="muted">Failed to load strategies.</div>';
    }
  }

  // Timeline
  const timelineEl = document.getElementById("timeline");
  const MAX_EVENTS = 200;
  function addTimelineItem(item){
    if (!timelineEl) return;

    const level = (item.level || "INFO").toUpperCase();
    const badge =
      level === "ERROR" ? '<span class="badge err">ERROR</span>' :
      level === "WARN" ? '<span class="badge">WARN</span>' :
      '<span class="badge ok">INFO</span>';

    const div = document.createElement("div");
    div.className = "t-item";
    div.innerHTML = \`
      <div class="t-top">
        <div class="t-title">\${escapeHtml(item.title || item.type || "EVENT")}</div>
        <div class="inline">\${badge}</div>
      </div>
      <div class="t-meta">\${escapeHtml(item.ts || "")} • \${escapeHtml(item.type || "")}</div>
      \${item.message ? '<div class="row-gap"></div><div>' + escapeHtml(item.message) + '</div>' : ''}
    \`;

    timelineEl.prepend(div);

    // ✅ FIX: remove extra nodes safely
    while (timelineEl.children.length > MAX_EVENTS) {
      timelineEl.removeChild(timelineEl.lastElementChild);
    }
  }

  function escapeHtml(s){
     return String(s ?? "").replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#039;";
      default: return ch;
    }
  });
}

  async function loadTimelineSnapshot(){
    if (!timelineEl) return;
    timelineEl.innerHTML = "";
    try{
      const r = await jget("/live/timeline?limit=80");
      const data = r.data || r;
      const items = data.items || [];
      for (const it of items.reverse()) addTimelineItem(it);
    }catch(e){
      addTimelineItem({ ts: new Date().toISOString(), type:"ERROR", level:"ERROR", title:"Timeline load failed", message: String(e.message || e) });
    }
  }

  // SSE
  let es = null;
  function connectSSE(){
    if (es) return;
    try{
      es = new EventSource("/live/timeline/stream");
      addTimelineItem({ ts: new Date().toISOString(), type:"SSE", level:"INFO", title:"SSE connected" });

      es.onmessage = (ev) => {
        // Some servers send keepalive lines; try parse JSON and ignore if not.
        const t = String(ev.data || "").trim();
        if (!t) return;
        try{
          const msg = JSON.parse(t);
          // Accept either direct TimelineItem or wrapper
          const item = msg.item || msg.data || msg;
          if (item && item.ts) addTimelineItem(item);
        }catch{
          // ignore
        }
      };

      es.onerror = () => {
        addTimelineItem({ ts: new Date().toISOString(), type:"SSE", level:"WARN", title:"SSE error (will retry automatically)" });
      };
    }catch(e){
      addTimelineItem({ ts: new Date().toISOString(), type:"SSE", level:"ERROR", title:"SSE connect failed", message: String(e.message || e) });
      es = null;
    }
  }

  function disconnectSSE(){
    if (!es) return;
    es.close();
    es = null;
    addTimelineItem({ ts: new Date().toISOString(), type:"SSE", level:"INFO", title:"SSE disconnected" });
  }

  const connectSseBtn = document.getElementById("connectSseBtn");
  if (connectSseBtn) connectSseBtn.addEventListener("click", connectSSE);
  const disconnectSseBtn = document.getElementById("disconnectSseBtn");
  if (disconnectSseBtn) disconnectSseBtn.addEventListener("click", disconnectSSE);
  const loadTimelineBtn = document.getElementById("loadTimelineBtn");
  if (loadTimelineBtn) loadTimelineBtn.addEventListener("click", loadTimelineSnapshot);

  // Admin controls
  const adminOut = document.getElementById("adminOut");
  function out(x){
    if (!adminOut) return;
    adminOut.textContent = typeof x === "string" ? x : JSON.stringify(x, null, 2);
  }

  async function loadAdminStatus(){
    try{
      // kill switch
      const ks = await jget("/admin/kill-switch");
      const ksData = ks.data?.killSwitch || ks.data || ks;
      const ksStatus = document.getElementById("ksStatus");
      if (ksStatus) ksStatus.textContent = ksData.enabled ? ("ENABLED: " + (ksData.reason || "")) : "DISABLED";

      // circuit breaker
      const cb = await jget("/admin/circuit-breaker");
      const cbState = cb.data?.state || cb.data || cb;
      const cbStatus = document.getElementById("cbStatus");
      if (cbStatus) cbStatus.textContent = cbState.locked ? ("LOCKED: " + (cbState.lockReason || "")) : "OK";

      // strategy breaker
      const sb = await jget("/admin/strategy-breaker");
      const sbState = sb.data?.state || sb.data || sb;
      const sbStatus = document.getElementById("sbStatus");
      if (sbStatus) sbStatus.textContent = "Loaded";

    }catch(e){
      // admin endpoints require key; but /admin/kill-switch requires X-ADMIN-KEY in your system
      // If your /admin/kill-switch is guarded, you can switch to POST/GET via admin auth later.
    }
  }

  const killEnableBtn = document.getElementById("killEnableBtn");
  if (killEnableBtn) killEnableBtn.addEventListener("click", async () => {
    try{
      const reason = prompt("Reason for kill switch?") || "manual";
      const r = await jpost("/admin/kill-switch/enable", { reason }, true);
      out(r);
      await loadAdminStatus();
    }catch(e){ out("ERROR: " + (e.message || e)); }
  });

  const killDisableBtn = document.getElementById("killDisableBtn");
  if (killDisableBtn) killDisableBtn.addEventListener("click", async () => {
    try{
      const r = await jpost("/admin/kill-switch/disable", { }, true);
      out(r);
      await loadAdminStatus();
    }catch(e){ out("ERROR: " + (e.message || e)); }
  });

  const flattenPreviewBtn = document.getElementById("flattenPreviewBtn");
  if (flattenPreviewBtn) flattenPreviewBtn.addEventListener("click", async () => {
    try{
      const r = await jpost("/admin/flatten/preview", { reason:"ui_preview" }, true);
      out(r);
    }catch(e){ out("ERROR: " + (e.message || e)); }
  });

  const flattenExecuteBtn = document.getElementById("flattenExecuteBtn");
  if (flattenExecuteBtn) flattenExecuteBtn.addEventListener("click", async () => {
    try{
      const ok = confirm("Execute flatten NOW? This will cancel/open exits.");
      if (!ok) return;
      const r = await jpost("/admin/flatten/execute", { reason:"ui_execute" }, true);
      out(r);
    }catch(e){ out("ERROR: " + (e.message || e)); }
  });

  // refresh
  const refreshBtn = document.getElementById("refreshBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", loadSummary);

  // boot
  showTab("overview");
  loadSummary();
})();
`;
