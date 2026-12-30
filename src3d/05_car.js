/* ===== COCHES 3D generados por código ===== */
const MAT = {};
function baseMats() {
  if (MAT.glass) return MAT;
  MAT.glass = new THREE.MeshPhysicalMaterial({ color: '#0b0f15', metalness: 0.1, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6 });
  MAT.black = new THREE.MeshStandardMaterial({ color: '#101010', roughness: 0.55, metalness: 0.2 });
  const cc = mkCanvas(64, 64), cg = cc.getContext('2d');
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { cg.fillStyle = (x + y) % 2 ? '#1c1c1c' : '#2e2e2e'; cg.fillRect(x * 8, y * 8, 8, 8); }
  const ct = new THREE.CanvasTexture(cc); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(4, 4); ct.colorSpace = THREE.SRGBColorSpace;
  MAT.carbon = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.35, metalness: 0.4 });
  MAT.rubber = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.92 });
  MAT.rim = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 1, roughness: 0.22 });
  MAT.rimDark = new THREE.MeshStandardMaterial({ color: '#2a2c30', metalness: 0.9, roughness: 0.3 });
  MAT.chrome = new THREE.MeshStandardMaterial({ color: '#e8e8e8', metalness: 1, roughness: 0.08 });
  MAT.head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e8f2ff', emissiveIntensity: 1.6, roughness: 0.2 });
  MAT.caliper = new THREE.MeshStandardMaterial({ color: '#d4141c', roughness: 0.5 });
  const pc = mkCanvas(256, 56), pg = pc.getContext('2d');
  pg.fillStyle = '#f4f4f0'; pg.fillRect(0, 0, 256, 56); pg.fillStyle = '#1d4fb8'; pg.fillRect(0, 0, 26, 56);
  pg.fillStyle = '#111'; pg.font = '700 38px system-ui, sans-serif'; pg.textAlign = 'center'; pg.textBaseline = 'middle'; pg.fillText('2026 GPX', 141, 30);
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  MAT.plate = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.5 });
  MAT.blob = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  return MAT;
}
const paintCache = {};
function paintMat(color) {
  return paintCache[color] || (paintCache[color] = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }));
}
// une varias piezas con el mismo material en una sola malla (menos trabajo para el móvil)
function mergeParts(parts) {
  let n = 0; for (const p of parts) n += (p.g.index ? p.g.index.count : p.g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const p of parts) {
    const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()); g.applyMatrix4(p.m);
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv;
    pos.set(P.array, o * 3); if (Nn) nor.set(Nn.array, o * 3); if (U) uv.set(U.array, o * 2);
    o += P.count; g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const carGeoCache = {};
function sculptCar(g, S) {
  const p = g.attributes.position, sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x / S.hL, zn = Math.abs(z) / S.W;
    const plan = 1 - 0.13 * Math.pow(Math.abs(u), S.ang ? 6 : 3.2) * (u > 0 ? 1.25 : 0.85);   // morro y cola más estrechos
    const tumble = 1 - (S.ang ? 0.1 : 0.16) * sm(0.5, S.roof, y);                              // laterales que se recogen hacia arriba
    const flare = 1 + 0.055 * sm(0.25, 0.45, y) * (1 - sm(0.62, 0.8, y)) * (Math.exp(-Math.pow((x - S.fx) / 0.55, 2)) + Math.exp(-Math.pow((x - S.rx) / 0.6, 2)) * 1.25);
    z *= plan * tumble * flare;
    if (y > 0.5) y -= (S.ang ? 0.03 : 0.06) * zn * zn * sm(0.5, 0.75, y);                       // capó y techo abombados
    p.setXYZ(i, x, y, z);
  }
  p.needsUpdate = true; g.computeVertexNormals();
}
function smoothGeo(g, ang) {   // normales suavizadas con ángulo de corte: curvas suaves sin manchas en las aristas
  const src = g.index ? g.toNonIndexed() : g.clone(), p = src.attributes.position, n = p.count, ct = Math.cos((ang || 48) * Math.PI / 180);
  const fn = new Float32Array(n * 3), key = new Array(n), groups = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < n; f += 3) {
    a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1); c.fromBufferAttribute(p, f + 2);
    const nn = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)); const ar = nn.length(); if (ar > 0) nn.multiplyScalar(1 / ar);
    for (let k = 0; k < 3; k++) { fn.set([nn.x * ar, nn.y * ar, nn.z * ar], (f + k) * 3); }
  }
  for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 500) + '_' + Math.round(p.getY(i) * 500) + '_' + Math.round(p.getZ(i) * 500); key[i] = k; (groups.get(k) || groups.set(k, []).get(k)).push(i); }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const ni = new THREE.Vector3(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]).normalize(); let sx = 0, sy = 0, sz = 0;
    for (const j of groups.get(key[i])) { const nj = new THREE.Vector3(fn[j * 3], fn[j * 3 + 1], fn[j * 3 + 2]); const l = nj.length(); if (l === 0) continue; if (nj.x * ni.x + nj.y * ni.y + nj.z * ni.z >= ct * l) { sx += nj.x; sy += nj.y; sz += nj.z; } }
    const l = Math.hypot(sx, sy, sz) || 1; out[i * 3] = sx / l; out[i * 3 + 1] = sy / l; out[i * 3 + 2] = sz / l;
  }
  src.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return src;
}

// caja estrechada: de x0 a x1, ancho w0→w1, alto [yb0,yt0]→[yb1,yt1]
function tbox(x0, x1, w0, w1, yb0, yt0, yb1, yt1, seg) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg || 1, 1, seg || 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) + 0.5, top = p.getY(i) > 0, z = p.getZ(i);
    p.setXYZ(i, lerp(x0, x1, t), top ? lerp(yt0, yt1, t) : lerp(yb0, yb1, t), z * lerp(w0, w1, t));
  }
  g.computeVertexNormals(); return g;
}
function wheelSet(out, rx, fx, rF, rR, wF, wR, z, rimMat) {
  out.wheel = { rx, fx, r: rF, rR, z, rimDark: rimMat };
  out.tire = new THREE.CylinderGeometry(rF, rF, wF, 24).rotateX(Math.PI / 2);
  out.tireR = new THREE.CylinderGeometry(rR, rR, wR, 24).rotateX(Math.PI / 2);
  const rim = [{ g: new THREE.CylinderGeometry(rF * 0.62, rF * 0.62, 0.04, 20).rotateX(Math.PI / 2), m: new THREE.Matrix4().makeTranslation(0, 0, wF / 2 - 0.01) }];
  for (let k = 0; k < 6; k++) rim.push({ g: new THREE.BoxGeometry(0.03, rF * 1.15, 0.03), m: new THREE.Matrix4().makeRotationZ(k * Math.PI / 3).setPosition(0, 0, wF / 2) });
  out.rim = mergeParts(rim);
  out.rimR = out.rim;
}
function carGeometryF1(m) {
  const parts = { paint: [], paint2: [], black: [], carbon: [], chrome: [], light: [], helmet: [], visor: [] };
  const add = (k, g, mm) => parts[k].push({ g, m: mm || new THREE.Matrix4() });
  const M = (x, y, z, ry, rz, rx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1));
  const rx = -1.75, fx = 1.85;
  // morro y monocasco
  add('paint', tbox(1.25, 2.8, 0.42, 0.16, 0.2, 0.62, 0.14, 0.3, 2));
  add('paint', tbox(-0.45, 1.25, 0.8, 0.42, 0.12, 0.66, 0.2, 0.62, 2));
  // pontones laterales
  for (const sd of [-1, 1]) {
    add('paint', tbox(-1.15, 0.55, 0.3, 0.46, 0.12, 0.46, 0.12, 0.56, 2), M(0, 0, sd * 0.52));
    add('black', tbox(0.53, 0.56, 0.44, 0.44, 0.16, 0.52, 0.16, 0.52), M(0, 0, sd * 0.52));   // toma de aire
    add('paint2', tbox(-0.9, 0.45, 0.02, 0.02, 0.44, 0.48, 0.52, 0.56), M(0, 0, sd * 0.76));
  }
  // cubierta del motor y toma de aire sobre el piloto
  add('paint', tbox(-1.9, -0.45, 0.28, 0.8, 0.12, 0.5, 0.12, 0.92, 2));
  add('paint2', tbox(-1.2, -0.3, 0.06, 0.2, 0.86, 0.92, 0.88, 1.02));
  add('black', tbox(-0.32, -0.3, 0.18, 0.18, 0.82, 1.0, 0.82, 1.0));
  // fondo plano
  add('carbon', tbox(-1.75, 1.1, 1.5, 1.2, 0.05, 0.1, 0.05, 0.1));
  // alerón delantero: planos, placas y franja
  add('carbon', tbox(2.55, 2.98, 2.0, 2.0, 0.08, 0.12, 0.08, 0.12));
  add('paint2', tbox(2.5, 2.7, 1.9, 1.9, 0.15, 0.18, 0.15, 0.2));
  for (const sd of [-1, 1]) add('paint', new THREE.BoxGeometry(0.5, 0.24, 0.03), M(2.72, 0.18, sd * 1.0));
  // alerón trasero con DRS
  add('carbon', tbox(-2.28, -1.98, 1.04, 1.04, 0.78, 0.84, 0.82, 0.88));
  add('paint2', tbox(-2.0, -1.84, 1.04, 1.04, 0.9, 0.94, 0.95, 1.0));
  for (const sd of [-1, 1]) add('paint', new THREE.BoxGeometry(0.62, 0.5, 0.03), M(-2.05, 0.74, sd * 0.53));
  add('carbon', new THREE.BoxGeometry(0.1, 0.4, 0.05), M(-1.95, 0.6, 0));
  add('carbon', tbox(-2.25, -1.6, 0.9, 1.2, 0.08, 0.26, 0.05, 0.12));   // difusor
  add('light', new THREE.BoxGeometry(0.04, 0.1, 0.06), M(-2.0, 0.42, 0));
  // halo
  const halo = new THREE.TorusGeometry(0.34, 0.035, 8, 24, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
  add('black', halo, M(0.2, 0.86, 0, 0, 0, 0));
  add('black', new THREE.CylinderGeometry(0.03, 0.035, 0.3, 8), M(0.56, 0.74, 0, 0, -0.5));
  // piloto: casco con visera
  add('helmet', new THREE.SphereGeometry(0.15, 18, 14), M(-0.05, 0.8, 0));
  add('visor', new THREE.SphereGeometry(0.152, 18, 8, -0.9, 1.8, 1.25, 0.45), M(-0.05, 0.8, 0, 0));
  // retrovisores y brazos de suspensión
  for (const sd of [-1, 1]) {
    add('black', new THREE.BoxGeometry(0.1, 0.06, 0.16), M(0.55, 0.72, sd * 0.45));
    for (const [x, y] of [[fx, 0.42], [fx, 0.3]]) { const L0 = 0.62; add('black', new THREE.CylinderGeometry(0.018, 0.018, L0, 6).rotateX(Math.PI / 2), M(x - 0.08, y, sd * 0.48, 0.12 * sd)); }
    for (const [x, y] of [[rx, 0.42], [rx, 0.3]]) add('black', new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6).rotateX(Math.PI / 2), M(x + 0.05, y, sd * 0.55));
  }
  const out = {}; for (const k in parts) if (parts[k].length) out[k] = mergeParts(parts[k]);
  wheelSet(out, rx, fx, 0.36, 0.37, 0.3, 0.4, 0.8, true);
  return out;
}
function carGeometryKart(m) {
  const parts = { paint: [], paint2: [], black: [], chrome: [], helmet: [], visor: [], light: [], plate: [] };
  const add = (k, g, mm) => parts[k].push({ g, m: mm || new THREE.Matrix4() });
  const M = (x, y, z, ry, rz, rx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1));
  const rx = -0.5, fx = 0.55;
  // chasis tubular
  for (const sd of [-1, 1]) add('chrome', new THREE.CylinderGeometry(0.016, 0.016, 1.35, 6).rotateZ(Math.PI / 2), M(0.02, 0.09, sd * 0.3));
  add('chrome', new THREE.CylinderGeometry(0.016, 0.016, 1.1, 6).rotateX(Math.PI / 2), M(rx, 0.1, 0));
  add('chrome', new THREE.CylinderGeometry(0.016, 0.016, 1.0, 6).rotateX(Math.PI / 2), M(fx, 0.12, 0));
  add('black', tbox(-0.4, 0.5, 0.55, 0.45, 0.05, 0.08, 0.05, 0.08));     // bandeja
  // carenado delantero, pontones y parachoques trasero
  add('paint', tbox(0.62, 0.98, 1.05, 0.95, 0.06, 0.2, 0.06, 0.14, 2));
  add('paint2', tbox(0.32, 0.6, 0.42, 0.3, 0.12, 0.34, 0.1, 0.22));
  add('plate', new THREE.PlaneGeometry(0.22, 0.16).rotateY(Math.PI / 2).rotateZ(-0.6), M(0.5, 0.3, 0));
  for (const sd of [-1, 1]) add('paint', tbox(-0.32, 0.36, 0.14, 0.14, 0.06, 0.2, 0.06, 0.2), M(0, 0, sd * 0.6));
  add('black', tbox(-0.88, -0.66, 1.1, 1.15, 0.06, 0.2, 0.06, 0.2));
  // motor y escape
  add('chrome', new THREE.BoxGeometry(0.22, 0.22, 0.16), M(-0.42, 0.26, 0.34));
  add('black', new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8).rotateZ(Math.PI / 2), M(-0.55, 0.22, 0.46));
  // asiento, piloto y volante
  add('black', tbox(-0.42, -0.08, 0.42, 0.4, 0.08, 0.5, 0.08, 0.25));
  add('paint2', tbox(-0.32, -0.12, 0.38, 0.4, 0.3, 0.72, 0.3, 0.72), M(0, 0, 0, 0, 0.25));   // torso (mono)
  for (const sd of [-1, 1]) {
    add('paint2', tbox(-0.1, 0.48, 0.13, 0.11, 0.14, 0.32, 0.1, 0.24), M(0, 0, sd * 0.13));   // piernas
    add('paint2', new THREE.CylinderGeometry(0.045, 0.045, 0.42, 6).rotateZ(Math.PI / 2 - 0.5), M(0.0, 0.58, sd * 0.2, sd * 0.15));   // brazos
  }
  add('black', new THREE.TorusGeometry(0.13, 0.016, 6, 18).rotateY(Math.PI / 2).rotateZ(0.5), M(0.22, 0.5, 0));
  add('chrome', new THREE.CylinderGeometry(0.014, 0.014, 0.34, 6).rotateZ(-1.05), M(0.32, 0.38, 0));
  add('helmet', new THREE.SphereGeometry(0.15, 18, 14), M(-0.17, 0.92, 0));
  add('visor', new THREE.SphereGeometry(0.152, 18, 8, -0.9, 1.8, 1.25, 0.45), M(-0.17, 0.92, 0));
  const out = {}; for (const k in parts) if (parts[k].length) out[k] = mergeParts(parts[k]);
  wheelSet(out, rx, fx, 0.135, 0.14, 0.13, 0.2, 0.58, false);
  return out;
}
/* modelos de Kenney: se decodifican del bloque compacto de 05a_models.js */
let kenneyMat = null;
function kenneyMaterial() {
  if (kenneyMat) return kenneyMat;
  const img = new Image(); img.src = KENNEY_TEX;
  const t = new THREE.Texture(img); img.onload = () => { t.needsUpdate = true; };
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return (kenneyMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.05 }));
}
function carGeometryKenney(m) {
  const c = CARS[m], K = KENNEY[c.model], P = CLASSES[c.cls].P;
  const bin = Uint8Array.from(atob(K.data), ch => ch.charCodeAt(0)), dv = new DataView(bin.buffer); let o = 0;
  const xs = K.wheels.map(w => w.c[0]), tw = { gt: 2.0, f1: 2.0, kart: 1.4 }[c.cls];
  const k = Math.min(P.L / (Math.max(...xs) - Math.min(...xs)), tw / (K.bb[3] - K.bb[2])), S = K.S * k / 32767;
  const readGeo = (nIdx) => {
    const n = dv.getUint32(o, true); o += 4;
    const pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { pos[i] = dv.getInt16(o, true) * S; o += 2; }
    const nor = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { nor[i] = dv.getInt8(o) / 127; o += 1; }
    if ((n * 3) % 2) o += 1;
    const uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { uv[i] = dv.getUint16(o, true) / 65535; o += 2; }
    const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 3), ua = new THREE.BufferAttribute(uv, 2), out = [];
    for (let q = 0; q < nIdx; q++) {
      const ni = dv.getUint32(o, true); o += 4; const idx = new Uint16Array(ni); for (let i = 0; i < ni; i++) { idx[i] = dv.getUint16(o, true); o += 2; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', ua); g.setIndex(new THREE.BufferAttribute(idx, 1)); out.push(g);
    }
    return out;
  };
  const [kpaint, kmap] = readGeo(2), kwheels = [];
  for (const w of K.wheels) {
    const [g] = readGeo(1), cx = w.c[0] * k, cy = w.c[1] * k, cz = w.c[2] * k;
    kwheels.push({ c: [cx, cy, cz], front: w.f, geo: g });
  }
  const bb = K.bb; c.st.len = (bb[1] - bb[0]) * k; c.st.wid = (bb[3] - bb[2]) * k; c.st.h = bb[4] * k;
  return { kpaint, kmap, kwheels, wheel: { r: K.wheels[0].c[1] * k, rx: Math.min(...xs) * k, fx: Math.max(...xs) * k, z: Math.abs(K.wheels[0].c[2]) * k } };
}
function carGeometry(m) {
  if (carGeoCache[m]) return carGeoCache[m];
  if (CARS[m].model && typeof KENNEY !== 'undefined' && KENNEY[CARS[m].model]) return (carGeoCache[m] = carGeometryKenney(m));
  if (CARS[m].st.f1) return (carGeoCache[m] = carGeometryF1(m));
  if (CARS[m].st.kart) return (carGeoCache[m] = carGeometryKart(m));
  const st = CARS[m].st, L = st.len, hL = L / 2, Wd = st.wid, nose = st.nose, roof = st.roof;
  const rx = -hL + 1.08, fx = hL - 1.2, wr = 0.37, bs = st.angular ? 0.06 : 0.1, xr = -hL - bs, xf = hL + bs;
  const parts = { paint: [], glass: [], black: [], carbon: [], chrome: [], head: [], plate: [], light: [] };
  const M = (x, y, z, ry, rz, rxx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rxx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1));
  const add = (k, g, m) => parts[k].push({ g, m: m || new THREE.Matrix4() });
  // perfil lateral de la carrocería con pasos de rueda
  const s = new THREE.Shape(), q = st.angular;
  s.moveTo(-hL + 0.12, 0.22);
  s.lineTo(rx - 0.52, 0.22); s.lineTo(rx - 0.52, 0.36); s.absarc(rx, 0.36, 0.52, Math.PI, 0, true); s.lineTo(rx + 0.52, 0.22);
  s.lineTo(fx - 0.5, 0.22); s.lineTo(fx - 0.5, 0.36); s.absarc(fx, 0.36, 0.5, Math.PI, 0, true); s.lineTo(fx + 0.5, 0.22);
  s.lineTo(hL - 0.12, 0.24);
  if (q) { s.lineTo(hL, nose - 0.06); s.lineTo(hL - 0.06, nose + 0.04); s.lineTo(hL - 0.9, nose + 0.2); s.lineTo(0.72, 0.78); s.lineTo(-0.5, 0.84); s.lineTo(-hL + 0.45, 0.79); s.lineTo(-hL + 0.02, 0.76); s.lineTo(-hL - 0.02, 0.48); }
  else { s.quadraticCurveTo(hL + 0.04, 0.26, hL, nose - 0.04); s.quadraticCurveTo(hL - 0.02, nose + 0.06, hL - 0.25, nose + 0.08); s.quadraticCurveTo(hL - 1.0, nose + 0.24, 0.72, 0.78); s.quadraticCurveTo(0.0, 0.86, -0.6, 0.86); s.quadraticCurveTo(-hL + 0.4, 0.85, -hL + 0.04, 0.77); s.quadraticCurveTo(-hL - 0.06, 0.64, -hL - 0.02, 0.46); }
  s.lineTo(-hL + 0.03, 0.3); s.lineTo(-hL + 0.12, 0.22);
  const depth = Wd - 0.26;
  const body = new THREE.ExtrudeGeometry(s, { depth, steps: 10, bevelEnabled: true, bevelThickness: 0.13, bevelSize: bs, bevelSegments: q ? 2 : 5, curveSegments: 22 });
  body.translate(0, 0, -depth / 2);
  add('paint', body);
  // habitáculo (cristal)
  const c = new THREE.Shape();
  c.moveTo(0.8, 0.74); c.lineTo(0.64, 0.8);
  if (q) { c.lineTo(-0.05, roof); c.lineTo(-0.75, roof - 0.03); c.lineTo(-hL + 0.95, 0.82); }
  else { c.quadraticCurveTo(0.2, roof + 0.02, -0.15, roof); c.quadraticCurveTo(-0.8, roof - 0.01, -hL + 0.95, 0.82); }
  c.lineTo(-hL + 0.95, 0.74); c.lineTo(0.8, 0.74);
  const cd = Wd * 0.6;
  const cab = new THREE.ExtrudeGeometry(c, { depth: cd, steps: 6, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 4, curveSegments: 16 });
  cab.translate(0, 0, -cd / 2); add('glass', cab);
  // techo pintado
  const r = new THREE.Shape(); r.moveTo(0.15, roof + 0.005); r.lineTo(-0.7, roof - 0.02); r.lineTo(-0.7, roof - 0.07); r.lineTo(0.15, roof - 0.05);
  const rd = cd * 0.92, rg = new THREE.ExtrudeGeometry(r, { depth: rd, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.05, bevelSegments: 3 });
  rg.translate(0, 0.045, -rd / 2); add('paint', rg);
  // tomas de aire laterales, retrovisores
  for (const sd of [-1, 1]) {
    add('black', new THREE.BoxGeometry(0.7, 0.16, 0.05), M(-0.55, 0.55, sd * (Wd / 2 - 0.035)));
    add('paint', new THREE.BoxGeometry(0.16, 0.11, 0.24), M(0.5, 0.9, sd * (cd / 2 + 0.3)));
    add('black', new THREE.BoxGeometry(0.06, 0.04, 0.2), M(0.52, 0.84, sd * (cd / 2 + 0.17)));
  }
  // trasera: difusor, rejilla, escapes, matrícula
  add('carbon', new THREE.BoxGeometry(0.5, 0.14, Wd * 0.84), M(xr + 0.2, 0.25, 0));
  for (let f = -3; f <= 3; f++) add('carbon', new THREE.BoxGeometry(0.45, 0.18, 0.025), M(xr + 0.18, 0.3, f * Wd * 0.11));
  add('black', new THREE.BoxGeometry(0.06, 0.2, Wd * 0.72), M(xr - 0.005, 0.44, 0));
  add('plate', new THREE.PlaneGeometry(0.52, 0.11).rotateY(-Math.PI / 2), M(xr - 0.04, 0.45, 0));
  const ex = st.exh === 'quad' ? [-0.3, -0.18, 0.18, 0.3] : st.exh === 'twin' ? [-0.6, 0.6] : [-0.08, 0.08];
  for (const e of ex) add('chrome', new THREE.CylinderGeometry(0.055, 0.055, 0.22, 14, 1, true).rotateZ(Math.PI / 2), M(xr - 0.06, 0.32, e));
  // pilotos traseros
  const lz = Wd / 2 - 0.25;
  if (st.lights === 'strip') { add('light', new THREE.BoxGeometry(0.05, 0.055, Wd * 0.86), M(xr, 0.64, 0)); }
  else if (st.lights === 'quad') { for (const z of [-lz, -lz + 0.22, lz - 0.22, lz]) add('light', new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18).rotateZ(Math.PI / 2), M(xr, 0.62, z)); }
  else if (st.lights === 'ring') { for (const z of [-lz + 0.05, lz - 0.05]) add('light', new THREE.TorusGeometry(0.095, 0.022, 8, 22).rotateY(Math.PI / 2), M(xr - 0.01, 0.62, z)); }
  else { for (const sd of [-1, 1]) { add('light', new THREE.BoxGeometry(0.05, 0.045, 0.5), M(xr, 0.66, sd * (lz - 0.12), sd * 0.12)); add('light', new THREE.BoxGeometry(0.05, 0.035, 0.28), M(xr, 0.58, sd * (lz - 0.05))); } }
  add('light', new THREE.BoxGeometry(0.03, 0.025, 0.36), M(-0.78, roof - 0.04, 0));
  // faros delanteros
  for (const sd of [-1, 1]) add('head', new THREE.BoxGeometry(0.32, 0.05, 0.42), M(xf - 0.28, nose + 0.08 + bs * 0.5, sd * (Wd / 2 - 0.33), sd * -0.12, -0.18));
  add('black', new THREE.BoxGeometry(0.1, 0.18, Wd * 0.55), M(xf - 0.02, 0.33, 0));
  // alerón
  if (st.wing) {
    add('carbon', new THREE.BoxGeometry(0.36, 0.045, Wd * 0.96), M(-hL + 0.28, 1.12, 0, 0, 0.06));
    for (const sd of [-1, 1]) { add('carbon', new THREE.BoxGeometry(0.07, 0.36, 0.04), M(-hL + 0.32, 0.94, sd * 0.45)); add('paint', new THREE.BoxGeometry(0.42, 0.18, 0.025), M(-hL + 0.28, 1.12, sd * Wd * 0.48)); }
  } else add('carbon', new THREE.BoxGeometry(0.2, 0.03, Wd * 0.8), M(xr + 0.1, 0.8, 0, 0, 0.12));
  const out = {};
  for (const k in parts) if (parts[k].length) out[k] = mergeParts(parts[k]);
  // esculpido: planta curvada, techo abombado, caída lateral y pasos de rueda marcados
  const sculpt = { hL, W: Wd / 2, rx, fx, roof, ang: !!q };
  for (const k in out) { sculptCar(out[k], sculpt); if (k === 'paint' || k === 'glass') out[k] = smoothGeo(out[k]); }
  out.wheel = { rx, fx, r: wr, z: Wd / 2 - 0.2 };
  out.tire = new THREE.CylinderGeometry(wr, wr, 0.3, 26).rotateX(Math.PI / 2);
  const rim = [{ g: new THREE.CylinderGeometry(wr * 0.68, wr * 0.68, 0.06, 22).rotateX(Math.PI / 2), m: new THREE.Matrix4().makeTranslation(0, 0, 0.13) }];
  for (let k = 0; k < 5; k++) rim.push({ g: new THREE.BoxGeometry(0.05, wr * 1.25, 0.04), m: new THREE.Matrix4().makeRotationZ(k * Math.PI * 2 / 5).setPosition(0, 0, 0.165) });
  rim.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10).rotateX(Math.PI / 2), m: new THREE.Matrix4().makeTranslation(0, 0, 0.17) });
  out.rim = mergeParts(rim);
  out.caliper = new THREE.BoxGeometry(0.16, 0.22, 0.06).translate(0.16, 0.14, 0.11);
  return (carGeoCache[m] = out);
}
function buildCar(m, color, opts) {
  baseMats();
  const G = carGeometry(m), car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const lightMat = new THREE.MeshStandardMaterial({ color: '#5a0006', emissive: '#ff1010', emissiveIntensity: 1.2, roughness: 0.3 });
  const lv = CARS[m].livery, c2 = lv ? lv[1] : '#ffffff';
  const mats = { paint: paintMat(color), paint2: paintMat(c2), helmet: paintMat(lv ? (color === lv[0] ? lv[1] : color) : color), visor: MAT.glass, glass: MAT.glass, black: MAT.black, carbon: MAT.carbon, chrome: MAT.chrome, head: MAT.head, plate: MAT.plate, light: lightMat };
  for (const k in mats) if (G[k]) { const me = new THREE.Mesh(G[k], mats[k]); me.castShadow = k !== 'light' && k !== 'plate' && k !== 'head' && k !== 'visor'; me.receiveShadow = k === 'paint'; body.add(me); }
  const wheels = [], dark = CARS[m].st.angular || G.wheel.rimDark;
  if (G.kwheels) {
    const km = kenneyMaterial();
    for (const [g, mt] of [[G.kpaint, mats.paint], [G.kmap, km]]) { const me = new THREE.Mesh(g, mt); me.castShadow = true; me.receiveShadow = true; body.add(me); }
    for (const w of G.kwheels) {
      const pivot = new THREE.Group(); pivot.position.set(w.c[0], w.c[1], w.c[2]);
      const spin = new THREE.Group(); pivot.add(spin); const me = new THREE.Mesh(w.geo, km); me.castShadow = true; spin.add(me);
      car.add(pivot); wheels.push({ pivot, spin, front: w.front });
    }
  }
  else for (const [x, front] of [[G.wheel.rx, false], [G.wheel.fx, true]]) for (const sd of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(x, front ? G.wheel.r : (G.wheel.rR || G.wheel.r), sd * G.wheel.z);
    const spin = new THREE.Group(); pivot.add(spin);
    const t = new THREE.Mesh(!front && G.tireR ? G.tireR : G.tire, MAT.rubber); t.castShadow = true; spin.add(t);
    const rm = new THREE.Mesh(G.rim, dark ? MAT.rimDark : MAT.rim); if (sd < 0) rm.rotation.y = Math.PI; spin.add(rm);
    if (G.caliper) { const cal = new THREE.Mesh(G.caliper, MAT.caliper); if (sd < 0) cal.rotation.y = Math.PI; pivot.add(cal); }
    car.add(pivot); wheels.push({ pivot, spin, front });
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(CARS[m].st.len + 0.9, CARS[m].st.wid + 0.8).rotateX(-Math.PI / 2), MAT.blob);
  blob.position.y = 0.04; blob.renderOrder = 1; car.add(blob);
  car.userData = { body, wheels, lightMat, m, wr: G.wheel.r };
  return car;
}
function setBrake(car, on, night) { car.userData.lightMat.emissiveIntensity = on ? 5 : (night ? 2 : 1.2); }

function carColor(m) { const c = CARS[m]; return save.colors[m] != null ? PAINT[save.colors[m]] : (c.livery ? c.livery[0] : PAINT[c.paint]); }
