/* live-logs.js — improved live log stream */
(function () {

  /* ── 1. Log definitions ─────────────────────────────────────────── */
  const LOG_TEMPLATES = [
    { level: 'INFO',  source: 'net-monitor',   msg: 'Monitoring container traffic on eth0' },
    { level: 'INFO',  source: 'log-forwarder',  msg: 'Logs forwarded to Elasticsearch (batch=42)' },
    { level: 'INFO',  source: 'auth',           msg: 'User "svc-deploy" authenticated via LDAP' },
    { level: 'INFO',  source: 'scheduler',      msg: 'Cron job /usr/bin/backup.sh started' },
    { level: 'OK',    source: 'health-check',   msg: 'Container liveness probe passed (latency=12ms)' },
    { level: 'OK',    source: 'tls',            msg: 'Certificate renewed — expires in 89 days' },
    { level: 'OK',    source: 'disk',           msg: 'Disk usage within threshold (62% used)' },
    { level: 'DEBUG', source: 'tracer',         msg: 'Span started: POST /api/v2/ingest traceId=a3f9' },
    { level: 'DEBUG', source: 'cache',          msg: 'Cache miss for key "session:usr_4821"' },
    { level: 'DEBUG', source: 'tracer',         msg: 'Span ended: 204ms — status 200' },
    { level: 'WARN',  source: 'net-monitor',    msg: 'Suspicious outbound connection to 185.220.101.47:443' },
    { level: 'WARN',  source: 'dns',            msg: 'DNS beaconing pattern matched — domain: d4t4ex.io' },
    { level: 'WARN',  source: 'rate-limiter',   msg: 'Rate limit at 90% — client 10.0.4.21' },
    { level: 'WARN',  source: 'auth',           msg: 'Failed login attempt #3 for user "admin"' },
    { level: 'ALERT', source: 'edr',            msg: 'PowerShell execution anomaly detected — pid 3841' },
    { level: 'ALERT', source: 'edr',            msg: 'Privilege escalation attempt — UID 1001 → 0' },
    { level: 'ALERT', source: 'ids',            msg: 'Port scan detected from 192.168.1.88 (syn flood)' },
    { level: 'ALERT', source: 'edr',            msg: 'Unexpected crontab modification by user "deploy"' },
  ];

  /* ── 2. State ───────────────────────────────────────────────────── */
  const state = {
    paused:       false,
    autoScroll:   true,
    filter:       'ALL',   // 'ALL' | level string
    search:       '',
    counts:       { INFO: 0, OK: 0, DEBUG: 0, WARN: 0, ALERT: 0 },
    intervalId:   null,
    intervalMs:   2000,
  };

  /* ── 3. DOM helpers ─────────────────────────────────────────────── */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  /* ── 4. Build a log entry object ────────────────────────────────── */
  function buildEntry() {
    const tpl    = LOG_TEMPLATES[Math.floor(Math.random() * LOG_TEMPLATES.length)];
    const now    = new Date();
    const ts     = now.toLocaleTimeString('en-GB', { hour12: false }) +
                   '.' + String(now.getMilliseconds()).padStart(3, '0');
    return { ...tpl, ts, id: now.getTime() + Math.random() };
  }

  /* ── 5. Render a single log line ────────────────────────────────── */
  function renderLine(entry) {
    const el        = document.createElement('div');
    el.className    = `log-line level-${entry.level.toLowerCase()}`;
    el.dataset.level  = entry.level;
    el.dataset.source = entry.source;
    el.dataset.msg    = entry.msg;

    el.innerHTML =
      `<span class="ts">${entry.ts}</span>` +
      `<span class="badge badge-${entry.level.toLowerCase()}">${entry.level}</span>` +
      `<span class="src">${entry.source}</span>` +
      `<span class="msg">${escapeHtml(entry.msg)}</span>`;

    return el;
  }

  /* ── 6. Visibility logic (filter + search) ──────────────────────── */
  function isVisible(el) {
    const levelMatch  = state.filter === 'ALL' || el.dataset.level === state.filter;
    const needle      = state.search.toLowerCase();
    const textMatch   = !needle ||
      el.dataset.msg.toLowerCase().includes(needle) ||
      el.dataset.source.toLowerCase().includes(needle);
    return levelMatch && textMatch;
  }

  function applyVisibility() {
    const stream = $('#log-stream');
    if (!stream) return;
    for (const el of stream.children) {
      el.style.display = isVisible(el) ? '' : 'none';
    }
    if (state.autoScroll) stream.scrollTop = stream.scrollHeight;
  }

  /* ── 7. Append a log ────────────────────────────────────────────── */
  function appendLog(entry) {
    const stream = $('#log-stream');
    if (!stream) return;

    state.counts[entry.level] = (state.counts[entry.level] || 0) + 1;

    const el = renderLine(entry);
    el.style.display = isVisible(el) ? '' : 'none';
    stream.appendChild(el);

    /* Trim to 500 lines max */
    while (stream.children.length > 500) stream.removeChild(stream.firstChild);

    if (state.autoScroll && el.style.display !== 'none') {
      stream.scrollTop = stream.scrollHeight;
    }

    updateCounters();
  }

  /* ── 8. Counter badges ──────────────────────────────────────────── */
  function updateCounters() {
    for (const [level, count] of Object.entries(state.counts)) {
      const badge = $(`[data-counter="${level}"]`);
      if (badge) badge.textContent = count;
    }
  }

  /* ── 9. Controls ────────────────────────────────────────────────── */
  function bindControls() {
    /* Pause / Resume */
    const pauseBtn = $('#btn-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        state.paused = !state.paused;
        pauseBtn.textContent = state.paused ? '▶ Resume' : '⏸ Pause';
        pauseBtn.setAttribute('aria-pressed', state.paused);
      });
    }

    /* Clear */
    const clearBtn = $('#btn-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        const stream = $('#log-stream');
        if (stream) stream.innerHTML = '';
        state.counts = { INFO: 0, OK: 0, DEBUG: 0, WARN: 0, ALERT: 0 };
        updateCounters();
      });
    }

    /* Auto-scroll toggle */
    const scrollBtn = $('#btn-scroll');
    if (scrollBtn) {
      scrollBtn.addEventListener('click', () => {
        state.autoScroll = !state.autoScroll;
        scrollBtn.textContent  = state.autoScroll ? '⬇ Auto-scroll on' : '⬇ Auto-scroll off';
        scrollBtn.style.opacity = state.autoScroll ? '1' : '0.45';
      });
    }

    /* Level filter buttons */
    $$('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.filter;
        $$('[data-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyVisibility();
      });
    });

    /* Search */
    const searchInput = $('#log-search');
    if (searchInput) {
      let debounceTimer;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          state.search = searchInput.value.trim();
          applyVisibility();
        }, 150);
      });
    }

    /* Speed slider */
    const speedSlider = $('#log-speed');
    const speedLabel  = $('#speed-label');
    if (speedSlider) {
      speedSlider.addEventListener('input', () => {
        state.intervalMs = Number(speedSlider.value);
        if (speedLabel) speedLabel.textContent = (state.intervalMs / 1000).toFixed(1) + 's';
        restartInterval();
      });
    }
  }

  /* ── 10. Interval management ────────────────────────────────────── */
  function restartInterval() {
    clearInterval(state.intervalId);
    state.intervalId = setInterval(() => {
      if (!state.paused) appendLog(buildEntry());
    }, state.intervalMs);
  }

  /* ── 11. Utility ────────────────────────────────────────────────── */
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* ── 12. Boot ───────────────────────────────────────────────────── */
  function start() {
    bindControls();

    /* Seed with a few initial lines */
    for (let i = 0; i < 6; i++) appendLog(buildEntry());

    restartInterval();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

})();