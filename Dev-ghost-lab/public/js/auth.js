/**
 * auth.js — SOC dashboard authentication gate
 *
 * Public API  (window.GHOST_AUTH):
 *   login(user, pass)   →  boolean
 *   logout()
 *   isAuthed()          →  boolean
 *   getUser()           →  string | null
 *   onAuthChange(fn)    →  unsubscribe function
 *
 * Optional config  (set window.GHOST_CONFIG before this script):
 *   credentials   {Object}   { username, password }   (default: admin / ghost123)
 *   lockout       {Object}   { maxAttempts, durationMs }
 *   redirectHash  {string}   hash to push on success  (default: '#dashboard')
 *   authClass     {string}   class added to <body>     (default: 'authed')
 */

;(function (global) {
  'use strict';

  // ── Config helpers ────────────────────────────────────────────────────────

  const DEFAULTS = {
    credentials : { username: 'admin', password: 'ghost123' },
    lockout     : { maxAttempts: 5, durationMs: 30_000 },
    redirectHash: '#dashboard',
    authClass   : 'authed',
  };

  function cfg(key) {
    return (global.GHOST_CONFIG?.[key] != null)
      ? global.GHOST_CONFIG[key]
      : DEFAULTS[key];
  }

  // ── State ─────────────────────────────────────────────────────────────────

  let _authedUser      = null;
  let _failedAttempts  = 0;
  let _lockedUntil     = 0;
  const _listeners     = new Set();

  // ── Auth logic ────────────────────────────────────────────────────────────

  function isAuthed()  { return _authedUser !== null; }
  function getUser()   { return _authedUser; }

  function isLockedOut() {
    return _failedAttempts >= cfg('lockout').maxAttempts && Date.now() < _lockedUntil;
  }

  function remainingLockMs() {
    return Math.max(0, _lockedUntil - Date.now());
  }

  function login(username, password) {
    if (isLockedOut()) return false;

    const creds = cfg('credentials');
    const ok    = username === creds.username && password === creds.password;

    if (ok) {
      _authedUser     = username;
      _failedAttempts = 0;
      _lockedUntil    = 0;
      notify('login', username);
    } else {
      _failedAttempts += 1;
      if (_failedAttempts >= cfg('lockout').maxAttempts) {
        _lockedUntil = Date.now() + cfg('lockout').durationMs;
      }
      notify('fail', { attempts: _failedAttempts, lockedUntil: _lockedUntil });
    }

    return ok;
  }

  function logout() {
    const prev  = _authedUser;
    _authedUser = null;
    document.body.classList.remove(cfg('authClass'));
    notify('logout', prev);
  }

  // ── Observer pattern ──────────────────────────────────────────────────────

  function onAuthChange(fn) {
    if (typeof fn !== 'function') throw new TypeError('onAuthChange expects a function');
    _listeners.add(fn);
    return () => _listeners.delete(fn); // returns unsubscribe handle
  }

  function notify(event, payload) {
    _listeners.forEach(fn => {
      try { fn(event, payload); } catch (e) { console.error('[GHOST_AUTH] listener error:', e); }
    });
  }

  // ── UI helpers ────────────────────────────────────────────────────────────

  /** Resolve a DOM element by id; warn once if missing. */
  function el(id) {
    const node = document.getElementById(id);
    if (!node) console.warn(`[GHOST_AUTH] element #${id} not found`);
    return node;
  }

  /** Temporarily replace button text, then restore it. */
  function flashBtn(btn, tempText, restoreText, ms = 900) {
    btn.disabled    = true;
    btn.textContent = tempText;
    setTimeout(() => {
      btn.textContent = restoreText;
      btn.disabled    = false;
    }, ms);
  }

  /** Show an inline error message beneath the form. */
  function showError(container, message) {
    let errEl = container.querySelector('.auth-error');
    if (!errEl) {
      errEl           = document.createElement('p');
      errEl.className = 'auth-error';
      errEl.setAttribute('role', 'alert');
      errEl.setAttribute('aria-live', 'polite');
      container.appendChild(errEl);
    }
    errEl.textContent = message;
  }

  function clearError(container) {
    const errEl = container.querySelector('.auth-error');
    if (errEl) errEl.textContent = '';
  }

  // ── Lockout countdown ─────────────────────────────────────────────────────

  function startLockoutCountdown(btn, overlay) {
    const tick = () => {
      const ms = remainingLockMs();
      if (ms <= 0) {
        _failedAttempts = 0;
        btn.disabled    = false;
        btn.textContent = 'Unlock';
        clearError(overlay);
        return;
      }
      btn.disabled    = true;
      btn.textContent = `Locked (${Math.ceil(ms / 1000)}s)`;
      showError(overlay, `Too many attempts. Try again in ${Math.ceil(ms / 1000)} s.`);
      setTimeout(tick, 1_000);
    };
    tick();
  }

  // ── Transition to dashboard ───────────────────────────────────────────────

  function transitionToDashboard(overlay) {
    overlay.setAttribute('aria-hidden', 'true');

    // Fade out overlay via CSS class (add your own transition in CSS)
    overlay.classList.add('auth-success');
    document.body.classList.add(cfg('authClass'));

    setTimeout(() => {
      overlay.style.display = 'none';
      global.location.hash  = cfg('redirectHash');
    }, 300);
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  function init() {
    const overlay  = el('login-overlay');
    const btn      = el('login-btn');
    const userInput = el('login-user');
    const passInput = el('login-pass');

    if (!overlay || !btn || !userInput || !passInput) return;

    // Allow Enter key in password field
    passInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btn.click();
    });

    btn.addEventListener('click', () => {
      if (isLockedOut()) {
        startLockoutCountdown(btn, overlay);
        return;
      }

      const username = userInput.value.trim();
      const password = passInput.value;       // don't trim passwords

      if (!username || !password) {
        showError(overlay, 'Please enter both username and password.');
        return;
      }

      const ok = login(username, password);

      if (ok) {
        clearError(overlay);
        passInput.value = '';                 // clear sensitive field
        transitionToDashboard(overlay);
      } else {
        passInput.value = '';                 // clear on failure too
        passInput.focus();

        if (isLockedOut()) {
          startLockoutCountdown(btn, overlay);
        } else {
          const left = cfg('lockout').maxAttempts - _failedAttempts;
          showError(overlay, `Invalid credentials. ${left} attempt${left !== 1 ? 's' : ''} remaining.`);
          flashBtn(btn, 'Invalid', 'Unlock');
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);

  // ── Export ────────────────────────────────────────────────────────────────

  global.GHOST_AUTH = { login, logout, isAuthed, getUser, onAuthChange };

}(window));