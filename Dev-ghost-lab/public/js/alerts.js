/**
 * alerts.js — Floating security alert notifications
 *
 * Public API  (window.GHOST_ALERT):
 *   makeAlert(title, msg, level)       show one alert
 *   dismissAll()                       remove every visible card
 *   startPeriodic(intervalMs?)         begin auto-firing demo alerts
 *   stopPeriodic()                     halt auto-firing
 *
 * Optional config  (set window.GHOST_CONFIG before this script):
 *   ttl       {number}    ms before auto-dismiss        (default 9 000)
 *   fadeMs    {number}    fade-out duration in ms       (default 500)
 *   maxCards  {number}    max simultaneous cards        (default 6)
 *   onAlert   {Function}  callback(title, msg, level)   (optional)
 *   sound     {Object}    { alert: HTMLAudioElement, muted: boolean }
 */

;(function (global) {
  'use strict';

  // ── Constants ─────────────────────────────────────────────────────────────

  const CONTAINER_ID  = 'ghost-alerts';
  const VALID_LEVELS  = new Set(['malware', 'warn', 'info']);
  const DEFAULTS      = { ttl: 9_000, fadeMs: 500, maxCards: 6 };

  const LEVEL_COLORS  = {
    malware : '#ff6b6b',
    warn    : '#ffd54d',
    info    : '#58a6ff',
  };

  const DEMO_MESSAGES = [
    { title: 'Malware Detected',    msg: 'Trojan behaviour observed in sandbox-01',    level: 'malware' },
    { title: 'Unauthorized Access', msg: 'SSH brute-force pattern from 45.77.34.11',   level: 'warn'    },
    { title: 'DNS Anomaly',         msg: 'Suspicious DNS TXT record flood detected',    level: 'warn'    },
    { title: 'Privilege Escalation',msg: 'Possible token-stealing activity on host-07', level: 'malware' },
    { title: 'Port Scan',           msg: 'Sequential probe on ports 22–443 from unknown origin', level: 'info' },
  ];

  // ── Config helper ─────────────────────────────────────────────────────────

  function cfg(key) {
    return (global.GHOST_CONFIG && global.GHOST_CONFIG[key] != null)
      ? global.GHOST_CONFIG[key]
      : DEFAULTS[key];
  }

  // ── Container ─────────────────────────────────────────────────────────────

  function getContainer() {
    let el = document.getElementById(CONTAINER_ID);
    if (!el) {
      el = document.createElement('div');
      el.id        = CONTAINER_ID;
      el.className = 'ghost-alert-container';
      document.body.appendChild(el);
    }
    return el;
  }

  // ── DOM builder ───────────────────────────────────────────────────────────

  function buildCard(title, msg, level) {
    const color = LEVEL_COLORS[level] || LEVEL_COLORS.info;

    // Title row
    const titleEl = document.createElement('div');
    titleEl.className   = 'alert-title';
    titleEl.textContent = title;
    titleEl.style.color = color;

    // Body
    const msgEl = document.createElement('div');
    msgEl.className   = 'alert-msg';
    msgEl.textContent = msg;

    // Timestamp
    const timeEl = document.createElement('div');
    timeEl.className   = 'alert-time';
    timeEl.textContent = new Date().toLocaleTimeString();

    // Progress bar (visual TTL indicator)
    const progress = document.createElement('div');
    progress.className = 'alert-progress';
    progress.style.cssText = `
      animation-duration: ${cfg('ttl')}ms;
      background: ${color};
    `;

    // Dismiss button
    const dismissBtn = document.createElement('button');
    dismissBtn.className   = 'alert-dismiss';
    dismissBtn.textContent = '✕';
    dismissBtn.setAttribute('aria-label', 'Dismiss alert');

    // Card wrapper
    const card = document.createElement('div');
    card.className = `alert-card alert-card--${level}`;
    card.setAttribute('role', 'alert');
    card.style.setProperty('--alert-color', color);
    card.append(titleEl, msgEl, timeEl, progress, dismissBtn);

    return { card, dismissBtn };
  }

  // ── Core: makeAlert ───────────────────────────────────────────────────────

  function makeAlert(title, msg, level = 'info') {
    // Validate / normalise
    if (typeof title !== 'string' || !title.trim()) {
      console.warn('[GHOST_ALERT] makeAlert: title must be a non-empty string');
      return;
    }
    const safeLevel = VALID_LEVELS.has(level) ? level : 'info';

    // Enforce max-cards cap
    const container = getContainer();
    const cards     = container.querySelectorAll('.alert-card');
    if (cards.length >= cfg('maxCards')) {
      dismissCard(cards[0]); // evict the oldest
    }

    // Build & insert
    const { card, dismissBtn } = buildCard(title, msg, safeLevel);
    dismissBtn.addEventListener('click', () => dismissCard(card));
    container.appendChild(card);

    // Optional sound
    const sound = global.GHOST_CONFIG?.sound ?? global.GHOST_SOUND;
    if (sound?.alert && !sound.muted) {
      sound.alert.play().catch(() => {}); // swallow autoplay blocks
    }

    // Optional external callback
    const onAlert = global.GHOST_CONFIG?.onAlert;
    if (typeof onAlert === 'function') {
      try { onAlert(title, msg, safeLevel); } catch (e) { console.error(e); }
    }

    // Auto-dismiss
    const ttl    = cfg('ttl');
    const fadeMs = cfg('fadeMs');
    const timer  = setTimeout(() => dismissCard(card), ttl);

    // Cancel auto-dismiss if user manually dismisses first
    card.addEventListener('dismiss', () => clearTimeout(timer), { once: true });
  }

  // ── Dismiss helpers ───────────────────────────────────────────────────────

  function dismissCard(card) {
    if (!card?.isConnected) return;
    card.dispatchEvent(new Event('dismiss'));                  // cancel timer
    card.style.transition = `opacity ${cfg('fadeMs')}ms ease, transform ${cfg('fadeMs')}ms ease`;
    card.style.opacity    = '0';
    card.style.transform  = 'translateX(30px)';
    setTimeout(() => card.remove(), cfg('fadeMs'));
  }

  function dismissAll() {
    const container = document.getElementById(CONTAINER_ID);
    if (!container) return;
    container.querySelectorAll('.alert-card').forEach(dismissCard);
  }

  // ── Periodic demo ─────────────────────────────────────────────────────────

  let _periodicTimer = null;

  function startPeriodic(intervalMs = 12_000) {
    stopPeriodic();
    _periodicTimer = setInterval(() => {
      const entry = DEMO_MESSAGES[Math.floor(Math.random() * DEMO_MESSAGES.length)];
      makeAlert(entry.title, entry.msg, entry.level);
    }, intervalMs);
  }

  function stopPeriodic() {
    if (_periodicTimer !== null) {
      clearInterval(_periodicTimer);
      _periodicTimer = null;
    }
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', () => startPeriodic());

  // ── Export ────────────────────────────────────────────────────────────────

  global.GHOST_ALERT = { makeAlert, dismissAll, startPeriodic, stopPeriodic };

}(window));