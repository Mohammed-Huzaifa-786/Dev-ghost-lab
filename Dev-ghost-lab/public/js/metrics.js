/* metrics.js - live CPU, memory, network, container & threat metrics */
(function () {

  const SERVICES = ['nginx','redis','postgres','api-srv','worker-a','worker-b','cron','envoy','auth','queue'];
  const LOG_MSGS = [
    ['ok',  'health check passed'],
    ['ok',  'container restarted cleanly'],
    ['warn','high memory pressure'],
    ['ok',  'TLS cert renewed'],
    ['warn','slow query detected (>200ms)'],
    ['err', 'connection timeout on :5432'],
    ['ok',  'deployment completed'],
    ['warn','rate limit at 80%'],
    ['err', 'disk I/O spike detected'],
    ['ok',  'backup finished successfully'],
  ];

  let logHistory = [];

  /* ── helpers ─────────────────────────────────────────────────── */
  function rr(a, b)  { return Math.floor(a + Math.random() * (b - a)); }
  function rf(a, b)  { return (a + Math.random() * (b - a)).toFixed(2); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function setWidth(id, pct) {
    const el = document.getElementById(id);
    if (el) el.style.width = clamp(pct, 0, 100) + '%';
  }

  function setStyle(id, prop, val) {
    const el = document.getElementById(id);
    if (el) el.style[prop] = val;
  }

  function nowHMS() {
    return new Date().toTimeString().slice(0, 8);
  }

  /* ── color thresholds ────────────────────────────────────────── */
  function levelColor(v, warn = 60, crit = 80) {
    if (v >= crit)  return '#f87171'; // red
    if (v >= warn)  return '#fbbf24'; // amber
    return '#4ade80';                 // green
  }

  /* ── CPU ─────────────────────────────────────────────────────── */
  function updateCPU() {
    const cores = [rr(10, 95), rr(5, 85), rr(15, 95), rr(5, 75)];
    const avg   = Math.round(cores.reduce((s, v) => s + v, 0) / cores.length);

    setText('cpu-val', avg + '%');
    setStyle('cpu-val', 'color', levelColor(avg));

    cores.forEach((v, i) => {
      setWidth('cpu-' + i, v);
      setStyle('cpu-' + i, 'background', levelColor(v));
      setText('cpu-pct-' + i, v + '%');
    });

    const dot = document.getElementById('cpu-status-dot');
    if (dot) dot.style.background = levelColor(avg);
  }

  /* ── memory ──────────────────────────────────────────────────── */
  function updateMemory() {
    const total  = 32;
    const used   = rr(8, 28);
    const cached = rr(2, Math.min(6, total - used));
    const free   = total - used - cached;
    const usedPct = Math.round((used / total) * 100);

    setText('mem-val',    used + ' GB');
    setText('mem-pct',    usedPct + '%');
    setText('mem-used',   used   + ' GB used');
    setText('mem-cached', cached + ' GB cached');
    setText('mem-free',   free   + ' GB free');

    setWidth('mem-used-bar',   (used   / total) * 100);
    setWidth('mem-cached-bar', (cached / total) * 100);
    setStyle('mem-val', 'color', levelColor(usedPct, 70, 88));
  }

  /* ── network ─────────────────────────────────────────────────── */
  function updateNetwork() {
    const outMb = parseFloat(rf(0.1, 4.8));
    const inMb  = parseFloat(rf(0.2, 6.5));
    const pkts  = rr(300, 5200);
    const errs  = rr(0, 4);

    setText('net-val',  outMb.toFixed(2) + ' MB/s');
    setText('net-out',  outMb.toFixed(2) + ' MB/s');
    setText('net-in',   inMb.toFixed(2)  + ' MB/s');
    setText('net-pkts', pkts.toLocaleString() + '/s');
    setText('net-errs', errs);
    setStyle('net-errs', 'color', errs > 0 ? '#f87171' : '#4ade80');
  }

  /* ── containers ──────────────────────────────────────────────── */
  function updateContainers() {
    const count = rr(6, 13);
    const names = SERVICES.slice().sort(() => Math.random() - .5).slice(0, count);

    setText('cont-val', count);

    const grid = document.getElementById('cont-grid');
    if (grid) {
      grid.innerHTML = names.map(name => {
        const healthy = Math.random() > 0.12;
        const color   = healthy ? '#4ade80' : '#f87171';
        return `<span style="
          display:inline-flex;align-items:center;gap:4px;
          font-size:10px;padding:3px 7px;border-radius:6px;
          background:rgba(255,255,255,.04);border:0.5px solid rgba(255,255,255,.1);
          color:#94a3b8">
          <span style="width:5px;height:5px;border-radius:50%;background:${color}"></span>
          ${name}
        </span>`;
      }).join('');
    }
  }

  /* ── threats ─────────────────────────────────────────────────── */
  function updateThreats() {
    const count = rr(0, 9);
    setText('threat-val', count);
    setStyle('threat-val', 'color', count > 5 ? '#f87171' : count > 2 ? '#fbbf24' : '#4ade80');
  }

  /* ── event log ───────────────────────────────────────────────── */
  function updateLog() {
    const [type, msg] = LOG_MSGS[rr(0, LOG_MSGS.length)];
    const svc = SERVICES[rr(0, SERVICES.length)];
    logHistory.unshift({ time: nowHMS(), type, msg, svc });
    if (logHistory.length > 6) logHistory.pop();

    const wrap = document.getElementById('log-wrap');
    if (!wrap) return;

    const colors = { ok: '#4ade80', warn: '#fbbf24', err: '#f87171' };
    wrap.innerHTML = logHistory.map(l => `
      <div style="display:flex;gap:10px;font-size:11px;font-family:monospace;
                  padding:4px 0;border-bottom:0.5px solid rgba(255,255,255,.06)">
        <span style="color:#475569;flex-shrink:0">${l.time}</span>
        <span style="color:${colors[l.type]};width:32px;flex-shrink:0">${l.type.toUpperCase()}</span>
        <span style="color:#94a3b8;flex-shrink:0">${l.svc}</span>
        <span style="color:#64748b">${l.msg}</span>
      </div>`).join('');
  }

  /* ── main update loop ────────────────────────────────────────── */
  function updateAll() {
    updateCPU();
    updateMemory();
    updateNetwork();
    updateContainers();
    updateThreats();
    updateLog();
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateAll();
    setInterval(updateAll, 3500);
  });

})();