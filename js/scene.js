/* =========================================================
   VY組業務簡報（網頁版 5｜宇宙星雲）— Three.js 場景
   ・太空船駕駛艙：巨大圓形玻璃窗、窗框、機械控制台
   ・繁星（閃爍星點）＋ 飛越星流（可曲速）
   ・星雲粒子 22,000 顆：6 種造型、切換時粒子散開再聚合
       共同：五色星雲環　Liz：粉紫環狀星雲　Dianne：金橙旋渦星系
       Bella：赤紅蝴蝶星雲　Sarah：藍色面紗星雲　Peggy：黃綠星爆星團
   ・星雲氣體光暈、泛光（Bloom）
   ========================================================= */
(function () {
  'use strict';
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) { document.body.classList.add('nogl'); window.VYScene = { setScene() {}, flyOut(cb) { cb && cb(); }, cockpitDigit() {}, cockpitState() {} }; return; }

  const CAM_Z = 30, DESIGN_W = 38.83;
  const PAL = {
    common: ['#ffffff', '#b48cff', '#ff5fd2', '#42b8ff', '#ffae42', '#c6f04a', '#ff4d5e'],
    liz: ['#fff0fb', '#ff5fd2', '#b45cff', '#ff9be6'], dianne: ['#fff6d8', '#ffae42', '#ff6a2a', '#ffd36b'],
    bella: ['#fff0f0', '#ff4d5e', '#d4145a', '#ff8a7a'], sarah: ['#eefaff', '#42b8ff', '#3a5bff', '#38f0e0'],
    peggy: ['#fbffe0', '#c6f04a', '#2fd38a', '#ffe14a'],
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const C = (h) => new THREE.Color(h);

  // ---------- renderer ----------
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x01010a, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 600); camera.position.set(0, 0, CAM_Z);
  const composer = new THREE.EffectComposer(renderer, new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }));
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(16, 16), .85, .6, .86); composer.addPass(bloom);
  // 後製：曲速放射模糊、色散、換頁衝擊波、暗角、底片顆粒
  const fx = new THREE.ShaderPass({
    uniforms: { tDiffuse: { value: null }, uWarp: { value: 0 }, uShock: { value: 9 }, uShockA: { value: 0 }, uSC: { value: new THREE.Vector2(.5, .5) }, uTime: { value: 0 }, uAspect: { value: 16 / 9 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uWarp, uShock, uShockA, uTime, uAspect; uniform vec2 uSC; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 uv = vUv, c = uv - .5;
        vec2 d = (uv - uSC) * vec2(uAspect, 1.0); float r = length(d);
        float ring = exp(-pow((r - uShock) / .07, 2.0)) * uShockA;              // 衝擊波
        uv -= normalize(d + 1e-5) / vec2(uAspect, 1.0) * ring * .028;
        float ca = .0012 + uWarp * .012 + ring * .01;
        vec3 col;
        if (uWarp > .03) { col = vec3(0.0); for (int i = 0; i < 10; i++){ float f = float(i) / 9.0; vec2 q = uv - c * f * uWarp * .09;
            col += vec3(texture2D(tDiffuse, q + c * ca).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q - c * ca).b); } col /= 10.0; }
        else col = vec3(texture2D(tDiffuse, uv + c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c * ca).b);
        col += vec3(.55, .75, 1.0) * ring * .12;
        col *= 1.0 - .32 * pow(length(c * vec2(1.0, .9)) * 1.35, 2.6);
        col += (hash(vUv * 917.0 + fract(uTime * 7.3)) - .5) * .022;
        gl_FragColor = vec4(col, 1.0);
      }` });
  composer.addPass(fx);
  let shockT0 = -1e9;
  function shock(x, y) { shockT0 = performance.now(); fx.uniforms.uSC.value.set(x === undefined ? .5 : x, y === undefined ? .5 : y); }
  function updateFX(now, dt) {
    const k = (now - shockT0) / 1000; fx.uniforms.uShock.value = k * 1.25; fx.uniforms.uShockA.value = k < 1.3 ? (1 - k / 1.3) * Math.min(1, k * 8) : 0;
    fx.uniforms.uWarp.value = Math.min(1, warp * .9); fx.uniforms.uTime.value = now / 1000;
  }
  const uScale = { value: 89 };

  // ---------- 貼圖 ----------
  function glowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  }
  function cloudTex(seed) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    let s = seed; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 60; i++) {
      const x = 128 + (r() - .5) * 140, y = 128 + (r() - .5) * 140, rr = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(255,255,255,${.08 + r() * .1})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
    const id = g.getImageData(0, 0, 256, 256); // 邊緣淡出
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const d = Math.hypot(x - 128, y - 128) / 128; id.data[(y * 256 + x) * 4 + 3] *= Math.max(0, 1 - d * d); }
    g.putImageData(id, 0, 0); return new THREE.CanvasTexture(c);
  }
  const GLOW = glowTex(), CLOUDS = [1, 2, 3, 4].map(cloudTex);

  // ---------- 繁星（閃爍） ----------
  {
    const N = 7000, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N), r = new Float32Array(N);
    const tints = [C('#ffffff'), C('#cfe0ff'), C('#fff1d6'), C('#ffd6f4'), C('#d6fff4')];
    for (let i = 0; i < N; i++) {
      p.set([rand(-220, 220), rand(-130, 130), rand(-320, -60)], i * 3);
      const t = tints[(Math.random() * tints.length) | 0]; c.set([t.r, t.g, t.b], i * 3);
      s[i] = Math.random() < .02 ? rand(5, 9) : rand(1.2, 3.6); r[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(c, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(s, 1)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aColor; attribute float aSize, aR; uniform float uTime, uScale; varying vec3 vC; varying float vA;
        void main(){ vC = aColor; vA = .35 + .65 * pow(.5 + .5*sin(uTime*(.6 + aR*2.4) + aR*80.0), 3.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale * 6.0 / -mv.z; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); if (r > .5) discard;
          float core = pow(1.0 - r*2.0, 3.0); float cross = max(0.0, 1.0 - abs(q.x)*14.0) * max(0.0, 1.0 - abs(q.y)*2.2) + max(0.0, 1.0 - abs(q.y)*14.0) * max(0.0, 1.0 - abs(q.x)*2.2);
          gl_FragColor = vec4(vC, (core + cross*.35) * vA); }`,
    });
    var twinkle = new THREE.Points(g, m); twinkle.frustumCulled = false; scene.add(twinkle);
  }

  // ---------- 飛越星流（可曲速） ----------
  const NS = 2200, sPos = new Float32Array(NS * 6), sCol = new Float32Array(NS * 6), stars = [];
  for (let i = 0; i < NS; i++) { const a = Math.random() * Math.PI * 2, r = rand(3, 75); stars.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * .62, z: rand(-260, 25), b: rand(.4, 1.3) }); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const streaks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  streaks.frustumCulled = false; scene.add(streaks);
  let cruise = 1, cruiseT = 1, warp = 0, warpT = 0; const sTint = C('#cfe0ff'), sTintT = C('#cfe0ff');
  function updateStreaks(dt) {
    const speed = 6 * cruise + warp * 340, len = .1 + cruise * .5 + warp * 28;
    for (let i = 0; i < NS; i++) {
      const s = stars[i]; s.z += speed * dt;
      if (s.z > camera.position.z + 2) { s.z = camera.position.z - rand(200, 280); const a = Math.random() * Math.PI * 2, r = rand(3, 75); s.x = Math.cos(a) * r; s.y = Math.sin(a) * r * .62; }
      const j = i * 6; sPos[j] = s.x; sPos[j + 1] = s.y; sPos[j + 2] = s.z; sPos[j + 3] = s.x; sPos[j + 4] = s.y; sPos[j + 5] = s.z - len;
      const f = Math.min(1, (s.z - camera.position.z + 280) / 70) * s.b * (.45 + cruise * .35 + warp * 2.0);
      sCol[j] = sTint.r * f; sCol[j + 1] = sTint.g * f; sCol[j + 2] = sTint.b * f; sCol[j + 3] = sCol[j + 4] = sCol[j + 5] = 0;
    }
    sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true;
  }

  // ---------- 星雲背景（體積光線行進預先算成貼圖，之後只做緩慢漂移與交叉淡化） ----------
  const nebTex = {}, nebJobs = [];
  function nebSize() { const pr = Math.min(devicePixelRatio || 1, 1.5); const w = Math.min(1600, Math.round(innerWidth * pr * .8)); return [Math.max(640, w), Math.max(360, Math.round(Math.max(640, w) * 9 / 16))]; }
  function nebGet(k, now) {      // now=true：立即算完
    let j = nebTex[k]; if (!j) { const [w, h] = nebSize(); j = nebTex[k] = window.VYNebula.make(renderer, k, w, h, 6); nebJobs.push(j); }
    if (now) j.finish(); return j;
  }
  const bgU = { tA: { value: null }, tB: { value: null }, uMix: { value: 1 }, uBright: { value: .9 }, uOff: { value: new THREE.Vector2() }, uZoom: { value: 1 }, uWarp: { value: 0 }, uAspect: { value: 16 / 9 } };
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: bgU, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .99999, 1.0); }`,
    fragmentShader: `uniform sampler2D tA, tB; uniform float uMix, uBright, uZoom, uWarp, uAspect; uniform vec2 uOff; varying vec2 vUv;
      vec3 S(vec2 uv){ vec3 b = texture2D(tB, uv).rgb; if (uMix > .999) return b; vec3 a = texture2D(tA, uv).rgb;
        float m = smoothstep(0.0, 1.0, uMix * 1.5 - length((uv - .5) * vec2(uAspect, 1.0)) * .35); return mix(a, b, m); }
      void main(){
        vec2 c = vUv - .5; float sc = .9 / uZoom;
        vec3 col = vec3(0.0);
        if (uWarp > .02) { for (int i = 0; i < 8; i++){ float f = 1.0 - float(i) * .028 * uWarp; col += S(.5 + c * sc * f + uOff); } col /= 8.0; }  // 曲速放射模糊
        else col = S(.5 + c * sc + uOff);
        gl_FragColor = vec4(col * uBright, 1.0);
      }` }));
  bgMesh.frustumCulled = false; bgMesh.renderOrder = -100; scene.add(bgMesh);
  const neb = {
    key: null, bright: .9, mixT: null,
    to(k, place) {
      this.bright = { content: .78, agenda: .85, lock: 1.0, panel: .95 }[place] || 1.0;
      if (k === this.key) return;
      const tex = nebGet(k, true).rt.texture;
      if (this.key) { bgU.tA.value = bgU.tB.value; bgU.uMix.value = 0; this.mixT = performance.now(); } else { bgU.uMix.value = 1; }
      bgU.tB.value = tex; if (!bgU.tA.value) bgU.tA.value = tex; this.key = k;
    },
  };

  // ---------- 星雲造型（區域座標，半徑約 10） ----------
  const N = 16000;
  function shape(key) {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), pal = PAL[key].map(C);
    const put = (i, x, y, z, c, k) => { pos.set([x, y, z], i * 3); col.set([c.r * k, c.g * k, c.b * k], i * 3); };
    const mix = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
    for (let i = 0; i < N; i++) {
      const star = Math.random() < .03; let x, y, z, c, k = star ? 1.3 : rand(.45, .9);
      if (key === 'liz') {          // 環狀星雲
        if (Math.random() < .9) { const a = Math.random() * Math.PI * 2, r = 6 + gauss() * (.8 + .5 * Math.abs(Math.sin(a * 3))); x = Math.cos(a) * r; y = Math.sin(a) * r * .78; z = gauss() * 1.2; c = mix(pal[1], pal[2], (r - 5) / 3); }
        else { const r = 2 + Math.random() * 3.2; const a = Math.random() * 6.283; x = Math.cos(a) * r; y = Math.sin(a) * r * .8; z = gauss(); c = mix(pal[3], pal[1], r / 5); }
        const t = .5, yy = y * Math.cos(t) - z * Math.sin(t); z = y * Math.sin(t) + z * Math.cos(t); y = yy;
      } else if (key === 'dianne') { // 旋渦星系
        if (Math.random() < .06) { x = gauss() * 3; y = gauss() * 1.0; z = gauss() * 3; c = mix(pal[3], pal[1], Math.hypot(x, z) / 4); }
        else { const arm = Math.random() < .5 ? 0 : Math.PI, r = .8 + Math.pow(Math.random(), .75) * 11, a = arm + r * .48 + gauss() * .22;
          x = Math.cos(a) * r + gauss() * .35; z = Math.sin(a) * r + gauss() * .35; y = gauss() * .35; c = mix(mix(pal[3], pal[1], r / 5), pal[2], (r - 5) / 6); }
        const t = 1.05, yy = y * Math.cos(t) - z * Math.sin(t); z = y * Math.sin(t) + z * Math.cos(t); y = yy;
      } else if (key === 'bella') {  // 蝴蝶星雲
        const s = Math.random() < .5 ? -1 : 1;
        if (Math.random() < .96) { const th = Math.acos(rand(-1, 1)), ph = Math.random() * 6.283, sh = 3.2 + gauss() * .55;
          let dx = Math.sin(th) * Math.cos(ph), dy = Math.sin(th) * Math.sin(ph), dz = Math.cos(th);
          x = s * (4.6 + dx * sh * 1.35); y = dy * sh * (.7 + .5 * Math.abs(dx + s)) ; z = dz * sh; const w = Math.abs(x) < 1.2 ? .4 : 1; y *= w; z *= w;
          c = mix(pal[3], mix(pal[1], pal[2], Math.abs(dy)), Math.abs(x) / 6); }
        else { x = gauss() * 2.2; y = gauss() * 1.2; z = gauss() * 1.2; c = pal[3]; k *= .7; }
        const t = -.35, xx = x * Math.cos(t) - y * Math.sin(t); y = x * Math.sin(t) + y * Math.cos(t); x = xx;
      } else if (key === 'sarah') {  // 面紗星雲
        const f = (Math.random() * 6) | 0, u = rand(-1, 1);
        x = u * 13 + gauss() * .3; y = Math.sin(u * 3.1 + f * 1.3) * 2.6 + (f - 2.5) * 1.3 + gauss() * (.25 + .2 * Math.random()); z = Math.cos(u * 2.2 + f) * 3.2 + gauss() * .6;
        c = mix(mix(pal[3], pal[1], (u + 1) / 2), pal[2], Math.abs(gauss()) * .5); if (Math.random() < .12) { c = pal[0]; }
      } else if (key === 'peggy') {  // 星爆星團
        if (Math.random() < .12) { const r = 1.5 + Math.random() * 3.5, th = Math.acos(rand(-1, 1)), ph = Math.random() * 6.283; x = r * Math.sin(th) * Math.cos(ph); y = r * Math.sin(th) * Math.sin(ph); z = r * Math.cos(th); c = mix(pal[3], pal[1], r / 5); }
        else { const ray = (Math.random() * 14) | 0, a = ray / 14 * 6.283 + gauss() * .05, el = (((ray * 7) % 5) - 2) * .25, r = 1.5 + Math.pow(Math.random(), .6) * 10.5;
          x = Math.cos(a) * Math.cos(el) * r + gauss() * .2; y = Math.sin(a) * Math.cos(el) * r + gauss() * .2; z = Math.sin(el) * r; c = mix(pal[3], mix(pal[1], pal[2], (r - 5) / 6), r / 5); }
      } else {                       // 共同：五色星雲環
        const lobe = (Math.random() * 5) | 0, a0 = lobe / 5 * 6.283 + .3;
        if (Math.random() < .97) { const cx = Math.cos(a0) * 6.5, cy = Math.sin(a0) * 4.2, r = 1 + Math.random() * 3.4, th = Math.acos(rand(-1, 1)), ph = Math.random() * 6.283;
          x = cx + r * Math.sin(th) * Math.cos(ph) * 1.2; y = cy + r * Math.sin(th) * Math.sin(ph); z = r * Math.cos(th) - 2; c = mix(pal[2 + lobe], pal[1], r / 6); }
        else { x = gauss() * 3; y = gauss() * 2; z = gauss(); c = pal[1]; }
      }
      if (star) c = mix(c, C('#ffffff'), .35);
      put(i, x, y, z, c, k);
    }
    // 氣體光暈取樣
    const gas = []; for (let j = 0; j < 60; j++) { const i = (Math.random() * N) | 0; gas.push({ p: [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], c: C(0).setRGB(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]), s: rand(5, 11) }); }
    return { pos, col, gas };
  }
  const shapes = {}; const getShape = k => shapes[k] || (shapes[k] = shape(k));

  // ---------- 星雲粒子（散開 → 聚合） ----------
  const aFrom = new Float32Array(N * 3), aTo = new Float32Array(N * 3), cFrom = new Float32Array(N * 3), cTo = new Float32Array(N * 3);
  const aR = new Float32Array(N), aSz = new Float32Array(N), aDir = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { aR[i] = Math.random(); aSz[i] = rand(.9, 2.4); const th = Math.acos(rand(-1, 1)), ph = Math.random() * 6.283, l = rand(.4, 1.3); aDir.set([Math.sin(th) * Math.cos(ph) * l, Math.sin(th) * Math.sin(ph) * l, Math.cos(th) * l], i * 3);
    const p = [gauss() * 40, gauss() * 25, -60 + gauss() * 30]; aFrom.set(p, i * 3); aTo.set(p, i * 3); }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  [['aFrom', aFrom, 3], ['aTo', aTo, 3], ['cFrom', cFrom, 3], ['cTo', cTo, 3], ['aR', aR, 1], ['aSz', aSz, 1], ['aDir', aDir, 3]].forEach(([n, a, k]) => ng.setAttribute(n, new THREE.BufferAttribute(a, k)));
  const nU = { uP: { value: 1 }, uTime: { value: 0 }, uScatter: { value: 0 }, uSpin: { value: .05 }, uRot: { value: 0 }, uCtr: { value: new THREE.Vector3(0, 0, -40) }, uDim: { value: 0 }, uScale };
  const nebula = new THREE.Points(ng, new THREE.ShaderMaterial({
    uniforms: nU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aFrom, aTo, cFrom, cTo, aDir; attribute float aR, aSz;
      uniform float uP, uTime, uScatter, uRot, uDim, uScale; uniform vec3 uCtr; varying vec3 vC; varying float vA;
      void main(){
        float p = clamp((uP - aR*.4) / .6, 0.0, 1.0); p = p*p*(3.0 - 2.0*p);
        float s = sin(p * 3.14159265);
        vec3 pos = mix(aFrom, aTo, p);
        pos += aDir * s * uScatter * (.6 + aR*.8);                                         // 散開再聚合
        pos += vec3(sin(aR*41.0 + uTime*1.7), cos(aR*29.0 + uTime*1.3), sin(aR*17.0 + uTime*1.9)) * s * 2.5;  // 漩流
        vec3 q = pos - uCtr; float an = uRot * (.7 + aR*.6);                               // 繞中心緩慢旋轉
        q.xz = mat2(cos(an), -sin(an), sin(an), cos(an)) * q.xz; pos = q + uCtr;
        pos += vec3(sin(uTime*.4 + aR*60.0), cos(uTime*.33 + aR*90.0), sin(uTime*.27 + aR*30.0)) * .18;   // 微微流動
        vC = mix(cFrom, cTo, p);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
        float tw = .75 + .25 * sin(uTime*2.6 + aR*120.0);
        gl_PointSize = aSz * tw * uScale * (1.0 + s*.8) / -mv.z;
        vA = uDim * (.55 + .45*s);
      }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vC, pow(1.0 - r*2.0, 1.8) * vA * .55); }`,
  }));
  nebula.frustumCulled = false; scene.add(nebula);

  // ---------- 星雲擺放 ----------
  const PLACE = {
    lock: [0, 2, -46, 1.7, .9], cover: [0, 1.5, -20, 1.45, .95], agenda: [2, 0, -34, 1.7, .7],
    panel: [-6, 1, -16, 1.15, 1.0], content: [10, -1, -34, 1.75, .72], csi: [0, 2.5, -20, 1.45, .95], outro: [0, 1.5, -18, 1.45, 1.0],
  };
  let curKey = null, curPlace = null, tween = null, rot = 0;
  function morphTo(key, placeKey) {
    const sh = getShape(key), [cx, cy, cz, sc, dim] = PLACE[placeKey];
    const changeShape = key !== curKey;
    // 以目前畫面位置為新起點
    const t = nU.uTime.value, P = nU.uP.value, sc0 = nU.uScatter.value, C0 = nU.uCtr.value, an0 = nU.uRot.value;
    for (let i = 0; i < N; i++) {
      const j = i * 3, r = aR[i];
      let p = Math.min(1, Math.max(0, (P - r * .4) / .6)); p = p * p * (3 - 2 * p); const s = Math.sin(p * Math.PI);
      let x = aFrom[j] + (aTo[j] - aFrom[j]) * p + aDir[j] * s * sc0 * (.6 + r * .8) + Math.sin(r * 41 + t * 1.7) * s * 2.5;
      let y = aFrom[j + 1] + (aTo[j + 1] - aFrom[j + 1]) * p + aDir[j + 1] * s * sc0 * (.6 + r * .8) + Math.cos(r * 29 + t * 1.3) * s * 2.5;
      let z = aFrom[j + 2] + (aTo[j + 2] - aFrom[j + 2]) * p + aDir[j + 2] * s * sc0 * (.6 + r * .8) + Math.sin(r * 17 + t * 1.9) * s * 2.5;
      const an = an0 * (.7 + r * .6), qx = x - C0.x, qz = z - C0.z;
      aFrom[j] = Math.cos(an) * qx - Math.sin(an) * qz + C0.x; aFrom[j + 1] = y; aFrom[j + 2] = Math.sin(an) * qx + Math.cos(an) * qz + C0.z;
      cFrom[j] += (cTo[j] - cFrom[j]) * p; cFrom[j + 1] += (cTo[j + 1] - cFrom[j + 1]) * p; cFrom[j + 2] += (cTo[j + 2] - cFrom[j + 2]) * p;
      aTo[j] = cx + sh.pos[j] * sc; aTo[j + 1] = cy + sh.pos[j + 1] * sc; aTo[j + 2] = cz + sh.pos[j + 2] * sc;
      cTo[j] = sh.col[j]; cTo[j + 1] = sh.col[j + 1]; cTo[j + 2] = sh.col[j + 2];
    }
    ['aFrom', 'aTo', 'cFrom', 'cTo'].forEach(k => ng.getAttribute(k).needsUpdate = true);
    rot = 0; nU.uRot.value = 0; nU.uCtr.value.set(cx, cy, cz); nU.uP.value = 0;
    tween = { t0: performance.now(), dur: changeShape ? 2900 : 1900, scatter: changeShape ? 16 : 3.5, dim };
    neb.to(key, placeKey);
    if (changeShape && curKey) { warpT = 1.15; }
    curKey = key; curPlace = placeKey;
    sTintT.set(key === 'common' ? '#cfe0ff' : PAL[key][3]);
  }

  // ---------- 駕駛艙 ----------
  const cockpit = new THREE.Group(); scene.add(cockpit);
  const WIN_R = 7.1, WIN_Y = 2.3;
  const cockLights = [];
  {
    // 牆面貼圖（面板接縫、鉚釘）
    const tc = document.createElement('canvas'); tc.width = tc.height = 512; const g = tc.getContext('2d');
    g.fillStyle = '#1b2030'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},${Math.random() < .5 ? 255 : 0},255,${Math.random() * .025})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 4; g.strokeRect(2, 2, 508, 508); g.beginPath(); g.moveTo(0, 256); g.lineTo(512, 256); g.moveTo(256, 0); g.lineTo(256, 256); g.moveTo(170, 256); g.lineTo(170, 512); g.stroke();
    g.strokeStyle = 'rgba(140,170,220,.12)'; g.lineWidth = 1.5; g.strokeRect(6, 6, 500, 500); g.beginPath(); g.moveTo(0, 260); g.lineTo(512, 260); g.stroke();
    g.fillStyle = 'rgba(160,180,220,.35)'; for (const [x, y] of [[20, 20], [492, 20], [20, 236], [492, 236], [20, 276], [492, 276], [20, 492], [492, 492], [236, 20], [276, 20]]) { g.beginPath(); g.arc(x, y, 4, 0, 6.283); g.fill(); }
    const tex = new THREE.CanvasTexture(tc); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / 9, 1 / 9);
    const shp = new THREE.Shape(); shp.moveTo(-70, -45); shp.lineTo(70, -45); shp.lineTo(70, 45); shp.lineTo(-70, 45); shp.lineTo(-70, -45);
    const hole = new THREE.Path(); hole.absarc(0, WIN_Y, WIN_R, 0, Math.PI * 2, true); shp.holes.push(hole);
    const wallMat = new THREE.MeshStandardMaterial({ map: tex, color: 0x8a96b8, metalness: .65, roughness: .5 });
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(shp, 96), wallMat); cockpit.add(wall);
    // 窗洞內壁
    const tun = new THREE.Mesh(new THREE.CylinderGeometry(WIN_R, WIN_R, 3.2, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a3348, metalness: .8, roughness: .35, side: THREE.BackSide }));
    tun.rotation.x = Math.PI / 2; tun.position.set(0, WIN_Y, -1.6); cockpit.add(tun);
    // 窗框、發光環、鉚釘
    const metal = new THREE.MeshStandardMaterial({ color: 0x6a7590, metalness: .85, roughness: .38 });
    const frame = new THREE.Mesh(new THREE.TorusGeometry(WIN_R + .25, .55, 24, 160), metal); frame.position.set(0, WIN_Y, .1); cockpit.add(frame);
    const frame2 = new THREE.Mesh(new THREE.TorusGeometry(WIN_R + 1.25, .22, 16, 160), metal); frame2.position.set(0, WIN_Y, .05); cockpit.add(frame2);
    const neon = new THREE.Mesh(new THREE.TorusGeometry(WIN_R + .85, .05, 8, 200), new THREE.MeshBasicMaterial({ color: C('#5fe1ff').multiplyScalar(1.7) })); neon.position.set(0, WIN_Y, .35); cockpit.add(neon); cockLights.push(neon);
    const neon2 = new THREE.Mesh(new THREE.TorusGeometry(WIN_R - .05, .035, 8, 200), new THREE.MeshBasicMaterial({ color: C('#a98bff').multiplyScalar(2.5) })); neon2.position.set(0, WIN_Y, -.2); cockpit.add(neon2);
    const boltG = new THREE.CylinderGeometry(.13, .13, .25, 12);
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, b = new THREE.Mesh(boltG, metal); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * (WIN_R + .78), WIN_Y + Math.sin(a) * (WIN_R + .78), .35); cockpit.add(b); }
    // 四個方向的固定夾具
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, .9), metal);
      m.position.set(Math.cos(a) * (WIN_R + 1.1), WIN_Y + Math.sin(a) * (WIN_R + 1.1), .4); m.rotation.z = a + Math.PI / 2; cockpit.add(m);
      const led = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.4, .1), new THREE.MeshBasicMaterial({ color: C('#5fe1ff').multiplyScalar(2.5) })); led.position.copy(m.position); led.position.z = .88; led.rotation.z = m.rotation.z; cockpit.add(led); cockLights.push(led); }
    // 控制台
    const consoleMat = new THREE.MeshStandardMaterial({ color: 0x3a4460, metalness: .75, roughness: .4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 7, 5), consoleMat); base.position.set(0, -10.2, 2.4); base.rotation.x = -.42; cockpit.add(base);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(23, .5, 5.6), metal); lip.position.set(0, -6.75, 3.0); lip.rotation.x = -.42; cockpit.add(lip);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(21, .08, .08), new THREE.MeshBasicMaterial({ color: C('#5fe1ff').multiplyScalar(3) })); strip.position.set(0, -6.55, 4.1); cockpit.add(strip); cockLights.push(strip);
    // 側邊機械：管線與支柱
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, 26, 16), metal); pipe.position.set(s * (15.4 + k * .7), 0, .5 + k * .2); cockpit.add(pipe); }
      const strut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 30, 2.5), consoleMat); strut.position.set(s * 18.5, 0, 1); cockpit.add(strut);
      for (let k = 0; k < 7; k++) { const led = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, .1), new THREE.MeshBasicMaterial({ color: C(k % 3 ? '#ff9f43' : '#5fe1ff').multiplyScalar(2.6) }));
        led.position.set(s * 18.5, -6 + k * 1.3, 2.3); led.userData.blink = Math.random() * 6; cockpit.add(led); cockLights.push(led); }
      const angle = new THREE.Mesh(new THREE.BoxGeometry(7, 1.2, 2), metal); angle.position.set(s * 11.5, -6.3, 1.6); angle.rotation.z = s * .25; cockpit.add(angle);
    }
    // 頂部燈條
    const top = new THREE.Mesh(new THREE.BoxGeometry(30, 1.6, 3), consoleMat); top.position.set(0, 12.6, 1.2); cockpit.add(top);
    const topLed = new THREE.Mesh(new THREE.BoxGeometry(26, .12, .1), new THREE.MeshBasicMaterial({ color: C('#a98bff').multiplyScalar(2.2) })); topLed.position.set(0, 11.85, 2.75); cockpit.add(topLed);
    // 燈光
    const amb = new THREE.AmbientLight(0x30364a, 1.0); cockpit.add(amb);
    const l1 = new THREE.PointLight(0x5fe1ff, 1.1, 40, 1.6); l1.position.set(0, WIN_Y, 6); cockpit.add(l1);
    const l2 = new THREE.PointLight(0xa98bff, 1.6, 40, 1.6); l2.position.set(-12, 10, 8); cockpit.add(l2);
    const l3 = new THREE.PointLight(0xff9f43, 1.2, 30, 1.6); l3.position.set(10, -8, 8); cockpit.add(l3);
    const l4 = new THREE.PointLight(0x7fd8ff, 1.4, 30, 1.6); l4.position.set(0, -9, 9); cockpit.add(l4); cockpit.userData.panelLight = l4;

    // ===== 更多駕駛艙細節 =====
    // 動態螢幕（雷達、波形、星圖、系統數據）
    const screens = [];
    function screen(w, h, x, y, z, ry, draw) {
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = Math.round(320 * h / w);
      const tx = new THREE.CanvasTexture(cv);
      const bez = new THREE.Mesh(new THREE.BoxGeometry(w + .5, h + .5, .4), consoleMat); bez.position.set(x, y, z - .22); bez.rotation.y = ry; cockpit.add(bez);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); m.position.set(x, y, z); m.rotation.y = ry; cockpit.add(m);
      screens.push({ cv, g: cv.getContext('2d'), tx, draw });
    }
    const CY = '#5fe1ff', VI = '#b18cff', OR = '#ffb35f';
    screen(5.2, 3.2, -11.8, -3.0, 2.0, .38, (g, w, h, t) => {           // 雷達
      g.fillStyle = 'rgba(2,14,24,.92)'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, R = h * .44;
      g.strokeStyle = 'rgba(95,225,255,.35)'; g.lineWidth = 1; for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(cx, cy, R * i / 4, 0, 6.283); g.stroke(); }
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      const a = t * 1.6; const gr = g.createConicGradient ? g.createConicGradient(a - .9, cx, cy) : null;
      if (gr) { gr.addColorStop(0, 'rgba(95,225,255,0)'); gr.addColorStop(.14, 'rgba(95,225,255,.45)'); gr.addColorStop(.15, 'rgba(95,225,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill(); }
      g.strokeStyle = CY; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
      [[.3, 1.1], [.62, 2.6], [.8, 4.4], [.45, 5.5]].forEach(([r, b]) => { const d = ((a - b) % 6.283 + 6.283) % 6.283; g.fillStyle = `rgba(255,180,95,${Math.max(0, 1 - d / 4)})`; g.beginPath(); g.arc(cx + Math.cos(b) * R * r, cy + Math.sin(b) * R * r, 4, 0, 6.283); g.fill(); });
      g.fillStyle = CY; g.font = '13px monospace'; g.fillText('NAV RADAR', 10, 18); g.fillText('RNG 2.4 AU', 10, h - 10);
    });
    screen(5.2, 3.2, 11.8, -3.0, 2.0, -.38, (g, w, h, t) => {           // 波形與數據
      g.fillStyle = 'rgba(8,6,26,.92)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = VI; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < w; x += 3) { const y = h * .42 + Math.sin(x * .05 + t * 3) * 18 * Math.sin(x * .013 + t) + Math.sin(x * .17 - t * 5) * 4; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      for (let i = 0; i < 16; i++) { const v = (.5 + .5 * Math.sin(t * 2.2 + i * .9)) * 46; g.fillStyle = i % 4 ? 'rgba(95,225,255,.7)' : OR; g.fillRect(14 + i * 18, h - 18 - v, 12, v); }
      g.fillStyle = VI; g.font = '13px monospace'; g.fillText('WARP CORE  ' + (97 + Math.sin(t) * 2).toFixed(1) + '%', 10, 18);
    });
    screen(4.0, 2.4, -12.8, 6.6, 1.4, .28, (g, w, h, t) => {            // 星圖
      g.fillStyle = 'rgba(4,10,30,.92)'; g.fillRect(0, 0, w, h);
      const pts = [[.15, .7], [.3, .35], [.48, .55], [.62, .25], [.8, .6], [.9, .3]];
      g.strokeStyle = 'rgba(177,140,255,.6)'; g.lineWidth = 1.5; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h)); g.stroke();
      pts.forEach(([x, y], i) => { g.fillStyle = i === ((t * .8) | 0) % 6 ? OR : '#e6f6ff'; g.beginPath(); g.arc(x * w, y * h, i === ((t * .8) | 0) % 6 ? 6 : 3.5, 0, 6.283); g.fill(); });
      g.fillStyle = CY; g.font = '12px monospace'; g.fillText('ROUTE · VY-01 → VY-05', 8, h - 8);
    });
    screen(4.0, 2.4, 12.8, 6.6, 1.4, -.28, (g, w, h, t) => {            // 系統狀態捲動
      g.fillStyle = 'rgba(4,16,20,.92)'; g.fillRect(0, 0, w, h); g.font = '12px monospace';
      const lines = ['SHIELD ...... OK', 'O2 LEVEL .... 98%', 'GRAVITY ..... 1.0G', 'THRUSTER .... STBY', 'COMMS ....... LINK', 'HULL ........ 100%', 'NAV ......... LOCK', 'TEMP ........ 21C'];
      const off = (t * 14) % 18; for (let i = 0; i < 10; i++) { const L = lines[(i + ((t * 14 / 18) | 0)) % lines.length]; g.fillStyle = i === 4 ? OR : 'rgba(120,255,200,.8)'; g.fillText(L, 10, 20 + i * 18 - off); }
    });
    cockpit.userData.screens = screens;
    // 外圈壓力環（分段）
    for (let i = 0; i < 12; i++) { const seg = new THREE.Mesh(new THREE.TorusGeometry(10.1, .22, 10, 24, Math.PI / 6 * .78), metal); seg.position.set(0, WIN_Y, .2); seg.rotation.z = i * Math.PI / 6; cockpit.add(seg); }
    const neon3 = new THREE.Mesh(new THREE.TorusGeometry(10.55, .03, 6, 220), new THREE.MeshBasicMaterial({ color: C('#b18cff').multiplyScalar(1.6) })); neon3.position.set(0, WIN_Y, .25); cockpit.add(neon3);
    // 牆面小機件（InstancedMesh）
    { const gb = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x55607c, metalness: .8, roughness: .45 }), 170), d = new THREE.Object3D(); let n = 0;
      for (let tries = 0; tries < 2000 && n < 170; tries++) {
        const a = Math.random() * 6.283, r = rand(10.9, 16.5), x = Math.cos(a) * r, y = WIN_Y + Math.sin(a) * r;
        if (Math.abs(x) > 9.2 && Math.abs(x) < 15 && ((y > -5.2 && y < -.6) || (y > 4.9 && y < 8.4))) continue;   // 避開螢幕
        if (y < -5.6) continue;                                                                      // 避開控制台
        d.position.set(x, y, rand(.1, .35)); d.rotation.set(0, 0, a + (Math.random() < .5 ? 0 : Math.PI / 2)); d.scale.set(rand(.3, 1.6), rand(.2, .7), rand(.15, .5)); d.updateMatrix(); gb.setMatrixAt(n++, d.matrix); }
      gb.count = n; cockpit.add(gb); }
    // 通風口
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(3.4, .14, .3), consoleMat); v.position.set(sx * 12.8, 10.0 + k * .32, .35); cockpit.add(v); }
    // 線纜
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const cur = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * (6 + k * 1.5), 12.2, 1.4), new THREE.Vector3(sx * (10 + k), 10.6 - k * .6, 1.6), new THREE.Vector3(sx * (14.6 + k * .3), 7 - k, 1.3), new THREE.Vector3(sx * (14.9 + k * .3), -6, 1.0)]);
      cockpit.add(new THREE.Mesh(new THREE.TubeGeometry(cur, 40, .12 + k * .03, 8), new THREE.MeshStandardMaterial({ color: [0x2a2f40, 0x3a2b45, 0x1f3340][k], metalness: .3, roughness: .7 })));
    }
    // 控制台按鈕列（閃爍）
    { const btns = new THREE.InstancedMesh(new THREE.BoxGeometry(.42, .2, .42), new THREE.MeshBasicMaterial({ color: 0xffffff }), 48), d = new THREE.Object3D(); let n = 0; const cols = [];
      for (const sx of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
        d.position.set(sx * (8.8 + c * .62), -7.25 - r * .55, 3.45 + r * .26); d.rotation.x = -.42; d.updateMatrix(); btns.setMatrixAt(n, d.matrix);
        cols.push([C('#5fe1ff'), C('#ff9f43'), C('#7dffa8'), C('#b18cff')][(r + c) % 4].multiplyScalar(1.6)); btns.setColorAt(n, cols[n]); n++; }
      cockpit.add(btns); cockpit.userData.btns = { btns, cols, ph: cols.map(() => Math.random() * 6.283) }; }
    // 控制台警示條紋
    { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const g = cv.getContext('2d'); g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#d8a52a';
      for (let x = -32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
      const tx = new THREE.CanvasTexture(cv); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(5, 1);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(22, .45), new THREE.MeshStandardMaterial({ map: tx, metalness: .3, roughness: .6 })); st.position.set(0, -6.45, 3.36); st.rotation.x = -.42; cockpit.add(st); }
    // 艙內浮塵
    { const n = 260, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([rand(-20, 20), rand(-11, 13), rand(1, 12)], i * 3);
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const dm = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fd8ff, size: .05, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }));
      cockpit.add(dm); cockpit.userData.dust = dm; }
  }
  // 玻璃
  const glassU = { uTime: { value: 0 }, uOp: { value: 1 }, uFlash: { value: 0 } };
  const glass = new THREE.Mesh(new THREE.CircleGeometry(WIN_R, 128), new THREE.ShaderMaterial({
    uniforms: glassU, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uOp, uFlash; varying vec2 vP;
      void main(){ float r = length(vP) / ${WIN_R.toFixed(2)}; float a = atan(vP.y, vP.x);
        float edge = smoothstep(.62, 1.0, r) * .35;
        float sheen = smoothstep(.06, 0.0, abs(dot(normalize(vec2(1.0, .55)), vP) / ${WIN_R.toFixed(2)} - (fract(uTime*.06)*2.6 - 1.3))) * .14;
        float ring1 = smoothstep(.006, 0.0, abs(r - .42)) * .22 * step(.5, fract(a * 6.0 / 6.2831 + uTime*.02));
        float ticks = smoothstep(.01, 0.0, abs(r - .9)) * step(.85, fract(a * 72.0 / 6.2831)) * .5;
        float cross = (smoothstep(.004, 0.0, abs(vP.x/7.1)) * step(r, .12) + smoothstep(.004, 0.0, abs(vP.y/7.1)) * step(r, .12)) * .4;
        vec3 tint = vec3(.35, .75, 1.0);
        float alpha = (edge + sheen + ring1 + ticks + cross + .035) * uOp + uFlash;
        gl_FragColor = vec4(tint * (1.0 + uFlash*3.0), alpha); }`,
  }));
  glass.position.set(0, WIN_Y, -1.0); cockpit.add(glass);
  // 玻璃碎光（穿越時）
  const shardN = 900, shardG = new THREE.BufferGeometry(), shP = new Float32Array(shardN * 3), shV = [];
  for (let i = 0; i < shardN; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * WIN_R; shP.set([Math.cos(a) * r, WIN_Y + Math.sin(a) * r, -1], i * 3); shV.push([Math.cos(a) * r * rand(.3, 1.4), Math.sin(a) * r * rand(.3, 1.4), rand(8, 30)]); }
  shardG.setAttribute('position', new THREE.BufferAttribute(shP, 3));
  const shards = new THREE.Points(shardG, new THREE.PointsMaterial({ color: C('#bfefff').multiplyScalar(2), size: .14, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  shards.frustumCulled = false; cockpit.add(shards);

  // ---------- 人物粒子拼圖：粒子從星雲深處旋入，拼出人物，最後換成真的圖片 ----------
  scene.add(camera);
  const PD = CAM_Z, NP = 26000;
  const pg = new THREE.BufferGeometry();
  const pGl = new Float32Array(NP * 3), pS = new Float32Array(NP * 3), pE = new Float32Array(NP * 3), pC = new Float32Array(NP * 3), pR = new Float32Array(NP), pZ = new Float32Array(NP), pDl = new Float32Array(NP);
  [['position', pE, 3], ['aGlow', pGl, 3], ['aStart', pS, 3], ['aEnd', pE, 3], ['aCol', pC, 3], ['aR', pR, 1], ['aSize', pZ, 1], ['aDelay', pDl, 1]].forEach(([n, a, k]) => pg.setAttribute(n, new THREE.BufferAttribute(a, k)));
  pg.setDrawRange(0, 0);
  const pU = { uT: { value: 0 }, uDur: { value: 1.6 }, uFade: { value: 1 }, uPR: { value: 1 }, uGlow: { value: C('#ffffff') }, uD: { value: PD } };
  const pPts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pU, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `attribute vec3 aStart, aEnd, aCol, aGlow; attribute float aR, aSize, aDelay; uniform float uT, uDur, uFade, uPR, uD; varying vec3 vC; varying float vA;
      void main(){
        float k = clamp((uT - aDelay) / uDur, 0.0, 1.0); float e = 1.0 - pow(1.0 - k, 3.0);
        vec3 off = aStart - aEnd; float an = (1.0 - e) * (2.4 + aR * 2.6); float ca = cos(an), sa = sin(an);
        vec3 pos = aEnd + vec3(mat2(ca, -sa, sa, ca) * off.xy * (1.0 - e), off.z * (1.0 - e) * (1.0 - e));
        float fl = 1.0 - uFade; pos.xy += vec2(sin(aR * 91.0 + uT * 3.0), cos(aR * 67.0 + uT * 2.4)) * fl * .35;   // 淡出時微微散開
        vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPR * (uD / -mv.z) * (1.0 + (1.0 - e) * 1.6);
        vC = mix(aGlow * 1.25 + .08, aCol, smoothstep(.55, 1.0, e)) + aGlow * .5 * exp(-pow((e - .9) * 9.0, 2.0));
        vA = smoothstep(0.0, .12, k) * uFade * (k >= 1.0 ? 1.0 : .85);
      }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vC, vA * smoothstep(.5, .28, r)); }` }));
  pPts.frustumCulled = false; pPts.renderOrder = 50; const pGroup = new THREE.Group(); pGroup.add(pPts); camera.add(pGroup);
  const sampCache = new Map();
  function sampleImg(img, w, h, cap) {
    const step = Math.max(1.15, Math.sqrt(w * h * .5 / cap)), cw = Math.max(8, Math.round(w / step)), ch = Math.max(8, Math.round(h / step));
    const key = img.src.length + ':' + img.src.slice(-40) + ':' + cw + 'x' + ch;
    if (!sampCache.has(key)) {
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d'); g.drawImage(img, 0, 0, cw, ch);
      const d = g.getImageData(0, 0, cw, ch).data, pts = [];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = (y * cw + x) * 4; if (d[i + 3] > 110) pts.push([(x + .5) / cw, (y + .5) / ch, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]); }
      sampCache.set(key, pts);
    }
    let pts = sampCache.get(key);
    if (pts.length > cap) { const a = pts.slice(); for (let i = 0; i < cap; i++) { const j = i + ((Math.random() * (a.length - i)) | 0); [a[i], a[j]] = [a[j], a[i]]; } pts = a.slice(0, cap); }
    return { pts, size: step * 1.45 };
  }
  let por = null;
  function portrait(items, onFormed) {
    if (por && por.timer) clearTimeout(por.timer);
    if (!items || !items.length) { if (por) por.fadeOut = true; return; }
    const H = 2 * Math.tan(baseFov * Math.PI / 360) * PD, u = H / innerHeight, cap = Math.floor(NP / items.length);
    let n = 0, maxDl = 0;
    items.forEach((it, ii) => {
      const r = it.rect; if (!r.width || !r.height) return;
      const { pts, size } = sampleImg(it.img, r.width, r.height, cap); const glow = C(it.color || '#ffffff');
      for (const p of pts) {
        const sx = r.left + p[0] * r.width, sy = r.top + p[1] * r.height, j = n * 3;
        const ex = (sx - innerWidth / 2) * u, ey = (innerHeight / 2 - sy) * u;
        pE[j] = ex; pE[j + 1] = ey; pE[j + 2] = -PD;
        const a = Math.random() * 6.283, rr = rand(6, 22);
        pS[j] = ex + Math.cos(a) * rr; pS[j + 1] = ey + Math.sin(a) * rr * .8; pS[j + 2] = -PD - rand(8, 70);
        pC[j] = p[2] * .93; pC[j + 1] = p[3] * .93; pC[j + 2] = p[4] * .93; pGl[j] = glow.r; pGl[j + 1] = glow.g; pGl[j + 2] = glow.b;
        pR[n] = Math.random(); pZ[n] = size * rand(.95, 1.15);
        pDl[n] = ii * .16 + p[1] * .42 + pR[n] * .38; maxDl = Math.max(maxDl, pDl[n]);
        n++; if (n >= NP) return;
      }
    });
    ['position', 'aGlow', 'aStart', 'aEnd', 'aCol', 'aR', 'aSize', 'aDelay'].forEach(k => pg.getAttribute(k).needsUpdate = true);
    pg.setDrawRange(0, n);
    pU.uDur.value = 1.55; pU.uFade.value = 1; pU.uT.value = 0;
    por = { t0: performance.now(), formAt: (maxDl + pU.uDur.value) * 1000, onFormed, formed: false, fadeOut: false };
  }
  function updatePortrait(now, dt) {
    pU.uPR.value = renderer.getPixelRatio();
    const s = Math.tan(camera.fov * Math.PI / 360) / Math.tan(baseFov * Math.PI / 360); pGroup.scale.set(s, s, 1);
    if (!por) { pPts.visible = false; return; }
    pPts.visible = true; const el = now - por.t0; pU.uT.value = el / 1000;
    if (!por.formed && el >= por.formAt) { por.formed = true; por.onFormed && por.onFormed(); por.fadeAt = now + 120; }
    if (por.formed && now > por.fadeAt) por.fadeOut = true;
    if (por.fadeOut) { pU.uFade.value = Math.max(0, pU.uFade.value - dt / .75); if (pU.uFade.value <= 0) { por = null; pg.setDrawRange(0, 0); } }
  }

  // ---------- 流星（短尾＋發光星頭） ----------
  const CM = 3, CSEG = 12, cmPos = new Float32Array(CM * CSEG * 2 * 3), cmCol = new Float32Array(CM * CSEG * 2 * 3), comets = [];
  const cmG = new THREE.BufferGeometry(); cmG.setAttribute('position', new THREE.BufferAttribute(cmPos, 3)); cmG.setAttribute('color', new THREE.BufferAttribute(cmCol, 3));
  const cmLines = new THREE.LineSegments(cmG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  cmLines.frustumCulled = false; scene.add(cmLines);
  const chPos = new Float32Array(CM * 3), chCol = new Float32Array(CM * 3), chG = new THREE.BufferGeometry();
  chG.setAttribute('position', new THREE.BufferAttribute(chPos, 3)); chG.setAttribute('aColor', new THREE.BufferAttribute(chCol, 3));
  const cmHead = new THREE.Points(chG, new THREE.ShaderMaterial({ uniforms: { uScale }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aColor; uniform float uScale; varying vec3 vC; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 9.0 * uScale / -mv.z * 6.0; }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * (pow(max(0.0, 1.0 - r * 2.0), 3.0) * 1.6), 1.0); }` }));
  cmHead.frustumCulled = false; scene.add(cmHead);
  let nextComet = performance.now() + 2500;
  function updateComets(now, dt) {
    if (now > nextComet && comets.length < CM && mode === 'deck') {
      nextComet = now + rand(2500, 7000); const sgn = Math.random() < .5 ? -1 : 1, sp = rand(45, 75), an = rand(.25, .6);
      comets.push({ x: -sgn * rand(25, 50), y: rand(6, 24), z: rand(-110, -70), vx: sgn * Math.cos(an) * sp, vy: -Math.sin(an) * sp, t: 0, life: rand(.9, 1.5), len: rand(7, 12),
        c: C(curKey && curKey !== 'common' ? PAL[curKey][3] : '#d8e6ff') });
    }
    cmCol.fill(0); chCol.fill(0);
    comets.forEach((cm, ci) => {
      cm.t += dt; cm.x += cm.vx * dt; cm.y += cm.vy * dt;
      const fade = Math.min(1, cm.t * 5) * Math.max(0, 1 - Math.max(0, cm.t - cm.life * .55) / (cm.life * .45));
      const sp = Math.hypot(cm.vx, cm.vy), ux = cm.vx / sp, uy = cm.vy / sp;
      for (let i = 0; i < CSEG; i++) { const f0 = i / CSEG, f1 = (i + 1) / CSEG, j = (ci * CSEG + i) * 6;
        cmPos[j] = cm.x - ux * cm.len * f0; cmPos[j + 1] = cm.y - uy * cm.len * f0; cmPos[j + 2] = cm.z;
        cmPos[j + 3] = cm.x - ux * cm.len * f1; cmPos[j + 4] = cm.y - uy * cm.len * f1; cmPos[j + 5] = cm.z;
        const k0 = Math.pow(1 - f0, 2) * fade * 1.4, k1 = Math.pow(1 - f1, 2) * fade * 1.4;
        cmCol.set([(cm.c.r * .5 + .5) * k0, (cm.c.g * .5 + .5) * k0, (cm.c.b * .5 + .5) * k0, (cm.c.r * .5 + .5) * k1, (cm.c.g * .5 + .5) * k1, (cm.c.b * .5 + .5) * k1], j); }
      chPos.set([cm.x, cm.y, cm.z], ci * 3); chCol.set([(cm.c.r * .4 + .6) * fade, (cm.c.g * .4 + .6) * fade, (cm.c.b * .4 + .6) * fade], ci * 3);
    });
    for (let i = comets.length - 1; i >= 0; i--) if (comets[i].t > comets[i].life) comets.splice(i, 1);
    cmG.attributes.position.needsUpdate = true; cmG.attributes.color.needsUpdate = true; chG.attributes.position.needsUpdate = true; chG.attributes.aColor.needsUpdate = true;
  }

  // ---------- 游標星塵 ----------
  const TN = 360, tPos = new Float32Array(TN * 3), tCol = new Float32Array(TN * 3), tSz = new Float32Array(TN), tP = [];
  for (let i = 0; i < TN; i++) tP.push({ life: 0 });
  const tG = new THREE.BufferGeometry(); tG.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tG.setAttribute('aColor', new THREE.BufferAttribute(tCol, 3)); tG.setAttribute('aSize', new THREE.BufferAttribute(tSz, 1));
  const trail = new THREE.Points(tG, new THREE.ShaderMaterial({ uniforms: { uPR: pU.uPR }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aColor; attribute float aSize; uniform float uPR; varying vec3 vC; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR; }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); float a = pow(max(0.0, 1.0 - r * 2.0), 2.0) + max(0.0, 1.0 - abs(q.x) * 16.0) * max(0.0, 1.0 - abs(q.y) * 2.4) * .6 + max(0.0, 1.0 - abs(q.y) * 16.0) * max(0.0, 1.0 - abs(q.x) * 2.4) * .6; gl_FragColor = vec4(vC * a, 1.0); }` }));
  trail.frustumCulled = false; trail.renderOrder = 60; pGroup.add(trail);
  let tHead = 0, lastPX = null, lastPY = null;
  addEventListener('pointermove', e => {
    if (lastPX !== null) { const dx = e.clientX - lastPX, dy = e.clientY - lastPY, dist = Math.hypot(dx, dy); const H = 2 * Math.tan(baseFov * Math.PI / 360) * PD, u = H / innerHeight;
      const n = Math.min(6, Math.floor(dist / 9)); const col = C(curKey && curKey !== 'common' ? PAL[curKey][1] : '#b9d4ff');
      for (let i = 0; i < n; i++) { const p = tP[tHead = (tHead + 1) % TN], f = Math.random(); const sx = lastPX + dx * f, sy = lastPY + dy * f;
        p.x = (sx - innerWidth / 2) * u; p.y = (innerHeight / 2 - sy) * u; p.vx = rand(-.6, .6); p.vy = rand(-.9, .3); p.life = p.max = rand(.5, 1.1); p.s = rand(3, 9); p.c = Math.random() < .3 ? C('#ffffff') : col; } }
    lastPX = e.clientX; lastPY = e.clientY;
  });
  function updateTrail(dt) {
    for (let i = 0; i < TN; i++) { const p = tP[i], j = i * 3; if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= .4 * dt; }
      const k = p.life > 0 ? p.life / p.max : 0; tPos[j] = p.x || 0; tPos[j + 1] = p.y || 0; tPos[j + 2] = -PD; tSz[i] = (p.s || 0) * (.4 + k * .6);
      tCol[j] = p.c ? p.c.r * k * .9 : 0; tCol[j + 1] = p.c ? p.c.g * k * .9 : 0; tCol[j + 2] = p.c ? p.c.b * k * .9 : 0; }
    tG.attributes.position.needsUpdate = true; tG.attributes.aColor.needsUpdate = true; tG.attributes.aSize.needsUpdate = true;
  }

  // ---------- resize ----------
  let baseFov = 40;
  function resize() {
    const w = innerWidth, h = innerHeight, a = w / h, pr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
    camera.aspect = a; const visH = a >= 16 / 9 ? DESIGN_W / (16 / 9) : DESIGN_W / a;
    baseFov = 2 * Math.atan(visH / 2 / CAM_Z) * 180 / Math.PI; camera.fov = baseFov; camera.updateProjectionMatrix();
    uScale.value = 89 * Math.min(w / 1920, h / 1080) * pr;
    bgU.uAspect.value = a; fx.uniforms.uAspect.value = a;
  }
  addEventListener('resize', resize); resize();
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });

  // ---------- 穿越玻璃窗 ----------
  let fly = null, mode = 'lock';
  function flyOut(done) {
    if (fly) return;
    fly = { t0: performance.now() + 500, done };
    glassU.uFlash.value = .25;
  }

  // ---------- 主迴圈 ----------
  let last = performance.now(), T = 0;
  function loop(now) {
    const rdt = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, rdt); last = now; T += dt;
    twinkle.material.uniforms.uTime.value = T; nU.uTime.value = T; glassU.uTime.value = T;
    // 星雲變形
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur); nU.uP.value = 1 - Math.pow(1 - k, 2.0);
      nU.uScatter.value = tween.scatter; nU.uDim.value += (tween.dim - nU.uDim.value) * (1 - Math.pow(.05, dt));
      if (k >= 1) tween = null;
    }
    rot += dt * .045; nU.uRot.value = rot;
    // 星流
    warp += (warpT - warp) * (1 - Math.pow(.0008, rdt)); warpT *= Math.pow(.15, rdt);
    cruise += (cruiseT - cruise) * (1 - Math.pow(.2, rdt)); sTint.lerp(sTintT, .03); updateStreaks(dt);
    // 駕駛艙燈號
    cockLights.forEach((l, i) => { if (l.userData.blink !== undefined) l.visible = Math.sin(T * 2 + l.userData.blink) > -.3; });
    if (cockpit.visible) {
      if (!cockpit.userData.lastDraw || now - cockpit.userData.lastDraw > 66) { cockpit.userData.lastDraw = now; cockpit.userData.screens.forEach(sc => { sc.draw(sc.g, sc.cv.width, sc.cv.height, T); sc.tx.needsUpdate = true; }); }
      const B = cockpit.userData.btns; B.cols.forEach((c, i) => { const on = Math.sin(T * (1.2 + (i % 5) * .4) + B.ph[i]) > -.2; B.btns.setColorAt(i, on ? c : c.clone().multiplyScalar(.15)); }); B.btns.instanceColor.needsUpdate = true;
      cockpit.userData.dust.rotation.y = Math.sin(T * .1) * .05; cockpit.userData.dust.position.y = Math.sin(T * .2) * .3;
    }
    glassU.uFlash.value *= Math.pow(.1, dt);
    // 穿越動畫
    let camZ = CAM_Z, fovAdd = warp * 10;
    if (fly) {
      const k = Math.max(0, (now - fly.t0) / 2600);
      const e = k * k * k;
      camZ = CAM_Z - e * 36;
      warpT = Math.max(warpT, Math.min(1, k * 1.4));
      glassU.uOp.value = Math.max(0, 1 - k * 2.2);
      if (k > .28 && !fly.shattered) { fly.shattered = true; shards.material.opacity = 1; }
      if (fly.shattered) { const kk = (k - .28) / .72; for (let i = 0; i < shardN; i++) { const v = shV[i]; shP[i * 3] += v[0] * dt * .4; shP[i * 3 + 1] += v[1] * dt * .4; shP[i * 3 + 2] += v[2] * dt; } shardG.attributes.position.needsUpdate = true; shards.material.opacity = Math.max(0, 1 - kk * 1.2); }
      fovAdd += e * 22;
      if (k >= 1) {
        cockpit.visible = false; mode = 'deck'; const d = fly.done; fly = null; cruiseT = .25; warp = 1; warpT = .6;
        document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 900);
        d && d();
      }
    }
    mouse.sx += (mouse.x - mouse.sx) * .04; mouse.sy += (mouse.y - mouse.sy) * .04;
    const par = mode === 'lock' ? 1.2 : .6;
    camera.position.set(mouse.sx * par, -mouse.sy * par * .6, camZ); camera.lookAt(mouse.sx * par * .3, -mouse.sy * par * .2, camZ - 30);
    camera.fov = baseFov + fovAdd; camera.updateProjectionMatrix();
    bloom.strength = .85 + warp * .5;
    bgU.uBright.value += (neb.bright - bgU.uBright.value) * (1 - Math.pow(.1, dt));
    if (neb.mixT) { const k = Math.min(1, (now - neb.mixT) / 2600); bgU.uMix.value = k; if (k >= 1) neb.mixT = null; }
    bgU.uOff.value.set(Math.sin(T * .013) * .022 + mouse.sx * .018, Math.cos(T * .011) * .016 - mouse.sy * .012); bgU.uZoom.value = 1.0 + .035 * Math.sin(T * .021) + warp * .05; bgU.uWarp.value = Math.min(1, warp);
    // 背景星雲貼圖：閒置時分條預先計算
    for (const j of nebJobs) if (!j.done) { j.step(); break; }
    updateFX(now, dt); updatePortrait(now, dt); updateComets(now, dt); updateTrail(dt);
    composer.render(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 進場：駕駛艙外是共同星雲
  morphTo('common', 'lock'); cruiseT = 1.8;
  setTimeout(() => ['liz', 'dianne', 'bella', 'sarah', 'peggy'].forEach((k, i) => setTimeout(() => { getShape(k); nebGet(k); }, 200 + i * 150)), 400);

  function setScene(fx) {
    const [kind, k] = fx.split(':');
    const key = k || 'common', place = kind;
    shock();
    if (key === curKey && place === curPlace) return;
    morphTo(key, place);
  }
  function cockpitState(s) { // 'ok' / 'err' / 'idle'：控制台燈光顏色
    const l = cockpit.userData.panelLight; l.color.set(s === 'ok' ? 0x6dff9a : s === 'err' ? 0xff5a6a : 0x7fd8ff); l.intensity = s === 'idle' ? 1.4 : 3;
  }
  window.VYScene = { setScene, flyOut, cockpitState, portrait, shock };
})();
