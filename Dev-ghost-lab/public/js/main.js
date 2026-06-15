// ── Loader ────────────────────────────────────
window.addEventListener('load', () => {
  setTimeout(() => {
    document.getElementById('loader').classList.add('hidden');
  }, 2000);
});

// ── Scroll Progress ───────────────────────────
window.addEventListener('scroll', () => {
  const progress = document.getElementById('scroll-progress');
  const scrollTop = document.documentElement.scrollTop;
  const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
  progress.style.width = `${(scrollTop / docHeight) * 100}%`;
});

// ── Navbar hamburger ──────────────────────────
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('nav-links').classList.toggle('open');
});

// ── Reveal on scroll ──────────────────────────
const observer = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.1 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// ── Animated Counters ─────────────────────────
function animateCounter(el) {
  const target = parseInt(el.dataset.target);
  const duration = 1800;
  const start = performance.now();
  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const val = Math.floor(progress * target);
    el.textContent = val + (el.dataset.target == '99' ? '%' : '+');
    if (progress < 1) requestAnimationFrame(update);
    else el.textContent = target + (el.dataset.target == '99' ? '%' : '+');
  }
  requestAnimationFrame(update);
}
const counterObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { animateCounter(e.target); counterObserver.unobserve(e.target); }
  });
}, { threshold: 0.5 });
document.querySelectorAll('.counter-val').forEach(el => counterObserver.observe(el));

// ── Particles ─────────────────────────────────
const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
let particles = [];

function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
window.addEventListener('resize', resize); resize();

for (let i = 0; i < 80; i++) {
  particles.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    r: Math.random() * 1.5 + 0.5
  });
}

function drawParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach((p, i) => {
    p.x += p.vx; p.y += p.vy;
    if (p.x < 0) p.x = canvas.width;
    if (p.x > canvas.width) p.x = 0;
    if (p.y < 0) p.y = canvas.height;
    if (p.y > canvas.height) p.y = 0;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.fill();
    // Connect nearby particles
    particles.slice(i + 1).forEach(q => {
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      if (dist < 120) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.strokeStyle = `rgba(0, 212, 255, ${0.1 * (1 - dist / 120)})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    });
  });
  requestAnimationFrame(drawParticles);
}
drawParticles();

// ── Alert Popup ───────────────────────────────
const alerts = [
  'Suspicious process spawned in sandbox-01',
  'Outbound connection to unknown IP: 185.220.101.x',
  'Registry write attempt detected — HKLM\\Software\\Run',
  'Port scan detected from container PID 2847',
  'Malware attempted DNS exfiltration'
];
let alertIndex = 0;
function showAlert() {
  const popup = document.getElementById('alert-popup');
  document.getElementById('alert-msg').textContent = alerts[alertIndex % alerts.length];
  alertIndex++;
  popup.classList.add('show');
  setTimeout(() => popup.classList.remove('show'), 5000);
}
function closeAlert() { document.getElementById('alert-popup').classList.remove('show'); }
setInterval(showAlert, 12000);
setTimeout(showAlert, 3000);

// ── Contact Form ──────────────────────────────
async function submitForm() {
  const name = document.getElementById('f-name').value.trim();
  const email = document.getElementById('f-email').value.trim();
  const message = document.getElementById('f-msg').value.trim();
  const msgEl = document.getElementById('form-msg');
  if (!name || !email || !message) {
    msgEl.style.color = '#ff4d6d'; msgEl.textContent = 'All fields are required.'; return;
  }
  msgEl.style.color = 'var(--neon-blue)'; msgEl.textContent = 'Sending...';
  try {
    const res = await fetch('/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, message })
    });
    const data = await res.json();
    if (data.success) {
      msgEl.style.color = 'var(--neon-green)';
      msgEl.textContent = '✓ Message sent successfully.';
      document.getElementById('f-name').value = '';
      document.getElementById('f-email').value = '';
      document.getElementById('f-msg').value = '';
    } else { msgEl.style.color = '#ff4d6d'; msgEl.textContent = data.error; }
  } catch { msgEl.style.color = '#ff4d6d'; msgEl.textContent = 'Network error. Please try again.'; }
}

// ── Lightbox ──────────────────────────────────
function openLightbox(caption) {
  document.getElementById('lightbox-caption').textContent = caption;
  document.getElementById('lightbox').classList.add('open');
}
function closeLightbox() { document.getElementById('lightbox').classList.remove('open'); }
document.getElementById('lightbox').addEventListener('click', e => {
  if (e.target === document.getElementById('lightbox')) closeLightbox();
});