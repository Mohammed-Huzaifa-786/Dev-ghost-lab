/* terminal-adv.js — ghost-lab sandbox terminal, v2 */
(function () {

  /* ── CONFIG ─────────────────────────────────────────── */
  const CFG = {
    host:      'guest@ghost',
    path:      '~/sandbox',
    bootDelay: 300,
    typeSpeed: { fast: 4, normal: 18, slow: 40 },
    execDelay: () => 400 + Math.random() * 700,
  };

  /* ── COMMAND REGISTRY ────────────────────────────────── */
  const COMMANDS = {
    help: {
      desc: 'List available commands',
      run:  () => `
┌─ Available Commands ──────────────────────────────────┐
│  help          show this message                      │
│  ps            list running processes                 │
│  docker ps     list containers                        │
│  kubectl get pods  cluster pod status                 │
│  git status    working tree state                     │
│  scan-sample   run behavioural analysis               │
│  clear         clear terminal output                  │
│  whoami        current user info                      │
│  uptime        system uptime                          │
└───────────────────────────────────────────────────────┘`.trim(),
    },

    whoami: {
      desc: 'Current user',
      run:  () => `guest  uid=1000(guest)  groups=1000(guest),4(adm),27(sudo),docker`,
    },

    uptime: {
      desc: 'System uptime',
      run:  () => {
        const h = Math.floor(Math.random() * 72 + 1);
        const m = Math.floor(Math.random() * 60);
        return ` ${new Date().toTimeString().slice(0,8)}  up ${h}:${String(m).padStart(2,'0')},  1 user,  load average: 0.${Math.floor(Math.random()*9+1)}2, 0.${Math.floor(Math.random()*9+1)}8, 0.${Math.floor(Math.random()*9+1)}1`;
      },
    },

    ps: {
      desc: 'Process list',
      run:  () => `\
  PID  USER     STAT   CMD
    1  root     Ss     /sbin/init
  312  root     S      /usr/sbin/sshd -D
 2847  guest    Ss     /bin/bash
 3001  guest    R+     ps`,
    },

    'docker ps': {
      desc: 'Container list',
      run:  () => `\
CONTAINER ID   IMAGE             STATUS        PORTS                  NAMES
a3f92c1d8b4e   sandbox:latest    Up 4 minutes  0.0.0.0:8080->80/tcp   ghost-sandbox
7d1e0f2a5c8b   redis:7-alpine    Up 4 minutes  6379/tcp               ghost-cache`,
    },

    'kubectl get pods': {
      desc: 'Kubernetes pods',
      run:  () => `\
NAME                         READY   STATUS    RESTARTS   AGE
monitor-agent-7d4c8-xpq2r   1/1     Running   0          18m
sandbox-01-6b9df-wr5kz       1/1     Running   0          18m
log-collector-ds-nvt8h       1/1     Running   1          42m`,
    },

    'git status': {
      desc: 'Git working tree',
      run:  () => `\
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean`,
    },

    'scan-sample': {
      desc: 'Behavioural analysis',
      run:  () => `\
[SIM] Initialising scanner...
[SIM] Attaching to PID 2847 — /bin/bash
[SIM] ── Syscall trace (sample) ──────────────────────
[SIM]   openat(AT_FDCWD, "/etc/passwd", O_RDONLY) = 3
[SIM]   read(3, "root:x:0:0:...", 4096)           = 1823
[SIM]   close(3)                                  = 0
[SIM] ── Network activity ───────────────────────────
[SIM]   No outbound connections detected.
[SIM] ── Result ─────────────────────────────────────
[SIM]   CLEAN — no anomalous behaviour found.`,
    },

    clear: {
      desc: 'Clear terminal',
      run:  (_state) => { _state.clearOutput(); return null; },
    },
  };

  /* ── TERMINAL CLASS ──────────────────────────────────── */
  class Terminal {
    constructor(outputEl) {
      this.el      = outputEl;
      this.history = [];        // command history (oldest→newest)
      this.histIdx = -1;        // navigation pointer (-1 = live input)
      this.busy    = false;     // block input while typing
      this.activeInput = null;  // current <span contenteditable>
    }

    /* ── OUTPUT HELPERS ──────────────────────────────── */

    clearOutput() {
      // keep only boot line
      while (this.el.children.length > 1) this.el.removeChild(this.el.lastChild);
    }

    _scroll() { this.el.scrollTop = this.el.scrollHeight; }

    _line(cls, html = '') {
      const div = document.createElement('div');
      div.className = `term-line ${cls}`.trim();
      if (html) div.innerHTML = html;
      this.el.appendChild(div);
      this._scroll();
      return div;
    }

    /* Type text character-by-character; returns a Promise */
    _type(text, speed = CFG.typeSpeed.normal) {
      return new Promise(resolve => {
        const div = this._line('term-output');
        const lines = text.split('\n');
        let lineIdx = 0, charIdx = 0;

        const tick = setInterval(() => {
          const line = lines[lineIdx];
          if (charIdx < line.length) {
            div.textContent += line[charIdx++];
          } else {
            lineIdx++;
            if (lineIdx >= lines.length) {
              clearInterval(tick);
              this._scroll();
              resolve();
              return;
            }
            this._line('term-output');   // new DOM line for next text line
            // re-point div — we need the freshly appended element
            // re-assign via side-effect on outer div isn't needed;
            // the new _line() call handles its own append.
            // Reset charIdx for new line:
            charIdx = 0;
            // For multi-line we write each line directly to avoid complexity:
            clearInterval(tick);
            this._typeLines(lines.slice(lineIdx), speed).then(resolve);
          }
          this._scroll();
        }, speed);
      });
    }

    /* Faster multi-line renderer — prints each line instantly after its delay */
    _typeLines(lines, speed) {
      return new Promise(resolve => {
        let i = 0;
        const next = () => {
          if (i >= lines.length) { resolve(); return; }
          const div = this._line('term-output');
          const text = lines[i++];
          let c = 0;
          const t = setInterval(() => {
            div.textContent += text[c++] || '';
            if (c > text.length) { clearInterval(t); this._scroll(); next(); }
          }, speed);
        };
        next();
      });
    }

    /* Print a block of text instantly (no typing effect) */
    _print(text) {
      text.split('\n').forEach(line => { this._line('term-output').textContent = line; });
      this._scroll();
    }

    /* ── PROMPT ──────────────────────────────────────── */

    async _runPrompt() {
      if (this.busy) return;

      const promptEl = document.createElement('div');
      promptEl.className = 'term-prompt';
      promptEl.innerHTML =
        `<span class="ph">${CFG.host}</span>` +
        `<span class="pp">:${CFG.path}$&nbsp;</span>`;

      const input = document.createElement('span');
      input.className = 'term-input';
      input.contentEditable = 'true';
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('role', 'textbox');
      input.setAttribute('aria-label', 'terminal input');

      promptEl.appendChild(input);
      this.el.appendChild(promptEl);
      this.activeInput = input;
      this._scroll();

      // Tiny RAF delay so the element is painted before focus
      requestAnimationFrame(() => input.focus());

      input.addEventListener('keydown', e => this._onKey(e, input, promptEl));
      // Keep focus on click anywhere in terminal
      this.el.addEventListener('click', () => this.activeInput?.focus(), { passive: true });
    }

    _onKey(e, input, promptEl) {
      if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = input.textContent.replace(/\u00a0/g, ' ').trim();
        input.contentEditable = 'false';
        this.activeInput = null;
        this._submit(cmd, promptEl);

      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.histIdx < this.history.length - 1) {
          this.histIdx++;
          input.textContent = this.history[this.history.length - 1 - this.histIdx];
          this._caretToEnd(input);
        }

      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.histIdx > 0) {
          this.histIdx--;
          input.textContent = this.history[this.history.length - 1 - this.histIdx];
          this._caretToEnd(input);
        } else {
          this.histIdx = -1;
          input.textContent = '';
        }

      } else if (e.key === 'Tab') {
        e.preventDefault();
        this._autocomplete(input);

      } else if (e.key === 'c' && e.ctrlKey) {
        e.preventDefault();
        input.contentEditable = 'false';
        this._line('term-output').textContent = '^C';
        this.activeInput = null;
        this._runPrompt();
      }
    }

    async _submit(cmd, promptEl) {
      if (!cmd) { this._runPrompt(); return; }

      // Push to history (dedup consecutive)
      if (this.history[this.history.length - 1] !== cmd) this.history.push(cmd);
      this.histIdx = -1;

      this.busy = true;
      await this._execute(cmd);
      this.busy = false;
      this._runPrompt();
    }

    async _execute(cmd) {
      const key    = cmd.toLowerCase();
      const entry  = COMMANDS[key];

      await this._delay(CFG.execDelay());

      if (!entry) {
        await this._type(`bash: ${cmd}: command not found`, CFG.typeSpeed.fast);
        return;
      }

      const result = entry.run(this);   // pass `this` so clear() can call clearOutput()
      if (result === null) return;      // e.g. clear — already handled

      // Multi-line outputs use fast speed; single lines normal
      const lines = result.split('\n');
      if (lines.length > 3) {
        this._print(result);            // instant for large blocks — feels more realistic
      } else {
        for (const line of lines) {
          await this._type(line, CFG.typeSpeed.fast);
        }
      }
    }

    /* ── AUTOCOMPLETE ────────────────────────────────── */
    _autocomplete(input) {
      const partial = input.textContent.trim().toLowerCase();
      if (!partial) return;
      const matches = Object.keys(COMMANDS).filter(k => k.startsWith(partial));
      if (matches.length === 1) {
        input.textContent = matches[0];
        this._caretToEnd(input);
      } else if (matches.length > 1) {
        this._print(matches.join('    '));
      }
    }

    /* ── UTILITIES ───────────────────────────────────── */
    _caretToEnd(el) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }

    _delay(ms) { return new Promise(r => setTimeout(r, ms)); }

    /* ── BOOT ────────────────────────────────────────── */
    async boot() {
      await this._delay(CFG.bootDelay);
      await this._type('ghost-lab sandbox terminal v2.0 — simulated environment', CFG.typeSpeed.normal);
      await this._type('Type  help  for available commands.  Tab to autocomplete.  Ctrl+C to cancel.', CFG.typeSpeed.fast);
      this._line('term-separator');
      await this._delay(200);
      this._runPrompt();
    }
  }

  /* ── INIT ────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    const el = document.getElementById('terminal-output');
    if (!el) return;
    new Terminal(el).boot();
  });

})();