/* sound.js - load alert and typing sounds with mute toggle */
(function () {
  const CONFIG = {
    alertSrc: '/audio/ambient.mp3',
    typeSrc: '/audio/type.mp3',
    alertVolume: 0.6,
    typeVolume: 0.2,
  };

  function createAudio(src, volume, loop = false) {
    const audio = new Audio(src);
    audio.volume = volume;
    audio.loop = loop;
    return audio;
  }

  function createToggleButton() {
    const btn = document.createElement('button');
    btn.className = 'sound-toggle';
    btn.title = 'Mute / Unmute';
    btn.setAttribute('aria-label', 'Mute sounds');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '🔊';
    return btn;
  }

  function setMuted(state, sounds, btn) {
    state.muted = !state.muted;
    sounds.forEach(s => (s.muted = state.muted));
    btn.innerHTML = state.muted ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(state.muted));
    btn.setAttribute('aria-label', state.muted ? 'Unmute sounds' : 'Mute sounds');
  }

  function init() {
    const alertAudio = createAudio(CONFIG.alertSrc, CONFIG.alertVolume);
    const typeAudio  = createAudio(CONFIG.typeSrc,  CONFIG.typeVolume);
    const sounds     = [alertAudio, typeAudio];
    const state      = { muted: false };
    const btn        = createToggleButton();

    btn.addEventListener('click', () => setMuted(state, sounds, btn));
    document.body.appendChild(btn);

    window.GHOST_SOUND = {
      alert: alertAudio,
      type:  typeAudio,
      get muted() { return state.muted; },
      play(key)   { if (!state.muted) window.GHOST_SOUND[key]?.play().catch(() => {}); },
    };
  }

  document.addEventListener('DOMContentLoaded', init);
})();