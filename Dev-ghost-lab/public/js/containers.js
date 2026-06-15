/**
 * containers.js — Live container status panel
 *
 * Public API  (window.GHOST_CONTAINERS):
 *   refresh()                        force an immediate refresh
 *   add(def)                         add a container definition at runtime
 *   remove(name)                     remove a container by name
 *   getAll()        → Container[]    snapshot of current container states
 *   onUpdate(fn)    → unsubscribe    called after every refresh with updated list
 *   startPolling(ms?)                begin auto-refresh (default 5 000 ms)
 *   stopPolling()                    halt auto-refresh
 *
 * Optional config  (set window.GHOST_CONFIG.containers before this script):
 *   pollMs        {number}    refresh interval in ms          (default 5 000)
 *   mountSelector {string}    CSS selector for the list host  (default '.container-status-list')
 *   containers    {Array}     initial container definitions
 *
 * Container definition object:
 *   name     {string}   required — unique identifier
 *   image    {string?}  e.g. 'nginx:alpine'
 *   tags     {string[]?} decorative tags shown in the row
 */

;(function (global) {
  'use strict';

  // ── Defaults ──────────────────────────────────────────────────────────────

  const DEFAULTS = {
    pollMs        : 5_000,
    mountSelector : '.container-status-list',
    containers    : [
      { name: 'sandbox-01',      image: 'ghost/sandbox',    tags: ['isolated'] },
      { name: 'elk-stack',       image: 'elastic/elk',      tags: ['logging']  },
      { name: 'monitor-agent',   image: 'ghost/monitor',    tags: ['metrics']  },
      { name: 'deception-svc',   image: 'ghost/honeypot',   tags: ['trap']     },
    ],
  };

  function cfg(key) {
    return global.GHOST_CONFIG?.containers?.[key] ?? DEFAULTS[key];
  }

  // ── State ─────────────────────────────────────────────────────────────────

  /** @type {Map<string, ContainerDef>} */
  const _defs      = new Map();
  /** @type {Map<string, ContainerState>} */
  const _states    = new Map();
  const _listeners = new Set();
  let   _pollTimer = null;

  // ── Data simulation ───────────────────────────────────────────────────────

  const STATUSES   = ['running', 'running', 'running', 'running', 'stopped', 'restarting'];
  const STOP_THRESH = 0.08;   // ~8 % chance of non-running

  /**
   * Produce a simulated snapshot for one container.
   * Replace this function body with a real fetch() for production.
   *
   * @param   {ContainerDef}   def
   * @param   {ContainerState} prev  — previous state (for uptime continuity)
   * @returns {ContainerState}
   */
  function simulate(def, prev) {
    const roll   = Math.random();
    const status = roll > STOP_THRESH ? 'running'
                 : roll > 0.04        ? 'restarting'
                 :                      'stopped';

    // Uptime resets on stop/restart, otherwise keeps climbing
    const prevUptime = prev?.uptimeSec ?? Math.floor(Math.random() * 86_400);
    const uptimeSec  = status === 'running' ? prevUptime + cfg('pollMs') / 1_000
                     : status === 'stopped' ? 0
                     : Math.floor(Math.random() * 300); // restarting = low uptime

    return {
      name      : def.name,
      image     : def.image ?? '—',
      tags      : def.tags  ?? [],
      status,
      uptimeSec : Math.round(uptimeSec),
      cpu       : status === 'running' ? randInt(5, 85)   : 0,
      mem       : status === 'running' ? randInt(10, 90)  : 0,
      netMBs    : status === 'running' ? (Math.random() * 3).toFixed(2) : '0.00',
    };
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function formatUptime(sec) {
    const d = Math.floor(sec / 86_400);
    const h = Math.floor((sec % 86_400) / 3_600);
    const m = Math.floor((sec % 3_600) / 60);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  function statusIcon(status) {
    return status === 'running'    ? '▶'
         : status === 'restarting' ? '↺'
         :                           '■';
  }

  // ── DOM rendering ─────────────────────────────────────────────────────────

  /**
   * Build one container row element.
   * Uses textContent / setAttribute — no innerHTML with dynamic data.
   */
  function buildRow(state) {
    const row = document.createElement('div');
    row.className = 'container-row';
    row.dataset.container = state.name;

    // Name + image
    const nameCol = document.createElement('div');
    nameCol.className = 'container-name-col';

    const nameEl = document.createElement('span');
    nameEl.className   = 'container-name';
    nameEl.textContent = state.name;

    const imageEl = document.createElement('span');
    imageEl.className   = 'container-image';
    imageEl.textContent = state.image;

    nameCol.append(nameEl, imageEl);

    // Tags
    if (state.tags.length) {
      const tagsEl = document.createElement('div');
      tagsEl.className = 'container-tags';
      state.tags.forEach(tag => {
        const t = document.createElement('span');
        t.className   = 'container-tag';
        t.textContent = tag;
        tagsEl.appendChild(t);
      });
      nameCol.appendChild(tagsEl);
    }

    // Status badge
    const badge = document.createElement('span');
    badge.className   = `status-badge status-badge--${state.status}`;
    badge.textContent = `${statusIcon(state.status)} ${state.status.toUpperCase()}`;
    badge.setAttribute('title', `Uptime: ${formatUptime(state.uptimeSec)}`);

    // Metrics
    const metrics = document.createElement('div');
    metrics.className = 'container-metrics';

    const metricItems = [
      { label: 'CPU',    value: state.status === 'running' ? `${state.cpu}%`          : '—' },
      { label: 'MEM',    value: state.status === 'running' ? `${state.mem}%`          : '—' },
      { label: 'NET',    value: state.status === 'running' ? `${state.netMBs} MB/s`   : '—' },
      { label: 'UP',     value: formatUptime(state.uptimeSec) },
    ];

    metricItems.forEach(({ label, value }) => {
      const item = document.createElement('div');
      item.className = 'container-metric';

      const lbl = document.createElement('span');
      lbl.className   = 'metric-label';
      lbl.textContent = label;

      const val = document.createElement('span');
      val.className   = 'metric-value';
      val.textContent = value;

      item.append(lbl, val);
      metrics.appendChild(item);
    });

    row.append(nameCol, badge, metrics);
    return row;
  }

  /**
   * Diff-patch the list: update existing rows in place, add new, remove stale.
   * Avoids full innerHTML wipe → no scroll-jump, no lost focus.
   */
  function renderList(list, states) {
    const rendered = new Set();

    states.forEach(state => {
      rendered.add(state.name);
      let row = list.querySelector(`[data-container="${CSS.escape(state.name)}"]`);

      if (row) {
        // Patch only what changed (badge + metrics)
        const badge = row.querySelector('.status-badge');
        if (badge) {
          badge.className   = `status-badge status-badge--${state.status}`;
          badge.textContent = `${statusIcon(state.status)} ${state.status.toUpperCase()}`;
          badge.title       = `Uptime: ${formatUptime(state.uptimeSec)}`;
        }
        const vals = row.querySelectorAll('.metric-value');
        const metricValues = [
          state.status === 'running' ? `${state.cpu}%`         : '—',
          state.status === 'running' ? `${state.mem}%`         : '—',
          state.status === 'running' ? `${state.netMBs} MB/s`  : '—',
          formatUptime(state.uptimeSec),
        ];
        vals.forEach((el, i) => { if (metricValues[i] !== undefined) el.textContent = metricValues[i]; });
      } else {
        list.appendChild(buildRow(state));
      }
    });

    // Remove rows for containers that no longer exist
    list.querySelectorAll('[data-container]').forEach(row => {
      if (!rendered.has(row.dataset.container)) row.remove();
    });
  }

  // ── Core refresh ──────────────────────────────────────────────────────────

  function refresh() {
    const list = document.querySelector(cfg('mountSelector'));
    if (!list) {
      console.warn(`[GHOST_CONTAINERS] mount "${cfg('mountSelector')}" not found`);
      return;
    }

    // Simulate (or fetch) fresh state for every registered container
    const updated = [];
    _defs.forEach(def => {
      const prev  = _states.get(def.name);
      const state = simulate(def, prev);
      _states.set(def.name, state);
      updated.push(state);
    });

    renderList(list, updated);
    notify(updated);
  }

  // ── Observer ──────────────────────────────────────────────────────────────

  function notify(states) {
    _listeners.forEach(fn => {
      try { fn([...states]); } catch (e) { console.error('[GHOST_CONTAINERS] listener error:', e); }
    });
  }

  function onUpdate(fn) {
    if (typeof fn !== 'function') throw new TypeError('onUpdate expects a function');
    _listeners.add(fn);
    return () => _listeners.delete(fn);
  }

  // ── Polling ───────────────────────────────────────────────────────────────

  function startPolling(ms) {
    stopPolling();
    refresh();
    _pollTimer = setInterval(refresh, ms ?? cfg('pollMs'));
  }

  function stopPolling() {
    if (_pollTimer !== null) { clearInterval(_pollTimer); _pollTimer = null; }
  }

  // ── Container registry ────────────────────────────────────────────────────

  function add(def) {
    if (!def?.name) { console.warn('[GHOST_CONTAINERS] add() requires a name'); return; }
    _defs.set(def.name, def);
  }

  function remove(name) {
    _defs.delete(name);
    _states.delete(name);
  }

  function getAll() {
    return [..._states.values()];
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  function init() {
    cfg('containers').forEach(add);
    startPolling();
  }

  document.addEventListener('DOMContentLoaded', init);

  // ── Export ────────────────────────────────────────────────────────────────

  global.GHOST_CONTAINERS = { refresh, add, remove, getAll, onUpdate, startPolling, stopPolling };

}(window));