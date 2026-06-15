/* ============================================================
   GHOST LAB — Dashboard Runtime
   Live metrics · Network chart · Log stream
   ============================================================ */

// ─── Config ──────────────────────────────────────────────────

const CONFIG = {
  chartBars:       24,
  logMax:          18,
  metricInterval:  2000,
  logInterval:     3200,
  chartScrollMs:   1800,
};

// ─── Utilities ────────────────────────────────────────────────

const $ = id => document.getElementById(id);

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max, decimals = 1) {
  return (Math.random() * (max - min) + min).toFixed(decimals);
}

function timestamp() {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map(n => String(n).padStart(2, '0'))
    .join(':');
}

// ─── Network Chart ────────────────────────────────────────────

function buildChart() {
  const chart = $('net-chart');
  if (!chart) return;

  chart.innerHTML = '';

  for (let i = 0; i < CONFIG.chartBars; i++) {
    chart.appendChild(makeBar());
  }
}

function makeBar(heightPct = rand(10, 92)) {
  const bar = document.createElement('div');
  // Colour: spike red if traffic is very high
  const colour = heightPct > 78 ? 'red' : heightPct > 55 ? 'blue' : 'green';
  bar.className = `bar ${colour}`;
  bar.style.height = `${heightPct}%`;
  bar.title = `${heightPct}%`;
  return bar;
}

function scrollChart() {
  const chart = $('net-chart');
  if (!chart) return;

  const height = rand(10, 92);
  chart.appendChild(makeBar(height));

  while (chart.children.length > CONFIG.chartBars) {
    chart.removeChild(chart.firstChild);
  }
}

// ─── CPU Bars ─────────────────────────────────────────────────

const CPU_IDS = ['cpu-0', 'cpu-1', 'cpu-2', 'cpu-3'];

function updateCpu() {
  let sum = 0;

  CPU_IDS.forEach(id => {
    const el = $(id);
    if (!el) return;
    const pct = rand(15, 97);
    sum += pct;
    el.style.width = `${pct}%`;
    // Colour-code the bar via class so CSS handles theming
    el.className = el.className.replace(/\b(low|med|high)\b/, '');
    el.classList.add(pct > 80 ? 'high' : pct > 50 ? 'med' : 'low');
  });

  const avg = Math.round(sum / CPU_IDS.length);
  const cpuVal = $('cpu-val');
  if (cpuVal) cpuVal.textContent = `${avg}%`;
}

// ─── Network Value ────────────────────────────────────────────

function updateNetwork() {
  const mbps = randFloat(0.4, 5.8);
  const netVal = $('net-val');
  if (netVal) netVal.textContent = `${mbps} MB/s`;
}

// ─── Threat Counter ───────────────────────────────────────────

let prevThreats = 0;

function updateThreats() {
  const count = rand(0, 9);
  const el = $('threat-val');
  if (!el) return;

  el.textContent = count;

  // Flash the element when threat count rises
  if (count > prevThreats) {
    el.classList.remove('spike');
    // Force reflow so the animation restarts
    void el.offsetWidth;
    el.classList.add('spike');
  }
  prevThreats = count;
}

// ─── Log Stream ───────────────────────────────────────────────

const LOG_ENTRIES = [
  { type: 'info',  text: 'sandbox-01 — process tree updated | 42 nodes'         },
  { type: 'ok',   text: 'Container health check passed — all 8 running'          },
  { type: 'warn', text: 'Unusual outbound DNS query detected from PID 2901'       },
  { type: 'alert',text: 'C2 callback attempt blocked — 185.220.x.x:4444'         },
  { type: 'info', text: 'Wireshark capture: 3.1 MB collected'                    },
  { type: 'ok',   text: 'YARA scan complete — 2 rules triggered'                 },
  { type: 'alert',text: 'Privilege escalation attempt — syscall: setuid(0)'      },
  { type: 'info', text: 'Logs forwarded to Elasticsearch — 847 new events'       },
  { type: 'warn', text: 'High memory usage in sandbox-02: 89%'                   },
  { type: 'ok',   text: 'Jenkins pipeline #48 completed successfully'            },
  { type: 'info', text: 'Pcap exported — 12.4 MB / session-2891'                 },
  { type: 'warn', text: 'TLS cert mismatch on egress — CN does not match host'   },
  { type: 'alert',text: 'Ransomware signature matched: STOP/Djvu — quarantined'  },
  { type: 'ok',   text: 'Memory dump analysed — 0 rootkit artefacts found'       },
  { type: 'info', text: 'Sandbox-03 restarted — uptime reset to 0s'              },
];

const LOG_PREFIX = {
  info:  '[INFO ]',
  ok:    '[OK   ]',
  warn:  '[WARN ]',
  alert: '[ALERT]',
};

let logIdx = 0;

function addLogLine() {
  const stream = $('log-stream');
  if (!stream) return;

  const entry = LOG_ENTRIES[logIdx % LOG_ENTRIES.length];
  logIdx++;

  const line = document.createElement('div');
  line.className = `log-line ${entry.type} entering`;
  line.textContent = `${LOG_PREFIX[entry.type]} ${timestamp()} — ${entry.text}`;

  stream.appendChild(line);

  // Trim overflow before scrolling
  while (stream.children.length > CONFIG.logMax) {
    stream.removeChild(stream.firstChild);
  }

  // Allow the browser to paint the new line before scrolling
  requestAnimationFrame(() => {
    line.classList.remove('entering');
    stream.scrollTop = stream.scrollHeight;
  });
}

// ─── Master Update ────────────────────────────────────────────

function tick() {
  updateCpu();
  updateNetwork();
  updateThreats();
  scrollChart();
}

// ─── Init ─────────────────────────────────────────────────────

function init() {
  buildChart();
  tick();       // Populate immediately; don't wait for the first interval
  addLogLine();

  setInterval(tick,       CONFIG.metricInterval);
  setInterval(addLogLine, CONFIG.logInterval);
}

// Run after DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}