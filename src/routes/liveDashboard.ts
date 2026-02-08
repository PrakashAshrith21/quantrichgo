// src/routes/liveDashboard.ts
import { FastifyInstance } from "fastify";

/**
 * Production-feel UI:
 * - /ui serves a premium dashboard (dark/light toggle)
 * - Uses your existing APIs:
 *   - GET  /dashboard/summary
 *   - GET  /live/timeline
 *   - GET  /live/timeline/stream (SSE)
 *   - Admin endpoints (X-ADMIN-KEY):
 *       GET  /admin/kill-switch
 *       POST /admin/kill-switch/enable
 *       POST /admin/kill-switch/disable
 *       GET  /admin/live/status
 *       POST /admin/live/enable
 *       POST /admin/live/disable
 *       POST /admin/flatten/preview
 *       POST /admin/flatten/execute
 */
export async function liveDashboardRoutes(app: FastifyInstance) {
  // Optional: send root users to /ui
  app.get("/", async (_req, reply) => {
    reply.redirect("/ui");
  });

  app.get("/ui", async (_req, reply) => {
    reply
      .header("Content-Type", "text/html; charset=utf-8")
      .send(renderUIHtml());
  });
}

function renderUIHtml() {
  // NOTE: inline CSS/JS keeps deployment simple (no static hosting needed).
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Quantrich • Live Console</title>
  <meta name="color-scheme" content="dark light" />

  <style>
    /* =========================
       Design system (premium)
       ========================= */
    :root {
      --bg: #070A12;
      --bg2: #0B1020;
      --panel: rgba(255,255,255,0.06);
      --panel2: rgba(255,255,255,0.08);
      --stroke: rgba(255,255,255,0.10);
      --text: rgba(255,255,255,0.92);
      --muted: rgba(255,255,255,0.64);
      --muted2: rgba(255,255,255,0.46);
      --brand: #7C3AED;
      --brand2: #22C55E;
      --warn: #F59E0B;
      --danger: #EF4444;
      --ok: #10B981;
      --shadow: 0 18px 60px rgba(0,0,0,0.55);
      --radius: 18px;
      --radius2: 24px;
      --gap: 14px;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono","Courier New", monospace;
      --sans: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji","Segoe UI Emoji";
    }

    [data-theme="light"] {
      --bg: #F6F7FB;
      --bg2: #FFFFFF;
      --panel: rgba(0,0,0,0.04);
      --panel2: rgba(0,0,0,0.06);
      --stroke: rgba(0,0,0,0.10);
      --text: rgba(0,0,0,0.90);
      --muted: rgba(0,0,0,0.62);
      --muted2: rgba(0,0,0,0.44);
      --shadow: 0 18px 60px rgba(18,18,22,0.12);
    }

    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body {
      margin: 0;
      font-family: var(--sans);
      color: var(--text);
      background: radial-gradient(1200px 900px at 20% 10%, rgba(124,58,237,0.22), transparent 55%),
                  radial-gradient(1000px 700px at 80% 10%, rgba(34,197,94,0.18), transparent 60%),
                  linear-gradient(180deg, var(--bg), var(--bg2));
      overflow-x: hidden;
    }

    a { color: inherit; text-decoration: none; }

    /* =========================
       Layout
       ========================= */
    .shell {
      display: grid;
      grid-template-columns: 280px 1fr;
      min-height: 100vh;
    }

    .sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      padding: 18px;
      border-right: 1px solid var(--stroke);
      background: linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02));
      backdrop-filter: blur(16px);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 12px;
      border-radius: 14px;
      background: var(--panel);
      border: 1px solid var(--stroke);
      box-shadow: var(--shadow);
    }
    .logo {
      width: 34px;
      height: 34px;
      border-radius: 12px;
      background: radial-gradient(circle at 30% 30%, rgba(124,58,237,0.9), rgba(34,197,94,0.6));
      border: 1px solid var(--stroke);
      box-shadow: 0 10px 40px rgba(124,58,237,0.22);
    }
    .brand h1 {
      margin: 0;
      font-size: 14px;
      letter-spacing: 0.3px;
      font-weight: 760;
    }
    .brand p {
      margin: 0;
      font-size: 12px;
      color: var(--muted);
    }

    .nav {
      margin-top: 16px;
      display: grid;
      gap: 8px;
    }
    .nav button {
      width: 100%;
      text-align: left;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text);
      padding: 10px 12px;
      border-radius: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease;
    }
    .nav button:hover {
      background: var(--panel);
      border-color: var(--stroke);
      transform: translateY(-1px);
    }
    .nav small { color: var(--muted); }

    .content {
      padding: 18px 18px 28px;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }

    .titleblock h2 {
      margin: 0;
      font-size: 18px;
      font-weight: 820;
      letter-spacing: 0.2px;
    }
    .titleblock p {
      margin: 4px 0 0 0;
      font-size: 12px;
      color: var(--muted);
    }

    .topbarActions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .pill {
      border: 1px solid var(--stroke);
      background: var(--panel);
      border-radius: 999px;
      padding: 9px 12px;
      display: inline-flex;
      gap: 10px;
      align-items: center;
      box-shadow: 0 12px 40px rgba(0,0,0,0.18);
    }
    .pill label {
      font-size: 12px;
      color: var(--muted);
      margin-right: 4px;
    }
    .pill input {
      width: 240px;
      border: none;
      outline: none;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      font-family: var(--mono);
    }

    .btn {
      border: 1px solid var(--stroke);
      background: var(--panel);
      color: var(--text);
      padding: 10px 12px;
      border-radius: 14px;
      cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease;
      box-shadow: 0 14px 46px rgba(0,0,0,0.22);
      font-weight: 700;
      font-size: 12px;
      letter-spacing: 0.2px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .btn:hover { transform: translateY(-1px); background: var(--panel2); border-color: rgba(124,58,237,0.30); }
    .btn:active { transform: translateY(0px) scale(0.98); }

    .btnPrimary {
      background: linear-gradient(180deg, rgba(124,58,237,0.35), rgba(124,58,237,0.18));
      border-color: rgba(124,58,237,0.35);
    }
    .btnDanger {
      background: linear-gradient(180deg, rgba(239,68,68,0.30), rgba(239,68,68,0.16));
      border-color: rgba(239,68,68,0.35);
    }
    .btnOk {
      background: linear-gradient(180deg, rgba(16,185,129,0.30), rgba(16,185,129,0.16));
      border-color: rgba(16,185,129,0.35);
    }

    .grid {
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 16px;
    }

    .card {
      border: 1px solid var(--stroke);
      background: linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.03));
      border-radius: var(--radius2);
      box-shadow: var(--shadow);
      overflow: hidden;
    }

    .cardHeader {
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--stroke);
    }
    .cardHeader h3 {
      margin: 0;
      font-size: 13px;
      font-weight: 850;
      letter-spacing: 0.25px;
    }
    .cardHeader span {
      font-size: 12px;
      color: var(--muted);
      font-family: var(--mono);
    }

    .cardBody { padding: 14px 16px; }

    .metrics {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 14px;
    }

    .metric {
      border: 1px solid var(--stroke);
      background: var(--panel);
      border-radius: var(--radius);
      padding: 12px;
      box-shadow: 0 12px 40px rgba(0,0,0,0.18);
    }
    .metric .k { font-size: 11px; color: var(--muted); margin-bottom: 6px; }
    .metric .v { font-size: 16px; font-weight: 900; letter-spacing: 0.2px; }
    .metric .s { font-size: 11px; color: var(--muted2); margin-top: 4px; font-family: var(--mono); }

    .split {
      display: grid;
      grid-template-columns: 1fr;
      gap: 16px;
    }

    .strategyGrid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .strategyCard {
      border: 1px solid var(--stroke);
      background: var(--panel);
      border-radius: var(--radius2);
      padding: 12px;
      transition: transform 120ms ease, border-color 120ms ease;
    }
    .strategyCard:hover { transform: translateY(-2px); border-color: rgba(124,58,237,0.35); }
    .strategyTop {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 10px;
    }
    .strategyName {
      font-weight: 900;
      font-size: 13px;
      letter-spacing: 0.2px;
      margin: 0;
    }
    .badge {
      font-size: 11px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid var(--stroke);
      background: rgba(255,255,255,0.04);
      font-family: var(--mono);
      color: var(--muted);
      white-space: nowrap;
    }
    .badgeOn { border-color: rgba(16,185,129,0.35); color: rgba(16,185,129,0.95); background: rgba(16,185,129,0.12); }
    .badgeOff { border-color: rgba(239,68,68,0.35); color: rgba(239,68,68,0.95); background: rgba(239,68,68,0.10); }

    .strategyMeta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .strategyMeta b { color: var(--text); font-weight: 800; }

    .timeline {
      height: 520px;
      overflow: auto;
      padding-right: 6px;
    }
    .timelineItem {
      border: 1px solid var(--stroke);
      background: rgba(255,255,255,0.04);
      border-radius: 16px;
      padding: 10px 12px;
      margin-bottom: 10px;
      transition: border-color 120ms ease, transform 120ms ease;
    }
    .timelineItem:hover { transform: translateY(-1px); border-color: rgba(124,58,237,0.25); }
    .tTop { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .tType {
      font-size: 11px;
      font-family: var(--mono);
      color: var(--muted);
      border: 1px solid var(--stroke);
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(0,0,0,0.06);
    }
    .tTs { font-size: 11px; color: var(--muted2); font-family: var(--mono); }
    .tTitle { margin: 8px 0 0 0; font-weight: 860; font-size: 12px; }
    .tMsg { margin: 6px 0 0 0; font-size: 12px; color: var(--muted); line-height: 1.35; }
    .lvlINFO { border-left: 4px solid rgba(124,58,237,0.55); }
    .lvlWARN { border-left: 4px solid rgba(245,158,11,0.8); }
    .lvlERROR { border-left: 4px solid rgba(239,68,68,0.85); }

    .adminGrid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
    }

    .hint {
      font-size: 12px;
      color: var(--muted);
      line-height: 1.35;
    }

    .code {
      font-family: var(--mono);
      font-size: 12px;
      color: var(--muted);
      padding: 8px 10px;
      border-radius: 12px;
      border: 1px solid var(--stroke);
      background: rgba(0,0,0,0.08);
      overflow: auto;
    }

    .toast {
      position: fixed;
      right: 16px;
      bottom: 16px;
      width: min(440px, calc(100vw - 32px));
      display: grid;
      gap: 10px;
      z-index: 9999;
      pointer-events: none;
    }
    .toastItem {
      pointer-events: auto;
      border: 1px solid var(--stroke);
      background: linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.04));
      border-radius: 18px;
      padding: 12px 12px;
      box-shadow: var(--shadow);
    }
    .toastItem b { font-size: 12px; }
    .toastItem p { margin: 6px 0 0 0; font-size: 12px; color: var(--muted); line-height: 1.35; }

    /* Responsive */
    @media (max-width: 980px) {
      .shell { grid-template-columns: 1fr; }
      .sidebar { height: auto; position: relative; }
      .grid { grid-template-columns: 1fr; }
      .metrics { grid-template-columns: repeat(2, 1fr); }
      .strategyGrid { grid-template-columns: 1fr; }
      .pill input { width: 170px; }
    }
  </style>
</head>

<body>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="logo"></div>
        <div>
          <h1>Quantrich Console</h1>
          <p>Live • Risk-first • Broker-safe</p>
        </div>
      </div>

      <div class="nav">
        <button data-tab="overview"><span>Overview</span><small>Dashboard</small></button>
        <button data-tab="strategies"><span>Strategies</span><small>Cards</small></button>
        <button data-tab="timeline"><span>Live Timeline</span><small>SSE</small></button>
        <button data-tab="admin"><span>Admin</span><small>Safety controls</small></button>
      </div>

      <div style="margin-top: 14px" class="hint">
        Tip: Put your Admin Key in the top bar input. It is stored only in your browser.
      </div>

      <div style="margin-top: 14px" class="code" id="apiHints">
        Endpoints used:
        /dashboard/summary
        /live/timeline/stream
        /admin/kill-switch/*
        /admin/live/*
        /admin/flatten/*
      </div>
    </aside>

    <main class="content">
      <div class="topbar">
        <div class="titleblock">
          <h2 id="pageTitle">Overview</h2>
          <p id="pageSub">Real-time status, strategies, and safety controls.</p>
        </div>

        <div class="topbarActions">
          <div class="pill">
            <label>ADMIN</label>
            <input id="adminKey" placeholder="X-ADMIN-KEY (not saved server-side)" />
          </div>

          <button class="btn" id="themeBtn" title="Toggle theme">🌓 Theme</button>
          <button class="btn btnPrimary" id="refreshBtn">⟳ Refresh</button>
        </div>
      </div>

      <section id="tab_overview" class="grid">
        <div class="card">
          <div class="cardHeader">
            <h3>Health & Portfolio</h3>
            <span id="tsNow">—</span>
          </div>
          <div class="cardBody">
            <div class="metrics">
              <div class="metric">
                <div class="k">Runner</div>
                <div class="v" id="m_runner">—</div>
                <div class="s" id="m_runner_s">—</div>
              </div>
              <div class="metric">
                <div class="k">Execution</div>
                <div class="v" id="m_exec">—</div>
                <div class="s" id="m_exec_s">—</div>
              </div>
              <div class="metric">
                <div class="k">Live Trading</div>
                <div class="v" id="m_live">—</div>
                <div class="s" id="m_live_s">—</div>
              </div>
              <div class="metric">
                <div class="k">Portfolio PnL</div>
                <div class="v" id="m_pnl">—</div>
                <div class="s" id="m_pnl_s">—</div>
              </div>
            </div>

            <div class="hint" id="overviewHint">
              Loading…
            </div>
          </div>
        </div>

        <div class="card">
          <div class="cardHeader">
            <h3>Live Timeline (latest)</h3>
            <span>Streaming via SSE</span>
          </div>
          <div class="cardBody">
            <div class="timeline" id="timelineMini"></div>
          </div>
        </div>
      </section>

      <section id="tab_strategies" style="display:none" class="card">
        <div class="cardHeader">
          <h3>Strategies</h3>
          <span id="strategiesCount">—</span>
        </div>
        <div class="cardBody">
          <div class="strategyGrid" id="strategiesGrid"></div>
        </div>
      </section>

      <section id="tab_timeline" style="display:none" class="card">
        <div class="cardHeader">
          <h3>Live Timeline</h3>
          <span>
            <button class="btn" id="timelinePauseBtn">⏸ Pause</button>
            <button class="btn" id="timelineClearBtn">🧹 Clear</button>
          </span>
        </div>
        <div class="cardBody">
          <div class="row" style="margin-bottom: 10px">
            <span class="badge" id="sseStatus">SSE: connecting…</span>
            <span class="badge" id="sseUrl">/live/timeline/stream</span>
          </div>
          <div class="timeline" id="timelineFull"></div>
        </div>
      </section>

      <section id="tab_admin" style="display:none" class="card">
        <div class="cardHeader">
          <h3>Admin Panel</h3>
          <span>Safety-first controls</span>
        </div>
        <div class="cardBody">
          <div class="adminGrid">
            <div class="card" style="box-shadow:none; border-radius: 20px;">
              <div class="cardHeader">
                <h3>Kill Switch</h3>
                <span id="ksState">—</span>
              </div>
              <div class="cardBody">
                <div class="row">
                  <input id="ksReason" class="code" style="flex:1; min-width: 220px" placeholder="reason e.g. PANIC_BUTTON" />
                  <button class="btn btnDanger" id="ksEnableBtn">Enable</button>
                  <button class="btn btnOk" id="ksDisableBtn">Disable</button>
                  <button class="btn" id="ksRefreshBtn">Refresh</button>
                </div>
                <div class="hint" id="ksHint">—</div>
              </div>
            </div>

            <div class="card" style="box-shadow:none; border-radius: 20px;">
              <div class="cardHeader">
                <h3>Emergency Flatten</h3>
                <span>Cancel + Exit (best-effort)</span>
              </div>
              <div class="cardBody">
                <div class="row">
                  <input id="flatReason" class="code" style="flex:1; min-width: 220px" placeholder="reason e.g. RISK_EVENT" />
                  <button class="btn" id="flatPreviewBtn">Preview</button>
                  <button class="btn btnDanger" id="flatExecuteBtn">EXECUTE</button>
                </div>
                <div class="hint" id="flatHint">Note: flatten uses your /admin/flatten endpoints.</div>
                <pre class="code" id="flatOut" style="margin-top:10px; white-space: pre-wrap;"></pre>
              </div>
            </div>

            <div class="card" style="box-shadow:none; border-radius: 20px;">
              <div class="cardHeader">
                <h3>Live Trading Toggle</h3>
                <span id="liveState">—</span>
              </div>
              <div class="cardBody">
                <div class="row">
                  <input id="liveEnableCode" class="code" style="flex:1; min-width: 220px" placeholder="LIVE_ENABLE_CODE (only to enable)" />
                  <button class="btn btnOk" id="liveEnableBtn">Enable Live</button>
                  <button class="btn btnDanger" id="liveDisableBtn">Disable Live</button>
                  <button class="btn" id="liveRefreshBtn">Refresh</button>
                </div>
                <div class="hint" id="liveHint">—</div>
              </div>
            </div>
          </div>

        </div>
      </section>

    </main>
  </div>

  <div class="toast" id="toast"></div>

<script>
(() => {
  // =========================
  // Theme
  // =========================
  const themeBtn = document.getElementById("themeBtn");
  const savedTheme = localStorage.getItem("qtx_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);

  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("qtx_theme", next);
    toast("Theme", "Switched to " + next);
  });

  // =========================
  // Tabs
  // =========================
  const tabs = ["overview","strategies","timeline","admin"];
  const pageTitle = document.getElementById("pageTitle");
  const pageSub = document.getElementById("pageSub");

  function setTab(t) {
    for (const k of tabs) {
      const el = document.getElementById("tab_" + k);
      if (el) el.style.display = (k === t) ? "" : "none";
    }
    if (t === "overview") { pageTitle.textContent="Overview"; pageSub.textContent="Real-time status, strategies, and safety controls."; }
    if (t === "strategies") { pageTitle.textContent="Strategies"; pageSub.textContent="Enabled strategies with quick visibility."; }
    if (t === "timeline") { pageTitle.textContent="Live Timeline"; pageSub.textContent="Server-sent events stream for audit-grade visibility."; }
    if (t === "admin") { pageTitle.textContent="Admin"; pageSub.textContent="Kill switch, live toggle, emergency flatten."; }
  }
  document.querySelectorAll(".nav button").forEach(btn => {
    btn.addEventListener("click", () => setTab(btn.getAttribute("data-tab")));
  });
  setTab("overview");

  // =========================
  // Helpers
  // =========================
  const adminKeyEl = document.getElementById("adminKey");
  const savedAdminKey = localStorage.getItem("qtx_admin_key") || "";
  adminKeyEl.value = savedAdminKey;
  adminKeyEl.addEventListener("input", () => {
    localStorage.setItem("qtx_admin_key", adminKeyEl.value || "");
  });

  function headersAdmin() {
    const k = (adminKeyEl.value || "").trim();
    return k ? { "X-ADMIN-KEY": k } : {};
  }

  async function apiGet(url, isAdmin=false) {
    const res = await fetch(url, { headers: isAdmin ? headersAdmin() : {} });
    const txt = await res.text();
    let json = null;
    try { json = txt ? JSON.parse(txt) : null; } catch { json = null; }
    if (!res.ok) {
      const msg = (json && json.error && json.error.message) ? json.error.message : txt || ("HTTP " + res.status);
      throw new Error(msg);
    }
    return json;
  }

  async function apiPost(url, body, isAdmin=false) {
    const res = await fetch(url, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, isAdmin ? headersAdmin() : {}),
      body: JSON.stringify(body || {})
    });
    const txt = await res.text();
    let json = null;
    try { json = txt ? JSON.parse(txt) : null; } catch { json = null; }
    if (!res.ok) {
      const msg = (json && json.error && json.error.message) ? json.error.message : txt || ("HTTP " + res.status);
      throw new Error(msg);
    }
    return json;
  }

  function toast(title, message) {
    const host = document.getElementById("toast");
    const el = document.createElement("div");
    el.className = "toastItem";
    el.innerHTML = "<b>" + escapeHtml(title) + "</b><p>" + escapeHtml(message) + "</p>";
    host.prepend(el);
    setTimeout(() => el.remove(), 3400);
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }

  function fmtBool(x) { return x ? "ON" : "OFF"; }
  function fmtNum(x) {
    const n = Number(x);
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  // =========================
  // Overview fetch
  // =========================
  const tsNow = document.getElementById("tsNow");
  const m_runner = document.getElementById("m_runner");
  const m_runner_s = document.getElementById("m_runner_s");
  const m_exec = document.getElementById("m_exec");
  const m_exec_s = document.getElementById("m_exec_s");
  const m_live = document.getElementById("m_live");
  const m_live_s = document.getElementById("m_live_s");
  const m_pnl = document.getElementById("m_pnl");
  const m_pnl_s = document.getElementById("m_pnl_s");
  const overviewHint = document.getElementById("overviewHint");

  async function refreshSummary() {
    try {
      overviewHint.textContent = "Loading…";
      const j = await apiGet("/dashboard/summary");
      const d = j && j.data ? j.data : {};
      tsNow.textContent = d.ts || new Date().toISOString();

      // runner
      const r = d.runner || {};
      m_runner.textContent = r.running ? "RUNNING" : "STOPPED";
      m_runner_s.textContent = "interval=" + (r.intervalMs ?? "—") + "ms";

      // execution / live
      // Your dashboard summary already includes runner + strategies + portfolio etc.
      // Execution and Live toggles are in admin endpoints, so we show from there (best effort).
      m_exec.textContent = "—";
      m_exec_s.textContent = "via /admin/execution/status";
      m_live.textContent = "—";
      m_live_s.textContent = "via /admin/live/status";

      const pf = d.portfolio || {};
      m_pnl.textContent = fmtNum(pf.totalPnl ?? pf.pnl ?? 0);
      m_pnl_s.textContent = "trades=" + (pf.totalTrades ?? pf.trades ?? "—");

      // strategy cards fill
      renderStrategies(d.strategies || []);

      overviewHint.textContent = "Loaded. SSE stream keeps timeline live.";
    } catch (e) {
      overviewHint.textContent = "Failed: " + (e && e.message ? e.message : String(e));
      toast("Summary error", overviewHint.textContent);
    }
  }

  // =========================
  // Strategies
  // =========================
  const strategiesGrid = document.getElementById("strategiesGrid");
  const strategiesCount = document.getElementById("strategiesCount");

  function renderStrategies(strats) {
    const arr = Array.isArray(strats) ? strats : [];
    strategiesCount.textContent = arr.length + " enabled";
    strategiesGrid.innerHTML = "";
    for (const s of arr) {
      const enabled = !!s.enabled;
      const mode = s.executionMode || s.mode || "—";
      const token = s.instrumentToken || "—";
      const qty = s.qty ?? "—";
      const id = s.id || "—";
      const name = s.name || id;

      const el = document.createElement("div");
      el.className = "strategyCard";
      el.innerHTML = \`
        <div class="strategyTop">
          <div>
            <p class="strategyName">\${escapeHtml(name)}</p>
            <div class="hint" style="margin-top:4px;font-family:var(--mono)">\${escapeHtml(id)}</div>
          </div>
          <span class="badge \${enabled ? "badgeOn":"badgeOff"}">\${enabled ? "ENABLED":"DISABLED"}</span>
        </div>

        <div class="strategyMeta">
          <div>Mode: <b>\${escapeHtml(mode)}</b></div>
          <div>Qty: <b>\${escapeHtml(qty)}</b></div>
          <div>Token: <b style="font-family:var(--mono)">\${escapeHtml(token)}</b></div>
          <div>Last: <b>\${escapeHtml(s.updatedAt || s.ts || "—")}</b></div>
        </div>
      \`;
      strategiesGrid.appendChild(el);
    }
  }

  // =========================
  // Admin panel
  // =========================
  const ksState = document.getElementById("ksState");
  const ksHint = document.getElementById("ksHint");
  const ksReason = document.getElementById("ksReason");
  document.getElementById("ksEnableBtn").addEventListener("click", async () => {
    try {
      const reason = (ksReason.value || "").trim() || "MANUAL";
      const j = await apiPost("/admin/kill-switch/enable", { reason }, true);
      toast("Kill Switch", "Enabled");
      ksHint.textContent = "OK";
      await refreshKillSwitch();
      addTimelineLocal({ type:"KILL_SWITCH", level:"ERROR", title:"Kill switch enabled", message: reason, ts: new Date().toISOString() });
    } catch (e) {
      toast("Kill Switch error", e.message || String(e));
    }
  });
  document.getElementById("ksDisableBtn").addEventListener("click", async () => {
    try {
      const j = await apiPost("/admin/kill-switch/disable", { }, true);
      toast("Kill Switch", "Disabled");
      ksHint.textContent = "OK";
      await refreshKillSwitch();
      addTimelineLocal({ type:"KILL_SWITCH", level:"INFO", title:"Kill switch disabled", message:"", ts: new Date().toISOString() });
    } catch (e) {
      toast("Kill Switch error", e.message || String(e));
    }
  });
  document.getElementById("ksRefreshBtn").addEventListener("click", refreshKillSwitch);

  async function refreshKillSwitch() {
    try {
      const j = await apiGet("/admin/kill-switch", true);
      const ks = j.data && j.data.killSwitch ? j.data.killSwitch : null;
      if (!ks) {
        ksState.textContent = "unknown";
        ksHint.textContent = "No data";
        return;
      }
      ksState.textContent = ks.enabled ? "ENABLED" : "DISABLED";
      ksHint.textContent = ks.enabled ? ("Reason: " + (ks.reason || "")) : "Safe";
    } catch (e) {
      ksState.textContent = "—";
      ksHint.textContent = "Failed: " + (e.message || String(e));
    }
  }

  // Live toggle
  const liveState = document.getElementById("liveState");
  const liveHint = document.getElementById("liveHint");
  const liveEnableCode = document.getElementById("liveEnableCode");
  document.getElementById("liveEnableBtn").addEventListener("click", async () => {
    try {
      const code = (liveEnableCode.value || "").trim();
      const j = await apiPost("/admin/live/enable", { code }, true);
      toast("Live Trading", "Enabled");
      await refreshLiveStatus();
    } catch (e) {
      toast("Live enable error", e.message || String(e));
    }
  });
  document.getElementById("liveDisableBtn").addEventListener("click", async () => {
    try {
      const j = await apiPost("/admin/live/disable", {}, true);
      toast("Live Trading", "Disabled");
      await refreshLiveStatus();
    } catch (e) {
      toast("Live disable error", e.message || String(e));
    }
  });
  document.getElementById("liveRefreshBtn").addEventListener("click", refreshLiveStatus);

  async function refreshLiveStatus() {
    try {
      const j = await apiGet("/admin/live/status", true);
      const enabled = !!(j.data && j.data.enabled);
      liveState.textContent = enabled ? "ENABLED" : "DISABLED";
      liveHint.textContent = enabled ? "Live trading allowed by server" : "Live trading disabled";
      // Update overview metric (best-effort)
      m_live.textContent = enabled ? "ON" : "OFF";
      m_live_s.textContent = "admin/live/status";
    } catch (e) {
      liveState.textContent = "—";
      liveHint.textContent = "Failed: " + (e.message || String(e));
    }
  }

  // Flatten
  const flatReason = document.getElementById("flatReason");
  const flatOut = document.getElementById("flatOut");
  const flatHint = document.getElementById("flatHint");

  document.getElementById("flatPreviewBtn").addEventListener("click", async () => {
    try {
      const reason = (flatReason.value || "").trim() || "ADMIN_PREVIEW";
      const j = await apiPost("/admin/flatten/preview", { reason }, true);
      flatOut.textContent = JSON.stringify(j, null, 2);
      toast("Flatten preview", "Generated plan");
    } catch (e) {
      toast("Flatten preview error", e.message || String(e));
      flatOut.textContent = String(e.message || e);
    }
  });

  document.getElementById("flatExecuteBtn").addEventListener("click", async () => {
    try {
      const reason = (flatReason.value || "").trim() || "ADMIN_EXECUTE";
      const j = await apiPost("/admin/flatten/execute", { reason }, true);
      flatOut.textContent = JSON.stringify(j, null, 2);
      toast("Flatten execute", "Triggered");
      addTimelineLocal({ type:"KILL_SWITCH", level:"ERROR", title:"Emergency flatten executed", message: reason, ts: new Date().toISOString() });
    } catch (e) {
      toast("Flatten execute error", e.message || String(e));
      flatOut.textContent = String(e.message || e);
    }
  });

  // Refresh button
  document.getElementById("refreshBtn").addEventListener("click", async () => {
    await refreshSummary();
    await refreshKillSwitch();
    await refreshLiveStatus();
  });

  // =========================
  // Timeline (SSE + local render)
  // =========================
  const MAX_EVENTS = 200;
  const timelineMini = document.getElementById("timelineMini");
  const timelineFull = document.getElementById("timelineFull");
  const sseStatus = document.getElementById("sseStatus");

  let paused = false;
  document.getElementById("timelinePauseBtn").addEventListener("click", () => {
    paused = !paused;
    toast("Timeline", paused ? "Paused" : "Resumed");
    document.getElementById("timelinePauseBtn").textContent = paused ? "▶ Resume" : "⏸ Pause";
  });
  document.getElementById("timelineClearBtn").addEventListener("click", () => {
    timelineMini.innerHTML = "";
    timelineFull.innerHTML = "";
    toast("Timeline", "Cleared");
  });

  function renderTimelineItem(item) {
    const level = (item.level || "INFO").toUpperCase();
    const el = document.createElement("div");
    el.className = "timelineItem lvl" + level;
    el.innerHTML = \`
      <div class="tTop">
        <span class="tType">\${escapeHtml(item.type || "EVENT")}</span>
        <span class="tTs">\${escapeHtml(item.ts || "")}</span>
      </div>
      <div class="tTitle">\${escapeHtml(item.title || "")}</div>
      \${item.message ? '<div class="tMsg">' + escapeHtml(item.message) + '</div>' : ''}
    \`;
    return el;
  }

  function trimTimeline(container) {
    // IMPORTANT: use children (elements), not childNodes (text nodes).
    while (container.children.length > MAX_EVENTS) {
      container.removeChild(container.lastElementChild);
    }
  }

  function addTimelineLocal(item) {
    if (paused) return;
    const el1 = renderTimelineItem(item);
    const el2 = renderTimelineItem(item);
    timelineMini.prepend(el1);
    timelineFull.prepend(el2);
    trimTimeline(timelineMini);
    trimTimeline(timelineFull);
  }

  // Boot: load last N from REST once (nice on refresh)
  async function preloadTimeline() {
    try {
      const j = await apiGet("/live/timeline?limit=30");
      const items = (j && j.data && Array.isArray(j.data.items)) ? j.data.items : [];
      timelineMini.innerHTML = "";
      timelineFull.innerHTML = "";
      // items already sorted desc by your server; render in that order
      for (const it of items) addTimelineLocal(it);
    } catch (e) {
      // ignore
    }
  }

  // SSE
  let es = null;
  function startSSE() {
    try {
      if (es) { es.close(); es = null; }
      sseStatus.textContent = "SSE: connecting…";
      sseStatus.className = "badge";

      es = new EventSource("/live/timeline/stream");
      es.onopen = () => {
        sseStatus.textContent = "SSE: connected";
        sseStatus.className = "badge badgeOn";
      };
      es.onerror = () => {
        sseStatus.textContent = "SSE: disconnected (retrying)";
        sseStatus.className = "badge badgeOff";
      };

      es.addEventListener("event", (ev) => {
        if (paused) return;
        try {
          const obj = JSON.parse(ev.data || "{}");
          addTimelineLocal(obj);
        } catch {}
      });

      // heartbeat optional
      es.addEventListener("hb", (ev) => {
        // no-op (you can show it if you want)
      });

      // if your server also sends an initial snapshot:
      es.addEventListener("snapshot", (ev) => {
        try {
          const obj = JSON.parse(ev.data || "{}");
          if (obj && Array.isArray(obj.items)) {
            timelineMini.innerHTML = "";
            timelineFull.innerHTML = "";
            for (const it of obj.items) addTimelineLocal(it);
          }
        } catch {}
      });
    } catch (e) {
      sseStatus.textContent = "SSE: failed";
      sseStatus.className = "badge badgeOff";
    }
  }

  // =========================
  // Boot
  // =========================
  (async () => {
    await refreshSummary();
    await refreshKillSwitch();
    await refreshLiveStatus();
    await preloadTimeline();
    startSSE();
  })();

})();
</script>

</body>
</html>`;
}
