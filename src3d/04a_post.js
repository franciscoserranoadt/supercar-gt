/* ---------- Posprocesado: HDR, reflejos en pantalla (SSR), bloom, tonemapping ---------- */
/* ---------- Nubes volumétricas (raymarching en una textura del cielo que se actualiza poco a poco) ---------- */
const POST = { ok: false, w: 0, h: 0, q: -1 };
const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
function fsMat(frag, uniforms, defines) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false });
}
function postInit() {
  try {
    if (!renderer.capabilities.isWebGL2) return;
    POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    POST.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)));
    POST.quad.frustumCulled = false;
    POST.scene = new THREE.Scene(); POST.scene.add(POST.quad);
    // brillo (bloom): filtro de umbral suave + cadena de reducciones/ampliaciones
    POST.pre = fsMat(`uniform sampler2D tSrc; uniform float uTh, uExp; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb * uExp; float b = max(c.r, max(c.g, c.b));
        float w = clamp((b - uTh) / max(b, 1e-4), 0.0, 1.0); gl_FragColor = vec4(min(c * w, vec3(30.0)), 1.0); }`, { tSrc: { value: null }, uTh: { value: 1.0 }, uExp: { value: 1 } });
    POST.down = fsMat(`uniform sampler2D tSrc; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
        c += texture2D(tSrc, vUv + vec2(-uPx.x, -uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(tSrc, vUv + vec2(-uPx.x, uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, uPx.y)).rgb;
        gl_FragColor = vec4(c / 8.0, 1.0); }`, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() } });
    POST.up = fsMat(`uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0);
        c += texture2D(tSrc, vUv + vec2(-uPx.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(uPx.x * 2.0, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, -uPx.y * 2.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, uPx.y * 2.0)).rgb;
        c += (texture2D(tSrc, vUv + vec2(-uPx.x, uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, uPx.y)).rgb + texture2D(tSrc, vUv + vec2(-uPx.x, -uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, -uPx.y)).rgb) * 2.0;
        gl_FragColor = vec4(c / 12.0 + texture2D(tAdd, vUv).rgb, 1.0); }`, { tSrc: { value: null }, tAdd: { value: null }, uPx: { value: new THREE.Vector2() } });
    // reflejos en pantalla sobre superficies horizontales (asfalto, sobre todo mojado)
    POST.ssr = fsMat(`uniform sampler2D tCol; uniform sampler2D tDep; uniform mat4 uProj, uInvProj; uniform vec3 uUp; uniform float uRefl; uniform vec2 uRes; varying vec2 vUv;
      vec3 viewPos(vec2 uv){ float d = texture2D(tDep, uv).x; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main(){
        float d0 = texture2D(tDep, vUv).x; if (d0 >= 0.99999) { gl_FragColor = vec4(0.0); return; }
        vec3 P = viewPos(vUv);
        vec3 Px = viewPos(vUv + vec2(1.0 / uRes.x, 0.0)), Py = viewPos(vUv + vec2(0.0, 1.0 / uRes.y));
        vec3 N = normalize(cross(Px - P, Py - P)); if (dot(N, uUp) < 0.0) N = -N;
        float flat_ = smoothstep(0.93, 0.985, dot(N, uUp));
        vec3 base = texture2D(tCol, vUv).rgb; float mx = max(base.r, max(base.g, base.b)), mn = min(base.r, min(base.g, base.b));
        float grey = 1.0 - smoothstep(0.1, 0.28, (mx - mn) / max(mx, 1e-3));
        vec3 V = normalize(P); float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-V, uUp), 0.0), 5.0);
        float w = flat_ * grey * fres * uRefl; if (w < 0.01) { gl_FragColor = vec4(0.0); return; }
        vec3 R = normalize(reflect(V, uUp)); float t = 0.6; vec3 hitC = vec3(0.0); float hit = 0.0;
        for (int i = 0; i < STEPS; i++) {
          vec3 Q = P + R * t; vec4 c = uProj * vec4(Q, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || Q.z > -0.3) break;
          float sz = viewPos(uv).z, diff = sz - Q.z;
          if (diff > 0.0 && diff < 1.5 + t * 0.08) {
            float a = t * 0.6, b = t;   // refinado binario
            for (int k = 0; k < 4; k++) { float m = (a + b) * 0.5; vec3 Q2 = P + R * m; vec4 c2 = uProj * vec4(Q2, 1.0); vec2 uv2 = c2.xy / c2.w * 0.5 + 0.5; if (viewPos(uv2).z - Q2.z > 0.0) b = m; else a = m; uv = uv2; }
            vec2 e = smoothstep(0.0, 0.12, uv) * smoothstep(1.0, 0.88, uv);
            hitC = texture2D(tCol, uv).rgb; hit = e.x * e.y * (1.0 - float(i) / float(STEPS)); break;
          }
          t *= 1.32;
        }
        gl_FragColor = vec4(hitC, hit * w); }`,
      { tCol: { value: null }, tDep: { value: null }, uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uUp: { value: new THREE.Vector3() }, uRefl: { value: 0.3 }, uRes: { value: new THREE.Vector2() } }, { STEPS: 18 });
    // composición final: SSR + bloom + ACES + sRGB + viñeta
    POST.comp = fsMat(`uniform sampler2D tCol; uniform sampler2D tDep; uniform sampler2D tBloom; uniform sampler2D tSSR; uniform float uBloom, uExp, uUseSSR, uVig; varying vec2 vUv;
      vec3 RRT(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c){ const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        c *= uExp / 0.6; c = I * c; c = RRT(c); c = O * c; return clamp(c, 0.0, 1.0); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec3 c = texture2D(tCol, vUv).rgb; bool sky = texture2D(tDep, vUv).x >= 0.99999;
        if (uUseSSR > 0.5) { vec4 r = texture2D(tSSR, vUv); c = mix(c, r.rgb, clamp(r.a, 0.0, 0.85)); }
        vec3 b = texture2D(tBloom, vUv).rgb * uBloom;
        vec3 o = sky ? c + b * 0.25 : srgb(aces(c + b / max(uExp, 0.2)));   // el cielo ya está en color de pantalla
        float v = smoothstep(1.25, 0.35, length(vUv - 0.5) * 1.6); o *= mix(1.0, v, uVig);
        gl_FragColor = vec4(o, 1.0); }`,
      { tCol: { value: null }, tDep: { value: null }, tBloom: { value: null }, tSSR: { value: null }, uBloom: { value: 0.5 }, uExp: { value: 1 }, uUseSSR: { value: 0 }, uVig: { value: 0.35 } });
    POST.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); POST.black.needsUpdate = true;
    POST.ok = true;
  } catch (e) { POST.ok = false; }
}
function postSize() {
  const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v);
  const w = Math.max(2, v.x), h = Math.max(2, v.y), q = save.q;
  if (POST.w === w && POST.h === h && POST.q === q) return;
  POST.w = w; POST.h = h; POST.q = q;
  for (const k of ['rt', 'ssrRT']) if (POST[k]) { POST[k].dispose(); POST[k] = null; }
  (POST.bd || []).concat(POST.bu || []).forEach(r => r.dispose());
  const HF = THREE.HalfFloatType, opt = { type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  POST.rt = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: q === 2 ? 4 : 0, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
  POST.rt.texture.minFilter = POST.rt.texture.magFilter = THREE.LinearFilter;
  if (q === 2) POST.ssrRT = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), opt);
  POST.bd = []; POST.bu = [];
  let bw = Math.ceil(w / 2), bh = Math.ceil(h / 2);
  for (let i = 0; i < 5; i++) { POST.bd.push(new THREE.WebGLRenderTarget(bw, bh, opt)); POST.bu.push(new THREE.WebGLRenderTarget(bw, bh, opt)); bw = Math.max(1, Math.ceil(bw / 2)); bh = Math.max(1, Math.ceil(bh / 2)); }
}
function fsPass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.scene, POST.cam); }
function renderFrame() {
  updateClouds();
  if (!POST.ok || save.q === 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  postSize();
  renderer.setRenderTarget(POST.rt); renderer.render(scene, camera);
  const col = POST.rt.texture, dep = POST.rt.depthTexture, exp = renderer.toneMappingExposure;
  // SSR
  let useSSR = 0;
  if (POST.ssrRT) {
    const u = POST.ssr.uniforms; u.tCol.value = col; u.tDep.value = dep; u.uProj.value.copy(camera.projectionMatrix); u.uInvProj.value.copy(camera.projectionMatrixInverse);
    u.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); u.uRefl.value = theme.rain ? 0.9 : theme.night ? 0.4 : 0.3; u.uRes.value.set(POST.ssrRT.width, POST.ssrRT.height);
    fsPass(POST.ssr, POST.ssrRT); useSSR = 1;
  }
  // bloom
  POST.pre.uniforms.tSrc.value = col; POST.pre.uniforms.uTh.value = theme.night ? 2.2 : 1.7; POST.pre.uniforms.uExp.value = exp;
  fsPass(POST.pre, POST.bd[0]);
  for (let i = 1; i < POST.bd.length; i++) { const s = POST.bd[i - 1]; POST.down.uniforms.tSrc.value = s.texture; POST.down.uniforms.uPx.value.set(1 / s.width, 1 / s.height); fsPass(POST.down, POST.bd[i]); }
  let last = POST.bd[POST.bd.length - 1];
  for (let i = POST.bd.length - 2; i >= 0; i--) { POST.up.uniforms.tSrc.value = last.texture; POST.up.uniforms.tAdd.value = POST.bd[i].texture; POST.up.uniforms.uPx.value.set(1 / last.width, 1 / last.height); fsPass(POST.up, POST.bu[i]); last = POST.bu[i]; }
  const c = POST.comp.uniforms; c.tCol.value = col; c.tDep.value = dep; c.tBloom.value = last.texture; c.tSSR.value = useSSR ? POST.ssrRT.texture : POST.black;
  c.uUseSSR.value = useSSR; c.uExp.value = exp; c.uBloom.value = theme.night ? 0.4 : 0.3;
  fsPass(POST.comp, null);
}

/* ---------- Nubes volumétricas ---------- */
const CLOUD = { rt: null, mat: null, row: 0, rows: 16, ready: false, t: 0, W: 384, H: 160 };
function cloudInit() {
  CLOUD.rt = new THREE.WebGLRenderTarget(CLOUD.W, CLOUD.H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  CLOUD.rt.texture.wrapS = THREE.RepeatWrapping;
  CLOUD.mat = fsMat(`uniform float uT, uCover, uDark; uniform vec3 uSun, uSunCol, uAmb; varying vec2 vUv;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); float n = i.x + i.y * 57.0 + 113.0 * i.z;
      return mix(mix(mix(h1(n), h1(n + 1.0), f.x), mix(h1(n + 57.0), h1(n + 58.0), f.x), f.y), mix(mix(h1(n + 113.0), h1(n + 114.0), f.x), mix(h1(n + 170.0), h1(n + 171.0), f.x), f.y), f.z); }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.07 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
    const float H0 = 1300.0, H1 = 2600.0;
    float dens(vec3 p){ float hf = (p.y - H0) / (H1 - H0); if (hf < 0.0 || hf > 1.0) return 0.0;
      vec3 q = p * 0.00085 + vec3(uT * 0.006, 0.0, uT * 0.0025);
      float d = fbm(q) - (1.0 - uCover) * 0.75 - 0.18; d += (vn(q * 4.0) - 0.5) * 0.12;
      d *= smoothstep(0.0, 0.25, hf) * smoothstep(1.0, 0.55, hf); return max(d, 0.0) * 3.0; }
    void main(){
      float az = (vUv.x - 0.5) * 6.2831853, el = vUv.y * 1.5707963; vec3 dir = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
      if (dir.y < 0.015 || uCover <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      float t0 = H0 / dir.y, t1 = min(H1 / dir.y, t0 + 6000.0); if (t0 > 26000.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      float st = (t1 - t0) / float(STEPS), Tr = 1.0; vec3 acc = vec3(0.0);
      float jit = h1(dot(vUv, vec2(127.1, 311.7)) * 100.0);
      for (int i = 0; i < STEPS; i++) {
        vec3 p = dir * (t0 + st * (float(i) + jit)); float d = dens(p);
        if (d > 0.002) {
          float ld = dens(p + uSun * 90.0) + dens(p + uSun * 260.0) * 0.8;
          float L = exp(-ld * 1.4) * (1.0 - uDark);
          float pw = 1.0 - exp(-d * 2.0);   // brillo de los bordes (efecto "powder")
          vec3 lc = uAmb * (0.55 + 0.45 * float(i) / float(STEPS)) + uSunCol * L * pw * 1.6;
          float a = 1.0 - exp(-d * st * 0.0035); acc += Tr * a * lc; Tr *= 1.0 - a; if (Tr < 0.03) break;
        }
      }
      float fade = smoothstep(0.015, 0.09, dir.y); gl_FragColor = vec4(acc * fade, mix(1.0, Tr, fade)); }`,
    { uT: { value: 0 }, uCover: { value: 0.5 }, uDark: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } }, { STEPS: 24 });
}
function cloudsFor(th) {   // cobertura y color según el tema
  if (!CLOUD.mat) return;
  const u = CLOUD.mat.uniforms;
  const dry = th.grass && (th.grass === '#b49456' || (th.trees && (th.trees[0] === 'bush' || th.trees[0] === 'olive')));
  u.uCover.value = th.night ? 0 : th.rain ? 0.95 : dry ? 0.3 : th.trees && th.trees[0] === 'palm' ? 0.42 : 0.52;
  u.uDark.value = th.rain ? 0.55 : 0;
  u.uSun.value.set(...th.sun.dir).normalize(); u.uSunCol.value.set(th.sun.c);
  u.uAmb.value.set(th.rain ? '#7d8790' : th.sky[1]).lerp(new THREE.Color('#c8d4e2'), th.rain ? 0 : 0.6).multiplyScalar(th.rain ? 0.8 : 0.8);
  CLOUD.mat.defines.STEPS = save.q === 2 ? 24 : 14; CLOUD.mat.needsUpdate = true;
  CLOUD.ready = false; CLOUD.row = 0;
}
function cloudPass(r0, r1) {   // dibuja solo unas filas de la textura (para no dar tirones)
  const rt = CLOUD.rt, y0 = Math.floor(rt.height * r0), y1 = Math.ceil(rt.height * r1);
  rt.scissor.set(0, y0, rt.width, y1 - y0); rt.scissorTest = true;
  fsPass(CLOUD.mat, rt); rt.scissorTest = false;
}
function updateClouds(full) {
  if (!POST.ok || !CLOUD.mat || !skyMat || !skyMat.uniforms.tCloud) return;
  if (save.q === 0 || CLOUD.mat.uniforms.uCover.value <= 0) { skyMat.uniforms.uCloudOn.value = 0; return; }
  if (!POST.scene) return;
  const prev = renderer.getRenderTarget();
  CLOUD.t += 1 / 60; CLOUD.mat.uniforms.uT.value = CLOUD.t;
  if (full || !CLOUD.ready) { cloudPass(0, 1); CLOUD.ready = true; }
  else { cloudPass(CLOUD.row / CLOUD.rows, (CLOUD.row + 1) / CLOUD.rows); CLOUD.row = (CLOUD.row + 1) % CLOUD.rows; }
  renderer.setRenderTarget(prev);
  skyMat.uniforms.tCloud.value = CLOUD.rt.texture; skyMat.uniforms.uCloudOn.value = 1;
}

/* ---------- Iluminación global: el entorno real del circuito capturado en un cubemap (IBL) ---------- */
function captureEnv(pos) {
  try {
    const cubeRT = new THREE.WebGLCubeRenderTarget(save.q === 2 ? 256 : 128, { type: THREE.HalfFloatType });
    const cc = new THREE.CubeCamera(1, 6000, cubeRT); cc.position.set(pos[0], pos[1], pos[2]);
    const fog = scene.fog; scene.fog = null;
    cc.update(renderer, scene);
    scene.fog = fog;
    const rt = pmrem.fromCubemap(cubeRT.texture);
    cubeRT.dispose();
    if (envRT) envRT.dispose();
    envRT = rt; scene.environment = rt.texture;
    scene.environmentIntensity = theme.night ? 0.8 : 1.05;
    return true;
  } catch (e) { return false; }
}
