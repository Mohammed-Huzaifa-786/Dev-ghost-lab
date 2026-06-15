/**
 * charts.js — Chart.js visualisations for the SOC dashboard
 *
 * Public API  (window.GHOST_CHARTS):
 *   init()                          manually re-run setup
 *   getChart(id)   → Chart | null   retrieve a live Chart.js instance
 *   destroyAll()                    tear down every managed chart
 *   updateData(id, newDataPoint)    push a value and shift the window
 *
 * Optional config  (set window.GHOST_CONFIG before this script):
 *   charts  {Object}  per-chart overrides — see CHART_DEFS below
 */

;(function (global) {
  'use strict';

  // ── Registry ──────────────────────────────────────────────────────────────

  /** id → { chart: Chart, interval: number } */
  const _registry = new Map();

  // ── Config helper ─────────────────────────────────────────────────────────

  function chartCfg(id) {
    return global.GHOST_CONFIG?.charts?.[id] ?? {};
  }

  // ── Chart definitions ─────────────────────────────────────────────────────

  /**
   * Each definition:
   *   id          string    DOM element id to mount inside
   *   height      number    canvas height in px
   *   type        string    Chart.js chart type
   *   points      number    rolling window size
   *   tickMs      number    live-update interval in ms
   *   generate    () → number   random data generator
   *   color       string    primary stroke / fill colour (hex)
   *   label       string    dataset label
   *   buildData   (def) → ChartData
   *   buildOpts   (def) → ChartOptions
   *   appendTo    string?   selector — mount AFTER this element instead of inside #id
   */
  const CHART_DEFS = [
    {
      id       : 'net-chart',
      height   : 120,
      type     : 'line',
      points   : 30,
      tickMs   : 2_000,
      color    : '#00ff9a',
      label    : 'kb/s',
      generate : () => Math.random() * 120,

      buildData(def) {
        return {
          labels  : Array.from({ length: def.points }, (_, i) => i),
          datasets: [{
            label          : def.label,
            data           : Array.from({ length: def.points }, def.generate),
            borderColor    : def.color,
            backgroundColor: hexAlpha(def.color, 0.07),
            borderWidth    : 1.5,
            tension        : 0.35,
            pointRadius    : 0,
            fill           : true,
          }],
        };
      },

      buildOpts() {
        return {
          animation : false,
          plugins   : { legend: { display: false }, tooltip: { enabled: false } },
          scales    : {
            x: { display: false },
            y: { display: false, min: 0 },
          },
        };
      },
    },

    {
      id       : 'chart-timeline',
      height   : 80,
      type     : 'bar',
      points   : 20,
      tickMs   : 3_500,
      color    : '#ff4d6d',
      label    : 'Threats',
      generate : () => Math.random() * 8,
      appendTo : '#log-stream',        // injected after #log-stream's parent

      buildData(def) {
        return {
          labels  : Array.from({ length: def.points }, () => ''),
          datasets: [{
            label          : def.label,
            data           : Array.from({ length: def.points }, def.generate),
            backgroundColor: hexAlpha(def.color, 0.6),
            borderColor    : def.color,
            borderWidth    : 1,
            borderRadius   : 2,
          }],
        };
      },

      buildOpts() {
        return {
          animation : false,
          plugins   : { legend: { display: false }, tooltip: { enabled: false } },
          scales    : {
            x: { display: false },
            y: { display: false, min: 0 },
          },
        };
      },
    },
  ];

  // ── Helpers ───────────────────────────────────────────────────────────────

  /** Convert #rrggbb + alpha to rgba(…) */
  function hexAlpha(hex, alpha) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /** Create (or reuse) a sized canvas inside a wrapper element. */
  function createCanvas(parent, id, height) {
    // Reuse existing canvas if present (e.g. hot-reload)
    let canv = document.getElementById(id);
    if (!canv) {
      canv    = document.createElement('canvas');
      canv.id = id;
    }
    canv.style.width  = '100%';
    canv.style.height = `${height}px`;
    parent.innerHTML  = '';
    parent.appendChild(canv);
    return canv;
  }

  /** Find the mount target for a chart definition. */
  function resolveMount(def) {
    if (def.appendTo) {
      const anchor = document.querySelector(def.appendTo);
      if (!anchor) {
        console.warn(`[GHOST_CHARTS] appendTo target "${def.appendTo}" not found — skipping ${def.id}`);
        return null;
      }
      // Inject a wrapper div after the anchor's parent, or after the anchor itself
      const wrapper = document.createElement('div');
      wrapper.id             = `${def.id}-wrap`;
      wrapper.style.marginTop = '0.6rem';
      const target = anchor.parentNode ?? anchor;
      target.appendChild(wrapper);
      return wrapper;
    }

    const el = document.getElementById(def.id);
    if (!el) console.warn(`[GHOST_CHARTS] mount element #${def.id} not found — skipping`);
    return el ?? null;
  }

  // ── Chart lifecycle ───────────────────────────────────────────────────────

  function mountChart(def) {
    const overrides = chartCfg(def.id);
    const merged    = { ...def, ...overrides };

    const mount = resolveMount(merged);
    if (!mount) return;

    // Destroy any previous instance for this id
    destroyChart(merged.id);

    const canv    = createCanvas(mount, merged.id, merged.height);
    const ctx     = canv.getContext('2d');
    const data    = merged.buildData(merged);
    const options = merged.buildOpts(merged);

    const chart = new Chart(ctx, { type: merged.type, data, options });

    const interval = setInterval(() => {
      pushDataPoint(chart, data, merged.generate());
    }, merged.tickMs);

    _registry.set(merged.id, { chart, interval });
  }

  function pushDataPoint(chart, data, value) {
    data.datasets.forEach(ds => {
      ds.data.push(value);
      ds.data.shift();
    });
    chart.update('none'); // skip animation for live updates
  }

  function destroyChart(id) {
    const entry = _registry.get(id);
    if (!entry) return;
    clearInterval(entry.interval);
    entry.chart.destroy();
    _registry.delete(id);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  function init() {
    if (typeof Chart === 'undefined') {
      console.warn('[GHOST_CHARTS] Chart.js not loaded — charts skipped');
      return;
    }
    destroyAll();
    CHART_DEFS.forEach(mountChart);
  }

  function getChart(id) {
    return _registry.get(id)?.chart ?? null;
  }

  function destroyAll() {
    _registry.forEach((_, id) => destroyChart(id));
  }

  function updateData(id, value) {
    const entry = _registry.get(id);
    if (!entry) {
      console.warn(`[GHOST_CHARTS] no chart registered with id "${id}"`);
      return;
    }
    pushDataPoint(entry.chart, entry.chart.data, value);
  }

  // ── Boot ──────────────────────────────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', init);

  global.GHOST_CHARTS = { init, getChart, destroyAll, updateData };

}(window));