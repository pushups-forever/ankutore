// 架空チームのオープンホイール車とヘルメットを、図形だけで組み立てる。前が +x、上が +y、右が +z。
import * as THREE from 'three';
import { mergeGeometries } from './../vendor/jsm/utils/BufferGeometryUtils.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// 断面をつないだ立体。uv は u=前後, v=上(0)から下(1)
function loft(secs, seg = 28, cz = 0, capF = true, capB = true) {
  const pos = [], uv = [], idx = [], R = seg + 1;
  const fine = [];
  for (let i = 0; i < secs.length - 1; i++) for (let q = 0; q < 5; q++) {
    const a = secs[Math.max(0, i - 1)], b = secs[i], c = secs[i + 1], d = secs[Math.min(secs.length - 1, i + 2)], t = q / 5, o = {};
    for (const k of ['x', 'y', 'w', 'u', 'd', 'n', 'z']) { const [p0, p1, p2, p3] = [a, b, c, d].map(s => s[k] ?? (k === 'n' ? 2.6 : 0)); o[k] = .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); }
    o.x = b.x + (c.x - b.x) * t; fine.push(o);
  }
  fine.push({ n: 2.6, z: 0, ...secs[secs.length - 1] });
  for (const s of fine) for (let j = 0; j <= seg; j++) {
    const a = j / seg * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a), e = 2 / Math.max(1.6, s.n);
    pos.push(s.x, s.y + Math.sign(cs) * Math.abs(cs) ** e * (cs > 0 ? s.u : s.d), cz + s.z + Math.sign(sn) * Math.abs(sn) ** e * Math.max(.002, s.w));
    uv.push((s.x + 2.75) / 5.5, 1 - Math.abs(j / seg * 2 - 1));
  }
  for (let i = 0; i < fine.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * R + j, b = a + R; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const cap = (i, f) => { const c = pos.length / 3, s = fine[i]; pos.push(s.x, s.y, cz + s.z); uv.push((s.x + 2.75) / 5.5, .5); for (let j = 0; j < seg; j++) f ? idx.push(c, i * R + j + 1, i * R + j) : idx.push(c, i * R + j, i * R + j + 1); };
  if (capF) cap(0, true); if (capB) cap(fine.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // 継ぎ目の法線をそろえる
  const n = g.attributes.normal; for (let i = 0; i < fine.length; i++) { const a = i * R, b = a + seg, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return orient(g);
}
// 面の向きを外向きにそろえる
function orient(g) {
  const p = g.attributes.position, ix = g.index.array; let vol = 0; const a = V(), b = V(), c = V();
  for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]); vol += a.dot(b.cross(c)); }
  if (vol < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } const n = g.attributes.normal; g.computeVertexNormals(); }
  return g;
}
// 翼: fn(t:-1..1) => {x,y,z,chord,ang}
function wing(fn, thick = .012, n = 28, camber = .16) {
  const prof = [[0, 0], [.08, .7], [.35, 1], [.7, .7], [1, .05], [.7, -.25], [.35, -.5], [.08, -.5]], P = prof.length, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * 2 - 1, s = fn(t), ca = Math.cos(s.ang), sa = Math.sin(s.ang);
    for (const [u, h] of prof) { const lx = -u * s.chord, ly = h * thick - camber * s.chord * 4 * u * (1 - u) * .5; pos.push(s.x + lx * ca, s.y + ly - lx * sa, s.z); uv.push((s.x + lx + 2.75) / 5.5, .3); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < P; j++) { const a = i * P + j, b = i * P + (j + 1) % P, c = a + P, d = b + P; idx.push(a, b, c, c, b, d); }
  for (const i of [0, n]) for (let j = 1; j < P - 1; j++) i ? idx.push(i * P, i * P + j, i * P + j + 1) : idx.push(0, j + 1, j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return orient(g);
}
function plate(pts, z, th = .014, lean = 0) {    // 側面形 [x,y]
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, z - th / 2); if (lean) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getY(i) - pts[0][1]) * lean); }
  const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (g.attributes.position.getX(i) + 2.75) / 5.5, .3); return g;
}
function rod(a, b, r = .014, flat = 1) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 8); g.scale(flat, 1, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); return g;
}
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const ell = (rx, ry, rz, x, y, z) => { const g = new THREE.SphereGeometry(1, 24, 14); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const merge = gs => mergeGeometries(gs.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));

function livery(car) {           // 横=前後(右が前), 縦=上から下
  return canvasTex(1024, 512, (g, W, H) => {
    g.fillStyle = car.a; g.fillRect(0, 0, W, H); g.lineJoin = 'miter';
    const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)); g.fill(); };
    if (car.pattern === 'wave') for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (.40 + k * .17 + .11 * Math.sin(x / W * 7 + k * .7) + (x / W) * .12)); g.lineTo(W, H); g.fillStyle = [car.c, car.b, car.a][k]; g.fill(); }
    if (car.pattern === 'slash') { poly(car.b, [0, .3], [.62, .3], [.42, 1], [0, 1]); for (let k = 0; k < 4; k++) poly(car.b, [.68 + k * .055, 0], [.70 + k * .055, 0], [.5 + k * .055, 1], [.47 + k * .055, 1]); poly(car.c, [0, .86], [1, .86], [1, 1], [0, 1]); }
    if (car.pattern === 'bolt') { poly(car.b, [0, 0], [.34, 0], [.40, .42], [.33, .42], [.47, 1], [0, 1]); poly(car.c, [.34, 0], [.355, 0], [.425, .42], [.345, .42], [.485, 1], [.47, 1], [.33, .42], [.40, .42]); poly(car.b, [.5, .8], [1, .7], [1, 1], [.5, 1]); }
    if (car.pattern === 'shard') { const r = (a => () => (a = a * 16807 % 2147483647) / 2147483647)(77); for (let k = 0; k < 46; k++) { const x = r() * .75, y = .15 + r() * .85, s = .05 + r() * .11; poly(r() < .65 ? car.b : car.c, [x, y], [x + s, y - s * 1.1], [x + s * .5, y + s * 1.4]); } poly(car.c, [0, .88], [1, .8], [1, 1], [0, 1]); }
    if (car.pattern === 'grid') { g.strokeStyle = car.b; g.lineWidth = 5; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(W * (.04 + k * .045), 0); g.lineTo(W * (.12 + k * .06), H * .55); g.lineTo(W * (.02 + k * .05), H); g.stroke(); } poly(car.b, [.55, .5], [1, .36], [1, .43], [.55, .62]); poly(car.c, [.55, .66], [1, .47], [1, .49], [.55, .69]); }
    if (car.pattern === 'band') { poly(car.b, [.12, 0], [.30, 0], [.22, 1], [.04, 1]); poly(car.c, [.31, 0], [.33, 0], [.25, 1], [.23, 1]); poly(car.b, [.80, 0], [.86, 0], [.86, 1], [.78, 1]); poly(car.c, [0, .9], [1, .9], [1, 1], [0, 1]); }
  });
}
let shared;
function sharedParts() {
  if (shared) return shared;
  const carbonMap = canvasTex(64, 64, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1b1c1f' : '#26282c'; g.fillRect(x * 8, y * 8, 8, 8); } }); carbonMap.wrapS = carbonMap.wrapT = 1000; carbonMap.repeat.set(30, 30);
  const S = shared = {
    carbon: new THREE.MeshPhysicalMaterial({ map: carbonMap, roughness: .42, metalness: .25, clearcoat: .5, clearcoatRoughness: .25 }),
    black: new THREE.MeshStandardMaterial({ color: '#08090b', roughness: .8 }),
    metal: new THREE.MeshStandardMaterial({ color: '#8b8f98', roughness: .28, metalness: .95 }),
    visor: new THREE.MeshPhysicalMaterial({ color: '#10131c', roughness: .06, metalness: .8, clearcoat: 1 }),
    rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .05 }),
    wheels: {}
  };
  const paint = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { k.set(fn(p.getX(i), p.getY(i), p.getZ(i))); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  for (const [key, w, r] of [['f', .33, .36], ['r', .43, .365]]) {
    const h = w / 2, L = p => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 44); g.rotateX(Math.PI / 2); return g.toNonIndexed(); };
    const tyre = paint(L([[.235, -h * .92], [.30, -h], [.338, -h * .95], [r - .006, -h * .78], [r, -h * .5], [r + .001, 0], [r, h * .5], [r - .006, h * .78], [.338, h * .95], [.30, h], [.235, h * .92]]), () => '#17181a');
    const band = side => paint(L([[.292, side * (h + .0035)], [.318, side * (h + .002)]]), () => '#f2c230');
    const rim = side => paint(L([[.236, side * h * .92], [.225, side * h * .70], [.10, side * h * .55], [.05, side * h * .62], [.001, side * h * .66]]), () => '#33363d');
    const parts = [tyre, band(1), band(-1), rim(1), rim(-1)];
    for (const sd of [1, -1]) { for (let k = 0; k < 10; k++) { const b = new THREE.BoxGeometry(.15, .022, .02).toNonIndexed(); b.translate(.145, 0, sd * h * .66); b.rotateZ(k / 10 * Math.PI * 2); parts.push(paint(b, () => '#9aa0ab')); } const nut = new THREE.CylinderGeometry(.035, .04, .05, 12).toNonIndexed(); nut.rotateX(Math.PI / 2); nut.translate(0, 0, sd * h * .7); parts.push(paint(nut, () => '#d8433b')); }
    for (const g of parts) g.deleteAttribute('uv');
    S.wheels[key] = mergeGeometries(parts); S.wheels[key].computeVertexNormals && S.wheels[key];
  }
  S.disc = new THREE.TorusGeometry(.17, .03, 6, 24);
  S.shadow = canvasTex(128, 64, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.max(Math.abs(x / w - .5) * 2, Math.abs(y / h - .5) * 2), a = Math.max(0, Math.min(1, (1 - d) * 3.2)); im.data[(y * w + x) * 4 + 3] = a * a * 120; } g.putImageData(im, 0, 0); });
  return S;
}

export function helmetTex(d) {
  return canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = d.a; g.fillRect(0, 0, W, H); const c = d.c.length === 4 ? d.c : d.c;
    g.fillStyle = d.b;
    if (d.style === 0) { g.fillRect(0, H * .16, W, H * .10); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(W * k / 4, H); g.lineTo(W * (k + .5) / 4, H * .34); g.lineTo(W * (k + 1) / 4, H); g.fill(); } }
    if (d.style === 1) for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(W * k / 8, 0); g.lineTo(W * (k + .5) / 8, 0); g.lineTo(W * (k + 1.3) / 8, H); g.lineTo(W * (k + .8) / 8, H); g.fill(); }
    if (d.style === 2) { g.fillRect(0, 0, W, H * .26); g.fillStyle = c; g.fillRect(0, H * .26, W, 8); g.fillStyle = d.b; g.fillRect(0, H * .72, W, H * .12); }
    if (d.style === 3) for (let k = 0; k < 40; k++) { const x = (k * 137) % W, y = (k * 71) % H, s = 16 + (k * 13) % 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 1.8, y + s * .4); g.lineTo(x + s * .6, y + s); g.fill(); }
    if (d.style === 4) for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (.06 + k * .2) + 10 * Math.sin(x / W * Math.PI * 8 + k)); for (let x = W; x >= 0; x -= 8) g.lineTo(x, H * (.14 + k * .2) + 10 * Math.sin(x / W * Math.PI * 8 + k)); g.fill(); }
    g.fillStyle = c; g.fillRect(0, H * .60, W, 5);
  });
}
export function buildHelmet(drv) {
  const S = sharedParts(), g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * .86; pts.push(new THREE.Vector2(Math.sin(a) * .135, Math.cos(a) * .15)); }
  const sh = new THREE.LatheGeometry(pts, 36); sh.scale(1.14, 1, 1);
  { const p = sh.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (x > .05 && y < -.02) p.setX(i, x + .025 * Math.min(1, (-.02 - y) * 14)); } sh.computeVertexNormals(); }
  const m = new THREE.Mesh(sh, new THREE.MeshPhysicalMaterial({ map: helmetTex(drv), roughness: .3, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide })); m.castShadow = true;
  const vz = new THREE.SphereGeometry(.142, 28, 12, Math.PI - 1.15, 2.3, 1.22, .52); vz.scale(1.12, 1.06, 1);
  const v = new THREE.Mesh(vz, S.visor); g.add(m, v); return g;
}

export function buildCar(car, drv, num = 1, detail = 1) {
  const S = sharedParts(), sh = car.shape, G = new THREE.Group(), body = new THREE.Group(); G.add(body);
  const paintM = new THREE.MeshPhysicalMaterial({ map: livery(car), roughness: .34, metalness: .18, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.15 });
  const accM = new THREE.MeshPhysicalMaterial({ color: car.b, roughness: .35, clearcoat: 1, clearcoatRoughness: .06 });
  const P = [], C = [], A = [], B = [], M = [];
  const nw = sh.nose, pd = sh.pod;
  // ノーズとモノコック
  P.push(loft([
    { x: 2.60, y: .235, w: .085 * nw, u: .03, d: .025 }, { x: 2.50, y: .245, w: .115 * nw, u: .05, d: .04 }, { x: 2.1, y: .30, w: .14 * nw, u: .075, d: .06, n: 3 },
    { x: 1.6, y: .385, w: .185 * (nw + 1) / 2, u: .115, d: .11, n: 3.2 }, { x: 1.1, y: .43, w: .25, u: .16, d: .19, n: 3.4 }, { x: .7, y: .44, w: .31, u: .19, d: .25, n: 3.4 },
    { x: .2, y: .43, w: .365, u: .215, d: .27, n: 3.2 }, { x: -.4, y: .42, w: .38, u: .25, d: .27, n: 3 }, { x: -1.1, y: .40, w: .28, u: .22, d: .25, n: 2.6 }, { x: -1.8, y: .37, w: .16, u: .16, d: .16 }, { x: -2.25, y: .36, w: .09, u: .09, d: .08 }]));
  // エアボックスとエンジンカバー
  P.push(loft([
    { x: -.42, y: .87, w: .125, u: .115, d: .13, n: 2.4 }, { x: -.55, y: .85, w: .155, u: .15, d: .25, n: 2.4 }, { x: -.95, y: .72, w: .17, u: .235, d: .3, n: 2.2 },
    { x: -1.45, y: .57, w: .13, u: .235, d: .3, n: 2 }, { x: -1.95, y: .46, w: .085, u: .17, d: .2, n: 2 }, { x: -2.25, y: .40, w: .05, u: .10, d: .1, n: 2 }]));
  B.push(ell(.02, .085, .095, -.415, .875, 0));
  P.push(plate([[-.95, .90], [-1.35, .86 + sh.fin * .09], [-1.95, .80 + sh.fin * .10], [-2.03, .52], [-1.5, .66]], 0, .012));
  // サイドポンツーン
  for (const s of [1, -1]) {
    P.push(loft([
      { x: .52, y: .46, w: .20 * pd, u: .125, d: .12, z: s * .55, n: 3.6 }, { x: .40, y: .455, w: .235 * pd, u: .155, d: .17, z: s * .545, n: 3.4 }, { x: .0, y: .43, w: .26 * pd, u: .17, d: .24, z: s * .52, n: 3.2 },
      { x: -.6, y: .40 - sh.drop * .5, w: .235 * pd, u: .15, d: .22, z: s * .47, n: 2.8 }, { x: -1.15, y: .32 - sh.drop * .5, w: .17 * pd, u: .12, d: .15, z: s * .36, n: 2.5 }, { x: -1.7, y: .24, w: .09, u: .07, d: .08, z: s * .25, n: 2.2 }], 24));
    B.push(ell(.015, .095, .165 * pd, .523, .465, s * .55));
    for (let k = 0; k < 5; k++) B.push(box(.10, .004, .13, -.42 - k * .13, .565 - k * .017 - sh.drop * (.12 + k * .09), s * (.45 - k * .012)));
    // ミラー
    A.push(ell(.055, .035, .095, .56, .73, s * .57)); C.push(rod(V(.56, .71, s * .52), V(.5, .58, s * .34), .009), rod(V(.52, .71, s * .6), V(.42, .60, s * .55), .007));
    // バージボード風の整流板
    C.push(plate([[1.02, .10], [.98, .36], [.62, .42], [.58, .10]], s * .43, .01, s * .15), plate([[.86, .08], [.82, .28], [.52, .30], [.5, .08]], s * .60, .008, s * .1));
    // 床の縁
    C.push(plate([[.55, .07], [.45, .14], [-1.1, .12], [-1.25, .07]], s * .80, .01, s * .25));
    // 前輪・後輪のアーム
    const fz = s * .66, rz = s * .60;
    for (const [ax, ay, bx, by] of [[1.98, .47, 1.76, .50], [1.38, .52, 1.74, .50], [1.98, .33, 1.76, .23], [1.38, .30, 1.74, .23], [1.55, .30, 1.72, .46]]) C.push(rod(V(ax, ay, s * .15), V(bx, by, fz), .013, 1.7));
    for (const [ax, ay, bx, by] of [[-1.38, .46, -1.74, .50], [-2.05, .44, -1.76, .50], [-1.32, .26, -1.74, .22], [-2.05, .25, -1.76, .22], [-1.45, .58, -1.72, .28]]) C.push(rod(V(ax, ay, s * .16), V(bx, by, rz), .014, 1.7));
    M.push(rod(V(-1.75, .36, s * .1), V(-1.75, .36, rz), .025));
    // ブレーキダクト
    C.push(box(.22, .28, .05, 1.75, .36, s * .635), box(.24, .30, .05, -1.75, .365, s * .55));
    // フロント翼端板と後ろ翼端板
    A.push(plate([[2.50, .07], [2.42, .18], [2.08, .25], [1.95, .24], [1.95, .06]], s * .965, .012, s * -.12));
    P.push(plate([[-2.06, .42], [-2.02, .90], [-2.10, .975], [-2.55, .985], [-2.58, .74], [-2.42, .42]], s * .485, .014));
    C.push(rod(V(-2.2, .40, s * .1), V(-2.28, .84, s * .09), .016, 2.4));
    B.push(ell(.15, .07, .12, -.12, .68, s * .20));  // 肩まわり
  }
  // 床
  { const f = new THREE.Shape(); f.moveTo(1.0, .22); f.lineTo(.62, .72); f.lineTo(.3, .80); f.lineTo(-1.15, .78); f.lineTo(-1.42, .52); f.lineTo(-2.25, .46); f.lineTo(-2.25, -.46); f.lineTo(-1.42, -.52); f.lineTo(-1.15, -.78); f.lineTo(.3, -.80); f.lineTo(.62, -.72); f.lineTo(1.0, -.22);
    const g = new THREE.ExtrudeGeometry(f, { depth: .025, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, .085, 0); C.push(g);
    for (let k = -3; k <= 3; k++) C.push(plate([[-1.8, .07], [-2.42, .26], [-2.42, .10], [-2.2, .07]], k * .125, .008)); }
  // フロントウイング
  const fw = k => t => { const a = Math.abs(t), z = t * .955; return { z, x: 2.56 - k * .115 - a * a * .19, y: .085 + k * .036 + (1 - a) ** 1.6 * .05 * (k ? 1 : .3) + a ** 6 * .02, chord: (.17 - k * .008) * (1 - .25 * a * a) * (k && a < .13 ? .45 : 1), ang: -(.10 + k * .16) * (1 - .35 * a) }; };
  C.push(wing(fw(0), .012, 36), wing(fw(1), .010, 36)); A.push(wing(fw(2), .010, 36)); P.push(wing(fw(3), .009, 36));
  for (const s of [1, -1]) C.push(rod(V(2.45, .22, s * .06), V(2.45, .11, s * .07), .012, 3));
  // リアウイング
  C.push(wing(t => ({ z: t * .475, x: -2.12, y: .845 - .035 * (1 - t * t), chord: .27, ang: -.16 }), .016, 24));
  A.push(wing(t => ({ z: t * .475, x: -2.33, y: .915 - .012 * (1 - t * t), chord: .20, ang: -.52 }), .012, 24));
  C.push(wing(t => ({ z: t * .40, x: -2.18, y: .42, chord: .18, ang: -.3 }), .012, 14));
  // ハロー
  const halo = new THREE.CatmullRomCurve3([V(-.52, .74, .30), V(-.2, .885, .335), V(.2, .93, .30), V(.46, .925, .17), V(.55, .915, 0), V(.46, .925, -.17), V(.2, .93, -.30), V(-.2, .885, -.335), V(-.52, .74, -.30)]);
  { const g = new THREE.TubeGeometry(halo, 48, .027, 10); g.scale(1, 1, 1); C.push(g, rod(V(.55, .915, 0), V(.86, .60, 0), .021, 1.8)); }
  // コックピットの開口部とハンドル
  B.push(ell(.52, .045, .235, .06, .645, 0)); P.push(loft([{ x: -.10, y: .72, w: .29, u: .06, d: .1, n: 3 }, { x: -.3, y: .75, w: .28, u: .08, d: .12, n: 3 }, { x: -.6, y: .74, w: .2, u: .08, d: .12 }], 20));
  C.push(box(.07, .035, .05, -.50, 1.015, 0)); A.push(box(.05, .03, .16, -.50, 1.035, 0));
  const add = (gs, m, sh = true) => { const k = new THREE.Mesh(merge(gs), m); k.castShadow = sh; k.receiveShadow = true; body.add(k); return k; };
  add(P, paintM); add(C, S.carbon); add(A, accM); add(B, S.black, false); add(M, S.metal, false);
  // 数字とチーム名
  const dark = c => { const k = new THREE.Color(c); return k.r * .3 + k.g * .6 + k.b * .1 < .3; };
  const decal = (w, h, tw, th, draw) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(tw, th, draw), transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false }));
  const numD = decal(.26, .20, 128, 96, (g, w, h) => { g.font = 'italic 900 86px "Arial Black",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.strokeStyle = dark(car.a) ? '#000' : '#fff'; g.fillStyle = dark(car.a) ? '#fff' : '#111'; g.strokeText(num, w / 2, h / 2); g.fillText(num, w / 2, h / 2); });
  numD.rotation.set(-Math.PI / 2, 0, 0); { const h = new THREE.Group(); h.add(numD); numD.rotation.z = -Math.PI / 2; h.position.set(1.72, .497, 0); h.rotation.z = -.17; body.add(h); }
  for (const s of [1, -1]) {
    const e = decal(.30, .24, 128, 96, (g, w, h) => { g.font = 'italic 900 84px "Arial Black",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = car.c; g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 7; g.strokeText(num, w / 2, h / 2); g.fillText(num, w / 2, h / 2); });
    e.position.set(-1.55, .80, s * .014); if (s < 0) e.rotation.y = Math.PI; e.scale.setScalar(.75); body.add(e);
    const w = decal(.40, .12, 256, 72, (g, W, H) => { g.font = 'italic 900 46px "Arial Black",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = car.c; g.fillText(car.code, W / 2, H / 2); });
    w.position.set(-2.34, .84, s * .502); if (s < 0) w.rotation.y = Math.PI; body.add(w);
  }
  // ドライバー
  const helm = buildHelmet(drv); helm.position.set(-.12, .83, 0); helm.scale.setScalar(.93); body.add(helm);
  // 雨用の尾灯
  const rain = new THREE.Mesh(new THREE.BoxGeometry(.03, .09, .07), new THREE.MeshBasicMaterial({ color: '#ff1a1a' })); rain.position.set(-2.44, .34, 0); body.add(rain);
  // 運転席用ハンドル
  const wheel = new THREE.Group(); { const m = new THREE.Mesh(merge([box(.03, .13, .24, 0, 0, 0), box(.045, .15, .04, 0, -.01, .125), box(.045, .15, .04, 0, -.01, -.125)]), S.carbon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.11, .06), new THREE.MeshBasicMaterial({ color: '#0f2430' })); scr.rotation.y = -Math.PI / 2; scr.position.set(-.017, .02, 0); wheel.add(m, scr); wheel.position.set(.42, .69, 0); wheel.rotation.order = 'ZXY'; wheel.rotation.z = -.35; wheel.scale.setScalar(.8); wheel.userData.scr = scr; body.add(wheel); }
  // 車輪
  const wheels = [], discM = new THREE.MeshBasicMaterial({ color: '#000' });
  for (const [x, z, k] of [[1.75, .80, 'f'], [1.75, -.80, 'f'], [-1.75, .755, 'r'], [-1.75, -.755, 'r']]) {
    const st = new THREE.Group(), w = new THREE.Mesh(S.wheels[k], S.rubber); w.castShadow = true; w.receiveShadow = true; st.position.set(x, .363, z); st.add(w);
    if (k === 'f') { const d = new THREE.Mesh(S.disc, discM); d.position.z = Math.sign(z) * .06; st.add(d); }
    G.add(st); wheels.push({ st, w, front: k === 'f' });
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 2.5), new THREE.MeshBasicMaterial({ map: S.shadow, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); blob.rotation.x = -Math.PI / 2; blob.position.y = .025; blob.renderOrder = 1; G.add(blob);
  return { group: G, body, wheels, wheel, helm, rain, discM, blob, paintM, dispose() { G.traverse(o => { if (o.isMesh && !Object.values(S.wheels).includes(o.geometry) && o.geometry !== S.disc) o.geometry.dispose(); }); paintM.map.dispose(); paintM.dispose(); accM.dispose(); } };
}
// 色つき名札などで使う
export { canvasTex, merge, box, rod, loft };
