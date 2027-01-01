// 校舎（3階建て）：間取り・壁・階段・家具・テクスチャ。W に当たり判定・ドア・調べられる物を入れて game.js に渡す。
// 階は f（0=1階）で表す。各階は groups[f] の中に、その階の床を y=0 として作る。
const W = { cols: [[], [], []], doors: [], spots: [], greens: [], rooms: {}, vis: {}, groups: [], FH: 3.4, NF: 3 };
{
  const R = (f, id, name, x0, z0, x1, z1, lock) => (W.rooms[id] = { f, id, name, x0, z0, x1, z1, lock });
  // lock が 'seal' の部屋は、板でふさがれていて入れない
  R(0, 'home', '家庭科室', 0, 0, 10, 8); R(0, 'gym', '講堂', 10, 0, 39, 8); R(0, 'wc', 'トイレ', 39, 0, 45, 8);
  R(0, 'duty', '宿直室', 3, 11, 10, 18); R(0, 'nur', '保健室', 10, 11, 21, 18); R(0, 'kyu', '給食室', 24, 11, 33, 18, 'seal'); R(0, 'sto', '倉庫', 33, 11, 42, 18);
  R(0, 'shi', '資料室', 0, 21, 11, 29, 'seal'); R(0, 'pri', '校長室', 11, 21, 19, 29, 'pri'); R(0, 'sta', '職員室', 19, 21, 31, 29, 'sta'); R(0, 'hall', '昇降口', 31, 21, 45, 29);
  R(1, 'sci', '理科室', 0, 0, 10, 8, 'sci'); R(1, 'a1', '1年A組', 10, 0, 19, 8); R(1, 'b1', '1年B組', 19, 0, 28, 8); R(1, 'lib', '図書室', 28, 0, 39, 8); R(1, 'wc2', 'トイレ', 39, 0, 45, 8);
  R(1, 'bro', '放送室', 3, 11, 10, 18); R(1, 'geo', '相談室', 10, 11, 21, 18, 'seal'); R(1, 'pc', 'パソコン室', 24, 11, 33, 18); R(1, 'sei', '生徒会室', 33, 11, 42, 18, 'seal');
  R(2, 'a3', '3年A組', 0, 0, 10, 8, 'seal'); R(2, 'a2', '2年A組', 10, 0, 19, 8); R(2, 'b2', '2年B組', 19, 0, 28, 8); R(2, 'b3', '3年B組', 28, 0, 39, 8, 'seal'); R(2, 'wc3', 'トイレ', 39, 0, 45, 8);
  R(2, 'kyo', '教材室', 3, 11, 10, 18, 'seal'); R(2, 'sew', '被服室', 10, 11, 21, 18); R(2, 'art', '美術室', 24, 11, 33, 18); R(2, 'jun', '準備室', 33, 11, 42, 18, 'seal'); R(2, 'mus', '音楽室', 0, 21, 11, 29, 'mus');
}
const roomAt = (x, z, f) => { for (const k in W.rooms) { const r = W.rooms[k]; if (r.f === f && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return k; } return 'cor'; };
// 階段は廊下の東端（北側の廊下）と西端（南側の廊下）の2か所。北半分が上り、南半分が下り。踊り場で半分をまたぐと階が変わる。
const ST = { pad: 1, run: 3.6, len: 6, rise: 1.7 };
const stairU = x => x > 22 ? x - 45 : -x, stairMid = x => x > 22 ? 9.5 : 19.5, shaftOf = x => x > 45 ? 1 : x < 0 ? 2 : 0;
const climb = e => { const u = stairU(e.x); return u <= ST.pad ? 0 : (e.z < stairMid(e.x) ? 1 : -1) * ST.rise * Math.min(1, (u - ST.pad) / ST.run); };
const levelOf = e => e.f * W.FH + climb(e);
const crossed = (e, oz) => { if (stairU(e.x) < ST.pad + ST.run - .3) return; const m = stairMid(e.x), a = oz < m, b = e.z < m; if (a !== b) e.f = Math.max(0, Math.min(W.NF - 1, e.f + (a ? 1 : -1))); };

function buildWorld(scene, maxAniso) {
  const H = 3, T3 = THREE, FH = W.FH, bufs = [];
  let F = 0, G = null, buf = null, uvY = null; // いま作っている階
  const rnd = (s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296))(20);
  // ---- テクスチャ ----
  const tex = (w, h, draw, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = Math.min(8, maxAniso);
    if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; return t;
  };
  const grime = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 70; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(20,16,8,${a * rnd()})`); q.addColorStop(1, 'rgba(20,16,8,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
  const speck = (g, w, h, n, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };
  const tWall = tex(512, 512, (g, w, h) => { // 3m四方。下1mは緑の腰壁
    g.fillStyle = '#cfcab4'; g.fillRect(0, 0, w, h); speck(g, w, h, 2500, ['#c4bfa8', '#d8d3bf']);
    g.fillStyle = '#5d7a68'; g.fillRect(0, h * .66, w, h * .34); g.fillStyle = '#3d5246'; g.fillRect(0, h * .655, w, 7); g.fillStyle = '#2b2a25'; g.fillRect(0, h - 18, w, 18);
    for (let i = 0; i < 16; i++) { const x = rnd() * w; const q = g.createLinearGradient(0, 0, 0, 60 + rnd() * 240); q.addColorStop(0, 'rgba(50,40,20,.28)'); q.addColorStop(1, 'rgba(50,40,20,0)'); g.fillStyle = q; g.fillRect(x, 0, 2 + rnd() * 10, 300); }
    grime(g, w, h, 26, .3);
  }, true);
  const tCor = tex(512, 512, (g, w, h) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = (i + j) % 2 ? 0 : 8, q = rnd() * 9 | 0; g.fillStyle = `rgb(${96 + v + q},${112 + v + q},${98 + v + q})`; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = 'rgba(20,28,22,.5)'; g.strokeRect(i * 64, j * 64, 64, 64); }
    speck(g, w, h, 3000, ['rgba(40,50,40,.5)', 'rgba(170,185,165,.4)']); grime(g, w, h, 30, .4);
  }, true);
  const tWood = tex(512, 512, (g, w, h) => {
    for (let j = 0; j < 8; j++) { let x = -rnd() * 200; while (x < w) { const l = 150 + rnd() * 160, q = rnd() * 26 | 0; g.fillStyle = `rgb(${120 + q},${86 + q},${52 + q * .7 | 0})`; g.fillRect(x, j * 64, l, 64); g.strokeStyle = 'rgba(30,16,6,.7)'; g.strokeRect(x, j * 64, l, 64); x += l; } for (let k = 0; k < 14; k++) { g.strokeStyle = 'rgba(50,28,10,.2)'; g.beginPath(); const y = j * 64 + rnd() * 64; g.moveTo(0, y); g.bezierCurveTo(170, y + 5, 340, y - 5, w, y); g.stroke(); } }
    grime(g, w, h, 24, .45);
  }, true);
  const tCeil = tex(256, 256, (g, w, h) => { g.fillStyle = '#a9a899'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(40,40,34,.55)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); } g.strokeStyle = '#55554c'; g.strokeRect(0, 0, w, h / 2); g.strokeRect(0, h / 2, w, h / 2); grime(g, w, h, 8, .35); }, true);
  const sky = full => tex(256, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0a1826'); q.addColorStop(1, '#31536a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    if (full) { g.fillStyle = '#d9e6e4'; g.beginPath(); g.arc(180, 62, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(200,225,230,.13)'; g.beginPath(); g.arc(180, 62, 42, 0, 7); g.fill(); }
    g.fillStyle = '#07100f'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(i * 34, h - 8, 26 + rnd() * 14, 34 + rnd() * 44, 0, 0, 7); g.fill(); }
    g.fillStyle = '#50554d'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); g.fillRect(0, 0, 7, h); g.fillRect(w - 7, 0, 7, h); g.fillRect(w / 2 - 5, 0, 10, h);
  });
  const tSky = sky(false), tMoon = sky(true);
  const tDoor = tex(256, 448, (g, w, h) => { g.fillStyle = '#8a6a45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(50,28,10,.13)'; g.fillRect(rnd() * w, 0, 1 + rnd() * 3, h); } g.fillStyle = '#17262b'; g.fillRect(46, 46, w - 92, 150); g.fillStyle = 'rgba(150,190,200,.16)'; g.beginPath(); g.moveTo(60, 190); g.lineTo(130, 50); g.lineTo(165, 50); g.lineTo(95, 190); g.fill(); g.strokeStyle = '#4a3520'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.strokeRect(46, 46, w - 92, 150); g.fillStyle = '#2a2a28'; g.fillRect(16, 235, 14, 50); grime(g, w, h, 8, .4); });
  const label = (txt, bg, fg, w = 256, h = 64, font = '"Zen Kaku Gothic New",sans-serif', size) => tex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `700 ${size || h * .62}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2, w - 16); });
  // ---- 静的メッシュを素材ごとに束ねる ----
  const P = o => new T3.MeshPhongMaterial({ shininess: 8, specular: 0x111111, ...o });
  const mats = { plain: P({ vertexColors: true }), wall: P({ map: tWall }), cor: P({ map: tCor, shininess: 45, specular: 0x333a36 }), wood: P({ map: tWood, shininess: 30, specular: 0x2a2218 }), ceil: P({ map: tCeil }), glow: new T3.MeshBasicMaterial({ vertexColors: true }) };
  for (let f = 0; f < 4; f++) { const g = new T3.Group(); g.position.y = f < 3 ? f * FH : 0; scene.add(g); W.groups.push(g); const b = {}; for (const k in mats) b[k] = { p: [], n: [], u: [], c: [] }; bufs.push(b); } // 3 = 階段
  const setF = f => { F = f; G = W.groups[f]; buf = bufs[f]; }; setF(0);
  const uvS = { wall: 3, cor: 4, wood: 3.2, ceil: 1.8 }, v3 = new T3.Vector3(), n3 = new T3.Vector3(), col = new T3.Color();
  const add = (mat, geo, m, color) => {
    const g = geo.index ? geo.toNonIndexed() : geo, b = buf[mat], P0 = g.attributes.position, N0 = g.attributes.normal, nm = new T3.Matrix3().getNormalMatrix(m), s = uvS[mat] || 1;
    col.set(color || '#ffffff').convertSRGBToLinear();
    for (let i = 0; i < P0.count; i++) {
      v3.fromBufferAttribute(P0, i).applyMatrix4(m); n3.fromBufferAttribute(N0, i).applyMatrix3(nm).normalize();
      b.p.push(v3.x, v3.y, v3.z); b.n.push(n3.x, n3.y, n3.z); b.c.push(col.r, col.g, col.b);
      if (uvY !== null && Math.abs(n3.y) < .7) b.u.push((Math.abs(n3.x) > .7 ? v3.z : v3.x) / s, (v3.y - uvY) / FH); else if (Math.abs(n3.y) > .7) b.u.push(v3.x / s, v3.z / s); else if (Math.abs(n3.x) > .7) b.u.push(v3.z / s, v3.y / s); else b.u.push(v3.x / s, v3.y / s);
    }
  };
  const unit = new T3.BoxGeometry(1, 1, 1).toNonIndexed(), M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler();
  const mat4 = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => M.compose(new T3.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new T3.Vector3(w, h, d));
  // y は底面
  const box = (c, x, y, z, w, h, d, ry = 0, mat = 'plain') => add(mat, unit, mat4(x, y + h / 2, z, w, h, d, ry), c);
  const cylG = new T3.CylinderGeometry(1, 1, 1, 14), sphG = new T3.SphereGeometry(1, 14, 10);
  const cyl = (c, x, y, z, r, h, rx = 0, rz = 0) => add('plain', cylG, mat4(x, y + h / 2, z, r, h, r, 0, rx, rz), c);
  const sph = (c, x, y, z, a, b, d) => add('plain', sphG, mat4(x, y, z, a, b || a, d || a), c);
  const solid = (x, z, w, d, h = 1) => W.cols[F].push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, low: h < 1.4 });
  const pic = (t, x, y, z, w, h, ry, o = {}) => { const m = new T3.Mesh(new T3.PlaneGeometry(w, h), o.basic ? new T3.MeshBasicMaterial({ map: t, transparent: !!o.tr }) : P({ map: t, transparent: !!o.tr })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = !o.basic; G.add(m); return m; };

  // ---- 床と天井 ----
  const quad = (mat, x0, z0, x1, z1, y, up) => { const g = new T3.PlaneGeometry(x1 - x0, z1 - z0); add(mat, g, new T3.Matrix4().makeRotationX(up ? -Math.PI / 2 : Math.PI / 2).setPosition((x0 + x1) / 2, y, (z0 + z1) / 2)); };
  for (let f = 0; f < 3; f++) { setF(f); for (const [x1, z0, z1] of f === 0 ? [[45, 0, 29]] : f === 1 ? [[45, 0, 21]] : [[45, 0, 21], [11, 21, 29]]) { quad('cor', 0, z0, x1, z1, 0, true); quad('ceil', 0, z0, x1, z1, H, false); } }
  for (const k of ['a1', 'b1', 'a2', 'b2', 'lib', 'mus', 'pri', 'art', 'gym', 'sew']) { const r = W.rooms[k]; setF(r.f); quad('wood', r.x0, r.z0, r.x1, r.z1, .006, true); }

  // ---- 壁。op: {c:中心,w,t:'d'|'w'|'x'} d=ドア w=廊下窓 x=外窓 ----
  const TH = .2, paneX = [], moon = [];
  function wall(hz, k, a, b, ops = []) {
    const put = (s, e, y, h, o) => { const c = (s + e) / 2, l = e - s; if (l < .01) return; hz ? box('#fff', c, y, k, l, h, TH, 0, 'wall') : box('#fff', k, y, c, TH, h, l, 0, 'wall'); if (o) { hz ? W.cols[F].push({ x0: s, x1: e, z0: k - TH / 2, z1: k + TH / 2, low: o === 2 }) : W.cols[F].push({ x0: k - TH / 2, x1: k + TH / 2, z0: s, z1: e, low: o === 2 }); } };
    let s = a; ops.sort((p, q) => p.c - q.c);
    for (const o of ops) {
      const l = o.c - o.w / 2, r = o.c + o.w / 2; put(s, l, 0, H, 1); s = r;
      if (o.t === 'd') put(l, r, 2.1, H - 2.1);
      else {
        const y0 = o.t === 'x' ? .95 : 1.12, y1 = o.t === 'x' ? 2.5 : 2.2; put(l, r, 0, y0, o.t === 'x' ? 1 : 2); put(l, r, y1, H - y1);
        if (o.t === 'x') { const out = o.out, m = pic(moon.length % 5 === 2 ? tMoon : tSky, hz ? o.c : k + out * .06, (y0 + y1) / 2, hz ? k + out * .06 : o.c, o.w, y1 - y0, hz ? (out < 0 ? 0 : Math.PI) : (out < 0 ? Math.PI / 2 : -Math.PI / 2), { basic: 1 }); paneX.push(m); moon.push([hz, k, o.c, o.w, -out, G]); }
        else { const n = Math.max(2, Math.round(o.w / 1.2)); for (let i = 0; i <= n; i++) box('#5b5c52', l + (r - l) * i / n, y0, k, .05, y1 - y0, .07); box('#5b5c52', o.c, y0, k, o.w, .05, .14); box('#5b5c52', o.c, y1 - .05, k, o.w, .05, .14); const g = new T3.Mesh(new T3.PlaneGeometry(o.w, y1 - y0), new T3.MeshPhongMaterial({ color: 0x86a8ad, transparent: true, opacity: .1, side: T3.DoubleSide, depthWrite: false, shininess: 90, specular: 0x99aaaa })); g.position.set(o.c, (y0 + y1) / 2, k); G.add(g); }
      }
    }
    put(s, b, 0, H, 1);
  }
  const d = c => ({ c, w: 1.2, t: 'd' }), wi = (c, w) => ({ c, w, t: 'w' }), xw = (out, ...cs) => cs.map(c => ({ c, w: 1.9, t: 'x', out }));
  for (let f = 0; f < 3; f++) {
    setF(f);
    wall(true, 0, 0, 45, xw(-1, 2.5, 5.2, 12.2, 14.6, 17, 21.2, 23.6, 26, 30, 33.5, 37));
    wall(true, 8, 0, 45, f === 0 ? [d(8.5), wi(4, 5), d(15.5), wi(20, 5), d(24.5), wi(30.5, 5), d(36.5), d(41.3)] : [d(8.5), ...(f === 1 ? [wi(4, 5)] : []), d(11.5), wi(14.5, 3.8), d(17.5), d(20.5), wi(23.5, 3.8), d(26.5), d(29.5), ...(f === 1 ? [wi(33.5, 5), d(37.5)] : []), d(41.3)]);
    wall(true, 11, 3, 21, [d(8.5), d(12)]); wall(true, 11, 24, 42, f === 0 ? [d(26)] : [d(26), wi(29.8, 4)]);
    wall(true, 18, 3, 21, f === 1 ? [] : [d(19)]); wall(true, 18, 24, 42, f === 0 ? [d(40)] : [d(31), d(40)]);
    wall(false, 0, 0, 18, xw(-1, 9.5)); wall(false, 45, 0, 8); wall(false, 45, 11, f ? 21 : 29, xw(1, 19.5));
    for (const x of f ? [10, 19, 28, 39] : [10, 39]) wall(false, x, 0, 8);
    for (const x of [3, 10, 21, 24, 33, 42]) wall(false, x, 11, 18);
    if (f === 0) { wall(true, 21, 0, 31, [d(9.5), d(17), d(20.5), wi(25, 5), d(29.5)]); wall(true, 29, 0, 45, [...xw(1, 2.5, 5.5, 8.5, 13.5, 16.5, 21.5, 25, 28.5, 33, 43), { c: 38, w: 3.2, t: 'd' }]); for (const x of [11, 19, 31]) wall(false, x, 21, 29); wall(false, 0, 21, 29, xw(-1, 25)); }
    const south = xw(1, 17, 20, 24, 27, 30, 34, 38, 41); // 2階と3階の南廊下は外に面している
    if (f === 1) wall(true, 21, 0, 45, [...xw(1, 3, 6.5, 10), ...south]);
    if (f === 2) { wall(true, 21, 0, 45, [d(9.5), ...south]); wall(true, 29, 0, 11, xw(1, 2.5, 5.5, 8.5)); wall(false, 11, 21, 29); wall(false, 0, 21, 29, xw(-1, 25)); }
  }
  // 月明かりの床もよう
  const mt = tex(64, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(120,170,190,.5)'); q.addColorStop(1, 'rgba(120,170,190,0)'); g.fillStyle = q; g.fillRect(4, 0, 25, h); g.fillRect(35, 0, 25, h); });
  const mm = new T3.MeshBasicMaterial({ map: mt, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, opacity: .3 });
  for (const [hz, k, c, w, s, g] of moon) { const m = new T3.Mesh(new T3.PlaneGeometry(w, 2.6), mm); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; if (hz) { m.position.set(c, .02, k + s * 1.7); if (s > 0) m.rotation.y = 0; else m.rotation.y = Math.PI; } else { m.position.set(k + s * 1.7, .02, c); m.rotation.y = s * Math.PI / 2; } g.add(m); }

  // ---- ドア ----
  const doorM = P({ map: tDoor }), edge = P({ color: 0x4a3520 });
  const door = (x, z, id, room, side) => { // side: 部屋側のz方向
    const m = new T3.Mesh(new T3.BoxGeometry(1.24, 2.1, .06), [edge, edge, edge, edge, doorM, doorM]); m.position.set(x, 1.05, z + side * .02); m.castShadow = true; G.add(m);
    const r = W.rooms[room], dr = { f: F, id, x, z, room, side, mesh: m, open: false, k: 0, lock: r.lock, box: { x0: x - .62, x1: x + .62, z0: z - .1, z1: z + .1, low: false } }; W.doors.push(dr);
    const t = label(r.name, '#e8e4d2', '#1c2320'); for (const s of [0, Math.PI]) { const p = pic(t, x + .95, 2.45, z - side * .4, .62, .17, Math.PI / 2 + s); p.position.x += s ? -.012 : .012; } box('#333', x + .95, 2.54, z - side * .35, .02, .03, .5);
    if (r.lock === 'seal') for (const [y, a] of [[.75, .2], [1.25, -.13], [1.7, .09]]) { add('plain', unit, mat4(x, y, z - side * .13, 1.75, .15, .035, 0, 0, a), '#6d5232'); for (const q of [-.78, .78]) box('#1c1a17', x + q, y + q * a - .01, z - side * .152, .025, .025, .012); }
  };
  setF(0); door(8.5, 8, 'e1', 'home', -1); door(15.5, 8, 'e2', 'gym', -1); door(24.5, 8, 'e3', 'gym', -1); door(36.5, 8, 'e4', 'gym', -1); door(41.3, 8, 'd8', 'wc', -1);
  door(8.5, 11, 'e5', 'duty', 1); door(12, 11, 'd10', 'nur', 1); door(26, 11, 'e6', 'kyu', 1); door(19, 18, 'd12', 'nur', -1); door(40, 18, 'd14', 'sto', -1);
  door(9.5, 21, 'e7', 'shi', 1); door(17, 21, 'd16', 'pri', 1); door(20.5, 21, 'd17', 'sta', 1); door(29.5, 21, 'd18', 'sta', 1);
  setF(1); door(8.5, 8, 'd1', 'sci', -1); door(11.5, 8, 'f1', 'a1', -1); door(17.5, 8, 'f2', 'a1', -1); door(20.5, 8, 'f3', 'b1', -1); door(26.5, 8, 'f4', 'b1', -1); door(29.5, 8, 'd6', 'lib', -1); door(37.5, 8, 'd7', 'lib', -1); door(41.3, 8, 'f5', 'wc2', -1);
  door(8.5, 11, 'd9', 'bro', 1); door(12, 11, 'f6', 'geo', 1); door(26, 11, 'f7', 'pc', 1); door(31, 18, 'f8', 'pc', -1); door(40, 18, 'f9', 'sei', -1);
  setF(2); door(8.5, 8, 'g1', 'a3', -1); door(11.5, 8, 'd2', 'a2', -1); door(17.5, 8, 'd3', 'a2', -1); door(20.5, 8, 'd4', 'b2', -1); door(26.5, 8, 'd5', 'b2', -1); door(29.5, 8, 'g2', 'b3', -1); door(41.3, 8, 'g3', 'wc3', -1);
  door(8.5, 11, 'g4', 'kyo', 1); door(12, 11, 'g5', 'sew', 1); door(26, 11, 'd11', 'art', 1); door(19, 18, 'g6', 'sew', -1); door(31, 18, 'd13', 'art', -1); door(40, 18, 'g7', 'jun', -1); door(9.5, 21, 'd15', 'mus', 1);

  // ---- 家具 ----
  const spot = o => (o.f = F, W.spots.push(o), o);
  const DIR = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };
  const locker = (x, z, f) => { const [dx, dz] = DIR[f], ry = Math.atan2(dx, dz); box('#6c7d7a', x, 0, z, .62, 1.95, .56, ry); box('#4c5a58', x + dx * .285, .06, z + dz * .285, .56, 1.83, .01, ry); for (let i = 0; i < 5; i++) box('#1a2120', x + dx * .293, 1.42 + i * .07, z + dz * .293, .36, .022, .01, ry); box('#22292a', x + dx * .3 + dz * .2, .95, z + dz * .3 + dx * .2, .03, .14, .02, ry); solid(x, z, .62, .62, 2); spot({ kind: 'hide', x, y: 1.2, z, dx, dz, name: 'ロッカーに隠れる' }); };
  const legs = (c, x, z, w, dd, h) => { for (const i of [-1, 1]) for (const j of [-1, 1]) box(c, x + i * (w / 2 - .04), 0, z + j * (dd / 2 - .04), .035, h, .035); };
  const table = (x, z, w, dd, h = .72, c = '#a37b4d') => { box(c, x, h - .04, z, w, .04, dd); legs('#3b3f3f', x, z, w, dd, h - .04); solid(x, z, w, dd, h); };
  const chair = (x, z, ry) => { const s = Math.sin(ry), c = Math.cos(ry); box('#a37b4d', x, .42, z, .38, .03, .38, ry); box('#a37b4d', x - s * .18, .62, z - c * .18, .38, .2, .025, ry); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('#3b3f3f', x + (i * c + j * s) * .16, 0, z + (-i * s + j * c) * .16, .025, j < 0 ? .7 : .42, .025, ry); };
  const shelf = (x, z, w, dd, h, fill, along) => { // along 'x'|'z'
    box('#5f4630', x, 0, z, w, h, .02 + (along === 'x' ? .0 : dd - .02)); if (along === 'x') box('#5f4630', x, 0, z, w, .06, dd);
    const n = Math.round(h / .42); for (let i = 1; i <= n; i++) box('#74573b', x, i * h / n - .03, z, w, .03, dd); solid(x, z, w, dd, h);
    if (along === 'x') { box('#5f4630', x - w / 2, 0, z, .04, h, dd); box('#5f4630', x + w / 2, 0, z, .04, h, dd); }
    if (fill) { const L = along === 'x' ? w : dd, D = along === 'x' ? dd : w, pal = ['#7a3b34', '#33525e', '#5d6a43', '#a08a55', '#4d3a55', '#83786a']; for (let i = 0; i < n; i++) for (const s of along === 'x' ? [1] : [-1, 1]) { let q = -L / 2 + .06; while (q < L / 2 - .08) { const bw = .03 + rnd() * .04, bh = .22 + rnd() * .12; if (rnd() > .12) { const off = s * (D / 2 - .06), y = i * h / n + .03, c = pal[rnd() * 6 | 0]; along === 'x' ? box(c, x + q, y, z + off * .2, bw, bh, D * .7) : box(c, x + off, y, z + q, .16, bh, bw); } q += bw + .008; } } }
  };
  const board = (text, x, z, ry, w = 4.2, small) => { const t = tex(1024, 320, (g, a, b) => { g.fillStyle = '#6b4a2c'; g.fillRect(0, 0, a, b); g.fillStyle = '#17382c'; g.fillRect(12, 12, a - 24, b - 24); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(220,235,225,.022)'; g.fillRect(rnd() * a * .8, 14 + rnd() * b * .7, 200, 40); } g.fillStyle = 'rgba(238,242,230,.88)'; g.textBaseline = 'middle'; const ls = text.split('\n'); ls.forEach((l, i) => { g.font = `600 ${small || 58}px "Klee One",serif`; g.fillText(l, 70, 160 + (i - (ls.length - 1) / 2) * (small || 58) * 1.35); }); }); const m = pic(t, x, 1.62, z, w, 1.3, ry); return m; };
  const classroom = (x0, text) => {
    const b = board(text, x0 + .12, 3.6, Math.PI / 2); box('#74573b', x0 + 1.15, 0, 3.6, 1.7, .12, 4.4); box('#8a6a45', x0 + 1.4, .12, 3.6, .55, .95, 1.1); solid(x0 + 1.4, 3.6, .55, 1.1, 1.07);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const jx = (rnd() - .5) * .12, jz = (rnd() - .5) * .12, x = x0 + 2.9 + i * 1.12 + jx, z = 1.25 + j * 1.4 + jz; box('#b08a58', x, .68, z, .45, .035, .64); legs('#3b3f3f', x, z, .43, .6, .68); box('#7c8583', x, .54, z, .4, .12, .55); solid(x, z, .45, .64, .7); chair(x + .42 + (rnd() < .2 ? .18 : 0), z, -Math.PI / 2 + (rnd() - .5) * .5); }
    box('#74573b', x0 + 8.72, 0, 3.4, .36, .9, 5); solid(x0 + 8.72, 3.4, .36, 5, .9); for (let i = 0; i < 9; i++) box('#241a12', x0 + 8.53, .1 + (i % 2) * .42, 1.2 + i * .54, .02, .32, .44);
    return b;
  };
  setF(1); classroom(10, '1年A組　学級目標\n「みんなで帰ろう」'); classroom(19, 'いのこり：\n　　　　　　　　　きみ'); locker(27.62, 7.0, 'W'); locker(10.4, .5, 'E');
  setF(2); W.board = classroom(19, '11月24日（木）　日直：\n　　もう　下校時刻　です'); W.boardAlt = (() => { const m = board('　　　うしろ', 19.121, 3.6, Math.PI / 2, 4.2, 120); m.visible = false; return m; })();
  classroom(10, '黒板はきれいに消すこと');
  locker(27.62, 7.0, 'W'); locker(10.4, .5, 'E');
  W.seat = { f: 2, x: 19 + 2.9 + 4 * 1.12 + .45, z: 1.25 };

  // 理科室
  setF(1);
  for (const [x, z] of [[2.9, 2.6], [6.3, 2.6], [2.9, 5.2], [6.3, 5.2]]) { box('#26302f', x, .8, z, 2.4, .06, 1); box('#7b6f58', x, 0, z, 2.2, .8, .8); solid(x, z, 2.4, 1, .86); cyl('#9aa5a5', x + .8, .86, z, .02, .3); for (let i = 0; i < 3; i++) cyl(['#6e8f86', '#92714e', '#56727e'][i], x - .7 + i * .22, .86, z + .2, .05, .16 + i * .05); }
  board('　人体のしくみ', .12, 4, Math.PI / 2, 3.6); locker(9.55, 1, 'W');
  shelf(9.75, 4.2, .4, 3, 2, false, 'z'); for (let i = 0; i < 14; i++) cyl(['#b8c2a0', '#9c8c5a', '#7a8f90'][i % 3], 9.52, .45 * (1 + i % 4) - .02, 2.9 + i * .2, .045, .2);
  // 図書室
  for (const x of [30.9, 32.8, 34.7, 36.6]) shelf(x, 2.7, .5, 3.9, 2.1, true, 'z'); table(33.6, 6.2, 2.6, 1); for (const s of [-.8, .1, .8]) { chair(33.6 + s, 5.45, 0); chair(33.6 + s, 6.95, Math.PI); } box('#cfc9b4', 33.4, .721, 6.2, .55, .012, .4, .2); locker(38.6, .5, 'W'); box('#8a6a45', 28.5, 0, 5, .6, 1, 2.2); solid(28.5, 5, .6, 2.2, 1);
  // トイレ（各階）
  for (let f = 0; f < 3; f++) {
    setF(f);
  for (let i = 0; i < 3; i++) { const x = 41 + i * 1.35; box('#8fa39b', x - .67, .1, .85, .04, 1.95, 1.7); solid(x - .67, .85, .06, 1.7, 2); box('#9db1a8', x, .1, 1.68, 1.28, 1.95, .04); solid(x, 1.68, 1.3, .08, 2); cyl('#e6e6de', x, 0, .7, .22, .4); box('#2a2f2d', x + .45, 1.0, 1.71, .05, .08, .03); spot({ kind: 'hide', x, y: 1.2, z: 1.5, dx: 0, dz: 1, name: '個室に隠れる', stall: i + 1 }); }
  for (let i = 0; i < 3; i++) { box('#dcdcd2', 39.4, .7, 3.4 + i * 1.1, .5, .18, .7); cyl('#a5aeae', 39.25, .88, 3.4 + i * 1.1, .02, .2); } solid(39.4, 4.5, .5, 3, .9); pic(tex(256, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#54686a'); q.addColorStop(.5, '#1d2a2c'); q.addColorStop(1, '#41575a'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), 39.12, 1.6, 4.5, 3.1, .9, Math.PI / 2);
  }
  // 放送室
  setF(1);
  box('#454b4a', 3.6, 0, 14.5, .8, .8, 3.4); solid(3.6, 14.5, .8, 3.4, .9); box('#2b302f', 3.45, .8, 14.5, .4, .35, 3); for (let i = 0; i < 20; i++) box(i % 7 ? '#8b9290' : '#c3362b', 3.7 + (i % 2) * .12, .8, 13.2 + i * .13, .04, .05, .04); cyl('#1a1a1a', 3.85, .8, 14.5, .012, .35); sph('#333', 3.85, 1.17, 14.5, .04); chair(4.6, 14.4, -Math.PI / 2); shelf(6.8, 17.65, 3, .4, 2, true, 'x'); locker(9.6, 17.5, 'W'); box('#cfc9b4', 3.72, .801, 15.7, .25, .02, .35); table(8.6, 15, .9, 1.6);
  // 保健室
  setF(0);
  for (const z of [12.1, 14.3]) { box('#dcded6', 19.7, .42, z, 2, .16, .95); legs('#8d9494', 19.7, z, 2, .9, .42); box('#f0f0ea', 20.4, .58, z, .42, .1, .6); solid(19.7, z, 2, .95, .6); box('#8d9494', 18.6, 0, z + .75, .03, 2.1, .03); }
  box('#aebfb8', 19.7, .5, 13.2, 2.1, 1.55, .03); solid(19.7, 13.2, 2.1, .06, 2); table(10.7, 16.5, 1, 1.8, .72); chair(11.5, 16.5, -Math.PI / 2); box('#b9c0b9', 10.4, 0, 13.4, .55, 1.9, 1.5); box('#2f4348', 10.68, .9, 13.4, .01, .85, 1.35); solid(10.4, 13.4, .55, 1.5, 1.9); for (let i = 0; i < 8; i++) cyl(['#7a5230', '#e0ddd0'][i % 2], 10.62, .95 + (i > 3) * .4, 12.95 + (i % 4) * .28, .04, .14); locker(15.4, 17.6, 'N'); table(15, 13.4, 1.5, .8, .5, '#6d8578'); box('#e6e2d4', 11, .72, 16.1, .3, .02, .4);
  spot({ kind: 'hide', x: 19, y: .4, z: 12.1, dx: -1, dz: 0, low: 1, name: 'ベッドの下に隠れる' });
  // 美術室
  setF(2);
  table(28.6, 14.4, 2.8, 1.3); shelf(32.65, 14, .5, 3, 1.1, false, 'z'); for (let i = 0; i < 3; i++) { const z = 13 + i; cyl('#d9d5c8', 32.65, 1.1, z, .11, .1); sph('#d9d5c8', 32.65, 1.42, z, .13, .17, .14); cyl('#d9d5c8', 32.65, 1.18, z, .055, .14); } locker(24.4, 17.5, 'E');
  for (const [x, z, r] of [[25, 15.5, .9], [26.7, 16.7, 2.4]]) { box('#8a6a45', x, .5, z, .7, .9, .03, r); for (const s of [-.28, .28]) box('#5f4630', x + s * Math.cos(r), 0, z - s * Math.sin(r), .04, 1.7, .04); solid(x, z, .6, .6, 1.7); }
  pic(tex(256, 320, (g, w, h) => { g.fillStyle = '#ddd6c2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,36,30,.75)'; g.lineWidth = 3; g.beginPath(); g.ellipse(128, 130, 48, 62, 0, 0, 7); g.moveTo(98, 126); g.arc(108, 126, 14, 0, 7); g.moveTo(162, 126); g.arc(148, 126, 14, 0, 7); g.moveTo(122, 126); g.lineTo(134, 126); g.moveTo(108, 162); g.quadraticCurveTo(128, 178, 148, 162); g.moveTo(50, 300); g.quadraticCurveTo(70, 210, 128, 200); g.quadraticCurveTo(190, 210, 208, 300); g.moveTo(128, 204); g.lineTo(118, 290); g.lineTo(130, 306); g.lineTo(140, 290); g.closePath(); g.stroke(); g.beginPath(); g.arc(128, 100, 58, 3.4, 6.1); g.lineWidth = 12; g.stroke(); }), 25.02, .98, 15.53, .62, .8, .9);
  table(25, 12.6, 1, .7, .8); for (let i = 0; i < 6; i++) box(['#a33', '#346', '#a82', '#474', '#ddd', '#222'][i], 24.7 + i * .12, .8, 12.6, .05, .06, .16);
  // 倉庫
  setF(0);
  shelf(37.5, 11.4, 6, .5, 2, false, 'x'); for (let i = 0; i < 9; i++) box(['#8c744e', '#75613f', '#4f5a5c'][i % 3], 35 + i * .62, .05 + (i % 4) * .4, 11.4, .42, .3, .36); for (const [x, z, h] of [[33.6, 16.8, .8], [34.6, 17.2, .55], [33.7, 15.6, 1.2]]) { box('#8c744e', x, 0, z, .9, h, .8, .1); solid(x, z, .9, .85, h); } for (let i = 0; i < 5; i++) box('#5a7566', 37.2, i * .11, 15, 2.2, .1, 1.4, i * .02); solid(37.2, 15, 2.2, 1.4, .6); locker(41.6, 12.2, 'W');
  // 音楽室
  setF(2);
  box('#0f0f10', 3.6, .62, 25.4, 1.5, .34, 1.7); box('#0f0f10', 3.0, .62, 26.3, .8, .34, .9); box('#17171a', 3.2, 1.02, 25.9, 1.7, .03, 2, -.15); for (const [x, z] of [[4.2, 24.7], [4.2, 26.1], [2.8, 26.5]]) cyl('#0f0f10', x, 0, z, .06, .62); box('#0f0f10', 4.45, .66, 25.4, .4, .06, 1.6); box('#ece8da', 4.5, .72, 25.4, .24, .02, 1.45); for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) box('#111', 4.45, .74, 24.8 + i * .14, .15, .02, .05); box('#1a1512', 5.3, 0, 25.4, .4, .48, .8); solid(3.6, 25.7, 2, 2.4, 1.1); solid(5.3, 25.4, .4, .8, .5);
  for (let i = 0; i < 8; i++) chair(7.3 + (i % 4) * .85, 26.4 + (i / 4 | 0) * 1.1, -Math.PI / 2 + (rnd() - .5) * .4); locker(.45, 22, 'E');
  for (let i = 0; i < 4; i++) { const hs = ['#e4e0d2', '#2c211a', '#6d5a45', '#bdb7a7'][i]; pic(tex(192, 240, (g, w, h) => { g.fillStyle = '#6a5128'; g.fillRect(0, 0, w, h); g.fillStyle = '#201a16'; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = hs; g.beginPath(); g.ellipse(96, 102, 52, 62, 0, 0, 7); g.fill(); g.fillStyle = '#b39a7c'; g.beginPath(); g.ellipse(96, 112, 33, 45, 0, 0, 7); g.fill(); g.fillStyle = '#0c0a08'; for (const s of [-13, 13]) { g.beginPath(); g.ellipse(96 + s, 105, 6, 4, 0, 0, 7); g.fill(); } g.fillStyle = '#2b2420'; g.fillRect(40, 168, 112, 58); g.fillStyle = '#ddd6c6'; g.fillRect(84, 156, 24, 26); g.fillStyle = '#5f3b30'; g.fillRect(84, 135, 24, 3); }), 10.88, 2, 23 + i * 1.4, .6, .76, -Math.PI / 2); }
  // 校長室
  setF(0);
  box('#4b3222', 13.6, 0, 26.6, .9, .76, 2.2); solid(13.6, 26.6, .9, 2.2, .76); box('#2a1c17', 12.5, .1, 26.6, .6, 1.2, .7); solid(12.5, 26.6, .6, .7, 1.2); for (const x of [15.8, 17.8]) { box('#3d2a26', x, .1, 25.4, .75, .35, 1.8); box('#3d2a26', x + (x > 17 ? .32 : -.32), .1, 25.4, .18, .8, 1.8); solid(x, 25.4, .8, 1.8, .8); } box('#5a4030', 16.8, .3, 25.4, .6, .05, 1.2); solid(16.8, 25.4, .6, 1.2, .35); shelf(14, 21.35, 3.4, .4, 2, true, 'x'); box('#e9e2cc', 13.65, .762, 26.5, .24, .008, .13, .3);
  // 職員室
  setF(0);
  for (const x of [22.7, 27]) for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { const z = 23.9 + j * 1.25, X = x + s * .38; box('#8d9592', X, .68, z, .74, .04, 1.2); box('#707876', X, 0, z + .42, .6, .68, .3); for (let q = 0; q < 3; q++) box(['#ddd8c8', '#4d6470', '#8a5648', '#cfc7ae'][rnd() * 4 | 0], X - s * .1 + rnd() * .1, .72, z - .4 + q * .32, .26, .02 + rnd() * .22, .2, rnd()); if (j < 3) chair(X + s * .72, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
  for (const x of [22.7, 27]) solid(x, 25.15, 1.5, 3.75, .75); locker(19.45, 28.3, 'E'); box('#555d5b', 30.83, 1.2, 25, .14, .7, .9); box('#c9b26a', 30.75, 1.5, 25, .02, .12, .18); shelf(25, 28.6, 5, .4, 1.1, true, 'x');
  // 昇降口
  setF(0);
  for (const x of [33.6, 35.4, 40.8, 42.6]) { box('#7b6248', x, 0, 25, .5, 1.45, 3.2); solid(x, 25, .5, 3.2, 1.45); for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) for (const s of [-1, 1]) box(rnd() < .08 ? '#0e0c0a' : '#957a5b', x + s * .251, .08 + i * .34, 23.6 + j * .35, .01, .3, .31); }
  box('#4e5d55', 38, .004, 27.6, 4, .012, 2.4);
  pic(tex(512, 384, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0d2030'); q.addColorStop(1, '#466a7e'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#0a1412'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 260); g.quadraticCurveTo(120, 200, 200, 270); g.lineTo(320, 270); g.quadraticCurveTo(420, 190, 512, 250); g.lineTo(512, h); g.fill(); g.fillStyle = '#1a2625'; g.fillRect(200, 230, 16, 90); g.fillRect(300, 230, 16, 90); g.fillStyle = '#e2ece8'; g.beginPath(); g.arc(380, 70, 22, 0, 7); g.fill(); g.strokeStyle = '#6a7170'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, h); g.moveTo(0, 210); g.lineTo(w, 210); g.stroke(); }), 38, 1.05, 28.94, 3.2, 2.1, Math.PI, { basic: 1 }); W.cols[F].push({ x0: 36.4, x1: 39.6, z0: 28.85, z1: 29.2 });
  for (let i = 0; i < 9; i++) box('#83888a', 37.7 + i * .075, 1.0 + (i % 2) * .03, 28.88, .07, .035, .035, 0); box('#b28d3a', 38, .86, 28.86, .13, .15, .06);
  // 廊下（各階）
  for (let f = 0; f < 3; f++) {
    setF(f);
  locker(.45, 14.6, 'E'); locker(44.55, 13, 'W'); locker(21.45, 14.5, 'E'); locker(14, 20.6, 'N'); locker(35.8, 18.45, 'S');
  for (const [x, z, s] of [[19, 8.2, 1], [33, 20.0, 0], [6, 18.2, 1]]) if (s) { cyl('#a32a20', x, .05, z + .05, .08, .5); sph('#a32a20', x, .56, z + .05, .08, .05); box('#ddd', x, 1.0, z - .08, .2, .3, .02); }
  for (const [x, z, ry, t, c] of [[5.4, 10.88, Math.PI, 'ろうかは\n走らない', '#c9b04a'], [16.5, 10.88, Math.PI, '保健だより', '#7da394'], [35, 10.88, Math.PI, '下校時刻を\n守ろう', '#b7634f'], [13, 18.12, 0, '図書室へ\n行こう', '#6c8fa3'], [28, 18.12, 0, '戸締り\n確認！', '#c9b04a'], [38, 18.12, 0, '文化祭', '#a36c8c']]) pic(tex(256, 340, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,252,238,.88)'; g.fillRect(16, 60, w - 32, h - 120); g.fillStyle = '#26221c'; g.font = '700 44px "Zen Kaku Gothic New",sans-serif'; g.textAlign = 'center'; t.split('\n').forEach((l, i, a) => g.fillText(l, w / 2, 185 + (i - (a.length - 1) / 2) * 56)); grime(g, w, h, 9, .5); }), x, 1.6, z, .55, .74, ry);
  }
  // 非常口・火災報知器
  const exT = tex(256, 96, (g, w, h) => { g.fillStyle = '#0c7a47'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8fff0'; g.font = '700 46px "Zen Kaku Gothic New",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('非常口', 158, 50); g.beginPath(); g.arc(50, 24, 9, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#e8fff0'; g.lineCap = 'round'; g.beginPath(); g.moveTo(48, 38); g.lineTo(42, 60); g.lineTo(58, 70); g.lineTo(52, 86); g.moveTo(42, 60); g.lineTo(26, 76); g.moveTo(46, 42); g.lineTo(66, 50); g.moveTo(46, 42); g.lineTo(28, 50); g.stroke(); });
  const glT = tex(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.25, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  W.glow = (c, x, y, z, s, o = .5) => { const m = new T3.Sprite(new T3.SpriteMaterial({ map: glT, color: c, transparent: true, opacity: o, blending: T3.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.scale.set(s, s, 1); return m; };
  for (let f = 0; f < 3; f++) { setF(f); for (const [x, z, ax] of [...(f ? [] : [[38, 28.75, 0]]), [22.5, 9.5, 1], [1.5, 11.2, 0], [43.5, 17.8, 0], [31.2, 19.5, 1], [8, 19.5, 1]]) { for (const s of [0, Math.PI]) { const p = pic(exT, x, 2.55, z, .8, .3, (ax ? Math.PI / 2 : 0) + s, { basic: 1 }); if (ax) p.position.x += s ? -.03 : .03; else p.position.z += s ? -.03 : .03; } G.add(W.glow(0x2fd886, x, 2.55, z, 2.2, .35)); W.greens.push([x, 2.35 + f * FH, z, f]); } }
  for (let f = 0; f < 3; f++) for (const [x, z] of [[15, 10.86], [30.2, 18.14], [2.86, 13]]) { setF(f); cyl('#7a1410', x, 1.75, z, .09, .05, Math.PI / 2); G.add(W.glow(0xff3322, x, 1.8, z + (z > 11 && z < 14 ? 0 : z > 15 ? .1 : -.1), .8, .55)); }
  // 天井灯（消えている）
  for (let f = 0; f < 3; f++) for (const [x, z, a] of [[4, 9.5, 1], [10, 9.5, 1], [16, 9.5, 1], [28, 9.5, 1], [34, 9.5, 1], [40, 9.5, 1], [4, 19.5, 1], [14, 19.5, 1], [20, 19.5, 1], [26, 19.5, 1], [37, 19.5, 1], [23, 3, 1], [23, 6, 1], [14, 3, 1], [14, 6, 1], [5, 4, 1], [33, 6, 1], [25, 25, 1], [38, 25, 1], [15, 15, 1], [28, 14, 1]]) if (setF(f), z < 21 || !f) box('#c8cbc2', x, 2.93, z, 1.3, .07, .22);


  // ---- 新しい部屋 ----
  // 家庭科室
  setF(0); for (const [x, z] of [[2.9, 2.6], [6.3, 2.6], [2.9, 5.2], [6.3, 5.2]]) { box('#a9aca2', x, .8, z, 2.4, .05, 1); box('#6d5a45', x, 0, z, 2.2, .8, .8); solid(x, z, 2.4, 1, .85); box('#3a4042', x + .6, .851, z, .6, .01, .5); cyl('#9aa5a5', x + .6, .85, z + .32, .02, .26); }
  for (let i = 0; i < 6; i++) if (i !== 4) { box('#1d1512', 2.2 + i * .13, .85, 2.35, .025, .025, .12); box('#c6cfd0', 2.2 + i * .13, .855, 2.55, .03, .006, .26); }
  board('包丁は　かならず\n　　６本　そろえて返すこと', .12, 4, Math.PI / 2, 3.6); box('#c9ccc4', 9.55, 0, 3, .7, 1.8, .8); solid(9.55, 3, .7, .8, 1.8); shelf(9.72, 5.4, .4, 2.2, 2, false, 'z'); for (let i = 0; i < 12; i++) cyl('#dcd9cc', 9.52, .45 * (1 + i % 4) - .02, 4.6 + i * .14, .07, .08); locker(.45, .5, 'E');
  // 講堂：卒業式のまま並んだいす
  box('#6b4a2c', 11.4, 0, 4, 2.6, .55, 7.8); solid(11.4, 4, 2.6, 7.8, .55); for (const z of [.7, 7.3]) for (let i = 0; i < 5; i++) box(i % 2 ? '#3f0d0c' : '#541312', 12.5 + (i % 2) * .05, .55, z + (i - 2) * .22, .1, 2.45, .24); box('#8a6a45', 12.1, .55, 4, .5, 1.05, .9);
  pic(label('第41回　卒業証書授与式', '#d8d0b8', '#1b1a18', 1024, 128), 10.13, 2.45, 4, 5.6, .7, Math.PI / 2);
  for (let i = 0; i < 9; i++) for (const [a, n] of [[1.2, 4], [4.9, 3]]) { const x = 18 + i * 1.5; for (let j = 0; j < n; j++) chair(x, a + j * .56, -Math.PI / 2 + (rnd() - .5) * .16); solid(x, a + (n - 1) * .28, .45, n * .56, .8); }
  chair(26.3, 3.95, Math.PI / 2); locker(38.6, .5, 'W'); locker(38.6, 5.6, 'W'); locker(13.4, 7.45, 'E');
  // 宿直室：テレビだけがついている
  box('#2b2f24', 6.5, 0, 14.5, 6.8, .011, 6.8); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { box((i + j) % 2 ? '#7d7a4e' : '#87845a', 4.8 + j * 3.3, .012, 12 + i * 1.7, 3.2, .012, 1.62); box('#23291f', 3.18 + j * 3.3, .014, 12 + i * 1.7, .05, .012, 1.62); }
  box('#5a3c24', 6, .34, 14.3, 1, .05, 1); legs('#4a301c', 6, 14.3, .95, .95, .34); solid(6, 14.3, 1, 1, .4); cyl('#77806f', 6.15, .39, 14.2, .07, .1); cyl('#cfc8b4', 5.8, .39, 14.5, .04, .07); box('#1e1f1e', 6.05, .39, 14.62, .18, .025, .24);
  box('#b9b5a6', 8.3, .024, 16.6, 1.9, .1, 1); box('#5b4a55', 8.5, .12, 16.6, 1.5, .09, 1.05); box('#ddd9cd', 7.55, .12, 16.6, .32, .1, .5); solid(8.3, 16.6, 1.9, 1, .3);
  box('#4a3626', 3.5, 0, 14.3, .6, .5, 1.1); box('#17181a', 3.48, .5, 14.3, .5, .56, .72); solid(3.5, 14.3, .6, 1.1, 1); W.tv = tex(64, 48, () => {}); W.tvG = W.tv.image.getContext('2d'); pic(W.tv, 3.735, .8, 14.3, .58, .42, Math.PI / 2, { basic: 1 }); G.add(W.glow(0x9fc4d8, 3.9, .8, 14.3, 2.4, .4));
  for (let i = 0; i < 3; i++) box('#26262b', 9.86, .9, 12.4 + i * .42, .06, 1.1, .34); box('#6b5030', 9.88, 2, 12.8, .05, .04, 1.5); locker(3.45, 17.5, 'E');
  // パソコン室：1台だけ画面がついている
  setF(1); for (let i = 0; i < 3; i++) { const x = 26 + i * 2.3; box('#9a9c92', x, .68, 14.5, .8, .04, 4.2); box('#5b605e', x, 0, 14.5, .5, .68, 4); solid(x, 14.5, .8, 4.2, 1.1); for (let j = 0; j < 4; j++) { const z = 13 + j; box('#c7c2ae', x - .05, .72, z, .4, .4, .46); box('#12181a', x + .155, .78, z, .01, .3, .37); box('#b9b4a0', x + .3, .72, z, .16, .025, .4); chair(x + .85, z, -Math.PI / 2 + (rnd() - .5) * .6); } }
  pic(tex(256, 200, (g, w, h) => { g.fillStyle = '#02110a'; g.fillRect(0, 0, w, h); g.fillStyle = '#56e09a'; g.font = '700 25px "Zen Kaku Gothic New",monospace'; for (let i = 0; i < 6; i++) g.fillText('かえりなさい', 14 + (i % 2) * 44, 32 + i * 30); }), 28.47, .93, 15, .37, .3, Math.PI / 2, { basic: 1 }); G.add(W.glow(0x46d890, 28.6, .95, 15, 1.7, .4)); locker(32.6, 17.4, 'W'); locker(24.4, 11.6, 'E');
  // 被服室：見ていない間に近づいてくるマネキン
  setF(2); for (const x of [13.5, 17.3]) { table(x, 14.6, 1.5, 3.4, .74, '#a48b66'); for (let j = 0; j < 3; j++) { const z = 13.5 + j * 1.1; box('#1c1f20', x, .74, z, .42, .05, .18); box('#1c1f20', x - .15, .79, z, .07, .2, .1); box('#1c1f20', x, .95, z, .38, .08, .1); } }
  locker(20.55, 12, 'W'); locker(10.45, 17.4, 'E'); board('仮縫いの人形を　うごかさないこと', 10.12, 14.5, Math.PI / 2, 3.4);

  // ---- 階段 ----
  setF(3);
  for (const e of [1, -1]) {
    const X = u => e > 0 ? 45 + u : -u, zc = e > 0 ? 9.5 : 19.5, zA = zc - .75, zB = zc + .75, n = 10, dr = ST.run / n, dh = ST.rise / n, uL = ST.pad + ST.run, xb = (a, b, f, z0, z1, low) => W.cols[f].push({ x0: Math.min(X(a), X(b)), x1: Math.max(X(a), X(b)), z0, z1, low });
    for (let f = 0; f < 3; f++) {
      const y = f * FH; box('#fff', X(ST.pad / 2), y - .4, zc, ST.pad, .4, 3, 0, 'cor');
      uvY = y; for (const z of [zc - 1.5, zc + 1.5]) box('#fff', X(ST.len / 2), y, z, ST.len, FH, TH, 0, 'wall'); box('#fff', X(ST.len), y, zc, TH, FH, 3.2, 0, 'wall'); uvY = null;
      for (const z of [zc - 1.5, zc + 1.5]) xb(0, ST.len + .1, f, z - .1, z + .1); xb(ST.len - .1, ST.len + .3, f, zc - 1.6, zc + 1.6); xb(ST.pad, uL, f, zc - .05, zc + .05, true);
      if (f === 0) xb(ST.pad, uL, 0, zc, zc + 1.5); if (f === 2) xb(ST.pad, uL, 2, zc - 1.5, zc);
      pic(label(`${f + 1}F`, '#cfcab4', '#8a2a20', 256, 160, '"Zen Antique",serif', 130), X(.5), y + 1.75, zc - 1.385, .8, .5, 0);
      if (f === 2) break;
      if (f === 0) { box('#fff', X(ST.pad - .01), 0, zB, .04, H, 1.5, 0, 'wall'); const m = new T3.Mesh(new T3.PlaneGeometry(.95, 1.75), doorM); m.position.set(X(ST.pad - .04), .9, zB); m.rotation.y = -e * Math.PI / 2; G.add(m); pic(label('用具入れ', '#e8e4d2', '#1c2320'), X(ST.pad - .04), 1.95, zB, .5, .13, -e * Math.PI / 2); }
      for (let i = 0; i < n; i++) for (const up of [1, 0]) { const u = up ? ST.pad + dr * (i + .5) : uL - dr * (i + .5), top = y + dh * (i + 1) + (up ? 0 : ST.rise), b = f ? top - .36 : 0, z = up ? zA : zB; box('#73786e', X(u), b, z, dr + .01, top - b, 1.42); box('#3c4a42', X(u - (up ? 1 : -1) * dr * .42), top, z, .05, .012, 1.4); if (i % 2 === 0) box('#4b3524', X(u), top, zc + (up ? -.03 : .03), .03, .88, .03); }
      box('#fff', X((uL + ST.len) / 2), y + ST.rise - .2, zc, ST.len - uL, .2, 3, 0, 'cor');
      const L = Math.hypot(ST.run, ST.rise), a = Math.atan2(ST.rise, ST.run) * e; for (const up of [1, 0]) add('plain', unit, mat4(X(ST.pad + ST.run / 2), y + ST.rise * (up ? .5 : 1.5) + .95, zc + (up ? -.03 : .03), L, .06, .06, 0, 0, up ? a : -a), '#5f4630');
      pic(tMoon, X(ST.len - .115), y + ST.rise + 1.5, zc, 1.9, 1.3, -e * Math.PI / 2, { basic: 1 });
    }
    box('#fff', X(ST.len / 2), 2 * FH + H, zc, ST.len, .1, 3, 0, 'ceil');
    // 3階から上へ続く側はふつうの壁でふさぐ。行き止まりに見えないよう、下り階段の看板をつける
    uvY = 2 * FH; box('#fff', X(ST.pad + .06), 2 * FH, zA, .1, H, 1.5, 0, 'wall'); uvY = null;
    // 遠くからでも見える、光る看板
    const lit = (t, x, y, z, w, h, ry) => { const m = pic(t, x, y, z, w, h, ry, { basic: 1 }); m.material.fog = false; return m; };
    const sign = (t, w = 640, h = 160) => label(t, '#0c7a47', '#eafff2', w, h);
    for (let f = 0; f < 3; f++) {
      const t = sign(['階段 ↑ 2階へ', '階段 ↑3階 ↓1階', '階段 ↓ 2階へ'][f]);
      for (const s of [0, Math.PI]) { const p = lit(t, X(-.6), f * FH + 2.62, zc, 2.2, .55, Math.PI / 2 + s); p.position.x += s ? -.015 : .015; }
      const g = W.glow(0x3fe59a, X(-.75), f * FH + 2.6, zc, 3.4, .5); g.material.fog = false; G.add(g); W.greens.push([X(-.5), f * FH + 2.3, zc, f]);
      if (f) lit(sign(`↓ ${f}階`, 256, 128), X(ST.len - .115), f * FH + .75, zB, .9, .45, -e * Math.PI / 2);
      if (f < 2) lit(sign(`↑ ${f + 2}階`, 256, 128), X(ST.len - .115), f * FH + ST.rise + .55, zA, .9, .45, -e * Math.PI / 2);
    }
  }

  // ---- 束ねて置く ----
  for (let f = 0; f < 4; f++) for (const k in mats) { setF(f); const b = buf[k]; if (!b.p.length) continue; const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); if (mats[k].vertexColors) g.setAttribute('color', new T3.Float32BufferAttribute(b.c, 3)); const m = new T3.Mesh(g, mats[k]); m.receiveShadow = true; m.castShadow = k === 'plain' || k === 'wall'; G.add(m); }

  // ---- 人体模型（見ていない間に向きが変わる）と心臓 ----
  const mk = (geo, c, x, y, z, sx, sy, sz, par, o = {}) => { const m = new T3.Mesh(geo, P({ color: new T3.Color(c).convertSRGBToLinear(), ...o })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m); return m; };
  setF(1); const man = new T3.Group(); man.position.set(1.1, 0, 6.9); mk(cylG, 0x3a3a3a, 0, .04, 0, .3, .08, .3, man);
  for (const s of [-1, 1]) { const c = s < 0 ? 0x9e4036 : 0xc7a184; mk(cylG, c, s * .09, .48, 0, .065, .8, .07, man); mk(cylG, c, s * .25, 1.12, 0, .045, .62, .045, man).rotation.z = s * .12; mk(sphG, c, s * .1, 1.18, 0, .12, .34, .12, man); mk(sphG, c, s * .035, 1.68, 0, .07, .13, .1, man); mk(sphG, 0xf2efe2, s * .04, 1.7, .088, .02, .02, .02, man); mk(sphG, 0x111111, s * .04, 1.7, .105, .009, .009, .009, man); }
  mk(sphG, 0x120505, 0, 1.25, .07, .075, .1, .07, man); W.vis.heart = mk(sphG, 0xb3202a, 0, 1.25, .11, .055, .07, .05, man, { emissive: 0x3a0406 }); G.add(man); W.man = man; W.cols[F].push({ x0: .8, x1: 1.4, z0: 6.6, z1: 7.2, low: true });
  // ---- 被服室のマネキンと、廊下に立つ影 ----
  setF(2); W.dolls = [[11.2, 12.7], [15.4, 12.2], [19.8, 13.8], [15.4, 17.3], [12, 16.6]].map(([x, z]) => { const g = new T3.Group(), c = 0xb9ad96; g.position.set(x, 0, z); mk(cylG, 0x2b2622, 0, .02, 0, .2, .04, .2, g); mk(cylG, 0x2b2622, 0, .5, 0, .02, 1, .02, g); mk(sphG, c, 0, 1.02, 0, .17, .17, .14, g); mk(sphG, c, 0, 1.3, 0, .18, .25, .13, g); mk(sphG, c, 0, 1.46, 0, .2, .09, .1, g); mk(cylG, c, 0, 1.58, .01, .05, .14, .05, g); mk(sphG, c, 0, 1.75, .02, .09, .125, .1, g); mk(cylG, 0x5c1411, 0, 1.22, .128, .004, .3, .004, g); g.rotation.y = rnd() * 6; G.add(g); return g; });
  { const g = W.shade = new T3.Group(), c = 0x101418; for (const s of [-1, 1]) { mk(cylG, 0x8b8a80, s * .07, .3, 0, .035, .6, .035, g); mk(cylG, c, s * .2, 1.0, .02, .035, .62, .035, g); mk(sphG, 0x8b8a80, s * .2, .66, .03, .03, .06, .025, g); } mk(new T3.CylinderGeometry(.6, 1, 1, 14), c, 0, .75, 0, .24, .5, .18, g); mk(cylG, c, 0, 1.12, 0, .15, .45, .1, g); mk(sphG, 0x8f8d82, 0, 1.45, .02, .09, .125, .09, g); mk(sphG, 0x040404, 0, 1.48, -.02, .115, .15, .105, g); for (const s of [-1, 0, 1]) mk(cylG, 0x040404, s * .05, 1.38, .1 - Math.abs(s) * .02, .03, .3, .012, g); g.visible = false; scene.add(g); }
  // ベッドの下からのびてくる手（-x へのびる）
  { const g = W.arm = new T3.Group(), c = 0xb4b3a9; mk(cylG, 0x17191f, .5, .05, 0, .034, .4, .034, g).rotation.z = Math.PI / 2; mk(cylG, c, .17, .045, 0, .02, .34, .02, g).rotation.z = Math.PI / 2; mk(sphG, c, -.03, .04, 0, .05, .018, .034, g); for (let i = 0; i < 4; i++) { const k = mk(new T3.ConeGeometry(1, 1, 5), c, -.13, .03, (i - 1.5) * .02, .007, .17, .007, g); k.rotation.z = Math.PI / 2; k.rotation.y = (i - 1.5) * -.13; } g.visible = false; W.groups[0].add(g); }
  // 机の上の封筒は常に表示、手紙を取ったら消える分だけ別に置く
  W.P = P; W.mk = mk; W.cylG = cylG; W.sphG = sphG; W.tex = tex;
}

// ---- 見回りの先生 ----
function buildSensei(scene) {
  const { mk, cylG, sphG } = W, T3 = THREE, boxG = new T3.BoxGeometry(1, 1, 1), g = new T3.Group(), S = { g };
  const dark = 0x25262a, skin = 0x8f8d80, em = { emissive: 0x050504 }, lin = c => new T3.Color(c).convertSRGBToLinear();
  S.legs = [-1, 1].map(s => { const p = new T3.Group(); p.position.set(s * .09, 1.0, 0); mk(cylG, 0x141518, 0, -.48, 0, .05, .98, .06, p); mk(boxG, 0x0c0c0c, 0, -.97, .06, .1, .06, .27, p); g.add(p); return p; });
  const b = S.body = new T3.Group(); b.position.y = 1.0; g.add(b);
  // すその破れた長いコート
  const cg = new T3.CylinderGeometry(.17, .27, 1.5, 28, 6, true), cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) { const y = cp.getY(i), a = Math.atan2(cp.getZ(i), cp.getX(i)); if (y < -.7) cp.setY(i, y + Math.abs(Math.sin(a * 5.3 + 1)) * .24); const k = 1 + Math.sin(a * 9) * .05 * (1 - (y + .75) / 1.5); cp.setX(i, cp.getX(i) * k); cp.setZ(i, cp.getZ(i) * k); } cg.computeVertexNormals();
  const coat = new T3.Mesh(cg, W.P({ color: lin(dark), side: T3.DoubleSide })); coat.scale.z = .72; coat.position.y = .02; coat.castShadow = true; b.add(coat);
  mk(sphG, dark, 0, .74, -.02, .25, .13, .17, b); mk(boxG, 0x77735f, 0, .58, .125, .07, .3, .02, b).rotation.x = -.05; mk(boxG, 0x3a0c0a, .004, .5, .14, .03, .4, .02, b).rotation.z = .05; mk(boxG, 0xa8a38c, -.12, .5, .13, .08, .05, .01, b);
  const nk = mk(cylG, skin, 0, .93, .05, .036, .36, .036, b, em); nk.rotation.x = .22; for (const s of [-1, 1]) mk(cylG, 0x6d6a5e, s * .025, .93, .078, .008, .32, .008, b).rotation.set(.22, 0, s * .06);
  const h = S.head = new T3.Group(); h.position.set(0, 1.2, .1); b.add(h);
  const ft = W.tex(1024, 512, (c, w, H) => {
    c.fillStyle = '#a9a594'; c.fillRect(0, 0, w, H); const R = Math.random;
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * H, r = 10 + R() * 50, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${50 + R() * 40},50,46,.22)`); q.addColorStop(1, 'rgba(50,45,40,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const vein = (x, y, a, n) => { c.beginPath(); c.moveTo(x, y); for (let i = 0; i < n; i++) { a += (R() - .5) * .9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; c.lineTo(x, y); } c.stroke(); }; c.lineWidth = 1.6; for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(45,28,38,${.2 + R() * .3})`; vein(256 + (R() - .5) * 190, 150 + R() * 210, R() * 6.3, 9); }
    for (const s of [-1, 1]) { c.save(); c.translate(256 + s * 47, 236); c.scale(1, 1.3); let q = c.createRadialGradient(0, 0, 6, 0, 0, 52); q.addColorStop(0, '#000'); q.addColorStop(.52, 'rgba(6,2,2,.98)'); q.addColorStop(.72, 'rgba(38,16,16,.72)'); q.addColorStop(1, 'rgba(40,24,22,0)'); c.fillStyle = q; c.fillRect(-60, -60, 120, 120); c.restore(); c.strokeStyle = 'rgba(12,3,3,.75)'; for (let i = 0; i < 6; i++) { c.lineWidth = 1 + R() * 3; const x = 256 + s * 47 + (R() - .5) * 36; c.beginPath(); c.moveTo(x, 262); c.quadraticCurveTo(x + (R() - .5) * 12, 320, x + (R() - .5) * 10, 320 + R() * 80); c.stroke(); } // 頬のこけ
      const q2 = c.createRadialGradient(256 + s * 74, 326, 4, 256 + s * 74, 326, 46); q2.addColorStop(0, 'rgba(24,18,16,.75)'); q2.addColorStop(1, 'rgba(24,18,16,0)'); c.fillStyle = q2; c.fillRect(256 + s * 74 - 50, 270, 100, 110); }
    c.fillStyle = 'rgba(8,4,4,.85)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(256 + s * 9, 302, 4, 9, s * .3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(16,4,4,.95)'; c.lineWidth = 5; c.beginPath(); c.moveTo(196, 350); c.quadraticCurveTo(256, 368, 316, 350); c.stroke(); c.lineWidth = 2; for (let i = 0; i < 13; i++) { const x = 200 + i * 9.4; c.beginPath(); c.moveTo(x, 344 + R() * 6); c.lineTo(x + 2, 368 + R() * 8); c.stroke(); }
  });
  const hg = new T3.SphereGeometry(1, 40, 32), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const low = Math.max(0, -y); x *= 1 - low * .28; if (z > 0) { z += Math.exp(-(x * x * 40 + (y + .12) ** 2 * 26)) * .16; for (const s of [-1, 1]) z -= Math.exp(-((x - s * .33) ** 2 * 34 + (y - .1) ** 2 * 24)) * .26; } hp.setXYZ(i, x, y, z); } hg.computeVertexNormals();
  const head = new T3.Mesh(hg, new T3.MeshPhongMaterial({ map: ft, shininess: 22, specular: 0x1c1c18, emissive: 0x050504 })); head.scale.set(.118, .2, .135); head.castShadow = true; h.add(head); S.face = head;
  // 目の奥の光
  S.lens = [-1, 1].map(s => { const l = new T3.Mesh(sphG, new T3.MeshBasicMaterial({ color: 0xffe9d0, transparent: true, opacity: .6 })); l.position.set(s * .038, .016, .101); l.scale.setScalar(.0055); h.add(l); return l; });
  // ゆがんだ針金の眼鏡（片方は割れて傾いている）
  const wire = new T3.MeshPhongMaterial({ color: 0x0a0a0a, shininess: 90, specular: 0x888888 }); for (const s of [-1, 1]) { const r = new T3.Mesh(new T3.TorusGeometry(.036, .0022, 8, 32), wire); r.position.set(s * .043, .012, .136); r.rotation.y = s * .28; h.add(r); } const br = new T3.Mesh(boxG, wire); br.position.set(0, .016, .146); br.scale.set(.02, .003, .003); h.add(br);
  // ぬれて張りついた長い髪
  const hair = W.P({ color: 0x030303, shininess: 20, specular: 0x080808, side: T3.DoubleSide }), cap = new T3.Mesh(new T3.SphereGeometry(1, 28, 12, 0, 6.3, 0, 1.15), hair); cap.scale.set(.126, .208, .146); cap.position.set(0, .006, -.012); cap.rotation.x = -.2; h.add(cap);
  for (let i = 0; i < 74; i++) { const a = -2.35 + i / 73 * (Math.PI * 2 - 1.55 + 1.55), f = Math.sin(a + Math.PI / 2 - Math.PI / 2), z = Math.cos(a), front = z > .55, l = front ? .07 + Math.random() * .13 : .24 + Math.random() * .16, pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5, y = .15 - t * l * 1.25, rr = Math.sqrt(Math.max(.05, 1 - (y / .21) ** 2)); pts.push(new T3.Vector3(f * (.121 * Math.max(rr, .8) + .008) + (Math.random() - .5) * .007, y, z * (.139 * Math.max(rr, .86) + .012) + (Math.random() - .5) * .006)); } const m = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), 8, .0022 + Math.random() * .0042, 4), hair); h.add(m); }
  // 口：追ってくると、あごが外れたように開く
  S.mouth = new T3.Group(); S.mouth.position.set(0, -.088, .092); h.add(S.mouth); S.mouth.scale.set(.03, .002, .03); const mo = new T3.Mesh(new T3.SphereGeometry(1, 24, 16), new T3.MeshBasicMaterial({ color: 0x030000 })); S.mouth.add(mo);
  for (const u of [1, -1]) for (let i = 0; i < 8; i++) { const a = (i - 3.5) / 3.5 * 1.05, t = new T3.Mesh(new T3.ConeGeometry(.09, .3 + (i % 3) * .1, 5), new T3.MeshPhongMaterial({ color: 0x5d553c })); t.position.set(Math.sin(a) * .78, u * Math.cos(a) * .82, .62); t.rotation.z = u > 0 ? Math.PI : 0; S.mouth.add(t); }
  S.arms = [-1, 1].map(s => { const p = new T3.Group(); p.position.set(s * .235, .75, 0); mk(cylG, dark, 0, -.38, 0, .04, .8, .045, p); const f = new T3.Group(); f.position.y = -.76; p.add(f); mk(cylG, dark, 0, -.22, 0, .034, .46, .038, f); mk(sphG, skin, 0, -.48, 0, .034, .06, .022, f, em); for (let i = 0; i < 4; i++) { const k = mk(new T3.ConeGeometry(1, 1, 6), skin, (i - 1.5) * .02, -.63, .01, .0075, .27, .0075, f, em); k.rotation.x = Math.PI; k.rotation.z = (i - 1.5) * .1; } p.fore = f; b.add(p); return p; });
  const L = S.lantern = new T3.Group(); L.position.set(0, -.74, .02); mk(cylG, 0x2a2622, 0, .1, 0, .07, .03, .07, L); mk(cylG, 0x2a2622, 0, -.13, 0, .08, .04, .08, L); for (let i = 0; i < 4; i++) mk(cylG, 0x2a2622, Math.cos(i * 1.57) * .062, 0, Math.sin(i * 1.57) * .062, .005, .24, .005, L); const fl = new T3.Mesh(cylG, new T3.MeshBasicMaterial({ color: 0xff9040 })); fl.scale.set(.03, .13, .03); L.add(fl); S.glow = W.glow(0xff6a28, 0, 0, 0, 1.5, .5); L.add(S.glow); S.arms[1].fore.add(L);
  S.light = new T3.PointLight(0xff7430, 1.5, 8, 1.6); S.light.position.set(.35, .55, .5); g.add(S.light);
  S.pose = (t, move, chase) => { const w = Math.sin(t * (chase ? 9 : 4.2)) * move; S.legs[0].rotation.x = w * .5; S.legs[1].rotation.x = -w * .5; b.rotation.z = Math.sin(t * 2.1) * .03 * move; b.rotation.x = chase ? .26 : .1; h.rotation.z = .2 + Math.sin(t * .7) * .13 + (chase ? Math.sin(t * 23) * .09 : 0); h.rotation.x = chase ? -.2 : .08; S.arms[0].rotation.x = chase ? -1.4 + w * .12 : -.12 + w * -.2; S.arms[0].fore.rotation.x = chase ? -.15 : -.12; S.arms[1].rotation.x = chase ? -.8 : -.2 + w * .08; S.arms[1].fore.rotation.x = -.3; const m = chase ? 1 : 0; S.mouth.scale.y += (.002 + m * .062 - S.mouth.scale.y) * .14; S.mouth.scale.x = .026 + m * .01; S.mouth.position.y = -.088 - S.mouth.scale.y * .55; for (const l of S.lens) l.scale.setScalar(chase ? .009 : .0055), l.material.opacity = chase ? 1 : .6; };
  g.visible = false; scene.add(g); return S;
}

// いっしょに遊ぶ友達（制服の生徒）。足もとが原点で、+z を向く
function buildFriend(scene) {
  const { mk, cylG, sphG } = W, T3 = THREE, boxG = new T3.BoxGeometry(1, 1, 1), g = new T3.Group(), S = { g }, navy = 0x26365c, skin = 0xe3b797, em = { emissive: 0x0a0a0c };
  const b = S.body = new T3.Group(); b.position.y = .8; g.add(b);
  S.legs = [-1, 1].map(s => { const p = new T3.Group(); p.position.set(s * .085, .8, 0); mk(cylG, 0x1c2234, 0, -.36, 0, .062, .74, .066, p, em); mk(boxG, 0xe8e6df, 0, -.76, .04, .1, .07, .25, p, em); g.add(p); return p; });
  mk(cylG, navy, 0, .27, 0, .165, .58, .115, b, em); mk(sphG, navy, 0, .53, 0, .19, .09, .118, b, em); mk(boxG, 0xf2f0ea, 0, .44, .108, .1, .22, .02, b, em); mk(boxG, 0xb3262e, 0, .42, .121, .035, .2, .012, b, em); mk(cylG, skin, 0, .62, 0, .045, .12, .045, b, em);
  mk(boxG, 0x7a2f2a, 0, .3, -.17, .27, .36, .13, b, em); // かばん
  const h = S.head = new T3.Group(); h.position.set(0, .76, .01); b.add(h); mk(sphG, skin, 0, 0, 0, .1, .122, .105, h, em);
  const hair = mk(new T3.SphereGeometry(1, 24, 12, 0, 6.3, 0, 1.45), 0x2a1c16, 0, .012, -.012, .113, .132, .12, h, em); hair.rotation.x = -.28; mk(sphG, 0x2a1c16, 0, -.03, -.045, .104, .11, .085, h, em);
  for (const s of [-1, 1]) mk(sphG, 0x120d0c, s * .037, .004, .097, .011, .017, .008, h);
  S.arms = [-1, 1].map(s => { const p = new T3.Group(); p.position.set(s * .2, .5, 0); mk(cylG, navy, 0, -.22, 0, .042, .46, .046, p, em); mk(sphG, skin, 0, -.48, 0, .036, .05, .036, p, em); b.add(p); return p; });
  const t = S.torch = new T3.Group(); t.position.set(0, -.52, 0); S.arms[0].add(t); mk(cylG, 0x3b3f44, 0, -.05, 0, .022, .2, .022, t); S.glow = W.glow(0xfff0d2, 0, -.17, 0, .5, .8); t.add(S.glow);
  S.light = new T3.SpotLight(0xffeccb, 0, 13, .46, .7, 1.2); S.light.position.set(-.2, 1.25, .35); S.light.target.position.set(-.1, 1.1, 5); g.add(S.light, S.light.target);
  S.pose = (t, move, crouch, down, pitch, on) => {
    const w = Math.sin(t) * move; S.legs[0].rotation.x = down ? -1.5 : crouch ? -.9 + w * .3 : w * .6; S.legs[1].rotation.x = down ? -1.35 : crouch ? -.5 - w * .3 : -w * .6;
    const y = down ? .14 : crouch ? .55 : .8; b.position.y += (y - b.position.y) * .2; for (const l of S.legs) l.position.y = b.position.y; b.rotation.x = down ? .45 : crouch ? .35 : .04; h.rotation.x = down ? .5 : -pitch * .7 - (crouch ? .3 : 0);
    S.arms[0].rotation.x = down ? -.6 : -1.35 - pitch * .8; S.arms[1].rotation.x = down ? -.9 : -w * .5; S.glow.material.opacity = on && !down ? .8 : 0; S.light.position.y = b.position.y + .45; S.light.target.position.y = S.light.position.y - .1 + Math.tan(Math.max(-1, Math.min(1, pitch))) * 5; };
  g.visible = true; scene.add(g); return S;
}

// いのこり：名簿の四十一番。いるはずのない、小さな女の子の生徒。昔のセーラー服を着ている。足もとが原点で、+z を向く。近いほど、首がかたむき、口が開き、手がのびる
function buildIno(scene) {
  const { mk, cylG, sphG } = W, T3 = THREE, boxG = new T3.BoxGeometry(1, 1, 1), g = new T3.Group(), S = { g, headY: 1.27 * .88, hang: null }, skin = 0xb9b8ae, cloth = 0x17191f, em = { emissive: 0x060607 }, R = Math.random;
  for (const s of [-1, 1]) { mk(cylG, skin, s * .065, .27, 0, .032, .54, .032, g, em); mk(cylG, 0xd6d3c8, s * .065, .12, 0, .035, .16, .035, g); mk(boxG, 0xc9c5b8, s * .065, .025, .03, .068, .05, .16, g); mk(boxG, 0x8e1512, s * .065, .03, .09, .07, .045, .045, g); mk(sphG, 0x4d3a3a, s * .065, .33, .012, .036, .05, .034, g); }
  const b = S.body = new T3.Group(); b.position.y = .5; g.add(b); const sk = new T3.CylinderGeometry(.5, 1, 1, 48, 1, true), sp = sk.attributes.position; for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)), q = 1 + (sp.getY(i) < 0 ? .09 : .03) * (Math.floor(a * 24 / Math.PI + .5) % 2 ? 1 : -1); sp.setX(i, sp.getX(i) * q); sp.setZ(i, sp.getZ(i) * q); } sk.computeVertexNormals(); mk(sk, 0x1b2030, 0, .1, 0, .225, .36, .195, b, { side: T3.DoubleSide }); mk(cylG, cloth, 0, .42, 0, .115, .34, .085, b); mk(sphG, cloth, 0, .57, 0, .15, .06, .085, b); for (const s of [-1, 1]) { const e = mk(boxG, 0xd8d4c6, s * .052, .515, .083, .05, .15, .014, b); e.rotation.z = s * -.5; const r = mk(boxG, 0x8e1512, s * .03, .4, .1, .034, .13, .012, b); r.rotation.z = s * .28; } mk(sphG, 0x8e1512, 0, .455, .1, .026, .022, .016, b); mk(boxG, 0xd8d4c6, 0, .52, -.088, .2, .13, .012, b); mk(boxG, 0xf0ecde, -.085, .43, .08, .07, .035, .01, b); // 胸の名札
  const nk = mk(cylG, skin, 0, .65, .01, .027, .16, .027, b, em); nk.rotation.x = .1; const h = S.head = new T3.Group(); h.position.set(0, .77, .02); b.add(h);
  const ft = W.tex(1024, 512, (c, w, H) => {
    c.fillStyle = '#d3d1c6'; c.fillRect(0, 0, w, H); for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * H, r = 12 + R() * 50, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(70,76,92,.2)'); q.addColorStop(1, 'rgba(70,76,92,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (const s of [-1, 1]) { const x = 256 + s * 52; c.save(); c.translate(x, 246); c.scale(1, 1.12); const q = c.createRadialGradient(0, 0, 14, 0, 0, 50); q.addColorStop(0, '#000'); q.addColorStop(.6, '#050203'); q.addColorStop(.76, 'rgba(52,20,28,.7)'); q.addColorStop(1, 'rgba(60,40,50,0)'); c.fillStyle = q; c.fillRect(-60, -60, 120, 120); c.restore(); for (let i = 0; i < 5; i++) { c.strokeStyle = `rgba(10,2,4,${.5 + R() * .4})`; c.lineWidth = 1.5 + R() * 4; const a = x + (R() - .5) * 40; c.beginPath(); c.moveTo(a, 272); c.quadraticCurveTo(a + (R() - .5) * 14, 330, a + (R() - .5) * 12, 330 + R() * 90); c.stroke(); } }
    c.fillStyle = 'rgba(30,14,16,.7)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(256 + s * 7, 302, 3, 5, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#240507'; c.lineWidth = 5; c.beginPath(); c.moveTo(176, 318); c.quadraticCurveTo(256, 388, 336, 318); c.stroke(); c.lineWidth = 2; for (let i = 0; i < 15; i++) { const t = i / 14, x = 176 + 160 * t, y = 318 + 70 * 2 * t * (1 - t); c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x + 1, y + 7); c.stroke(); } // 耳までとどく口
  });
  const hg = new T3.SphereGeometry(1, 36, 28), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); x *= 1 - Math.max(0, -y) * .22; if (z > 0) for (const s of [-1, 1]) z -= Math.exp(-((x - s * .36) ** 2 * 30 + (y - .04) ** 2 * 26)) * .26; hp.setXYZ(i, x, y, z); } hg.computeVertexNormals();
  const head = new T3.Mesh(hg, new T3.MeshPhongMaterial({ map: ft, shininess: 30, specular: 0x0c0c0b })); head.scale.set(.105, .135, .112); head.castShadow = true; h.add(head);
  S.eyes = [-1, 1].map(s => { const e = new T3.Mesh(sphG, new T3.MeshBasicMaterial({ color: 0xfff6ea })); e.position.set(s * .037, .006, .09); e.scale.setScalar(.004); h.add(e); return e; });
  const hair = W.P({ color: 0x020203, shininess: 12, specular: 0x070709, side: T3.DoubleSide }), cap = new T3.Mesh(new T3.SphereGeometry(1, 28, 12, 0, 6.3, 0, 1.2), hair); cap.scale.set(.114, .145, .124); cap.rotation.x = -.16; cap.position.set(0, .004, -.008); h.add(cap);
  const back = new T3.Mesh(new T3.CylinderGeometry(1, .8, 1, 20, 1, true, 1.75, Math.PI * 2 - 3.5), hair); back.scale.set(.116, .42, .118); back.position.set(0, -.15, -.016); const hang = new T3.Group(); h.add(hang); hang.add(back); S.hang = hang; // 長い髪は、首をかしげても下にたれる
  for (let i = 0; i < 34; i++) { const a = -1.9 + i / 33 * 3.8; if (Math.abs(a) < .75 && i % 3) continue; const z = Math.cos(a), x = Math.sin(a), l = Math.abs(a) < .75 ? .06 + R() * .12 : .3 + R() * .16, pts = []; for (let k = 0; k <= 4; k++) { const t = k / 4, y = .1 - t * l, rr = Math.sqrt(Math.max(.3, 1 - (y / .15) ** 2)); pts.push(new T3.Vector3(x * (.112 * Math.max(rr, .85) + .006) + (R() - .5) * .007, y, z * (.12 * Math.max(rr, .88) + .006) + (R() - .5) * .005)); } (l > .25 ? hang : h).add(new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), 6, .002 + R() * .0045, 4), hair)); }
  const m = S.mouth = new T3.Group(); m.position.set(0, -.07, .078); h.add(m); m.add(new T3.Mesh(new T3.SphereGeometry(1, 20, 14), new T3.MeshBasicMaterial({ color: 0x000000 }))); for (const u of [1, -1]) for (let i = 0; i < 9; i++) { const a = (i - 4) / 4 * 1.15, t = new T3.Mesh(new T3.ConeGeometry(.08, .3, 5), new T3.MeshPhongMaterial({ color: 0xa39a80 })); t.position.set(Math.sin(a) * .8, u * Math.cos(a) * .84, .6); t.rotation.z = u > 0 ? Math.PI : 0; m.add(t); }
  S.arms = [-1, 1].map(s => { const p = new T3.Group(); p.position.set(s * .145, .56, 0); mk(cylG, cloth, 0, -.17, 0, .032, .36, .034, p); mk(cylG, skin, 0, -.42, 0, .019, .2, .019, p, em); mk(sphG, skin, 0, -.53, 0, .024, .04, .016, p, em); for (let i = 0; i < 4; i++) { const k = mk(new T3.ConeGeometry(1, 1, 5), skin, (i - 1.5) * .013, -.61, 0, .0055, .15, .0055, p, em); k.rotation.x = Math.PI; k.rotation.z = (i - 1.5) * .1; } b.add(p); return p; });
  S.pose = (d, step) => { const k = Math.max(0, Math.min(1, (7 - d) / 5)), w = Math.sin(step * 11); h.rotation.set(.12 - k * .22, 0, .12 + k * .75); hang.rotation.z = -h.rotation.z * .75; m.scale.set(.022 + k * .005, .0015 + k * .052, .03); m.position.y = -.062 - m.scale.y * .5; S.arms.forEach((a, i) => { a.rotation.x = -.05 - k * 1.45 + w * .06; a.rotation.z = (i ? 1 : -1) * (.07 + k * .1); }); b.rotation.x = k * .16; for (const e of S.eyes) e.scale.setScalar(.003 + k * .0012); };
  g.scale.setScalar(.88); g.visible = false; scene.add(g); return S;
}
