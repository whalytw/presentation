/* =========================================================
   VY組業務簡報（網頁版 5）— 解密後載入投影片、換頁、HUD、
   備忘稿、顯示模式按鈕、背景音樂控制
   ========================================================= */
(function () {
  'use strict';
  const THEME = {
    liz: { c: '#ff5fd2', c2: '#ffc1ef' }, dianne: { c: '#ffae42', c2: '#ffe0a8' }, bella: { c: '#ff4d5e', c2: '#ffb3b8' },
    sarah: { c: '#42b8ff', c2: '#b5e6ff' }, peggy: { c: '#c6f04a', c2: '#f0ffb5' }, common: { c: '#b48cff', c2: '#e0d0ff' },
  };
  const stages = Array.from(document.querySelectorAll('.fitstage'));
  function fit() { const s = Math.min(innerWidth / 1920, innerHeight / 1080); stages.forEach(st => st.style.transform = `translate(-50%, -50%) scale(${s})`); }
  addEventListener('resize', fit); fit();

  // ---- 顯示模式（全螢幕）按鈕：上鎖畫面也可使用 ----
  const fsBtn = document.getElementById('fsBtn');
  function toggleFS() { if (!document.fullscreenElement) (document.documentElement.requestFullscreen || function () {}).call(document.documentElement); else document.exitFullscreen && document.exitFullscreen(); }
  fsBtn.addEventListener('click', e => { e.stopPropagation(); toggleFS(); });
  document.addEventListener('fullscreenchange', () => document.body.classList.toggle('is-fs', !!document.fullscreenElement));

  // ---- 音樂控制 ----
  const mus = document.getElementById('mus'), trk = document.getElementById('trk'), vol = document.getElementById('vol');
  const M = () => window.VYMusic;
  document.getElementById('musBtn').addEventListener('click', e => { e.stopPropagation(); if (M() && !M().started) M().start('common'); mus.classList.toggle('open'); });
  document.getElementById('nextBtn').addEventListener('click', e => { e.stopPropagation(); M() && M().next(); });
  document.getElementById('muteBtn').addEventListener('click', e => { e.stopPropagation(); toggleMute(); });
  function toggleMute() { if (!M()) return; if (!M().started) M().start('common'); document.body.classList.toggle('muted', M().toggleMute()); }
  vol.addEventListener('input', () => { M() && M().setVolume(vol.value / 100); vol.style.setProperty('--v', vol.value + '%'); });
  vol.style.setProperty('--v', vol.value + '%'); M() && M().setVolume(vol.value / 100);
  addEventListener('vy-track', e => { trk.textContent = e.detail.name; });
  document.addEventListener('click', e => { if (!e.target.closest('#mus')) mus.classList.remove('open'); });
  addEventListener('keydown', e => { if (e.target && e.target.tagName === 'INPUT') return; if (e.key === 'f' || e.key === 'F') toggleFS(); if ((e.key === 'm' || e.key === 'M') && !document.body.classList.contains('locked')) toggleMute(); });

  // ---- 解密後初始化 ----
  function init(data) {
    const stage = document.getElementById('stage');
    Object.keys(THEME).forEach(k => THEME[k].name = data.names[k]);
    stage.insertAdjacentHTML('beforeend', data.slides.replace(/vyimg:([a-z_]+)/g, (_, f) => data.img[f]));
    const slides = Array.from(stage.querySelectorAll('.slide'));
    const presenter = document.getElementById('presenter'), counter = document.getElementById('counter'), barFill = document.querySelector('#bar i');
    const notes = document.getElementById('notes'), notesBody = document.getElementById('notes-body');
    let idx = -1, section = null;
    slides.forEach(s => { const t = THEME[s.dataset.who] || (s.classList.contains('csi') ? THEME.common : null); s.style.setProperty('--c', t ? t.c : '#b48cff'); s.style.setProperty('--c2', t ? t.c2 : '#e0d0ff'); });
    function countUp(root) {
      root.querySelectorAll('[data-count]').forEach(el => { const to = +el.dataset.count, t0 = performance.now() + 900, dur = 1300; el.textContent = '0';
        (function step(now) { const k = Math.max(0, Math.min(1, (now - t0) / dur)); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); })(performance.now()); });
    }
    function go(n) {
      n = Math.max(0, Math.min(slides.length - 1, n)); if (n === idx) return;
      const back = n < idx, prev = slides[idx], cur = slides[n];
      if (prev) { prev.classList.remove('active'); prev.classList.add('out'); setTimeout(() => prev.classList.remove('out'), 520); }
      cur.classList.toggle('back', back); void cur.offsetWidth; cur.classList.add('active'); idx = n;
      window.VYScene && window.VYScene.setScene(cur.dataset.fx);
      const who = cur.dataset.who, t = THEME[who], cs = getComputedStyle(cur);
      stage.style.setProperty('--c', cs.getPropertyValue('--c')); stage.style.setProperty('--c2', cs.getPropertyValue('--c2'));
      document.documentElement.style.setProperty('--ui', cs.getPropertyValue('--c'));
      if (t && cur.classList.contains('content')) {
        presenter.style.setProperty('--c', t.c);
        presenter.querySelector('.pav').innerHTML = who === 'common' ? data.group : `<img src="${AV[who] || ''}" alt="">`;
        presenter.querySelector('b').textContent = t.name; presenter.classList.add('show');
      } else presenter.classList.remove('show');
      counter.textContent = String(n + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      barFill.style.width = ((n + 1) / slides.length * 100) + '%';
      notesBody.textContent = cur.dataset.notes || '（本頁無備忘稿）';
      countUp(cur); history.replaceState(null, '', '#' + (n + 1));
      const want = cur.dataset.music || 'common';
      if (M() && want !== section) { section = want; if (!M().started) M().start(want); else M().play(want, 2.5); }
    }
    // 頭像（取自已解密的投影片）
    const AV = {};
    const anyTracker = stage.querySelector('.tracker');
    if (anyTracker) ['liz', 'dianne', 'bella', 'sarah', 'peggy'].forEach((k, i) => { AV[k] = anyTracker.querySelectorAll('img')[i].src; });
    const next = () => go(idx + 1), prev = () => go(idx - 1);
    addEventListener('keydown', e => {
      const k = e.key; if (e.target && e.target.tagName === 'INPUT') return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
      else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1);
      else if (k === 'n' || k === 'N') notes.classList.toggle('show');
      else if (/^[1-6]$/.test(k)) { const w = ['liz', 'dianne', 'bella', 'sarah', 'peggy', 'csi'][+k - 1]; const t = slides.findIndex(s => w === 'csi' ? s.classList.contains('csi') : s.dataset.who === w); if (t >= 0) go(t); }
      else if (k === '0') go(0);
    });
    addEventListener('click', e => { if (e.target.closest('.ui') || e.target.closest('#notes')) return; if (e.clientX < innerWidth / 3) prev(); else next(); });
    let tx = null;
    addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    addEventListener('touchend', e => { if (tx === null || e.target.closest('.ui')) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); });
    let hideT; addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(hideT); hideT = setTimeout(() => document.body.classList.add('idle'), 2800); });
    document.body.classList.add('started');
    go(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1));
  }
  window.VYDeck = { init };
})();
