/* ============================================================
   GHOST LAB — Geo Attack Map
   SVG-based, animated, simulated threat traffic
   ============================================================ */

(function () {

  // ─── Data ────────────────────────────────────────────────────

  // [x%, y%] within the map container + display metadata
  const NODES = {
    russia:   { x: 62, y: 28, color: '#ff6b6b', label: 'RU' },
    china:    { x: 78, y: 38, color: '#ffd54d', label: 'CN' },
    iran:     { x: 58, y: 40, color: '#ff9f43', label: 'IR' },
    germany:  { x: 50, y: 30, color: '#9be6ff', label: 'DE' },
    usa:      { x: 18, y: 36, color: '#00ff9a', label: 'US' },
    brazil:   { x: 28, y: 65, color: '#c4ff7a', label: 'BR' },
    nigeria:  { x: 48, y: 55, color: '#ff8ef7', label: 'NG' },
  };

  // Simulated target — center of map
  const TARGET = { x: 52, y: 44 };

  // Pulse timing spread so nodes don't all sync up
  const PULSE_BASE  = 1600;
  const PULSE_JITTER = 1000;

  // Line animation
  const LINE_BASE   = 1800;
  const LINE_JITTER = 1800;

  // ─── Helpers ─────────────────────────────────────────────────

  function jitter(base, spread) {
    return base + Math.random() * spread;
  }

  // Convert % coords to a CSS `left/top` pair (string)
  function pct(v) { return v + '%'; }

  // ─── Build SVG overlay for lines ─────────────────────────────
  // Using an SVG overlay lets us draw true diagonal lines
  // without the trigonometry-based div rotation hack.

  function buildSvgOverlay(map) {
    const existing = map.querySelector('svg.attack-lines');
    if (existing) existing.remove();

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('attack-lines');
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    Object.assign(svg.style, {
      position:      'absolute',
      inset:         '0',
      width:         '100%',
      height:        '100%',
      pointerEvents: 'none',
      overflow:      'visible',
    });

    Object.entries(NODES).forEach(([key, node]) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', node.x + '%');
      line.setAttribute('y1', node.y + '%');
      line.setAttribute('x2', TARGET.x + '%');
      line.setAttribute('y2', TARGET.y + '%');
      line.setAttribute('stroke', node.color);
      line.setAttribute('stroke-width', '0.8');
      line.setAttribute('stroke-linecap', 'round');
      line.style.opacity = '0';

      svg.appendChild(line);

      // Staggered fade in/out loop
      const duration = jitter(LINE_BASE, LINE_JITTER);
      const delay    = Math.random() * duration; // random phase offset

      line.animate(
        [
          { opacity: 0,    offset: 0   },
          { opacity: 0,    offset: 0.1 },
          { opacity: 0.55, offset: 0.4 },
          { opacity: 0.55, offset: 0.6 },
          { opacity: 0,    offset: 0.9 },
          { opacity: 0,    offset: 1   },
        ],
        { duration, delay: -delay, iterations: Infinity, easing: 'ease-in-out' }
      );
    });

    map.appendChild(svg);
  }

  // ─── Build attack points ──────────────────────────────────────

  function buildPoints(map) {
    // Remove old points (not the SVG overlay)
    map.querySelectorAll('.attack-point').forEach(el => el.remove());

    Object.entries(NODES).forEach(([key, node]) => {
      // Outer pulse ring
      const ring = document.createElement('div');
      ring.className = 'attack-point-ring';
      Object.assign(ring.style, {
        position:     'absolute',
        left:         pct(node.x),
        top:          pct(node.y),
        width:        '18px',
        height:       '18px',
        borderRadius: '50%',
        border:       `1px solid ${node.color}`,
        transform:    'translate(-50%, -50%)',
        pointerEvents:'none',
      });
      map.appendChild(ring);

      ring.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1)',   opacity: 0.7 },
          { transform: 'translate(-50%, -50%) scale(2.6)', opacity: 0   },
        ],
        { duration: jitter(PULSE_BASE, PULSE_JITTER), iterations: Infinity, easing: 'ease-out' }
      );

      // Dot
      const dot = document.createElement('div');
      dot.className = 'attack-point';
      dot.title = key.toUpperCase();
      Object.assign(dot.style, {
        position:     'absolute',
        left:         pct(node.x),
        top:          pct(node.y),
        width:        '7px',
        height:       '7px',
        borderRadius: '50%',
        background:   node.color,
        boxShadow:    `0 0 8px ${node.color}`,
        transform:    'translate(-50%, -50%)',
        cursor:       'default',
        zIndex:       '2',
      });

      // Country label
      const label = document.createElement('span');
      Object.assign(label.style, {
        position:   'absolute',
        left:       '10px',
        top:        '-4px',
        fontSize:   '9px',
        fontFamily: 'var(--font-mono)',
        color:      node.color,
        opacity:    '0.8',
        whiteSpace: 'nowrap',
        userSelect: 'none',
        pointerEvents: 'none',
      });
      label.textContent = node.label;
      dot.appendChild(label);

      // Breathe animation on dot
      dot.animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.85)', opacity: 0.8 },
          { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1   },
          { transform: 'translate(-50%, -50%) scale(0.85)', opacity: 0.8 },
        ],
        { duration: jitter(PULSE_BASE, PULSE_JITTER), iterations: Infinity, easing: 'ease-in-out' }
      );

      map.appendChild(dot);
    });
  }

  // ─── Target marker ───────────────────────────────────────────

  function buildTarget(map) {
    map.querySelectorAll('.attack-target').forEach(el => el.remove());

    const target = document.createElement('div');
    target.className = 'attack-target';
    Object.assign(target.style, {
      position:     'absolute',
      left:         pct(TARGET.x),
      top:          pct(TARGET.y),
      width:        '10px',
      height:       '10px',
      borderRadius: '50%',
      background:   '#fff',
      boxShadow:    '0 0 12px rgba(255,255,255,0.6)',
      transform:    'translate(-50%, -50%)',
      zIndex:       '3',
    });

    map.appendChild(target);

    // Crosshair rings on target
    [1.8, 2.8].forEach((scale, i) => {
      const ring = document.createElement('div');
      Object.assign(ring.style, {
        position:     'absolute',
        left:         pct(TARGET.x),
        top:          pct(TARGET.y),
        width:        '10px',
        height:       '10px',
        borderRadius: '50%',
        border:       '1px solid rgba(255,255,255,0.25)',
        transform:    `translate(-50%, -50%) scale(${scale})`,
        zIndex:       '1',
      });
      map.appendChild(ring);
    });
  }

  // ─── Init ─────────────────────────────────────────────────────

  function init() {
    const map = document.getElementById('attack-map');
    if (!map) return;

    // Relative positioning required for absolute children
    if (getComputedStyle(map).position === 'static') {
      map.style.position = 'relative';
    }

    map.innerHTML = '';
    buildSvgOverlay(map);
    buildPoints(map);
    buildTarget(map);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();