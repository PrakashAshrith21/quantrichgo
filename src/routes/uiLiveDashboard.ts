// src/routes/uiLiveDashboard.ts
import { FastifyInstance } from "fastify";

export async function uiLiveDashboardRoutes(app: FastifyInstance) {
  app.get("/ui/live", async (_req, reply) => {
    reply.type("text/html; charset=utf-8");

    return reply.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Quantrich • Live</title>

  <style>
    :root {
      --radius-xl: 18px;
      --radius-lg: 14px;
      --radius-md: 12px;

      --shadow: 0 18px 45px rgba(0,0,0,0.25);
      --shadow-soft: 0 10px 25px rgba(0,0,0,0.18);

      --font: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial;
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;

      /* dark defaults */
      --bg0: #070A12;
      --bg1: rgba(255,255,255,0.04);
      --bg2: rgba(255,255,255,0.06);
      --stroke: rgba(255,255,255,0.09);

      --text: #E9F0FF;
      --muted: rgba(233,240,255,0.62);
      --muted2: rgba(233,240,255,0.45);

      --good: #22C55E;
      --warn: #F59E0B;
      --bad:  #F43F5E;
      --info: #38BDF8;

      --chip: rgba(255,255,255,0.06);
      --chipStroke: rgba(255,255,255,0.12);

      --topbar: rgba(7,10,18,0.80);
      --blur: blur(14px);

      --gridline: rgba(255,255,255,0.06);
      --cardGrad: radial-gradient(1400px 500px at 0% 0%, rgba(56,189,248,0.12), transparent 55%),
                  radial-gradient(900px 500px at 100% 0%, rgba(34,197,94,0.10), transparent 55%);
    }

    [data-theme="light"] {
      --bg0: #F6F8FF;
      --bg1: rgba(20,25,40,0.04);
      --bg2: rgba(20,25,40,0.06);
      --stroke: rgba(20,25,40,0.10);

      --text: #0B1220;
      --muted: rgba(11,18,32,0.62);
      --muted2: rgba(11,18,32,0.45);

      --chip: rgba(11,18,32,0.06);
      --chipStroke: rgba(11,18,32,0.12);

      --topbar: rgba(246,248,255,0.82);
      --gridline: rgba(11,18,32,0.08);
      --cardGrad: radial-gradient(1400px 500px at 0% 0%, rgba(56,189,248,0.18), transparent 55%),
                  radial-gradient(900px 500px at 100% 0%, rgba(34,197,94,0.14), transparent 55%);
    }

    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body {
      margin: 0;
      font-family: var(--font);
      background: var(--bg0);
      color: var(--text);
      overflow-x: hidden;
    }

    .bg-grid:before {
      content: "";
      position: fixed;
      inset: 0;
      background:
        linear-gradient(to right, var(--gridline) 1px, transparent 1px),
        linear-gradient(to bottom, var(--gridline) 1px, transparent 1px);
      background-size: 52px 52px;
      opacity: 0.20;
      pointer-events: none;
      z-index: 0;
    }
    .bg-glow:after {
      content: "";
      position: fixed;
      inset: 0;
      background: var(--cardGrad);
      opacity: 0.9;
      pointer-events: none;
      z-index: 0;
    }

    header {
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: var(--blur);
      background: var(--topbar);
      border-bottom: 1px solid var(--stroke);
    }
    .header-inner {
      max-width: 1320px;
      margin: 0 auto;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand { display: flex; align-items: baseline; gap: 12px; white-space: nowrap; }
    .brand .logo { font-weight: 820; letter-spacing: 0.6px; font-size: 15px; }
    .brand .sub { font-size: 12px; color: var(--muted); }

    main {
      position: relative;
      z-index: 1;
      max-width: 1320px;
      margin: 0 auto;
      padding: 16px;
    }

    .grid {
      display: grid;
      grid-template-columns: 420px 1fr;
      gap: 14px;
    }
    @media (max-width: 1100px) { .grid { grid-template-columns: 1fr; } }

    .card {
      border: 1px solid var(--stroke);
      background: var(--bg1);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-soft);
      overflow: hidden;
    }
    .card-header {
      padding: 14px 14px 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--stroke);
      background: rgba(255,255,255,0.02);
    }
    .card-title { font-size: 13px; font-weight: 750; letter-spacing: 0.3px; }
    .card-sub { margin-top: 3px; font-size: 12px; color: var(--muted); }
    .card-body { padding: 14px; }

    .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .right { display:flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }

    .chip {
      font-size: 12px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid var(--chipStroke);
      background: var(--chip);
      color: var(--muted);
    }

    .pill {
      font-size: 12px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid var(--chipStroke);
      background: var(--chip);
      color: var(--muted);
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--warn); box-shadow: 0 0 0 3px rgba(245,158,11,0.15); }
    .pill.ok .dot { background: var(--good); box-shadow: 0 0 0 3px rgba(34,197,94,0.15); }
    .pill.bad .dot { background: var(--bad);  box-shadow: 0 0 0 3px rgba(244,63,94,0.15); }
    .pill.warn .dot{ background: var(--warn); box-shadow: 0 0 0 3px rgba(245,158,11,0.15); }

    button {
      border: 1px solid var(--chipStroke);
      background: var(--bg2);
      color: var(--text);
      border-radius: var(--radius-md);
      padding: 9px 10px;
      font-size: 13px;
      cursor: pointer;
      transition: transform 0.05s ease, background 0.15s ease;
    }
    button:hover { background: rgba(255,255,255,0.10); }
    button:active { transform: translateY(1px); }
    button.danger { border-color: rgba(244,63,94,0.35); }
    button.primary { border-color: rgba(56,189,248,0.35); }

    input, select, textarea {
      border: 1px solid var(--chipStroke);
      background: var(--bg2);
      color: var(--text);
      border-radius: var(--radius-md);
      padding: 9px 10px;
      font-size: 13px;
      outline: none;
    }
    textarea { width: 100%; min-height: 74px; resize: vertical; }
    input::placeholder, textarea::placeholder { color: var(--muted2); }

    .kbd {
      font-family: var(--mono);
      font-size: 11px;
      color: var(--muted);
      padding: 2px 6px;
      border: 1px solid var(--stroke);
      border-radius: 8px;
      background: rgba(255,255,255,0.03);
    }

    .kv {
      display: grid;
      grid-template-columns: 160px 1fr;
      gap: 8px 10px;
      font-size: 13px;
      align-items: baseline;
    }
    .k { color: var(--muted); }
    .v { color: var(--text); font-weight: 650; }

    .table-wrap { overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td {
      text-align: left;
      padding: 10px 10px;
      border-bottom: 1px solid var(--stroke);
      vertical-align: top;
    }
    th { color: var(--muted); font-weight: 800; font-size: 12px; letter-spacing: 0.2px; }
    tr:hover td { background: rgba(255,255,255,0.04); }

    .timeline {
      max-height: 560px;
      overflow: auto;
      padding-right: 6px;
    }
    .event {
      border: 1px solid var(--stroke);
      background: rgba(0,0,0,0.12);
      border-radius: var(--radius-lg);
      padding: 12px;
      margin: 10px 0;
    }
    [data-theme="light"] .event { background: rgba(11,18,32,0.03); }
    .event-top { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
    .event-title { font-weight: 780; font-size: 13px; }
    .event-ts { font-size: 12px; color: var(--muted); }
    .event-msg { margin-top: 8px; font-size: 12.5px; color: var(--muted); white-space: pre-wrap; }

    .tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      padding: 4px 8px;
      border-radius: 999px;
      border: 1px solid var(--chipStroke);
      background: var(--chip);
      color: var(--muted);
      margin-bottom: 8px;
      width: fit-content;
    }
    .tag.INFO { border-color: rgba(56,189,248,0.35); color: rgba(56,189,248,0.95); }
    .tag.WARN { border-color: rgba(245,158,11,0.35); color: rgba(245,158,11,0.95); }
    .tag.ERROR{ border-color: rgba(244,63,94,0.35); color: rgba(244,63,94,0.95); }

    .muted { color: var(--muted); font-size: 12px; }

    /* Strategy cards grid */
    .cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    @media (max-width: 1100px) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 720px) { .cards { grid-template-columns: 1fr; } }

    .scard {
      border: 1px solid var(--stroke);
      background: rgba(255,255,255,0.03);
      border-radius: var(--radius-lg);
      padding: 12px;
      box-shadow: 0 10px 20px rgba(0,0,0,0.12);
    }
    .scard-top { display:flex; justify-content:space-between; gap:10px; align-items:baseline; }
    .scard-title { font-weight: 820; font-size: 13px; }
    .scard-sub { font-size: 12px; color: var(--muted); margin-top: 3px; }
    .scard-grid {
      margin-top: 10px;
      display: grid;
      grid-template-columns: 110px 1fr;
      gap: 6px 10px;
      font-size: 12.5px;
      align-items: baseline;
    }

    .badge {
      display:inline-flex;
      align-items:center;
      gap: 6px;
      border-radius: 999px;
      padding: 4px 8px;
      border: 1px solid var(--chipStroke);
      background: var(--chip);
      font-size: 11px;
      color: var(--muted);
      margin-right: 6px;
    }
    .badge.good { border-color: rgba(34,197,94,0.35); color: rgba(34,197,94,0.95); }
    .badge.warn { border-color: rgba(245,158,11,0.35); color: rgba(245,158,11,0.95); }
    .badge.bad  { border-color: rgba(244,63,94,0.35); color: rgba(244,63,94,0.95); }
    .badge.info { border-color: rgba(56,189,248,0.35); color: rgba(56,189,248,0.95); }

    .divider { height: 1px; background: var(--stroke); margin: 12px 0; opacity: 0.9; }

    .two {
      display:grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    @media (max-width: 720px) { .two { grid-template-columns: 1fr; } }

    .miniBox{
      border:1px solid var(--stroke);
      border-radius: var(--radius-lg);
      padding: 10px;
      background: rgba(255,255,255,0.03);
    }
    .miniTitle{ font-size: 12px; font-weight: 850; color: var(--muted); }
    pre {
      margin: 8px 0 0 0;
      padding: 10px;
      border-radius: var(--radius-md);
      background: rgba(0,0,0,0.14);
      border: 1px solid var(--stroke);
      overflow: auto;
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--text);
    }
    [data-theme="light"] pre { background: rgba(11,18,32,0.04); }
  </style>
</head>

<body class="bg-grid bg-glow" data-theme="dark">
<header>
  <div class="header-inner">
    <div class="brand">
      <div class="logo">Quantrich</div>
      <div class="sub">Live Ops • Strategy Cards • Admin</div>
      <div class="chip">/ui/live</div>
    </div>

    <div class="right">
      <div id="ssePill" class="pill warn"><span class="dot"></span><span>SSE: connecting…</span></div>
      <div id="apiPill" class="pill warn"><span class="dot"></span><span>API: checking…</span></div>

      <select id="themeSelect" title="Theme">
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>

      <button id="btnRefresh" class="primary" title="Refresh">Refresh</button>
    </div>
  </div>
</header>

<main>
  <div class="grid">

    <!-- LEFT: System + Admin -->
    <section class="card">
      <div class="card-header">
        <div>
          <div class="card-title">System</div>
          <div class="card-sub" id="lastRefresh">Loading…</div>
        </div>
        <div class="row">
          <span class="kbd">SSE</span>
          <span class="kbd">REST</span>
        </div>
      </div>
      <div class="card-body">

        <div class="kv" id="sysKv"></div>

        <div class="divider"></div>

        <div class="card-title" style="font-size:12px; font-weight:900; color: var(--muted)">Timeline Filters</div>
        <div style="height:8px"></div>
        <div class="row">
          <label class="chip"><input id="fSignals" type="checkbox" checked /> Signals</label>
          <label class="chip"><input id="fTrades" type="checkbox" checked /> Trades</label>
          <label class="chip"><input id="fAlerts" type="checkbox" checked /> Alerts</label>
          <label class="chip"><input id="fState" type="checkbox" checked /> State</label>
        </div>

        <div style="height:10px"></div>
        <input id="search" placeholder="Search timeline (strategyId, token, text…)" />

        <div style="height:12px"></div>
        <button id="btnClear">Clear timeline</button>

        <div class="divider"></div>

        <div class="card-title" style="font-size:12px; font-weight:900; color: var(--muted)">Admin Panel</div>
        <div class="muted" style="margin-top:6px">
          Admin actions require <span class="kbd">X-ADMIN-KEY</span>. Stored only for this browser session.
        </div>

        <div style="height:10px"></div>
        <input id="adminKey" placeholder="Enter X-ADMIN-KEY (session only)" />
        <div style="height:10px"></div>

        <div class="two">
          <div class="miniBox">
            <div class="miniTitle">Kill Switch</div>
            <div style="height:8px"></div>
            <div class="row">
              <button id="btnKsRefresh">Status</button>
              <button id="btnKsEnable" class="danger">Enable</button>
              <button id="btnKsDisable">Disable</button>
            </div>
            <div style="height:8px"></div>
            <input id="ksReason" placeholder="reason (eg. circuit_breaker, manual)" />
            <pre id="ksOut">{}</pre>
          </div>

          <div class="miniBox">
            <div class="miniTitle">Emergency Flatten</div>
            <div style="height:8px"></div>
            <div class="row">
              <button id="btnFlatPreview">Preview</button>
              <button id="btnFlatExec" class="danger">Execute</button>
            </div>
            <div style="height:8px"></div>
            <input id="flatReason" placeholder="reason (eg. panic_button)" />
            <pre id="flatOut">{}</pre>
          </div>
        </div>

        <div style="height:10px"></div>

        <div class="two">
          <div class="miniBox">
            <div class="miniTitle">Circuit Breaker</div>
            <div style="height:8px"></div>
            <div class="row">
              <button id="btnCb">Fetch</button>
            </div>
            <pre id="cbOut">{}</pre>
          </div>

          <div class="miniBox">
            <div class="miniTitle">Strategy Drawdown Breaker</div>
            <div style="height:8px"></div>
            <div class="row">
              <button id="btnSb">Fetch</button>
            </div>
            <pre id="sbOut">{}</pre>
          </div>
        </div>

      </div>
    </section>

    <!-- RIGHT: Strategies + Positions -->
    <section class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Strategies</div>
          <div class="card-sub" id="strMeta">Loading…</div>
        </div>
        <div class="row">
          <span class="chip">/strategies + /strategies/runtime</span>
        </div>
      </div>
      <div class="card-body">
        <div class="cards" id="strategyCards"></div>

        <div class="divider"></div>

        <div style="display:flex; align-items:baseline; justify-content:space-between; gap:10px;">
          <div>
            <div class="card-title">Live Positions</div>
            <div class="card-sub" id="posMeta">Loading…</div>
          </div>
          <span class="chip">/live/positions</span>
        </div>

        <div style="height:8px"></div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>strategyId</th>
                <th>instrumentToken</th>
                <th>qty</th>
                <th>avgPrice</th>
                <th>entryTs</th>
              </tr>
            </thead>
            <tbody id="posBody"></tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- FULL WIDTH: Timeline -->
    <section class="card" style="grid-column: 1 / -1;">
      <div class="card-header">
        <div>
          <div class="card-title">Live Timeline</div>
          <div class="card-sub">Real-time stream from <span class="kbd">/live/timeline/stream</span></div>
        </div>
        <div class="row">
          <span class="chip">Newest first</span>
          <span class="chip">Auto-reconnect</span>
        </div>
      </div>
      <div class="card-body">
        <div class="timeline" id="timeline"></div>
      </div>
    </section>

  </div>
</main>

<script>
  const $ = (id) => document.getElementById(id);

  const sysKv = $("sysKv");
  const posBody = $("posBody");
  const posMeta = $("posMeta");
  const timeline = $("timeline");

  const ssePill = $("ssePill");
  const apiPill = $("apiPill");
  const lastRefresh = $("lastRefresh");

  const btnRefresh = $("btnRefresh");
  const btnClear = $("btnClear");

  const themeSelect = $("themeSelect");
  const fSignals = $("fSignals");
  const fTrades = $("fTrades");
  const fAlerts = $("fAlerts");
  const fState  = $("fState");
  const search  = $("search");

  const strMeta = $("strMeta");
  const strategyCards = $("strategyCards");

  const adminKey = $("adminKey");

  const btnKsRefresh = $("btnKsRefresh");
  const btnKsEnable  = $("btnKsEnable");
  const btnKsDisable = $("btnKsDisable");
  const ksReason     = $("ksReason");
  const ksOut        = $("ksOut");

  const btnFlatPreview = $("btnFlatPreview");
  const btnFlatExec    = $("btnFlatExec");
  const flatReason     = $("flatReason");
  const flatOut        = $("flatOut");

  const btnCb = $("btnCb");
  const cbOut = $("cbOut");

  const btnSb = $("btnSb");
  const sbOut = $("sbOut");

  const MAX_EVENTS = 260;

  // theme
  function setTheme(theme) {
    document.body.setAttribute("data-theme", theme);
    localStorage.setItem("QTX_THEME", theme);
    themeSelect.value = theme;
  }
  setTheme(localStorage.getItem("QTX_THEME") || "dark");
  themeSelect.onchange = () => setTheme(themeSelect.value);

  // admin key session storage
  const savedAdmin = sessionStorage.getItem("QTX_ADMIN_KEY") || "";
  adminKey.value = savedAdmin;
  adminKey.oninput = () => sessionStorage.setItem("QTX_ADMIN_KEY", adminKey.value || "");

  function setPill(pill, kind, text) {
    pill.classList.remove("ok","bad","warn");
    pill.classList.add(kind);
    pill.querySelector("span:last-child").textContent = text;
  }

  function fmtTs(ts) {
    try {
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) return String(ts || "");
      return d.toLocaleString();
    } catch { return String(ts || ""); }
  }

  function safeStr(x) {
    return (typeof x === "string") ? x : (x == null ? "" : String(x));
  }

  function kvRow(k,v) {
    const dk = document.createElement("div");
    dk.className = "k";
    dk.textContent = k;

    const dv = document.createElement("div");
    dv.className = "v";
    dv.textContent = v;

    return [dk,dv];
  }

  async function getJson(url, opts = {}) {
    const res = await fetch(url, opts);
    const txt = await res.text();
    let data = null;
    try { data = txt ? JSON.parse(txt) : null; } catch { data = { raw: txt }; }
    if (!res.ok) {
      const msg = (data && data.error && data.error.message) ? data.error.message : ("HTTP " + res.status);
      const err = new Error(msg);
      err._status = res.status;
      err._body = data;
      throw err;
    }
    return data;
  }

  async function postAdmin(url, bodyObj) {
    const key = adminKey.value || "";
    if (!key) throw new Error("Missing X-ADMIN-KEY in UI");

    return getJson(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ADMIN-KEY": key
      },
      body: JSON.stringify(bodyObj || {})
    });
  }

  function renderSystem(summary) {
    sysKv.innerHTML = "";

    const now = new Date().toISOString();
    const runner = summary?.data?.runner;
    const strategies = summary?.data?.strategies || [];
    const portfolio = summary?.data?.portfolio;

    const kvs = [];
    kvs.push(...kvRow("Now", fmtTs(now)));
    kvs.push(...kvRow("Runner", runner ? ("running=" + runner.running + " • interval=" + runner.intervalMs + "ms") : "unknown"));
    kvs.push(...kvRow("Enabled strategies", String(strategies.length)));

    if (portfolio) {
      kvs.push(...kvRow("Equity", portfolio.equity != null ? String(portfolio.equity) : "n/a"));
      kvs.push(...kvRow("Total PnL", portfolio.totalPnl != null ? String(portfolio.totalPnl) : "n/a"));
    }

    kvs.forEach(el => sysKv.appendChild(el));
  }

  function renderPositions(pos) {
    const arr = pos?.data?.positions || [];
    posMeta.textContent = "count=" + arr.length + " • updated " + fmtTs(pos?.data?.ts);

    posBody.innerHTML = "";
    for (const p of arr) {
      const tr = document.createElement("tr");
      tr.innerHTML = \`
        <td>\${safeStr(p.strategyId)}</td>
        <td>\${safeStr(p.instrumentToken)}</td>
        <td>\${p.qty ?? ""}</td>
        <td>\${p.avgPrice ?? ""}</td>
        <td>\${p.entryTs ? fmtTs(p.entryTs) : ""}</td>
      \`;
      posBody.appendChild(tr);
    }
  }

  function badge(label, kind) {
    const b = document.createElement("span");
    b.className = "badge " + kind;
    b.textContent = label;
    return b;
  }

  function renderStrategyCards(strategies, runtime, killSwitchState, killState, cb, sb) {
    const arr = Array.isArray(strategies) ? strategies : [];
    const rt = runtime || {};
    const killedStrategies = (killState && killState.killedStrategies) ? killState.killedStrategies : {};
    const killedByBreaker = (sb && sb.killedByBreaker) ? sb.killedByBreaker : {};

    strategyCards.innerHTML = "";

    for (const s of arr) {
      const id = safeStr(s.id);
      const name = safeStr(s.name || id);
      const enabled = !!s.enabled;
      const mode = safeStr(s.executionMode || "PAPER");
      const token = safeStr(s.instrumentToken || "");

      const isKilledManual = !!killedStrategies[id];
      const isKilledBreaker = !!killedByBreaker[id];
      const isKilled = isKilledManual || isKilledBreaker;

      const r = rt[id] || rt?.runtime?.[id] || rt?.strategies?.[id] || null;

      const card = document.createElement("div");
      card.className = "scard";

      const top = document.createElement("div");
      top.className = "scard-top";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "scard-title";
      title.textContent = name;

      const sub = document.createElement("div");
      sub.className = "scard-sub";
      sub.textContent = id;

      left.appendChild(title);
      left.appendChild(sub);

      const right = document.createElement("div");

      // badges
      right.appendChild(badge(enabled ? "ENABLED" : "DISABLED", enabled ? "good" : "warn"));
      right.appendChild(badge(mode, mode === "LIVE" ? "info" : "warn"));

      if (isKilled) right.appendChild(badge("KILLED", "bad"));

      // if global kill switch enabled, highlight
      if (killSwitchState && killSwitchState.enabled) {
        right.appendChild(badge("KILL-SWITCH ON", "bad"));
      }
      if (cb && cb.locked) {
        right.appendChild(badge("CB LOCKED", "bad"));
      }

      top.appendChild(left);
      top.appendChild(right);

      card.appendChild(top);

      const grid = document.createElement("div");
      grid.className = "scard-grid";

      const add = (k, v) => {
        const dk = document.createElement("div");
        dk.className = "k";
        dk.textContent = k;
        const dv = document.createElement("div");
        dv.className = "v";
        dv.textContent = safeStr(v);
        grid.appendChild(dk);
        grid.appendChild(dv);
      };

      add("Instrument", token);
      add("Qty (cfg)", s.qty != null ? String(s.qty) : "");
      add("Last ts", r && r.lastTs ? fmtTs(r.lastTs) : "");
      add("Last close", r && r.lastClose != null ? String(r.lastClose) : "");
      add("State", r && r.state ? safeStr(r.state) : "");

      if (isKilledManual) {
        add("Kill reason", safeStr(killedStrategies[id]?.reason || "MANUAL_KILL"));
      } else if (isKilledBreaker) {
        add("Breaker reason", safeStr(killedByBreaker[id]?.reason || "BREAKER_KILL"));
      }

      card.appendChild(grid);
      strategyCards.appendChild(card);
    }

    strMeta.textContent = "count=" + arr.length + " • updated " + fmtTs(new Date().toISOString());
  }

  // timeline filters
  function passFilters(evt) {
    const t = String(evt.type || "");
    if (t === "SIGNAL" && !fSignals.checked) return false;
    if (t === "LIVE_TRADE" && !fTrades.checked) return false;
    if (t === "ALERT" && !fAlerts.checked) return false;

    const stateTypes = ["KILL_SWITCH","GLOBAL_KILL","STRATEGY_KILL","CIRCUIT_BREAKER","STRATEGY_BREAKER"];
    if (stateTypes.includes(t) && !fState.checked) return false;

    const q = String(search.value || "").trim().toLowerCase();
    if (!q) return true;

    const hay = JSON.stringify(evt).toLowerCase();
    return hay.includes(q);
  }

  function addEvent(evt) {
    if (!passFilters(evt)) return;

    const level = String(evt.level || "INFO").toUpperCase();
    const type = String(evt.type || "EVENT");

    const div = document.createElement("div");
    div.className = "event";

    const tag = document.createElement("div");
    tag.className = "tag " + level;
    tag.textContent = type;

    const top = document.createElement("div");
    top.className = "event-top";

    const title = document.createElement("div");
    title.className = "event-title";
    title.textContent = evt.title || type;

    const ts = document.createElement("div");
    ts.className = "event-ts";
    ts.textContent = fmtTs(evt.ts);

    top.appendChild(title);
    top.appendChild(ts);

    div.appendChild(tag);
    div.appendChild(top);

    const msgText = String(evt.message || "").trim();
    if (msgText) {
      const msg = document.createElement("div");
      msg.className = "event-msg";
      msg.textContent = msgText;
      div.appendChild(msg);
    }

    timeline.prepend(div);

    while (timeline.childNodes.length > MAX_EVENTS) {
      timeline.removeChild(timeline.lastChild);
    }
  }

  function clearTimeline() { timeline.innerHTML = ""; }
  btnClear.onclick = () => clearTimeline();

  async function refreshAll() {
    try {
      const summary = await getJson("/dashboard/summary?limit=10");
      renderSystem(summary);
      setPill(apiPill, "ok", "API: ok");
    } catch (e) {
      setPill(apiPill, "bad", "API: error");
    }

    try {
      const pos = await getJson("/live/positions");
      renderPositions(pos);
    } catch {
      posMeta.textContent = "Failed to load positions";
    }

    // strategy cards (best effort; do not break dashboard)
    try {
      const [slist, srt] = await Promise.all([
        getJson("/strategies"),
        getJson("/strategies/runtime")
      ]);

      // state sources
      let ks = null, kstate = null, cb = null, sb = null;
      try { ks = (await getJson("/admin/kill-switch", { headers: { "X-ADMIN-KEY": adminKey.value || "" } })).data?.killSwitch || null; } catch {}
      try { kstate = (await getJson("/risk/status")).data?.killState || null; } catch {} // if your /risk/status includes killState; else ignore
      try { cb = (await getJson("/admin/circuit-breaker", { headers: { "X-ADMIN-KEY": adminKey.value || "" } })).data?.state || null; } catch {}
      try { sb = (await getJson("/admin/strategy-breaker", { headers: { "X-ADMIN-KEY": adminKey.value || "" } })).data?.state || null; } catch {}

      // If /risk/status doesn't include killState, fallback by reading local timeline state isn't possible here.
      // We'll still render cards without that info.
      renderStrategyCards(slist?.data?.strategies || slist?.data || [], srt?.data || srt, ks, kstate, cb, sb);
    } catch (e) {
      strMeta.textContent = "Failed to load strategies/runtime";
    }

    lastRefresh.textContent = "Updated: " + fmtTs(new Date().toISOString());
  }
  btnRefresh.onclick = () => refreshAll();

  // Admin panel actions
  function pretty(obj) {
    try { return JSON.stringify(obj, null, 2); } catch { return String(obj); }
  }

  btnKsRefresh.onclick = async () => {
    try {
      const key = adminKey.value || "";
      if (!key) throw new Error("Missing X-ADMIN-KEY");
      const r = await getJson("/admin/kill-switch", { headers: { "X-ADMIN-KEY": key } });
      ksOut.textContent = pretty(r);
    } catch (e) {
      ksOut.textContent = pretty({ error: e.message || String(e) });
    }
  };

  btnKsEnable.onclick = async () => {
    try {
      const r = await postAdmin("/admin/kill-switch/enable", { reason: ksReason.value || "manual" });
      ksOut.textContent = pretty(r);
      addEvent({ ts: new Date().toISOString(), type: "KILL_SWITCH", level: "ERROR", title: "Kill switch enabled", message: ksReason.value || "manual" });
      refreshAll();
    } catch (e) {
      ksOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  btnKsDisable.onclick = async () => {
    try {
      const r = await postAdmin("/admin/kill-switch/disable", {});
      ksOut.textContent = pretty(r);
      addEvent({ ts: new Date().toISOString(), type: "KILL_SWITCH", level: "INFO", title: "Kill switch disabled" });
      refreshAll();
    } catch (e) {
      ksOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  btnFlatPreview.onclick = async () => {
    try {
      const r = await postAdmin("/admin/flatten/preview", { reason: flatReason.value || "preview" });
      flatOut.textContent = pretty(r);
    } catch (e) {
      flatOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  btnFlatExec.onclick = async () => {
    try {
      const r = await postAdmin("/admin/flatten/execute", { reason: flatReason.value || "panic_button" });
      flatOut.textContent = pretty(r);
      addEvent({ ts: new Date().toISOString(), type: "ALERT", level: "ERROR", title: "Emergency flatten executed", message: flatReason.value || "panic_button" });
      refreshAll();
    } catch (e) {
      flatOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  btnCb.onclick = async () => {
    try {
      const key = adminKey.value || "";
      if (!key) throw new Error("Missing X-ADMIN-KEY");
      const r = await getJson("/admin/circuit-breaker", { headers: { "X-ADMIN-KEY": key } });
      cbOut.textContent = pretty(r);
    } catch (e) {
      cbOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  btnSb.onclick = async () => {
    try {
      const key = adminKey.value || "";
      if (!key) throw new Error("Missing X-ADMIN-KEY");
      const r = await getJson("/admin/strategy-breaker", { headers: { "X-ADMIN-KEY": key } });
      sbOut.textContent = pretty(r);
    } catch (e) {
      sbOut.textContent = pretty({ error: e.message || String(e), body: e._body });
    }
  };

  // SSE connect
  function connectSSE() {
    setPill(ssePill, "warn", "SSE: connecting…");
    const es = new EventSource("/live/timeline/stream");

    es.onopen = () => setPill(ssePill, "ok", "SSE: connected");
    es.onerror = () => setPill(ssePill, "bad", "SSE: disconnected (auto-retry)");
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        addEvent(data);
      } catch {}
    };
  }

  // start
  connectSSE();
  refreshAll();
  setInterval(refreshAll, 5000);
</script>
</body>
</html>`);
  });
}
