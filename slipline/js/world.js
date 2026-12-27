// GPごとの景色。すべて計算で作るので画像ファイルは使わない。
import * as THREE from 'three';
import { mergeGeometries } from './../vendor/jsm/utils/BufferGeometryUtils.js';
import { canvasTex } from './carmodel.js';
import { PIT } from './track.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const col = c => new THREE.Color(c);

export const THEMES = {
  city: { top: '#050816', mid: '#101a3a', hor: '#39315e', sun: [.35, .85, .3], sunC: '#dfe8ff', sunI: 3.3, hemi: ['#8fa4e8', '#2a2838', 1.0], fog: ['#141a33', 250, 1900], cloud: .25, night: 1, exp: 1.05, env: .9,
    ground: ['#23262e', '#2c2f38'], verge: 'tarmac', kerb: ['#e8336d', '#f2f2f5'], hills: 0, bloom: .55 },
  coast: { top: '#1c62bd', mid: '#5fa6e6', hor: '#d4ebf7', sun: [-.5, .62, .55], sunC: '#fff0d2', sunI: 4.2, hemi: ['#b7dcff', '#8d8468', 1.0], fog: ['#c3dfee', 500, 3600], cloud: .35, exp: .92, env: .8,
    ground: ['#8b8d57', '#a89c6d'], verge: 'tarmac', kerb: ['#1390b8', '#ffffff'], hills: 85, bloom: .16 },
  alps: { top: '#2a72c9', mid: '#79b4ec', hor: '#e9f2f4', sun: [.62, .48, -.45], sunC: '#ffeac4', sunI: 4.0, hemi: ['#c4e0ff', '#61713f', 1.0], fog: ['#cfe2ee', 450, 4200], cloud: .45, exp: .92, env: .8,
    ground: ['#4f7d33', '#6d9440'], verge: 'grass', kerb: ['#d63a35', '#ffffff'], hills: 70, bloom: .16 },
  desert: { top: '#26376f', mid: '#c17f7c', hor: '#ffb468', sun: [-.86, .17, -.42], sunC: '#ffb26b', sunI: 4.4, hemi: ['#c99bb0', '#a8693c', 1.15], fog: ['#e2946a', 350, 3400], cloud: .5, exp: 1.0, env: .95,
    ground: ['#c98a50', '#dba363'], verge: 'sand', kerb: ['#ea7a21', '#fff4e2'], hills: 45, bloom: .32 },
  rain: { top: '#59646f', mid: '#7b8791', hor: '#a5afb5', sun: [.3, .8, -.4], sunC: '#dfe8f0', sunI: 1.3, hemi: ['#c3d0da', '#4c5a45', 1.55], fog: ['#98a4ab', 90, 1300], cloud: 1, exp: .95, env: .9,
    ground: ['#48633a', '#617244'], verge: 'grass', kerb: ['#2d6fa8', '#eef3f6'], hills: 95, bloom: .28 },
};

// なめらかな乱数
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ss(0, 1, x - i), v = ss(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= .5; } return s; };
function rng(seed) { let a = seed; return () => (a = a * 16807 % 2147483647) / 2147483647; }

function skyMat(t) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
    uniforms: { top: { value: col(t.top) }, mid: { value: col(t.mid) }, hor: { value: col(t.hor) }, sunC: { value: col(t.sunC) }, sun: { value: new THREE.Vector3(...t.sun).normalize() }, cloud: { value: t.cloud }, night: { value: t.night || 0 }, over: { value: t.cloud >= 1 ? 1 : 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,sunC,sun;uniform float cloud,night,over;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.8,y));
        float sd=max(dot(v,sun),0.);
        if(night<.5&&over<.5){c+=sunC*(pow(sd,900.)*14.+pow(sd,60.)*.35+pow(sd,7.)*.18);}
        if(v.y>.01){vec2 p=v.xz/(v.y+.14)*1.25;float f=fb(p+fb(p*1.7)*.6);float m=smoothstep(.62-cloud*.24,.86-cloud*.16,f)*smoothstep(.01,.16,v.y);
          vec3 lit=mix(hor*1.05,vec3(1.)*mix(1.,.16,night),.55)+sunC*pow(sd,6.)*.5*(1.-over);vec3 cc=mix(lit,lit*mix(.62,.5,over),smoothstep(.5,.95,fb(p*1.6+4.)));
          c=mix(c,cc,m*mix(.85,.75,over));}
        if(night>.5){vec2 g=floor(v.xz/(v.y+.2)*160.);c+=step(.9972,h(g))*h(g+3.)*smoothstep(.1,.5,v.y)*.8;}
        if(v.y<0.)c=mix(hor,hor*.5,smoothstep(0.,-.3,v.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

function ribbon(T, i0, i1, lats, ys, o = {}) {     // コースに沿った帯。lats/ys は横断面(i)=>配列
  const pos = [], uv = [], cl = [], idx = []; let m = 0; const st = o.step || 1;
  for (let q = i0; q <= i1; q += st) {
    const i = T.I(q), la = lats(i, q), hy = ys(i, q); m = la.length;
    for (let j = 0; j < m; j++) { pos.push(T.x[i] + T.rx[i] * la[j], T.y[i] + hy[j], T.z[i] + T.rz[i] * la[j]); uv.push(o.uAcross ? j / (m - 1) : la[j] / (o.us || 8), o.vScale ? q * T.ds / o.vScale : q * T.ds / 8); if (o.color) { const c = o.color(i, j, la[j]); cl.push(c.r, c.g, c.b); } }
  }
  const rows = pos.length / 3 / m; for (let r = 0; r < rows - 1; r++) for (let j = 0; j < m - 1; j++) { const a = r * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (o.color) g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setIndex(idx); g.computeVertexNormals();
  if (!o.wall) { const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i += 7) s += n.getY(i); if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); } }
  return g;
}
const noiseTex = (a, b, n, seed = 1, size = 256) => { const t = canvasTex(size, size, (g, w, h) => { const im = g.createImageData(w, h), r = rng(seed), A = col(a).convertLinearToSRGB(), B = col(b).convertLinearToSRGB(); for (let i = 0; i < w * h; i++) { const k = Math.pow(r(), n), q = i * 4; im.data[q] = mix(A.r, B.r, k) * 255; im.data[q + 1] = mix(A.g, B.g, k) * 255; im.data[q + 2] = mix(A.b, B.b, k) * 255; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
function colored(g, c, jit = 0, r = Math.random) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = col(c); for (let i = 0; i < n; i += 3) { const j = 1 + (r() - .5) * jit; for (let q = 0; q < 3; q++) a.set([k.r * j, k.g * j, k.b * j], (i + q) * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }
const BRANDS = ['SLIPLINE', 'HOSHI TYRES', 'LUMEN+', 'POLAR WORKS', 'NAMI AUDIO', 'KUMO CLOUD', 'TERRA OIL', 'MIKAN ENERGY'];
const BCOL = [['#111', '#fff'], ['#f3c51d', '#141414'], ['#0f6fd6', '#fff'], ['#e9f4f8', '#123a55'], ['#e6336a', '#fff'], ['#fff', '#6a3be0'], ['#12805c', '#fff'], ['#ff8126', '#1d120a']];

export function buildWorld(T, renderer, q = {}) {
  const t = THEMES[T.gp.theme], th = T.gp.theme, scene = new THREE.Scene(), R = rng(97 + T.gp.id.length * 31), up = [], disposables = [], lod = q.low ? .5 : 1;
  const wet = T.gp.wet, night = t.night || 0;
  const add = (g, m, o = {}) => { const k = new THREE.Mesh(g, m); k.receiveShadow = o.recv !== false; k.castShadow = !!o.cast; if (o.order) k.renderOrder = o.order; scene.add(k); return k; };
  // 空と映り込み
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), skyMat(t)); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  { const es = new THREE.Scene(), s2 = new THREE.Mesh(sky.geometry, sky.material); es.add(s2);
    const gd = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: col(t.ground[0]).multiplyScalar(night ? .5 : .8) })); gd.rotation.x = -Math.PI / 2; gd.position.y = -.7; es.add(gd);
    if (night) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, m = new THREE.Mesh(new THREE.BoxGeometry(.9, .25, .1), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7.4, 8) })); m.position.set(Math.cos(a) * 6, 3.4, Math.sin(a) * 6); m.lookAt(0, 0, 0); es.add(m); }
    const pm = new THREE.PMREMGenerator(renderer), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; scene.environment = pm.fromScene(es, .015).texture; renderer.toneMapping = tm; scene.environmentIntensity = t.env; pm.dispose(); }
  scene.fog = new THREE.Fog(col(t.fog[0]), t.fog[1], t.fog[2]);
  scene.add(new THREE.HemisphereLight(t.hemi[0], t.hemi[1], t.hemi[2]));
  const sun = new THREE.DirectionalLight(t.sunC, t.sunI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
  { const c = sun.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 10; c.far = 420; } scene.add(sun, sun.target); const sd = new THREE.Vector3(...t.sun).normalize();

  // 路面
  const asphalt = noiseTex(wet ? '#2b2e32' : night ? '#3a3b41' : '#4a4a4d', wet ? '#3a3e43' : night ? '#4b4c54' : '#626266', 1.6, 5);
  const roadM = new THREE.MeshStandardMaterial({ map: asphalt, vertexColors: true, roughness: wet ? .16 : night ? .62 : .86, metalness: wet ? .12 : 0, envMapIntensity: wet ? 1.3 : .7 });
  if (wet) { const pud = canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * 6.283, v = y / h * 6.283, f = fbm(8 + Math.cos(u) * 1.6 + Math.cos(v), 8 + Math.sin(u) * 1.6 + Math.sin(v) * 1.3, 4), k = ss(.38, .58, f), q = (y * w + x) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = mix(20, 210, k); im.data[q + 3] = 255; } g.putImageData(im, 0, 0); }, false); pud.wrapS = pud.wrapT = THREE.RepeatWrapping; pud.repeat.set(.5, .25); roadM.roughnessMap = pud; roadM.roughness = .55; }
  const hw = T.hw, lat9 = [-1, -.78, -.56, -.34, -.12, .12, .34, .56, .78, 1].map(v => v * hw);
  add(ribbon(T, 0, T.N, () => lat9, () => lat9.map(v => .02 - Math.abs(v) * .004), { us: 6, vScale: 6, color: (i, j, l) => { const d = Math.abs(l - T.line[i]), b = T.vmax[T.I(i + 6)] < T.vmax[T.I(i - 2)] - 1 ? .24 : .13; const k = 1 - Math.exp(-d * d / 5) * 0 - Math.exp(-d * d / 4) * b * (wet ? .5 : 1); return new THREE.Color(k, k, k); } }), roadM);
  const white = new THREE.MeshStandardMaterial({ color: '#e9e9ea', roughness: wet ? .3 : .7, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const s of [-1, 1]) add(ribbon(T, 0, T.N, () => [s * (hw - .28), s * (hw - .10)], () => [.022, .022]), white);
  // 縁石
  { const kt = canvasTex(8, 64, (g) => { g.fillStyle = t.kerb[0]; g.fillRect(0, 0, 8, 32); g.fillStyle = t.kerb[1]; g.fillRect(0, 32, 8, 32); }); kt.wrapS = kt.wrapT = THREE.RepeatWrapping; const km = new THREE.MeshStandardMaterial({ map: kt, roughness: wet ? .25 : .6 }), gs = [];
    for (const s of [-1, 1]) { let a = -1; const on = i => { let m = 0; for (let q = -5; q <= 5; q++) m = Math.max(m, Math.abs(T.k[T.I(i + q)])); return m > .0058; }; for (let i = 0; i <= T.N; i++) { const o = i < T.N && on(i); if (o && a < 0) a = i; if (!o && a >= 0) { if (i - a > 4) gs.push(ribbon(T, a, i, () => [s * (hw - .05), s * (hw + .35), s * (hw + .95), s * (hw + 1.1)], () => [.02, .06, .085, -.02], { vScale: 4, uAcross: 1 })); a = -1; } } }
    if (gs.length) add(mergeGeometries(gs), km); }
  // 路肩
  const vg = t.verge, vt = vg === 'tarmac' ? noiseTex(night ? '#2c2e36' : '#77756f', night ? '#393b45' : '#8d8a83', 1.5, 9) : vg === 'sand' ? noiseTex('#c08349', '#e0aa6d', 1.2, 9) : noiseTex(wet ? '#3c5630' : '#456f2c', wet ? '#587043' : '#7a9f49', 1.3, 9);
  const apron = (i, s) => { const w = s > 0 ? T.wr[i] : T.wl[i], k = T.k[i] * s; let o = 15; if (k > 0) o = Math.min(o, Math.max(1, .92 / k - w)); return [w, o]; };
  const vm = new THREE.MeshStandardMaterial({ map: vt, vertexColors: true, roughness: wet ? .5 : .95 });
  const stripe = vg === 'grass' ? (i => (i >> 2) % 2 ? .9 : 1.06) : (() => 1);
  for (const s of [-1, 1]) add(ribbon(T, 0, T.N, i => { const [w, o] = apron(i, s); return [s * (hw - .02), s * (w + .3), s * (w + .3 + o * .5), s * (w + .3 + o)]; }, i => [.012, -.03, -.4, -2.2], { us: 5, vScale: 5, color: (i, j) => { const k = stripe(i) * (night ? (j > 1 ? .55 : 1) : 1); return new THREE.Color(k, k, k); } }), vm);

  // 地形
  const near = []; for (let i = 0; i < T.N; i += 3) near.push(i);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
  const info = (x, z) => { let b = 0, d = 1e18; for (const i of near) { const e = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (e < d) { d = e; b = i; } } return { d: Math.sqrt(d), i: b, lat: (x - T.x[b]) * T.rx[b] + (z - T.z[b]) * T.rz[b] }; };
  const pz = T.pitSide;                               // ピット側(z方向)
  const height = (x, z, n = info(x, z)) => {
    const base = T.y[n.i] - 1.35, far = ss(45, 420, n.d); let h = 0;
    if (t.hills) { const f = fbm(x * .0032 + 7, z * .0032 + 3, 5); h = th === 'desert' ? (Math.abs(Math.sin(x * .006 + f * 5 + z * .003)) * .5 + f * .7) * t.hills * far : (f - .28) * 1.9 * t.hills * far + ss(300, 900, n.d) * t.hills * .8; }
    let y = base * (1 - far * .5) + h;
    if (th === 'coast') { const sea = ss(66, 120, z * pz); y = mix(y, -9, sea); }
    if (Math.abs(x) < 330 && z * pz > 0 && z * pz < 62) y = Math.min(y, -.9);
    return y;
  };
  { const M = 620, step = 11, nx = Math.ceil((x1 - x0 + 2 * M) / step), nz = Math.ceil((z1 - z0 + 2 * M) / step), pos = [], uv = [], cl = [], idx = [], A = col(t.ground[0]), B = col(t.ground[1]), rock = col(th === 'desert' ? '#a5633c' : wet ? '#5d6260' : '#85807a'), snow = col('#f3f7fb'), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 - M + i * step, z = z0 - M + j * step, n = info(x, z), y = height(x, z, n); pos.push(x, y, z); uv.push(x / 7, z / 7);
      c.copy(A).lerp(B, clamp(fbm(x * .012, z * .012, 3) * 2 - .5, 0, 1)); const sl = t.hills && n.d > 60 ? Math.abs(height(x + 6, z) - y) / 6 + Math.abs(height(x, z + 6) - y) / 6 : 0;
      c.lerp(rock, ss(.45, .95, sl)); if (th === 'alps') c.lerp(snow, ss(85, 120, y + fbm(x * .02, z * .02) * 25)); if (th === 'rain') c.lerp(col('#6d5a63'), ss(20, 60, y) * .5); if (night) c.multiplyScalar(mix(.8, .35, ss(30, 160, n.d))); cl.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1; idx.push(a, d, b, b, d, d + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: noiseTex('#c4c4c4', '#ffffff', 1, 21), roughness: 1 })); }
  // 遠景の山
  if (th === 'alps' || th === 'rain' || th === 'desert' || th === 'coast') { const pos = [], cl = [], idx = [], n = 180, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = { alps: 430, rain: 260, desert: 150, coast: 330 }[th], lo = col({ alps: '#5d7f8f', rain: '#7c8a90', desert: '#b0654f', coast: '#7f9c9c' }[th]), hi = col({ alps: '#ffffff', rain: '#8d999e', desert: '#d98a62', coast: '#a9b9b4' }[th]);
    for (let r = 0; r < 5; r++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rad = 1500 + r * 190, sea = th === 'coast' && Math.sin(a) * pz > .12 ? 0 : 1, f = Math.abs(fbm(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9 + r * .35, 5) - .5) * 2, y = sea * (r === 0 ? -30 : H * [0, .28, .62, 1, .7][r] * (1.25 - f * 1.5)); pos.push(cx + Math.cos(a) * rad, y, cz + Math.sin(a) * rad); const k = col(lo).lerp(hi, th === 'alps' ? ss(120, 250, y) : ss(50, H, y)); cl.push(k.r, k.g, k.b); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); const fl = g.toNonIndexed(); fl.computeVertexNormals(); add(fl, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide, fog: true }), { recv: false }); }
  if (th === 'coast' || th === 'city') {              // 海
    const m = new THREE.MeshStandardMaterial({ color: th === 'city' ? '#0a1326' : '#0f6f9c', roughness: .12, metalness: .35, envMapIntensity: 1.3 });
    const nt = canvasTex(256, 256, (g, w, h) => { const im = g.createImageData(w, h), f = (x, y) => { let s = 0; for (const [a, b, p] of [[1, 2, 0], [3, 1, 1], [2, -4, 2], [5, 3, 4], [-4, 6, 1], [7, -2, 3]]) s += Math.sin((a * x + b * y) / w * 6.283 + p) / (Math.abs(a) + Math.abs(b)) * 2; return s; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; im.data[q] = 128 + (f(x + 1, y) - f(x - 1, y)) * 420; im.data[q + 1] = 128 + (f(x, y + 1) - f(x, y - 1)) * 420; im.data[q + 2] = 255; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); }, false); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(260, 260); m.normalMap = nt; m.normalScale.set(.35, .35);
    const s = add(new THREE.PlaneGeometry(7000, 7000), m, { recv: false }); s.rotation.x = -Math.PI / 2; s.position.y = th === 'city' ? -9 : -3; up.push(dt => { nt.offset.x += dt * .02; nt.offset.y += dt * .013; }); }

  // 壁とフェンス
  const inPitGap = q => { const p = T.signed(q * T.ds); return (p > -PIT.in - 14 && p < -PIT.in + PIT.taper + 6) || (p > PIT.out - PIT.taper - 6 && p < PIT.out + 14); };
  const wallT = canvasTex(1024, 64, (g, w, h) => { g.fillStyle = night ? '#c9ccd6' : '#d9d9d6'; g.fillRect(0, 0, w, h); g.fillStyle = t.kerb[0]; g.fillRect(0, h - 12, w, 12); g.fillStyle = 'rgba(0,0,0,.13)'; for (let k = 0; k < 16; k++) g.fillRect(k * 64, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.10)'; for (let k = 0; k < 60; k++) g.fillRect(R() * w, 20 + R() * 30, 20 + R() * 120, 1 + R() * 3); }); wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping;
  const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: .7, side: THREE.DoubleSide });
  const fenceT = canvasTex(64, 64, g => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(190,196,204,.75)'; g.lineWidth = 1.4; for (let k = 0; k <= 64; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 64); g.moveTo(0, k); g.lineTo(64, k); g.stroke(); } }); fenceT.wrapS = fenceT.wrapT = THREE.RepeatWrapping;
  const fenceM = new THREE.MeshStandardMaterial({ map: fenceT, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: .6 });
  { const gs = [], fs = [], ps = []; for (const s of [-1, 1]) { let a = -1; for (let q = 0; q <= T.N; q++) { const gap = q === T.N || (s === pz && inPitGap(q)); if (!gap && a < 0) a = q; if (gap && a >= 0) { const e = q === T.N ? T.N : q; const W = i => s > 0 ? T.wr[i] : T.wl[i];
      const wallG = ribbon(T, a, e, i => [s * W(i), s * W(i), s * (W(i) + .28)], () => [-.35, .95, .95], { wall: 1 }); { const u = wallG.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * .5, [0, .85, 1][i % 3]); } gs.push(wallG);
      const fc = th === 'city' || th === 'coast' ? () => true : i => { const p = T.signed(i * T.ds); return Math.abs(p) < 260; }; let f = -1; for (let k = a; k <= e; k++) { const o = k < e && fc(T.I(k)); if (o && f < 0) f = k; if (!o && f >= 0) { const g = ribbon(T, f, k, i => [s * (W(i) + .15), s * (W(i) + .15), s * (W(i) - .35)], () => [.95, 3.3, 3.9], { wall: 1 }); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 4, [0, 4, 5][i % 3]); fs.push(g); for (let z = f; z < k; z += 2) { const i = T.I(z), b = new THREE.BoxGeometry(.08, 3, .08); b.translate(T.x[i] + T.rx[i] * s * (W(i) + .2), T.y[i] + 1.9, T.z[i] + T.rz[i] * s * (W(i) + .2)); ps.push(b); } f = -1; } }
      a = -1; } } }
    add(mergeGeometries(gs), wallM, { cast: true }); if (fs.length) add(mergeGeometries(fs), fenceM, { order: 3, recv: false }); if (ps.length) add(mergeGeometries(ps), new THREE.MeshStandardMaterial({ color: '#8c929c', roughness: .5, metalness: .6 })); }

  // 看板
  const sign = (txt, a, b, w = 1024, h = 128) => canvasTex(w, h, (g) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = h * .68; do { g.font = `italic 900 ${f}px "Arial Black",Arial,"Hiragino Sans","Noto Sans JP",sans-serif`; f -= 3; } while (g.measureText(txt).width > w * .92); g.fillText(txt, w / 2, h * .53); });
  const emis = (map, k) => new THREE.MeshStandardMaterial({ map, roughness: .55, emissive: '#fff', emissiveMap: map, emissiveIntensity: k });
  { const per = BRANDS.map(() => []); let nx = 30; while (nx < T.N - 10) { const i = nx, s = Math.abs(T.k[i]) > .003 ? -Math.sign(T.k[i]) : (R() < .5 ? 1 : -1), p = T.signed(i * T.ds); nx += 9 + Math.floor(R() * 16); if (Math.abs(p) < 300 && s === pz) continue;
      const W = (s > 0 ? T.wr[i] : T.wl[i]) - .04, len = 3, g = ribbon(T, i, i + len, k => [s * ((s > 0 ? T.wr[k] : T.wl[k]) - .04), s * ((s > 0 ? T.wr[k] : T.wl[k]) - .04)], () => [.08, .93], { wall: 1 }), u = g.attributes.uv; for (let k = 0; k < u.count; k++) { const r = (k >> 1) / len; u.setXY(k, s > 0 ? 1 - r : r, k % 2); } per[Math.floor(R() * 8)].push(g); }
    per.forEach((gs, k) => { if (gs.length) { const m = emis(sign(BRANDS[k], ...BCOL[k]), night ? .8 : .12); m.side = THREE.DoubleSide; add(mergeGeometries(gs), m, { recv: false }); } }); }
  const place = (o, i, lat, y = 0, turn = 0) => { i = T.I(i); o.position.set(T.x[i] + T.rx[i] * lat, T.y[i] + y, T.z[i] + T.rz[i] * lat); o.rotation.y = -Math.atan2(T.tz[i], T.tx[i]) + turn; scene.add(o); return o; };
  const steel = new THREE.MeshStandardMaterial({ color: night ? '#3b3f4b' : '#5a616d', roughness: .45, metalness: .7 });
  // コースをまたぐ門
  const gate = (i, text, a, b, w = 1) => { const g = new THREE.Group(), L = T.wl[T.I(i)] + 1, Q = T.wr[T.I(i)] + 1 + (Math.abs(T.signed(i * T.ds)) < 260 && pz > 0 ? 0 : 0), W = L + Q, c = (Q - L) / 2; for (const z of [-L, Q]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 8.4, .7), steel); p.position.set(0, 3.6, z); p.castShadow = true; g.add(p); } const b0 = new THREE.Mesh(new THREE.BoxGeometry(1.1 * w, 1.9, W + .7), steel); b0.position.set(0, 7.6, c); b0.castShadow = true; g.add(b0); const f = new THREE.Mesh(new THREE.PlaneGeometry(W - .5, 1.6), emis(sign(text, a, b, 1536, 128), night ? 1 : .25)); f.rotation.y = -Math.PI / 2; f.position.set(-.57 * w, 7.6, c); g.add(f); return place(g, i, 0); };
  gate(Math.round(T.N * .32), 'HOSHI TYRES', '#f3c51d', '#141414'); gate(Math.round(T.N * .62), 'KUMO CLOUD', '#ffffff', '#6a3be0'); 
  const start = gate(1, T.gp.name + '  SLIPLINE', '#0d0e14', '#ffffff', 1.4);
  // スタートシグナル
  const lamps = []; { const bx = new THREE.Mesh(new THREE.BoxGeometry(.4, 1.25, 7), new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: .6 })); bx.position.set(-1, 5.9, 0); start.add(bx); for (let k = 0; k < 5; k++) for (const y of [6.2, 5.6]) { const l = new THREE.Mesh(new THREE.CircleGeometry(.24, 20), new THREE.MeshBasicMaterial({ color: '#1a0505' })); l.rotation.y = -Math.PI / 2; l.position.set(-1.22, y, (k - 2) * 1.3); start.add(l); lamps.push(l); } }
  // スタートラインとグリッド
  { const ck = canvasTex(128, 32, g => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#111'; g.fillRect(x * 8, y * 8, 8, 8); } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - .6, 1.9), new THREE.MeshStandardMaterial({ map: ck, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; const o = new THREE.Group(); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.y = .026; o.add(m); place(o, 0, 0);
    const gs = []; for (let n = 0; n < 10; n++) { const a = T.at(-10 - n * 9 + 3.1, (n % 2 ? 1 : -1) * 3.2); for (const [l, w, dx, dz] of [[.16, 2.6, 0, 0], [1.4, .14, -.7, 1.23], [1.4, .14, -.7, -1.23]]) { const b = new THREE.PlaneGeometry(l, w); b.rotateX(-Math.PI / 2); b.translate(dx, .026, dz); b.rotateY(-a.h); b.translate(a.x, a.y, a.z); gs.push(b); } } add(mergeGeometries(gs), white); }
  // ブレーキ目印
  { let last = -99; for (let i = 20; i < T.N - 60; i++) if (T.vmax[i] > 66 && T.vmax[T.I(i + 1)] < T.vmax[i] - .4 && i - last > 60) { let e = i; while (T.vmax[T.I(e + 1)] < T.vmax[T.I(e)] - .05) e++; if (T.vmax[i] - T.vmax[T.I(e)] < 18) continue; last = i; const s = -Math.sign(T.kl[T.I(e)]) || 1; [150, 100, 50].forEach(d => { const k = T.I(e - Math.round(d / T.ds)), W = s > 0 ? T.wr[k] : T.wl[k], m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), emis(sign(String(d), '#fff', '#111', 256, 180), night ? .8 : .1)); const o = new THREE.Group(); m.rotation.y = -Math.PI / 2; m.position.y = 1.7; o.add(m); place(o, k, s * (W - .3)); }); } }

  // 観客席
  const crowdT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = night ? '#20222c' : '#4b4f59'; g.fillRect(0, 0, w, h); const cs = [t.kerb[0], '#f4f4f4', '#f2c230', '#2a6bd0', '#d43b57', '#17a07a', '#222', '#ff8fc0']; for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) if (R() < .88) { g.fillStyle = cs[Math.floor(R() * 8)]; g.fillRect(x * 8 + 1, y * 16 + 7, 6, 8); g.fillStyle = ['#e8b894', '#b98260', '#7d5337', '#f0cba9'][Math.floor(R() * 4)]; g.fillRect(x * 8 + 2, y * 16 + 2, 4, 5); } }); crowdT.wrapS = crowdT.wrapT = THREE.RepeatWrapping;
  const crowdM = new THREE.MeshStandardMaterial({ map: crowdT, roughness: .95, emissive: '#fff', emissiveMap: crowdT, emissiveIntensity: night ? .22 : 0 }), roofM = new THREE.MeshStandardMaterial({ color: '#eceff3', roughness: .5, side: THREE.DoubleSide }), conc = new THREE.MeshStandardMaterial({ color: night ? '#4a4d58' : '#a4a39f', roughness: .9 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.2, 5.6) });
  const stand = (i, s, len, rows = 12) => { const g = new THREE.Group(), W = (s > 0 ? T.wr[T.I(i)] : T.wl[T.I(i)]) + 5, d = rows * .85, h = rows * .52; const pl = new THREE.PlaneGeometry(len, Math.hypot(d, h)); { const u = pl.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * len / 26, u.getY(k) * rows / 16); } const m = new THREE.Mesh(pl, crowdM); m.receiveShadow = true; m.rotation.x = -Math.PI / 2 + Math.atan2(h, d); m.position.set(0, 1.6 + h / 2, -d / 2); g.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(len, 3.2, d), conc); b.position.set(0, 0, -d / 2); g.add(b); const bk = new THREE.Mesh(new THREE.BoxGeometry(len, h + 5, .4), conc); bk.position.set(0, (h + 5) / 2, -d - .2); bk.castShadow = true; g.add(bk);
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, .3, d + 3), roofM); r.position.set(0, h + 5.2, -d / 2 + 1); r.rotation.x = -.09; r.castShadow = true; g.add(r); if (night) { const l = new THREE.Mesh(new THREE.BoxGeometry(len, .12, .3), glow); l.position.set(0, h + 5.1, 2.2); g.add(l); }
    for (let x = -len / 2; x <= len / 2; x += 14) { const p = new THREE.Mesh(new THREE.BoxGeometry(.3, h + 5, .3), steel); p.position.set(x, (h + 5) / 2, -d + .3); g.add(p); }
    place(g, i, s * W, 0, s > 0 ? Math.PI : 0); };
  const open = (i, s, need) => { const w = (s > 0 ? T.wr[T.I(i)] : T.wl[T.I(i)]); for (const [a, b] of [[0, need], [-8, need], [8, need], [0, 6]]) { const k = T.I(i + a), x = T.x[k] + T.rx[k] * s * (w + b), z = T.z[k] + T.rz[k] * s * (w + b), n = info(x, z); if (n.d < w + Math.min(b, need) * .75) return false; } return true; };
  const stands = []; const tryStand = (i, s, len, rows) => { if (open(i, s, 22)) { stand(i, s, len, rows); stands.push([T.x[T.I(i)] + T.rx[T.I(i)] * s * 24, T.z[T.I(i)] + T.rz[T.I(i)] * s * 24, len / 2 + 8]); } };
  for (const p of [-150, -70, 40, 120]) tryStand(Math.round(p / T.ds), -pz, 72, 14);
  for (let i = 80; i < T.N - 80; i++) if (Math.abs(T.k[i]) > .013 && Math.abs(T.k[i]) >= Math.abs(T.k[T.I(i + 1)]) && Math.abs(T.k[i]) > Math.abs(T.k[i - 1])) tryStand(i + 4, -Math.sign(T.k[i]), 34, 10);

  // ピット
  { const s = pz, a = Math.round(-PIT.in / T.ds), b = Math.round(PIT.out / T.ds), lat = i => { let p = T.signed(i * T.ds); return Math.abs(T.pitLat(p)); }, full = hw + PIT.lat;
    const pm = new THREE.MeshStandardMaterial({ map: asphalt, roughness: wet ? .25 : .8, color: '#cfd0d4' });
    add(ribbon(T, a, b, i => { const c = lat(i), o = c > full - .3 ? 9 : 4; return [s * Math.max(hw + .1, c - 4), s * c, s * (c + o)]; }, () => [.017, .017, .017], { us: 6, vScale: 6 }), pm);
    add(ribbon(T, Math.round((-PIT.in + PIT.taper) / T.ds), Math.round((PIT.out - PIT.taper) / T.ds), () => [s * (full + 1.9), s * (full + 2.05)], () => [.022, .022]), white);
    const L0 = -118, L1 = 100, len = L1 - L0, g = new THREE.Group(), F = full + 9.2; const at = place(g, Math.round((L0 + L1) / 2 / T.ds), s * F, 0, s > 0 ? Math.PI : 0);   // 建物の正面はローカル +z
    const wallC = new THREE.MeshStandardMaterial({ color: night ? '#5d6272' : '#e4e6ea', roughness: .6 }), glass = new THREE.MeshPhysicalMaterial({ color: night ? '#ffdfa8' : '#23394a', roughness: .08, metalness: .6, emissive: night ? '#ffcf87' : '#000', emissiveIntensity: .55 });
    const bx = (w, h, d, x, y, z, m, c = 1) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); k.castShadow = !!c; k.receiveShadow = true; g.add(k); return k; };
    bx(len, 4.4, 12, 0, 6.6, -6, wallC); bx(len - 2, 2.6, 12.3, 0, 6.7, -5.95, glass, 0); bx(len + 3, .5, 15, 0, 9.1, -5, roofM); bx(len, 9, .5, 0, 4.4, -12, wallC); bx(len, .1, 12, 0, .03, -6, new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: .35 }), 0);
    const inner = new THREE.MeshStandardMaterial({ color: '#dfe5ee', roughness: .8, emissive: '#cfe0ff', emissiveIntensity: night ? .75 : .35 });
    const teams = q.teams || []; for (let n = 0; n <= 10; n++) { const p = PIT.first - PIT.gap / 2 + n * PIT.gap, x = (p - (L0 + L1) / 2) * (s > 0 ? -1 : 1); bx(.6, 4.4, 12, x, 2.2, -6, wallC); if (n < 10) { const xc = x + (s > 0 ? -1 : 1) * PIT.gap / 2; bx(PIT.gap - .8, 4.2, .2, xc, 2.1, -11.6, inner, 0); const cc = teams[n]; if (cc) { bx(PIT.gap - .8, .8, .3, xc, 4.75, .1, new THREE.MeshStandardMaterial({ color: cc.a, emissive: cc.a, emissiveIntensity: night ? .5 : .1, roughness: .5 }), 0); const f = new THREE.Mesh(new THREE.PlaneGeometry(7, .7), new THREE.MeshBasicMaterial({ map: sign(cc.code, cc.a, new THREE.Color(cc.a).getHSL({}).l > .5 ? '#111' : '#fff', 640, 64) })); f.position.set(xc, 4.75, .27); g.add(f); bx(3, 1.5, 1, xc - 3.5, .8, -9.5, new THREE.MeshStandardMaterial({ color: cc.b, roughness: .5 }), 0); } } }
    if (th === 'coast' || th === 'city') for (let k = 0; k < 9; k++) bx(.12, 7, .12, -len / 2 + 8 + k * 25, 12.5, -10, steel);
    // 旗
    for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5, 6, 1), new THREE.MeshStandardMaterial({ color: [t.kerb[0], '#fff', '#f2c230'][k % 3], side: THREE.DoubleSide, roughness: .8 })); f.position.set(-len / 2 + 9.6 + k * 25, 14.4, -10); g.add(f); bx(.1, 6, .1, -len / 2 + 8 + k * 25, 12.2, -10, steel, 0); const p0 = f.geometry.attributes.position.array.slice(); up.push((dt, tm) => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(tm * 6 + p0[i * 3] * 2.2 + k) * .22 * (p0[i * 3] + 1.5) / 3); p.needsUpdate = true; }); } }

  // 照明塔
  { const step = night ? 17 : 0; if (step) { const pole = [], head = [], pts = []; for (let i = 8; i < T.N; i += step) { const s = (Math.round(i / step) % 2) ? 1 : -1, p = T.signed(i * T.ds); if (Math.abs(p) < 250 && s === pz) continue; const W = (s > 0 ? T.wr[i] : T.wl[i]) + 2.2, x = T.x[i] + T.rx[i] * s * W, z = T.z[i] + T.rz[i] * s * W, a = -Math.atan2(T.tz[i], T.tx[i]); if (info(x, z).d < hw + 2) continue; const b = new THREE.BoxGeometry(.3, 15, .3); b.translate(x, T.y[i] + 7, z); pole.push(b); const h = new THREE.BoxGeometry(3.2, .9, .25); h.rotateX(s * .7); h.rotateY(a); h.translate(x, T.y[i] + 14.6, z); head.push(h); pts.push(x - T.rx[i] * s * .4, T.y[i] + 14.5, z - T.rz[i] * s * .4); }
      add(mergeGeometries(pole), steel); add(mergeGeometries(head), glow, { recv: false });
      const gt = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.25, 'rgba(200,215,255,.28)'); r.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const pp = new THREE.Points(pg, new THREE.PointsMaterial({ map: gt, size: 13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .6 })); scene.add(pp); } }

  // 建物
  const free = (x, z, m) => { const n = info(x, z); const w = n.lat > 0 ? T.wr[n.i] : T.wl[n.i]; if (n.d < Math.max(w, hw + 4) + m) return null; if (Math.abs(x) < 340 && z * pz > 0 && z * pz < 58 + m) return null; for (const s of stands) if (Math.hypot(x - s[0], z - s[1]) < s[2] + m * .5) return null; return n; };
  if (th === 'city' || th === 'coast') {
    const cityT = canvasTex(512, 512, (g, w, h) => { const nt = th === 'city'; g.fillStyle = nt ? '#0c0f1a' : '#ffffff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { if (nt) { if (R() < .52) { g.globalAlpha = .3 + R() * .7; g.fillStyle = ['#ffd9a0', '#fff1d8', '#bcd6ff', '#ffc37a', '#d9e6ff'][Math.floor(R() * 5)]; g.fillRect(x * 16 + 2, y * 16 + 4, 12, 8); g.globalAlpha = 1; } } else if (x % 2) { g.fillStyle = R() < .5 ? '#51656f' : '#7a5f45'; g.fillRect(x * 16 - 3, y * 16 + 3, 10, 11); g.fillStyle = '#e9e4da'; g.fillRect(x * 16 - 4, y * 16 + 14, 12, 1.5); } } }); cityT.wrapS = cityT.wrapT = THREE.RepeatWrapping;
    const gs = [], roof = [], crown = [], blocks = [], pastel = ['#f3d9b1', '#eec39a', '#f6e7cf', '#e9b7a0', '#f2efe6', '#e8cf8f', '#d9a48a'];
    const N = th === 'city' ? 620 : 900; for (let k = 0; k < N; k++) { const x = mix(x0 - 420, x1 + 420, R()), z = mix(z0 - 420, z1 + 420, R()), city = th === 'city', w = city ? 18 + R() * 26 : 9 + R() * 9, d = city ? 18 + R() * 26 : 9 + R() * 9, n = free(x, z, Math.hypot(w, d) / 2 + (city ? 14 : 7)); if (!n) continue; if (blocks.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 + 3 && Math.abs(b[1] - z) < (b[3] + d) / 2 + 3)) continue; if (!city && z * pz > 48) continue; blocks.push([x, z, w, d]);
      const y = height(x, z, n) - 3, h = city ? (16 + Math.pow(R(), 2.6) * 170 * ss(20, 200, n.d) + 14 * R()) : 8 + R() * 12, g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), u = g.attributes.uv, nn = g.attributes.normal, S = city ? 90 : 48, ox = Math.floor(R() * 32) / 32, oy = Math.floor(R() * 32) / 32; const c = new Float32Array(u.count * 3), kc = col(city ? ['#8b93a8', '#5e6a86', '#a08f86', '#6d7c8c'][Math.floor(R() * 4)] : pastel[Math.floor(R() * 7)]);
      for (let i = 0; i < u.count; i++) { const top = Math.abs(nn.getY(i)) > .5, sw = Math.abs(nn.getX(i)) > .5 ? d : w; top ? u.setXY(i, .002, .002) : u.setXY(i, ox + u.getX(i) * Math.round(sw / S * 32) / 32, oy + u.getY(i) * Math.round(h / S * 32) / 32); c.set([kc.r, kc.g, kc.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const ry = city ? 0 : R() * .5; g.rotateY(ry); g.translate(x, y + h / 2, z); gs.push(g);
      if (!city) { const r = new THREE.ConeGeometry(Math.max(w, d) * .76, 2.8, 4); r.rotateY(Math.PI / 4); r.scale(w / Math.max(w, d), 1, d / Math.max(w, d)); r.rotateY(ry); r.translate(x, y + h + 1.3, z); roof.push(r); } else if (h > 70 && R() < .7) { const e = new THREE.BoxGeometry(w + .8, 1.4, d + .8); e.translate(x, y + h - 2, z); crown.push(colored(e, ['#ff3d7f', '#38c6ff', '#ffb13d', '#9d6bff', '#f4f7ff'][Math.floor(R() * 5)])); } }
    const m = new THREE.MeshStandardMaterial({ map: cityT, vertexColors: true, roughness: th === 'city' ? .35 : .85, metalness: th === 'city' ? .3 : 0 }); if (night) { m.emissive = col('#fff'); m.emissiveMap = cityT; m.emissiveIntensity = 1.25; }
    add(mergeGeometries(gs), m, { cast: th !== 'city' }); if (roof.length) add(mergeGeometries(roof), new THREE.MeshStandardMaterial({ color: '#b9603c', roughness: .85, flatShading: true }), { cast: true }); if (crown.length) add(mergeGeometries(crown), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.9, 1.9) }));
  }
  if (th === 'coast') { const hull = [], mast = []; for (let k = 0; k < 46; k++) { const x = mix(-560, 560, R()), z = pz * (135 + R() * 260), s = 1 + R() * 2.2, a = R() * 6.28; for (const [w, h, d, y, e] of [[9, 1.6, 2.8, .4, 0], [5, 1.1, 2.1, 1.7, -.6], [2.6, .8, 1.7, 2.6, -.9]]) { const g = new THREE.BoxGeometry(w, h, d); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) p.setZ(i, p.getZ(i) * .25); g.translate(e, y, 0); g.scale(s, s, s); g.rotateY(a); g.translate(x, -3, z); hull.push(g); } } add(mergeGeometries(hull), new THREE.MeshStandardMaterial({ color: '#fbfcfd', roughness: .25 }), { recv: false }); }

  // 木・岩
  const inst = (geo, list, m) => { if (!list.length) return; const I = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(), c = new THREE.Color(); list.forEach((e, k) => { o.position.set(e[0], e[1], e[2]); o.rotation.set(0, e[4] || 0, 0); o.scale.setScalar(e[3]); if (e[5]) o.scale.y *= e[5]; o.updateMatrix(); I.setMatrixAt(k, o.matrix); const v = .78 + R() * .4; I.setColorAt(k, c.setRGB(v, v, v * .97)); }); I.castShadow = true; I.receiveShadow = false; I.frustumCulled = false; scene.add(I); };
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true });
  const wob = (g, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash(Math.round(x * 9), Math.round(y * 9 + z * 5)) - .5) * a; p.setXYZ(i, x * k, y * (1 + (k - 1) * .4), z * k); } return g; };
  const conifer = () => { const g = [colored(new THREE.CylinderGeometry(.16, .24, 2, 6).translate(0, .8, 0), '#5b4634')]; [[2.1, 3.2, 2.6], [1.7, 2.9, 4.3], [1.2, 2.5, 6.0], [.7, 2, 7.5]].forEach(([r, h, y], k) => g.push(colored(wob(new THREE.ConeGeometry(r, h, 10, 2), .45).translate(0, y, 0), ['#1f4526', '#27522c', '#2f5f33', '#3a6d3b'][k], .25, R))); return mergeGeometries(g); };
  const leafy = c => { const g = [colored(new THREE.CylinderGeometry(.18, .3, 2.6, 6).translate(0, 1.2, 0), '#5d4a38')]; [[0, 4.3, 0, 1.9], [1.1, 3.7, .5, 1.3], [-1, 3.8, .7, 1.4], [.2, 3.6, -1.2, 1.35], [0, 5.5, .2, 1.2]].forEach(([x, y, z, r]) => g.push(colored(wob(new THREE.IcosahedronGeometry(r, 2), .35).translate(x, y, z), c, .3, R))); return mergeGeometries(g); };
  const cypress = () => mergeGeometries([colored(wob(new THREE.ConeGeometry(1, 9, 9, 5), .35).translate(0, 5, 0), '#2c4a2c', .25, R), colored(new THREE.CylinderGeometry(.14, .18, 1.2, 5).translate(0, .4, 0), '#5d4a38')]);
  const palm = () => { const g = []; for (let k = 0; k < 6; k++) g.push(colored(new THREE.CylinderGeometry(.17 - k * .01, .2 - k * .01, 1.5, 7).translate(Math.sin(k * .16) * k * .12, .7 + k * 1.4, 0), '#8a6c4b', .2, R)); const tx = Math.sin(.96) * .72; for (let k = 0; k < 11; k++) { const f = new THREE.PlaneGeometry(3.6, .75, 6, 2), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 1.8) / 3.6, z = p.getY(i) * (1 - u * .75) * (.5 + Math.min(1, u * 4) * .5); p.setXYZ(i, u * 3.4, .8 * Math.sin(u * 2.2) - u * u * 2.1 - Math.abs(z) * .5, z); } f.rotateY(k / 11 * 6.283 + (k % 2) * .2); f.translate(tx, 8.5, 0); const b = f.clone(); { const x = b.index.array; for (let i = 0; i < x.length; i += 3) { const q = x[i]; x[i] = x[i + 1]; x[i + 1] = q; } } g.push(colored(f, '#4d7a35', .25, R), colored(b, '#3d6530', .25, R)); } const m = mergeGeometries(g); m.computeVertexNormals(); return m; };
  const rockG = () => colored(wob(new THREE.IcosahedronGeometry(1.4, 1), .6), '#ffffff', .2, R);
  const spots = (n, m, far, test = () => true) => { const o = []; let k = 0; while (o.length < n * lod && k++ < n * 6) { let x, z; if (R() < .62) { const i = Math.floor(R() * T.N), s = R() < .5 ? 1 : -1, W = (s > 0 ? T.wr[i] : T.wl[i]) + m + Math.pow(R(), 1.7) * far; x = T.x[i] + T.rx[i] * s * W; z = T.z[i] + T.rz[i] * s * W; } else { x = mix(x0 - 330, x1 + 330, R()); z = mix(z0 - 330, z1 + 330, R()); } const i = free(x, z, m); if (!i) continue; const y = height(x, z, i); if (!test(x, y, z, i)) continue; o.push([x, y - .15, z, .75 + R() * .7, R() * 6.28, .85 + R() * .35]); } return o; };
  if (th === 'alps') { inst(conifer(), spots(2300, 6, 130, (x, y, z) => y < 96 && fbm(x * .01, z * .01, 2) > .3), vc); inst(leafy('#5d8a35'), spots(320, 6, 60, (x, y) => y < 50), vc); }
  if (th === 'rain') { inst(conifer(), spots(1500, 6, 120, (x, y, z) => fbm(x * .012, z * .012, 2) > .36), vc); inst(leafy('#5f6f33'), spots(420, 6, 70), vc); inst(rockG(), spots(260, 4, 120), new THREE.MeshStandardMaterial({ color: '#747a78', vertexColors: true, roughness: .6, flatShading: true })); }
  if (th === 'coast') { const dry = (x, y, z) => y > -1 && z * pz < 62; inst(cypress(), spots(420, 4, 90, dry), vc); inst(leafy('#6f8b3f'), spots(520, 4, 110, dry), vc); const pl = []; for (let i = 6; i < T.N; i += 5) { const s = pz, p = T.signed(i * T.ds), W = -(T.pitSide > 0 ? T.wl[i] : T.wr[i]) - 3.5; if (Math.abs(p) < 420) continue; for (const w of [T.wl[i] + 3.2]) { const x = T.x[i] - T.rx[i] * w, z = T.z[i] - T.rz[i] * w, n = info(x, z); if (n.d > hw + 3 && !stands.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) pl.push([x, T.y[i] - .3, z, .95 + R() * .25, R() * 6]); } } inst(palm(), pl, vc); }
  if (th === 'desert') { inst(palm(), spots(300, 4, 46, (x, y, z, n) => n.d < 80 && fbm(x * .02, z * .02, 2) > .36), vc); inst(rockG(), spots(420, 4, 160), new THREE.MeshStandardMaterial({ color: '#b8794c', vertexColors: true, roughness: .95, flatShading: true }));
    const gs = []; for (let k = 0; k < 90; k++) { const x = mix(x0 - 200, x1 + 200, R()), z = mix(z0 - 260, z1 + 200, R()), n = free(x, z, 34); if (!n || n.d > 260) continue; const w = 8 + R() * 14, h = 5 + R() * 8, g = new THREE.BoxGeometry(w, h, 8 + R() * 10); g.translate(x, height(x, z, n) + h / 2 - 1, z); gs.push(colored(g, ['#c98d5d', '#b97a4c', '#d6a273'][k % 3])); if (R() < .25) { const m = new THREE.CylinderGeometry(2.2, 2.6, 22, 8); m.translate(x, height(x, z, n) + 10, z); gs.push(colored(m, '#c58a5b')); } } if (gs.length) add(mergeGeometries(gs), vc, { cast: true }); }
  if (th === 'city') inst(leafy('#35543a'), spots(260, 3, 24), vc);
  if (th === 'alps') { const gs = [], rf = []; for (let k = 0; k < 70; k++) { const x = mix(x0 - 150, x1 + 150, R()), z = mix(z0 - 150, z1 + 150, R()), n = free(x, z, 26); if (!n || n.d > 190) continue; const y = height(x, z, n), a = R() * 6.28, b = new THREE.BoxGeometry(9, 5, 7); b.rotateY(a); b.translate(x, y + 2, z); gs.push(colored(b, ['#8b5e3a', '#eee6d8', '#74492b'][k % 3])); const r = new THREE.CylinderGeometry(.1, 5.6, 3.6, 4, 1); r.rotateY(Math.PI / 4); r.scale(1.35, 1, 1.05); r.rotateY(a); r.translate(x, y + 6.2, z); gs.push(colored(r, '#5b2f25')); } if (gs.length) add(mergeGeometries(gs), vc, { cast: true }); }

  // 走行ラインの目安(緑=踏む, 赤=ブレーキ)
  const guide = add(ribbon(T, 0, T.N, i => [T.line[i] - .22, T.line[i] + .22], () => [.045, .045], { color: i => { const d = T.vmax[T.I(i + 3)] - T.vmax[i], k = d < -.45 ? 1 : d < -.05 ? .5 : 0; return col(k === 1 ? '#ff3b30' : k ? '#ffc53a' : '#2fe08a'); } }), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), { order: 2, recv: false });

  let tm = 0;
  return { scene, theme: t, sun, lamps, guide, height,
    lights(n) { lamps.forEach((l, k) => l.material.color.set((k >> 1) < n ? new THREE.Color(6, .25, .15) : new THREE.Color('#1a0505'))); },
    update(dt, focus) { tm += dt; for (const f of up) f(dt, tm); const s = 96 / 2048 * 4, fx = Math.round(focus.x / s) * s, fz = Math.round(focus.z / s) * s; sun.target.position.set(fx, focus.y, fz); sun.position.set(fx + sd.x * 200, focus.y + sd.y * 200, fz + sd.z * 200); },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } }); scene.environment?.dispose(); sun.shadow.map?.dispose(); } };
}
