/* =========================================================
   VY組業務簡報（網頁版 5｜宇宙星雲）— 背景音樂播放器
   6 首曲目：共同（開場／議程／共同業務／結尾）＋ 5 個段落各一首。
   每個音檔 = 可無縫循環的段落 + 3 秒延續段，播放器在循環點以
   同內容交叉淡化，達到無間隙循環；切換段落時 2.5 秒交叉淡化。
   ========================================================= */
(function () {
  'use strict';
  const LOOPS = window.VY_LOOPS || {};
  const TRACKS = {
    common: { name: '星際午後 · Felt Piano Afternoon' },
    liz:    { name: '粉色搖籃曲 · Kalimba Lullaby' },
    dianne: { name: '金色午後 · Fingerstyle Guitar' },
    bella:  { name: '晚霞 Lo-fi · Rhodes & Brushes' },
    sarah:  { name: '藍色夜曲 · Quiet Piano' },
    peggy:  { name: '陽光小步 · Marimba & Ukulele' },
  };
  const ORDER = ['common', 'liz', 'dianne', 'bella', 'sarah', 'peggy'];
  Object.keys(TRACKS).forEach(k => { TRACKS[k].src = `audio/${k}.mp3`; TRACKS[k].loop = LOOPS[k] || 0; });

  let master = 0.5, muted = false, started = false, current = null;
  const voices = [];   // { el, key, g, target, rate, looped }

  function makeVoice(key, fadeSec, startG) {
    const el = new Audio(TRACKS[key].src); el.preload = 'auto'; el.volume = 0;
    const v = { el, key, g: startG || 0, target: 1, rate: 1 / Math.max(.05, fadeSec), looped: false };
    el.play().catch(() => {});
    voices.push(v); return v;
  }
  function fadeOutAll(sec, except) {
    voices.forEach(v => { if (v !== except) { v.target = 0; v.rate = 1 / sec; } });
  }
  function play(key, fadeSec = 2.5) {
    if (!TRACKS[key]) return;
    if (key === current && voices.some(v => v.key === key && v.target > 0)) return;
    current = key;
    const v = makeVoice(key, fadeSec);
    fadeOutAll(fadeSec, v);
    window.dispatchEvent(new CustomEvent('vy-track', { detail: { key, name: TRACKS[key].name } }));
  }
  let last = performance.now();
  function tick(now) {
    const dt = Math.min(.25, (now - last) / 1000); last = now;
    const out = muted ? 0 : master;
    for (let i = voices.length - 1; i >= 0; i--) {
      const v = voices[i];
      // 循環點：以相同內容的新聲部交叉淡化（無縫）
      const L = TRACKS[v.key].loop;
      if (v.target > 0 && !v.looped && L && v.el.currentTime >= L - 0.03) {
        v.looped = true; v.target = 0; v.rate = 1 / 1.2;
        makeVoice(v.key, 1.2, 0);
      }
      if (v.g < v.target) v.g = Math.min(v.target, v.g + v.rate * dt);
      else if (v.g > v.target) v.g = Math.max(v.target, v.g - v.rate * dt);
      const vol = Math.max(0, Math.min(1, v.g * out));
      if (Math.abs(v.el.volume - vol) > .001) v.el.volume = vol;
      if (v.g <= 0 && v.target === 0) { v.el.pause(); v.el.removeAttribute('src'); v.el.load(); voices.splice(i, 1); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  window.VYMusic = {
    start(key) { started = true; play(key || 'common', 2.0); },
    get started() { return started; },
    play, next() { const i = ORDER.indexOf(current); play(ORDER[(i + 1) % ORDER.length], 1.8); },
    setVolume(x) { master = Math.max(0, Math.min(1, x)); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    get current() { return current; },
    name(k) { return (TRACKS[k || current] || {}).name || ''; },
    // 視覺律動：用目前音量做柔和脈動（不需分析音訊）
    level() { if (!started || muted) return 0; const t = performance.now() / 1000; return master * (.35 + .25 * Math.sin(t * 2.1) + .15 * Math.sin(t * 3.7)); },
  };
})();
