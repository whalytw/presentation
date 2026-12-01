/* =========================================================
   VY組業務簡報（網頁版 5｜宇宙星雲）— 背景音樂播放器
   7 首曲目：開場（駕駛艙＋標題頁）、共同（議程／CS1／結尾）、5 位課長各一首。
   ・所有曲目一開始就預載，切換時不需等待下載。
   ・切換段落：等新曲「真的開始發聲」後，才以 3.2 秒等功率（equal-power）
     交叉淡化，音量不會在中間掉下去，聽起來無縫銜接。
   ・每首在尾奏淡出前 4 秒，與自己的開頭交叉淡化，循環不中斷。
   ・各曲響度事先量測並校正，切換時不會忽大忽小。
   ・回到先前播過的曲目時，從上次停下的位置接著播。
   ・只用 <audio> 音量控制（不用 Web Audio），本機雙擊 index.html 也能正常播放。
   ========================================================= */
(function () {
  'use strict';
  // out = 開始循環交叉淡化的時間點（秒）；gain = 響度校正
  const TRACKS = {
    open:   { name: '開場曲',          out: 150.0, gain: .89 },
    common: { name: '共同段落 · 1',       out: 220.5, gain: .74 },
    liz:    { name: '第一段 · 2',       out: 177.6, gain: .79 },
    dianne: { name: '第二段 · 4',    out: 138.5, gain: .94 },
    bella:  { name: '第三段 · 3',     out: 176.9, gain: .83 },
    sarah:  { name: '第四段 · 5',     out: 181.8, gain: .92 },
    peggy:  { name: '第五段 · 6',     out: 179.4, gain: 1.0 },
  };
  const ORDER = ['open', 'common', 'liz', 'dianne', 'bella', 'sarah', 'peggy'];
  const XFADE = 3.2, LOOPX = 4.0, LOOP_IN = .15;
  // 每首兩個 <audio>：A/B 輪流，用於循環時自我交叉淡化
  Object.keys(TRACKS).forEach(k => {
    const t = TRACKS[k]; t.src = `audio/${k}.mp3`; t.pos = 0; t.els = [0, 1].map(i => { const el = new Audio(); el.preload = i ? 'metadata' : 'auto'; el.src = t.src; return el; }); t.flip = 0;
  });

  let master = 0.5, muted = false, started = false, current = null;
  const voices = [];   // { el, key, g, target, dur, armed, loopDone }
  const eqp = g => Math.sin(Math.max(0, Math.min(1, g)) * Math.PI / 2);   // 等功率曲線

  function freeEl(t) { const busy = voices.map(v => v.el); return t.els.find(e => !busy.includes(e)) || t.els[(t.flip ^= 1)]; }
  function voiceFor(key, at, dur, onLive) {
    const t = TRACKS[key], el = freeEl(t);
    try { el.currentTime = at; } catch (e) {}
    el.volume = 0;
    const v = { el, key, g: 0, target: 1, dur, armed: false, loopDone: false, onLive };
    const arm = () => { if (v.armed) return; v.armed = true; v.onLive && v.onLive(v); };
    // 確定已開始發聲才啟動淡化（避免新曲還在緩衝時舊曲已淡出造成空白）
    const t0 = el.currentTime; let tries = 0;
    (function check() { if (v.dead) return; if (!el.paused && (el.currentTime > t0 + .02 || el.readyState >= 3)) arm(); else if (++tries > 120) arm(); else setTimeout(check, 25); })();
    el.play().catch(() => arm());
    voices.push(v); return v;
  }
  function play(key, fade = XFADE) {
    if (!TRACKS[key]) return;
    if (key === current) return;
    current = key;
    // 若此曲仍在淡出中，直接反轉成淡入（最平順）
    const back = voices.find(v => v.key === key && !v.loopDone && v.target === 0);
    if (back) { back.target = 1; back.dur = fade; voices.forEach(v => { if (v !== back) { v.target = 0; v.dur = fade; } }); }
    else {
      const t = TRACKS[key]; const at = t.pos > 0 && t.pos < t.out - 6 ? t.pos : LOOP_IN;
      const others = voices.slice();
      others.forEach(v => { v.hold = true; });           // 舊曲先維持音量，等新曲發聲
      voiceFor(key, at, fade, () => others.forEach(v => { v.hold = false; v.target = 0; v.dur = fade; }));
    }
    window.dispatchEvent(new CustomEvent('vy-track', { detail: { key, name: TRACKS[key].name } }));
  }
  let last = performance.now();
  function tick() {
    const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now;
    const out = muted ? 0 : master;
    for (let i = voices.length - 1; i >= 0; i--) {
      const v = voices[i], t = TRACKS[v.key];
      // 循環：尾奏前與自己的開頭交叉淡化
      if (!v.loopDone && v.target > 0 && v.el.currentTime >= t.out) {
        v.loopDone = true;
        voiceFor(v.key, LOOP_IN, LOOPX, () => { v.target = 0; v.dur = LOOPX; });
      }
      if (v.armed && !v.hold) {
        const step = dt / Math.max(.05, v.dur);
        if (v.g < v.target) v.g = Math.min(v.target, v.g + step); else if (v.g > v.target) v.g = Math.max(v.target, v.g - step);
      }
      const vol = Math.max(0, Math.min(1, eqp(v.g) * out * t.gain));
      if (Math.abs(v.el.volume - vol) > .0005) v.el.volume = vol;
      if (v.armed && v.g <= 0 && v.target === 0) {
        if (!v.loopDone) t.pos = v.el.currentTime;
        v.el.pause(); v.dead = true; voices.splice(i, 1);
      }
    }
  }
  setInterval(tick, 20);   // 用計時器（不用 requestAnimationFrame），切到其他分頁時淡化也不會卡住

  window.VYMusic = {
    start(key) { if (started) return play(key || 'open'); started = true; play(key || 'open', 2.0); },
    get started() { return started; },
    play, next() { const i = ORDER.indexOf(current); play(ORDER[(i + 1) % ORDER.length], 2.4); },
    setVolume(x) { master = Math.max(0, Math.min(1, x)); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    get current() { return current; },
    name(k) { return (TRACKS[k || current] || {}).name || ''; },
    level() { if (!started || muted) return 0; const t = performance.now() / 1000; return master * (.35 + .25 * Math.sin(t * 2.1) + .15 * Math.sin(t * 3.7)); },
  };
})();
