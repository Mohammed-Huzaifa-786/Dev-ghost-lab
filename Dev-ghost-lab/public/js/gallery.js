// gallery.js — lightbox functions are in main.js
// This file is reserved for future image loading or
// swipe support on mobile gallery items.
document.querySelectorAll('.gallery-item').forEach(item => {
  item.addEventListener('keydown', e => {
    if (e.key === 'Enter') item.click();
  });
  item.setAttribute('tabindex', '0');
  item.setAttribute('role', 'button');
});