/* =========================================================
   VY組業務簡報（網頁版 5）— 駕駛艙通行密碼面板
   原始碼中沒有密碼，也沒有簡報內容：內容以 AES-256-GCM 加密，
   金鑰由輸入的密碼經 PBKDF2-SHA256（60 萬次）推導；能成功解密
   即代表密碼正確。欄位最多 16 字元，外觀不透露密碼長度。
   ========================================================= */
(function () {
  'use strict';
  const input = document.getElementById('code'), lever = document.getElementById('lever');
  const msg = document.getElementById('pnl-msg'), panel = document.getElementById('panel');
  const HINT = '輸入通行密碼後，拉下右側推桿';
  let busy = false, fails = 0, done = false;

  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function decrypt(pass) {
    const v = window.VY_VAULT, enc = new TextEncoder();
    const km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(v.s), iterations: v.n, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(v.i) }, key, b64(v.d));
    return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  const say = (t, cls) => { msg.textContent = t; msg.className = cls || ''; };
  const primeMusic = () => { if (window.VYMusic && !window.VYMusic.started) window.VYMusic.start('common'); };
  const focus = () => { if (!done) input.focus({ preventScroll: true }); };

  async function pull() {
    if (busy || done) return;
    primeMusic();
    lever.classList.remove('pulled'); void lever.offsetWidth; lever.classList.add('pulled');
    const code = input.value;
    if (!code) { say('請先輸入通行密碼', 'err'); setTimeout(() => !busy && say(HINT), 1400); return; }
    busy = true; input.disabled = true; say('驗證中…', 'wait'); panel.classList.add('busy');
    try {
      const data = await decrypt(code);
      done = true; say('ACCESS GRANTED ‧ 啟動躍遷', 'ok'); panel.classList.add('granted');
      window.VYScene && window.VYScene.cockpitState('ok');
      setTimeout(() => {
        document.body.classList.add('launch');
        window.VYScene.flyOut(() => { document.body.classList.remove('locked', 'launch'); window.VYDeck.init(data); });
      }, 800);
    } catch (e) {
      fails++; panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
      window.VYScene && window.VYScene.cockpitState('err');
      say(fails >= 3 ? '密碼錯誤，請稍候再試' : '密碼錯誤，請重新輸入', 'err');
      const wait = fails >= 3 ? Math.min(8000, 1000 * (fails - 2) * 2) : 700;
      setTimeout(() => { input.value = ''; input.disabled = false; busy = false; panel.classList.remove('busy'); say(HINT); window.VYScene && window.VYScene.cockpitState('idle'); focus(); }, wait);
    }
  }
  input.addEventListener('keydown', e => { primeMusic(); if (e.key === 'Enter') { e.preventDefault(); pull(); } });
  // 推桿：點擊或往下拖曳
  let dragY = null;
  lever.addEventListener('pointerdown', e => { e.stopPropagation(); dragY = e.clientY; lever.setPointerCapture(e.pointerId); });
  lever.addEventListener('pointerup', e => { e.stopPropagation(); if (dragY !== null) { dragY = null; pull(); } });
  lever.addEventListener('click', e => e.stopPropagation());
  addEventListener('pointerdown', e => { if (document.body.classList.contains('locked') && !e.target.closest('.ui')) setTimeout(focus, 0); });
  setTimeout(focus, 300);
  if (!window.crypto || !crypto.subtle || !window.DecompressionStream) say('此瀏覽器不支援，請改用最新版 Chrome / Edge', 'err');
})();
