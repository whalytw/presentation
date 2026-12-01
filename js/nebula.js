/* =========================================================
   VY組業務簡報（網頁版 5）— 靜態星雲貼圖產生器
   每個段落的星雲只在 GPU 上「算一次」成高解析度貼圖
   （8 層 simplex 噪聲：大尺度雲團遮罩 + 細絲 + 暗塵帶 + 電離前緣受光邊），
   之後只做極緩慢的漂移與交叉淡化，不會像液體一樣流動暈開。
   ========================================================= */
(function () {
  'use strict';
  const C = h => new THREE.Color(h);
  // c1 主色、c2 副色、c3 亮部、rim 受光邊；s = [偏移x, 偏移y, 縮放, 旋轉]；b = 雲帶 [角度, 位置, 寬度]；L = 光源方向
  const DEF = {
    common: { c1: '#3a2a8f', c2: '#1f58c8', c3: '#d4c4ff', rim: '#9fc0ff', s: [3.1, 7.7, 2.1, .35], g: 1.8, b: [.55, .05, .9], L: [.7, .7] },
    liz:    { c1: '#8c1d7c', c2: '#3a3ad0', c3: '#ffc0ee', rim: '#ff9fe0', s: [13.1, 4.2, 2.0, -.3], b: [-.5, -.05, .85], L: [-.6, .8] },
    dianne: { c1: '#b5521a', c2: '#c23a2a', c3: '#ffd896', rim: '#ffe2a8', s: [23.3, 21.7, 1.9, .1], b: [.25, .1, .85], L: [.8, .6] },
    bella:  { c1: '#a3182f', c2: '#7a2a9a', c3: '#ffa898', rim: '#ffc2a8', s: [31, 17, 2.1, .55], b: [-.3, -.1, .95], L: [-.7, .7], g: 1.3 },
    sarah:  { c1: '#1a5ea8', c2: '#0f8c88', c3: '#b2f2ff', rim: '#c8f6ff', s: [7, 41, 2.0, -.15], b: [.7, -.1, .95], L: [.5, .85], g: 1.3 },
    peggy:  { c1: '#227a42', c2: '#1a8a8a', c3: '#eaffa0', rim: '#ffb35a', s: [51, 27, 2.0, 0], b: [-.15, .05, .85], L: [-.5, .85] },
  };
  const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const FS = `precision highp float;
    uniform vec3 uC1, uC2, uC3, uRim; uniform vec4 uS; uniform vec3 uB; uniform vec2 uL; uniform float uAspect, uG; varying vec2 vUv;
    float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f);
      return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    const mat3 M = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
    float fbm(vec3 p){ float v = 0.0, a = .5; for (int i = 0; i < 6; i++){ v += a * n3(p); p = M * p * 2.03; a *= .5; } return v; }
    float fbm3(vec3 p){ float v = 0.0, a = .5; for (int i = 0; i < 3; i++){ v += a * n3(p); p = M * p * 2.03; a *= .5; } return v; }
    float bil(vec3 p){ float v = 0.0, a = .5; for (int i = 0; i < 5; i++){ v += a * abs(n3(p) * 2.0 - 1.0); p = M * p * 2.1; a *= .5; } return v; }
    void main(){
      vec2 uv = (vUv - .5) * vec2(uAspect, 1.0);
      float cr = cos(uS.w), sr = sin(uS.w); vec2 q = mat2(cr, -sr, sr, cr) * uv;
      // 大尺度雲帶（2D 遮罩）
      vec2 bn = vec2(cos(uB.x), sin(uB.x)); float d = dot(uv, bn) - uB.y;
      float big = fbm3(vec3(q * 1.1 + uS.xy * .1, 3.0));
      float mask = exp(-d * d / (uB.z * uB.z * .45)) * (.45 + 1.1 * big) + (big - .45) * .5;
      mask = smoothstep(.1, 1.0, mask);
      // 體積光線行進：發光氣體 + 吸光塵埃
      vec3 ro = vec3(q * uS.z * 1.7 + uS.xy, 0.0);
      vec3 acc = vec3(0.0); float tr = 1.0;
      const int STEPS = 36; float dz = 1.6 / float(STEPS);
      for (int i = 0; i < STEPS; i++){
        float z = -.8 + (float(i) + .5) * dz;
        vec3 p = ro + vec3(0.0, 0.0, z);
        float slab = 1.0 - smoothstep(.15, .8, abs(z));
        vec3 w = vec3(fbm3(p * .9 + 7.0), fbm3(p * .9 + 13.0), 0.0) - .5;
        vec3 pw = p + w * .8;
        float g = fbm(pw * 1.9);
        float gas = max(0.0, g - .5 + mask * .2) * mask * slab * 2.2;
        float wisp = bil(pw * 4.2 + 4.0);
        float em = gas * (.25 + 3.0 * pow(1.0 - wisp, 3.0));
        float dl = 1.0 - abs(fbm(pw * 1.3 + 31.0) * 2.0 - 1.0);
        float dust = (smoothstep(.86, .97, dl) * 1.6 + smoothstep(.56, .7, fbm(pw * 2.4 + 57.0)) * .7) * slab * smoothstep(.0, .4, mask + .1);
        float hue = smoothstep(.3, .7, fbm3(pw * .55 + 21.0) + z * .5 - em * .4);
        vec3 c = mix(uC1, uC2, hue);
        c = mix(c, uC3, smoothstep(.2, .7, em) * .3);
        // 受光：靠近光源方向的氣體邊緣較亮
        float lit = .75 + .5 * clamp(dot(normalize(vec3(uL, .4)), normalize(vec3(w.xy, .5))), -1.0, 1.0);
        acc += tr * c * em * lit * dz * 3.6;
        tr *= exp(-(dust * 2.6 + gas * .9) * dz * 4.0);
        if (tr < .02) break;
      }
      acc += mix(uC1, uC2, .5) * .03 * mask;
      // 星雲中幾顆年輕亮星的柔和光暈（亮度有上限，不刺眼）
      for (int k = 0; k < 3; k++){ vec2 sp = vec2(fbm3(vec3(uS.xy * .37 + float(k) * 3.1, 1.0)), fbm3(vec3(uS.xy * .53 + float(k) * 5.7, 2.0))) * 2.0 - 1.0;
        sp = bn.yx * vec2(-1.0, 1.0) * sp.x * .9 + bn * (uB.y + sp.y * .25); sp.x *= uAspect * .55; float r = length(uv - sp);
        acc += mix(uC3, vec3(1.0), .3) * (.05 * exp(-r * r * 60.0) + .018 * exp(-r * 9.0)) * mask; }
      vec3 o = 1.0 - exp(-acc * 1.25 * uG);
      o = min(o, vec3(.58));
      gl_FragColor = vec4(o, 1.0);
    }`;
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = { uC1: { value: C('#000') }, uC2: { value: C('#000') }, uC3: { value: C('#000') }, uRim: { value: C('#000') },
    uS: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector2() }, uAspect: { value: 16 / 9 }, uG: { value: 1 } };
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false })));
  function setU(key, w, h) {
    const d = DEF[key];
    ['c1', 'c2', 'c3'].forEach((k, i) => U['uC' + (i + 1)].value.set(d[k])); U.uRim.value.set(d.rim); U.uG.value = d.g || 1;
    U.uS.value.set(...d.s); U.uB.value.set(...d.b); U.uL.value.set(...d.L).normalize(); U.uAspect.value = w / h;
  }
  // 分條渲染：每次 step() 只算一條（避免一次算整張造成卡頓）
  function make(renderer, key, w, h, strips) {
    strips = strips || 1;
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
    let i = 0;
    const job = { rt, key, done: false, step() {
      if (job.done) return true;
      setU(key, w, h); const y0 = Math.floor(h * i / strips), y1 = Math.floor(h * (i + 1) / strips);
      const prev = renderer.getRenderTarget(); rt.scissor.set(0, y0, w, y1 - y0); rt.scissorTest = true;
      renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam); renderer.setRenderTarget(prev); rt.scissorTest = false;
      if (++i >= strips) job.done = true; return job.done; },
      finish() { while (!job.step()); return rt; } };
    if (strips === 1) job.finish();
    return job;
  }
  window.VYNebula = { make, keys: Object.keys(DEF) };
})();
