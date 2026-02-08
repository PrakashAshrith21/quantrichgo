(() => {
  const API = ""; // same host
  const MAX_EVENTS = 250;

  const $ = (id) => document.getElementById(id);

  function fmt(n) {
    if (n == null) return "-";
    const x = Number(n);
    if (!Number.isFinite(x)) return String(n);
    return x.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }

  function loadTheme() {
    const t = localStorage.getItem("qx_theme") || "dark";
    document.documentElement.setAttribute("data-theme", t);
    $("themeIcon").textContent = (t === "dark") ? "🌙" : "☀️";
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    localStorage.setItem("qx_theme", next);
    loadTheme();
  }

  function setTab(tab) {
    for (const el of document.querySelectorAll(".navItem")) {
      el.classList.toggle("active", el.dataset.tab === tab);
    }
    for (const sec of document.querySelectorAll(".panel")) {
      sec.classList.add("hidden");
    }
    $("tab-" + tab).classList.remove("hidden");
  }

  function getAdminKey() {
    return localStorage.getItem("qx_admin_key") || "";
  }
  function setAdminKey(v) {
    localStorage.setItem("qx_admin_key", v);
  }

  async function apiGet(path, headers = {}) {
    const res = await fetch(API + path, { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || data?.message || `GET ${path} failed`);
    return data;
  }

  async function apiPost(path, body, headers = {}) {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: body ? JSON.stringify(body) : "{}",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || data?.message || `POST ${path} failed`);
    return data;
  }

  function chip(label, cls) {
    const span = document.createElement("span");
    span.className = "chip " + (cls || "chip-muted");
    span.textContent = label;
    return span;
  }

  async function refreshDashboard() {
    // Dashboard summary
    const sum = await apiGet("/dashboard/summary?limit=10");
    const d = sum.data || {};

    // chips
    const chips = $("statusChips");
    chips.innerHTML = "";
    const liveEnabled = !!d?.runner?.running ? "RUNNER ON" : "RUNNER OFF";
    chips.appendChild(chip(liveEnabled, d?.runner?.running ? "chip-good" : "chip-warn"));

    // kill switch + breaker
    const ks = d?.risk?.killSwitch || null; // might not exist; we also use timeline state later
    // show liveTrading/execution
    chips.appendChild(chip(`EXEC ${d?.runner ? "OK" : "-"}`, "chip-muted"));

    // pnl
    const pnlMode = $("pnlMode").value || "all";
    const perf = await apiGet(`/performance/portfolio?mode=${encodeURIComponent(pnlMode)}`);
    const p = perf.data || {};
    renderPnl(p);

    renderRisk(d);
    renderRunner(d);
    renderRecent(d?.signals || [], d?.alerts || []);
  }

  function renderPnl(p) {
    const box = $("pnlKpis");
    box.innerHTML = "";
    // adapt to your portfolioPerformance structure safely
    const total = p?.portfolio?.totalPnl ?? p?.totalPnl ?? p?.pnl ?? 0;
    const win = p?.portfolio?.winRate ?? p?.winRate;
    const trades = p?.portfolio?.trades ?? p?.trades;

    const mk = (label, value, cls) => {
      const d = document.createElement("div");
      d.className = "kpi";
      d.innerHTML = `
        <div class="kpiLabel">${label}</div>
        <div class="kpiValue ${cls || ""}">${value}</div>
      `;
      return d;
    };

    box.appendChild(mk("Total P&L", fmt(total), Number(total) < 0 ? "bad" : "good"));
    box.appendChild(mk("Win rate", win == null ? "-" : `${fmt(win)}%`, "warn"));
    box.appendChild(mk("Trades", trades == null ? "-" : fmt(trades), ""));
    box.appendChild(mk("Updated", new Date().toLocaleTimeString(), ""));
  }

  async function renderRisk() {
    // pull current state endpoints directly for accuracy
    const out = $("riskKpis");
    out.innerHTML = "";

    let kill = null, cb = null, sb = null, live = null;

    try {
      const adminKey = getAdminKey();
      const h = adminKey ? { "X-ADMIN-KEY": adminKey } : {};
      kill = (await apiGet("/admin/kill-switch", h)).data?.killSwitch;
      cb = (await apiGet("/admin/circuit-breaker", h)).data?.state;
      sb = (await apiGet("/admin/strategy-breaker", h)).data?.state;
      live = (await apiGet("/admin/live/status", h)).data;
    } catch {
      // if no admin key, we still show timeline state through /live/timeline
    }

    const mk = (label, value, cls) => {
      const d = document.createElement("div");
      d.className = "kpi";
      d.innerHTML = `
        <div class="kpiLabel">${label}</div>
        <div class="kpiValue ${cls || ""}">${value}</div>
      `;
      return d;
    };

    if (live) out.appendChild(mk("Live Trading", live.enabled ? "ENABLED" : "DISABLED", live.enabled ? "good" : "warn"));
    if (kill) out.appendChild(mk("Kill Switch", kill.enabled ? "ON" : "OFF", kill.enabled ? "bad" : "good"));
    if (cb) out.appendChild(mk("Circuit Breaker", cb.locked ? "LOCKED" : "OK", cb.locked ? "bad" : "good"));
    if (sb) out.appendChild(mk("Strategy Breaker", `limit=${fmt(sb.config?.perStrategyMaxLoss)}`, "warn"));

    if (!live && !kill && !cb && !sb) {
      out.appendChild(mk("Admin Status", "Set Admin Key to view", "warn"));
      out.appendChild(mk("Hint", "Go to Admin tab → paste X-ADMIN-KEY", ""));
    }
  }

  async function renderRunner() {
    const out = $("runnerKpis");
    out.innerHTML = "";
    const runner = await apiGet("/runner/status").catch(() => null);
    const exec = await apiGet("/admin/execution/status", getAdminKey() ? { "X-ADMIN-KEY": getAdminKey() } : {}).catch(() => null);
    const upstox = await apiGet("/broker/upstox/status").catch(() => null);

    const mk = (label, value, cls) => {
      const d = document.createElement("div");
      d.className = "kpi";
      d.innerHTML = `
        <div class="kpiLabel">${label}</div>
        <div class="kpiValue ${cls || ""}">${value}</div>
      `;
      return d;
    };

    if (runner) out.appendChild(mk("Runner", runner.data?.running ? "RUNNING" : "STOPPED", runner.data?.running ? "good" : "warn"));
    if (exec) out.appendChild(mk("Executor", exec.data?.enabled ? "ENABLED" : "DISABLED", exec.data?.enabled ? "good" : "warn"));
    if (upstox) out.appendChild(mk("Upstox", upstox.data?.connected ? "CONNECTED" : "NOT CONNECTED", upstox.data?.connected ? "good" : "warn"));
    out.appendChild(mk("Updated", new Date().toLocaleTimeString(), ""));
  }

  function renderRecent(signals, alerts) {
    const box = $("recentActivity");
    box.innerHTML = "";

    const items = [];
    for (const a of (alerts || [])) items.push({ ts: a.ts || "", type: "ALERT", title: a.code || "ALERT", msg: a.message || "" });
    for (const s of (signals || [])) items.push({ ts: s.ts || "", type: "SIGNAL", title: s.strategyId || "signal", msg: s.reason || "" });

    items.sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
    for (const it of items.slice(0, 8)) {
      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = `
        <div class="itemTop">
          <div class="itemTitle">${it.type}: ${it.title}</div>
          <div class="itemMeta">${it.ts ? new Date(it.ts).toLocaleString() : ""}</div>
        </div>
        <div class="itemMsg">${escapeHtml(it.msg)}</div>
      `;
      box.appendChild(div);
    }

    if (!items.length) {
      const d = document.createElement("div");
      d.className = "item";
      d.textContent = "No recent activity yet.";
      box.appendChild(d);
    }
  }

  async function loadStrategies() {
    const res = await apiGet("/strategies");
    const arr = res.data || [];
    renderStrategyCards(arr);
  }

  function renderStrategyCards(strats) {
    const q = ($("strategySearch").value || "").toLowerCase().trim();
    const box = $("strategyCards");
    box.innerHTML = "";

    const filtered = (strats || []).filter((s) => {
      if (!q) return true;
      return String(s.id).toLowerCase().includes(q) ||
        String(s.name || "").toLowerCase().includes(q) ||
        String(s.instrumentToken || "").toLowerCase().includes(q);
    });

    for (const s of filtered) {
      const enabled = !!s.enabled;
      const mode = s.executionMode || "PAPER";

      const card = document.createElement("div");
      card.className = "card";

      card.innerHTML = `
        <div class="cardLine">
          <div>
            <div class="cardTitle">${escapeHtml(s.name || s.id)}</div>
            <div class="cardSub">${escapeHtml(s.id)} • ${escapeHtml(s.instrumentToken || "-")}</div>
          </div>
          <div class="row">
            <span class="badge ${enabled ? "good" : "warn"}">${enabled ? "ENABLED" : "DISABLED"}</span>
            <span class="badge ${mode === "LIVE" ? "bad" : "good"}">${mode}</span>
          </div>
        </div>

        <div style="height:10px"></div>

        <div class="row">
          <button class="btn ${enabled ? "btn-ghost" : ""}" data-action="toggle" data-id="${s.id}">
            ${enabled ? "Disable" : "Enable"}
          </button>
          <button class="btn btn-ghost" data-action="mode" data-id="${s.id}">
            Toggle Mode
          </button>
          <button class="btn btn-danger" data-action="kill" data-id="${s.id}">
            Kill
          </button>
        </div>
      `;

      card.addEventListener("click", async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const id = btn.dataset.id;
        const action = btn.dataset.action;

        if (action === "toggle") {
          await apiPost(`/strategies/${id}`, { enabled: !enabled }, {});
          await loadStrategies();
        }

        if (action === "mode") {
          const next = (mode === "LIVE") ? "PAPER" : "LIVE";
          await apiPost(`/strategies/${id}/mode`, { executionMode: next }, {});
          await loadStrategies();
        }

        if (action === "kill") {
          const adminKey = getAdminKey();
          if (!adminKey) return alert("Set Admin Key first in Admin tab.");
          await apiPost(`/admin/risk/strategy/${id}/kill`, { reason: "UI_KILL" }, { "X-ADMIN-KEY": adminKey });
          alert("Killed strategy " + id);
        }
      });

      box.appendChild(card);
    }

    if (!filtered.length) {
      const d = document.createElement("div");
      d.className = "card";
      d.textContent = "No strategies found.";
      box.appendChild(d);
    }
  }

  // Timeline
  let es = null;
  function addEventToTimeline(evt) {
    const box = $("timeline");

    const div = document.createElement("div");
    const level = evt.level || "INFO";
    div.className = `event eventLevel ${level}`;
    div.innerHTML = `
      <div class="eventTop">
        <div class="eventType">${escapeHtml(evt.type || "EVENT")}</div>
        <div class="eventTime">${evt.ts ? new Date(evt.ts).toLocaleString() : ""}</div>
      </div>
      <div class="eventTitle">${escapeHtml(evt.title || "")}</div>
      <div class="eventMsg">${escapeHtml(evt.message || "")}</div>
    `;

    box.prepend(div);

    // ✅ FIX for your error:
    // childNodes includes text nodes; use children (elements only)
    while (box.children.length > MAX_EVENTS) {
      box.removeChild(box.lastElementChild);
    }
  }

  async function timelineSnapshot() {
    const includeSignals = $("includeSignals").checked;
    const includeTrades = $("includeTrades").checked;
    const url = `/live/timeline?limit=50&includeSignals=${includeSignals}&includeTrades=${includeTrades}`;
    const res = await apiGet(url);
    const items = res.data?.items || [];
    $("timeline").innerHTML = "";
    for (const it of items) addEventToTimeline(it);
  }

  function connectSSE() {
    if (es) return;
    const includeSignals = $("includeSignals").checked;
    const includeTrades = $("includeTrades").checked;
    const url = `/live/timeline/stream?includeSignals=${includeSignals}&includeTrades=${includeTrades}`;
    es = new EventSource(url);

    es.onmessage = (e) => {
      try {
        const obj = JSON.parse(e.data);
        addEventToTimeline(obj);
      } catch {
        // ignore
      }
    };

    es.onerror = () => {
      addEventToTimeline({
        ts: new Date().toISOString(),
        type: "SSE",
        level: "WARN",
        title: "Disconnected",
        message: "SSE connection lost. Click Connect SSE to reconnect.",
      });
      es.close();
      es = null;
    };

    addEventToTimeline({
      ts: new Date().toISOString(),
      type: "SSE",
      level: "INFO",
      title: "Connected",
      message: "Real-time updates active.",
    });
  }

  function disconnectSSE() {
    if (!es) return;
    es.close();
    es = null;
    addEventToTimeline({
      ts: new Date().toISOString(),
      type: "SSE",
      level: "INFO",
      title: "Disconnected",
      message: "SSE stopped by user.",
    });
  }

  // Admin actions
  async function adminHeadersOrThrow() {
    const k = getAdminKey();
    if (!k) throw new Error("Admin key missing. Set it in Admin tab.");
    return { "X-ADMIN-KEY": k };
  }

  async function adminInit() {
    $("adminKey").value = getAdminKey();
  }

  async function killStatusRefresh() {
    try {
      const h = await adminHeadersOrThrow();
      const res = await apiGet("/admin/kill-switch", h);
      $("killStatus").textContent = JSON.stringify(res.data, null, 2);
    } catch (e) {
      $("killStatus").textContent = String(e?.message || e);
    }
  }

  async function bind() {
    loadTheme();
    $("themeToggle").onclick = toggleTheme;

    // nav
    document.querySelectorAll(".navItem").forEach((b) => {
      b.addEventListener("click", () => setTab(b.dataset.tab));
    });

    $("refreshBtn").onclick = async () => {
      await refreshDashboard();
      await killStatusRefresh();
    };
    $("openTimelineBtn").onclick = () => setTab("timeline");

    $("pnlMode").onchange = refreshDashboard;

    $("reloadStrategiesBtn").onclick = loadStrategies;
    $("strategySearch").oninput = loadStrategies;

    // Admin key
    $("saveAdminKeyBtn").onclick = async () => {
      setAdminKey(($("adminKey").value || "").trim());
      alert("Saved.");
      await refreshDashboard();
      await killStatusRefresh();
    };
    $("clearAdminKeyBtn").onclick = async () => {
      setAdminKey("");
      $("adminKey").value = "";
      alert("Cleared.");
      await refreshDashboard();
      $("killStatus").textContent = "";
    };

    // Kill switch
    $("killEnableBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const reason = ($("killReason").value || "manual").trim();
      await apiPost("/admin/kill-switch/enable", { reason }, h);
      await killStatusRefresh();
      await refreshDashboard();
    };
    $("killDisableBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      await apiPost("/admin/kill-switch/disable", {}, h);
      await killStatusRefresh();
      await refreshDashboard();
    };

    // Flatten
    $("flattenPreviewBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const reason = ($("flattenReason").value || "preview").trim();
      const res = await apiPost("/admin/flatten/preview", { reason }, h);
      $("flattenOut").textContent = JSON.stringify(res.data, null, 2);
    };
    $("flattenExecuteBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const reason = ($("flattenReason").value || "panic_button").trim();
      if (!confirm("Execute emergency flatten now?")) return;
      const res = await apiPost("/admin/flatten/execute", { reason }, h);
      $("flattenOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };

    // Circuit breaker
    $("cbSaveBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const dailyMaxLoss = Number($("cbDailyMaxLoss").value);
      const perStrategyMaxLoss = Number($("cbPerStrategyMaxLoss").value);
      const res = await apiPost("/admin/circuit-breaker/config", { dailyMaxLoss, perStrategyMaxLoss }, h);
      $("cbOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };
    $("cbResetBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const res = await apiPost("/admin/circuit-breaker/reset-today", {}, h);
      $("cbOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };

    // Strategy breaker
    $("sbSaveBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const perStrategyMaxLoss = Number($("sbPerStrategyMaxLoss").value);
      const res = await apiPost("/admin/strategy-breaker/config", { perStrategyMaxLoss }, h);
      $("sbOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };
    $("sbResetBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const res = await apiPost("/admin/strategy-breaker/reset-today", {}, h);
      $("sbOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };
    $("sbUnkillBtn").onclick = async () => {
      const h = await adminHeadersOrThrow();
      const id = ($("sbUnkillId").value || "").trim();
      if (!id) return alert("Enter a strategyId");
      const res = await apiPost(`/admin/strategy-breaker/unkill/${encodeURIComponent(id)}`, {}, h);
      $("sbOut").textContent = JSON.stringify(res.data, null, 2);
      await refreshDashboard();
    };

    // Timeline
    $("timelineConnectBtn").onclick = connectSSE;
    $("timelineDisconnectBtn").onclick = disconnectSSE;
    $("timelineClearBtn").onclick = () => { $("timeline").innerHTML = ""; };
    $("includeSignals").onchange = async () => { disconnectSSE(); await timelineSnapshot(); };
    $("includeTrades").onchange = async () => { disconnectSSE(); await timelineSnapshot(); };

    // boot
    await adminInit();
    await refreshDashboard();
    await loadStrategies();
    await timelineSnapshot();
    await killStatusRefresh();
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  bind().catch((e) => {
    console.error(e);
    alert("UI boot failed: " + (e?.message || e));
  });
})();
