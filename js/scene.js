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

  // ---------- 星雲背景（流動雲氣，低解析度渲染再放大，柔和不刺眼） ----------
  const NEBS = {
    common: { c: ['#241a5c', '#7a5cff', '#d8c8ff'], s: [0, 0, 2.5, .4], st: [1, 1] },
    liz:    { c: ['#3d0c45', '#c83cb8', '#ffb4ee'], s: [13.1, 4.2, 2.3, -.3], st: [1, .8] },
    dianne: { c: ['#3d1604', '#d8741e', '#ffd88a'], s: [3.3, 21.7, 2.0, 0], st: [1, 1.15] },
    bella:  { c: ['#33050a', '#c8263a', '#ff9c9c'], s: [31, 7, 2.4, .55], st: [1, .55] },
    sarah:  { c: ['#03183a', '#1a9ad0', '#8cffe6'], s: [7, 41, 2.2, -.15], st: [1, .7] },
    peggy:  { c: ['#082610', '#3fb86a', '#e6ff8c'], s: [51, 17, 2.0, 0], st: [.6, 1] },
  };
  const nbU = { uTime: { value: 0 }, uMix: { value: 1 }, uBright: { value: .9 }, uAspect: { value: 16 / 9 },
    uC0A: { value: C('#000') }, uC1A: { value: C('#000') }, uC2A: { value: C('#000') }, uSA: { value: new THREE.Vector4() }, uStA: { value: new THREE.Vector2(1, 1) },
    uC0B: { value: C('#000') }, uC1B: { value: C('#000') }, uC2B: { value: C('#000') }, uSB: { value: new THREE.Vector4() }, uStB: { value: new THREE.Vector2(1, 1) } };
  const nbScene = new THREE.Scene(), nbCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  nbScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: nbU, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform float uTime, uMix, uBright, uAspect; uniform vec3 uC0A, uC1A, uC2A, uC0B, uC1B, uC2B; uniform vec4 uSA, uSB; uniform vec2 uStA, uStB; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++){ v += a*n(p); p = m*p; a *= .5; } return v; }
      vec3 neb(vec3 c0, vec3 c1, vec3 c2, vec4 S, vec2 st){
        vec2 p = (vUv - .5) * vec2(uAspect, 1.0); float cr = cos(S.w), sr = sin(S.w); p = mat2(cr, -sr, sr, cr) * p; p = p * S.z * st + S.xy;
        float t = uTime * .012;
        vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 3.2*q + vec2(1.7, 9.2) + t*.7), fbm(p + 3.2*q + vec2(8.3, 2.8) - t*.5));
        float f = fbm(p + 3.0*r);
        float fil = 1.0 - abs(2.0*fbm(p*1.8 + 2.4*r + 3.0) - 1.0); fil = pow(fil, 7.0);    // 細絲狀亮紋
        float dens = smoothstep(.38, .9, f);
        float dust = smoothstep(.5, .78, fbm(p*1.4 + r*1.6 + 11.0));                     // 暗色塵埃帶
        vec3 col = c0 * smoothstep(.2, .8, f) * .9 + c1 * dens * .7 + c2 * fil * dens * .8 + c2 * pow(dens, 3.0) * .18;
        return col * (1.0 - dust * .7);
      }
      void main(){
        vec3 col = neb(uC0B, uC1B, uC2B, uSB, uStB);
        if (uMix < .999) col = mix(neb(uC0A, uC1A, uC2A, uSA, uStA), col, smoothstep(0.0, 1.0, uMix));
        col *= smoothstep(1.3, .3, length((vUv - .5) * vec2(1.25, 1.0))) * uBright;
        col = col / (1.0 + col * .9);                 // 柔和壓縮高光
        gl_FragColor = vec4(min(col, vec3(.55)), 1.0);
      }` })));
  const nbRT = new THREE.WebGLRenderTarget(16, 16); scene.background = nbRT.texture;
  const neb = {
    key: null, bright: .9, mixT: null,
    set(side, k) { const d = NEBS[k], P = side === 'A' ? 'A' : 'B'; nbU['uC0' + P].value.set(d.c[0]); nbU['uC1' + P].value.set(d.c[1]); nbU['uC2' + P].value.set(d.c[2]); nbU['uS' + P].value.set(...d.s); nbU['uSt' + P].value.set(...d.st); },
    to(k, place) {
      this.bright = { content: .72, agenda: .8, lock: .95 }[place] || 1.0;
      if (k === this.key) return;
      if (this.key) { this.set('A', this.key); nbU.uMix.value = 0; this.mixT = performance.now(); } else nbU.uMix.value = 1;
      this.set('B', k); this.key = k;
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
    if (changeShape) { warpT = .55; }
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

  // ---------- resize ----------
  let baseFov = 40;
  function resize() {
    const w = innerWidth, h = innerHeight, a = w / h, pr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h);
    camera.aspect = a; const visH = a >= 16 / 9 ? DESIGN_W / (16 / 9) : DESIGN_W / a;
    baseFov = 2 * Math.atan(visH / 2 / CAM_Z) * 180 / Math.PI; camera.fov = baseFov; camera.updateProjectionMatrix();
    uScale.value = 89 * Math.min(w / 1920, h / 1080) * pr;
    nbRT.setSize(Math.max(320, Math.round(w / 2.5)), Math.max(180, Math.round(h / 2.5))); nbU.uAspect.value = a;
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
    nbU.uTime.value = T; nbU.uBright.value += (neb.bright - nbU.uBright.value) * (1 - Math.pow(.1, dt));
    if (neb.mixT) { const k = Math.min(1, (now - neb.mixT) / 2800); nbU.uMix.value = k; if (k >= 1) neb.mixT = null; }
    renderer.setRenderTarget(nbRT); renderer.render(nbScene, nbCam); renderer.setRenderTarget(null);
    composer.render(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 進場：駕駛艙外是共同星雲
  morphTo('common', 'lock'); cruiseT = 1.8;
  setTimeout(() => ['liz', 'dianne', 'bella', 'sarah', 'peggy'].forEach((k, i) => setTimeout(() => getShape(k), 200 + i * 150)), 400);

  function setScene(fx) {
    const [kind, k] = fx.split(':');
    const key = k || 'common', place = kind;
    if (key === curKey && place === curPlace) return;
    morphTo(key, place);
  }
  function cockpitState(s) { // 'ok' / 'err' / 'idle'：控制台燈光顏色
    const l = cockpit.userData.panelLight; l.color.set(s === 'ok' ? 0x6dff9a : s === 'err' ? 0xff5a6a : 0x7fd8ff); l.intensity = s === 'idle' ? 1.4 : 3;
  }
  window.VYScene = { setScene, flyOut, cockpitState };
})();
