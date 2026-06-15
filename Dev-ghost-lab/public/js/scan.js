/* scan.js - file upload and malware scan simulation */
(function () {

  /* ── constants ───────────────────────────────────────────────── */
  const STEPS = [
    'Unpacking sample',
    'Static analysis',
    'Behavioural sandboxing',
    'Network traffic monitoring',
    'Finalising report',
  ];

  const FINDINGS_POOL = [
    'Trojan.GenericKD detected',
    'Suspicious DNS beacon (185.86.149.11)',
    'Privilege escalation attempt via token duplication',
    'Suspicious API calls: CreateRemoteThread, OpenProcess',
    'Outbound C2 traffic on port 443',
    'Registry persistence key written',
    'Process hollowing behaviour observed',
    'Encrypted payload extracted from .rsrc section',
  ];

  const MITRE = ['T1059', 'T1047', 'T1086', 'T1055', 'T1547', 'T1027'];

  const THREAT_LEVELS = [
    { label: 'LOW',      threshold: 0.35, color: '#4ade80' },
    { label: 'MEDIUM',   threshold: 0.70, color: '#fbbf24' },
    { label: 'HIGH',     threshold: 0.92, color: '#f97316' },
    { label: 'CRITICAL', threshold: 1.00, color: '#f87171' },
  ];

  const STEP_INTERVAL_MS = 900;

  /* ── state ───────────────────────────────────────────────────── */
  let currentFileName = 'sample.bin';
  let lastThreatLevel = THREAT_LEVELS[0];

  /* ── helpers ─────────────────────────────────────────────────── */
  function rr(a, b) { return Math.floor(a + Math.random() * (b - a)); }

  function fakeHash(seed) {
    const chars = '0123456789abcdef';
    return Array.from({ length: 64 }, (_, i) =>
      chars[Math.floor(Math.abs(Math.sin(i + 1 + seed.length)) * 16)]
    ).join('');
  }

  function randomFindings(n = 2) {
    const pool = [...FINDINGS_POOL].sort(() => Math.random() - .5);
    return pool.slice(0, n);
  }

  function nowTime() {
    return new Date().toLocaleTimeString();
  }

  function pickThreatLevel() {
    const r = Math.random();
    return THREAT_LEVELS.find(t => r <= t.threshold) ?? THREAT_LEVELS[0];
  }

  function el(tag, styles = {}, attrs = {}) {
    const node = document.createElement(tag);
    Object.assign(node.style, styles);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  }

  /* ── threat indicator ────────────────────────────────────────── */
  function setThreat(level) {
    lastThreatLevel = level;
    const fill = document.getElementById('threat-fill');
    if (!fill) return;
    fill.textContent        = level.label;
    fill.style.background   = level.color;
    fill.style.color        = '#0f1117';
    fill.style.fontWeight   = '600';
    fill.style.padding      = '2px 10px';
    fill.style.borderRadius = '6px';
    fill.style.fontSize     = '11px';
  }

  /* ── scan log entry ──────────────────────────────────────────── */
  function appendLog(logEl, text, color = '#94a3b8') {
    const line = el('div', {
      fontFamily: 'monospace',
      fontSize:   '12px',
      color,
      padding:    '2px 0',
      borderBottom: '0.5px solid rgba(255,255,255,0.05)',
    });
    line.textContent = `[${nowTime()}]  ${text}`;
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
  }

  /* ── summary block ───────────────────────────────────────────── */
  function buildSummary(fileName, hash, findings) {
    const wrap = el('div', { marginTop: '12px' });
    wrap.innerHTML = `
      <div style="font-size:12px;font-weight:500;color:#f1f5f9;margin-bottom:6px">Summary</div>
      <div style="font-size:12px;color:#f87171;line-height:1.7">${findings.join('<br>')}</div>
      <div style="margin-top:8px;font-family:monospace;font-size:10px;color:#475569;word-break:break-all">
        SHA256: ${hash}
      </div>`;
    return wrap;
  }

  /* ── analysis modal ──────────────────────────────────────────── */
  function showAnalysisReport(fileName, hash, findings) {
    const overlay = el('div', {
      position:   'fixed',
      inset:      '0',
      background: 'rgba(0,0,0,0.6)',
      zIndex:     '99998',
      display:    'flex',
      alignItems: 'center',
      justifyContent: 'center',
    });

    const modal = el('div', {
      background:   '#13151f',
      border:       '0.5px solid rgba(255,255,255,0.1)',
      borderRadius: '12px',
      padding:      '1.25rem',
      width:        '560px',
      maxWidth:     '92vw',
      maxHeight:    '80vh',
      overflowY:    'auto',
      zIndex:       '99999',
    });

    const mitre = MITRE.sort(() => Math.random() - .5).slice(0, 4).join(', ');

    modal.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
        <span style="font-size:14px;font-weight:500;color:#f1f5f9">Malware Analysis Report</span>
        <button id="rclose" style="font-size:12px;padding:4px 12px;border-radius:6px;
          border:0.5px solid rgba(255,255,255,0.15);background:transparent;color:#94a3b8;cursor:pointer">
          Close
        </button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12px;color:#94a3b8">
        <div>
          <div style="color:#64748b;margin-bottom:3px">File</div>
          <div style="color:#f1f5f9">${fileName}</div>
        </div>
        <div>
          <div style="color:#64748b;margin-bottom:3px">Threat severity</div>
          <div style="color:${lastThreatLevel.color};font-weight:600">${lastThreatLevel.label}</div>
        </div>
        <div style="grid-column:1/-1">
          <div style="color:#64748b;margin-bottom:3px">SHA256</div>
          <div style="font-family:monospace;font-size:10px;word-break:break-all;color:#475569">${hash}</div>
        </div>
        <div style="grid-column:1/-1">
          <div style="color:#64748b;margin-bottom:3px">Findings</div>
          <div style="color:#f87171;line-height:1.8">${findings.join('<br>')}</div>
        </div>
        <div style="grid-column:1/-1">
          <div style="color:#64748b;margin-bottom:3px">Behaviour analysis</div>
          <div style="color:#94a3b8;line-height:1.7">Sample exhibited API injection, outbound DNS beacons and
          privilege escalation. Payload decrypted at runtime from .rsrc section.</div>
        </div>
        <div>
          <div style="color:#64748b;margin-bottom:3px">MITRE ATT&CK</div>
          <div style="color:#f1f5f9">${mitre}</div>
        </div>
        <div>
          <div style="color:#64748b;margin-bottom:3px">Recommendations</div>
          <div style="color:#f1f5f9;line-height:1.7">Isolate host · Block C2 IPs · Collect memory dump · Deploy YARA rules</div>
        </div>
      </div>`;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    modal.querySelector('#rclose').addEventListener('click', () => overlay.remove());
  }

  /* ── scan runner ─────────────────────────────────────────────── */
  function runScan(fileName) {
    const panel = document.querySelector('.upload-panel');
    if (!panel) return;

    // remove any previous report
    panel.querySelector('.scan-report')?.remove();

    const report = el('div', { marginTop: '12px' });
    report.className = 'scan-report';

    const title = el('div', { fontSize: '13px', fontWeight: '500', color: '#38bdf8', marginBottom: '8px' });
    title.textContent = `Scanning ${fileName}`;

    const logEl = el('div', {
      maxHeight:  '160px',
      overflowY:  'auto',
      padding:    '8px',
      background: 'rgba(0,0,0,0.3)',
      borderRadius: '6px',
      border:     '0.5px solid rgba(255,255,255,0.06)',
    });

    report.appendChild(title);
    report.appendChild(logEl);
    panel.appendChild(report);

    let stepIdx = 0;
    const timer = setInterval(() => {
      if (stepIdx < STEPS.length) {
        const level = pickThreatLevel();
        setThreat(level);
        appendLog(logEl, STEPS[stepIdx] + '…');
        stepIdx++;
        return;
      }

      clearInterval(timer);

      const hash     = fakeHash(fileName + Date.now());
      const findings = randomFindings(rr(2, 4));

      appendLog(logEl, 'Scan complete.', '#4ade80');
      report.appendChild(buildSummary(fileName, hash, findings));

      const viewBtn = el('button', {
        marginTop:    '10px',
        fontSize:     '12px',
        padding:      '5px 14px',
        borderRadius: '6px',
        border:       '0.5px solid rgba(255,255,255,0.15)',
        background:   'transparent',
        color:        '#94a3b8',
        cursor:       'pointer',
      });
      viewBtn.textContent = 'View analysis report';
      viewBtn.addEventListener('click', () => showAnalysisReport(fileName, hash, findings));
      report.appendChild(viewBtn);

    }, STEP_INTERVAL_MS);
  }

  /* ── drop zone ───────────────────────────────────────────────── */
  function initDropZone() {
    const drop    = document.getElementById('upload-drop');
    const scanBtn = document.getElementById('scan-btn');
    if (!drop || !scanBtn) return;

    function setFileName(name) {
      currentFileName = name;
      drop.textContent = name;
    }

    drop.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.onchange = e => { if (e.target.files[0]) setFileName(e.target.files[0].name); };
      inp.click();
    });

    drop.addEventListener('dragover',  e => { e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', ()  => drop.classList.remove('dragover'));
    drop.addEventListener('drop', e => {
      e.preventDefault();
      drop.classList.remove('dragover');
      if (e.dataTransfer.files[0]) setFileName(e.dataTransfer.files[0].name);
    });

    scanBtn.addEventListener('click', () => {
      scanBtn.textContent = 'Scanning…';
      scanBtn.disabled    = true;
      runScan(currentFileName);
      setTimeout(() => {
        scanBtn.textContent = 'Scan file';
        scanBtn.disabled    = false;
      }, STEPS.length * STEP_INTERVAL_MS + 500);
    });
  }

  /* ── boot ────────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', initDropZone);

})();