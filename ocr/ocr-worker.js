/* 端末の中だけで動く文字読み取り（PP-OCRv6 small + ONNX Runtime Web）。画像は外に送らない。
   main → worker : {t:"load"} / {t:"run",id,w,h,buf(RGBA)}
   worker → main : {t:"prog",got,all} / {t:"ready"} / {t:"step",id,i,n} / {t:"done",id,lines} / {t:"err",id,m} */
importScripts("ort.wasm.min.js");
const CACHE = "ankutore-ocr-v1";
const FILES = { wasm: ["ort-wasm-simd-threaded.wasm", 14848852], det: ["det.onnx", 9880512], rec: ["rec.onnx", 21159378], dict: ["dict.txt", 75000] };
const SIZE = Object.values(FILES).reduce((a, f) => a + f[1], 0);
let det, rec, dict, use, loading, got = 0;

async function grab([name, size]) {
  let cache = null, res = null;
  try { cache = await caches.open(CACHE); res = await cache.match(name); } catch (e) {}
  if (!res) {
    const r = await fetch(name);
    if (!r.ok) throw new Error("load " + name);
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      parts.push(value); n += value.length; got += value.length; postMessage({ t: "prog", got, all: SIZE });
    }
    const blob = new Blob(parts);
    if (name != "dict.txt" && n != size) throw new Error("short " + name);
    if (cache) try { await cache.put(name, new Response(blob)); } catch (e) {}
    return blob.arrayBuffer();
  }
  const b = await res.arrayBuffer(); got += b.byteLength; postMessage({ t: "prog", got, all: SIZE });
  return b;
}
function load() {
  return loading = loading || (async () => {
    got = 0;
    ort.env.wasm.numThreads = 1;
    const [w, d, r, c] = await Promise.all([grab(FILES.wasm), grab(FILES.det), grab(FILES.rec), grab(FILES.dict)]);
    ort.env.wasm.wasmBinary = w;
    const o = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
    det = await ort.InferenceSession.create(d, o);
    rec = await ort.InferenceSession.create(r, o);
    dict = ["", ...new TextDecoder().decode(c).split("\n"), " "];
    use = japanese(dict);
  })().catch(e => { loading = null; throw e; });
}

/* 日本語で使わない中国語の字（綠・图 など）を候補から外す。JIS第1・第2水準と英数字だけを残す */
function japanese(d) {
  const e = new TextDecoder("euc-jp"), ok = new Set("①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ²³₂₃½⇄–—•·é");
  for (let i = 32; i < 127; i++) ok.add(String.fromCharCode(i));
  for (let r = 1; r < 85; r++) for (let c = 1; c < 95; c++) ok.add(e.decode(new Uint8Array([160 + r, 160 + c])));
  const a = []; d.forEach((c, i) => { if (!i || ok.has(c)) a.push(i); }); return Int32Array.from(a);
}

/* ---- 文字のある場所を探す ---- */
function resize(src, w, h, W, H) { // 面積平均に近い縮小（縮小時の文字つぶれを防ぐ）
  const out = new Float32Array(W * H * 3), sx = w / W, sy = h / H, nx = Math.max(1, Math.round(sx)), ny = Math.max(1, Math.round(sy)), k = 1 / (nx * ny);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < ny; j++) { const yy = Math.min(h - 1, ((y + (j + .5) / ny) * sy) | 0) * w;
      for (let i = 0; i < nx; i++) { const p = (yy + Math.min(w - 1, ((x + (i + .5) / nx) * sx) | 0)) * 4; r += src[p]; g += src[p + 1]; b += src[p + 2]; } }
    const q = (y * W + x) * 3; out[q] = r * k; out[q + 1] = g * k; out[q + 2] = b * k;
  }
  return out;
}
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = q => { const s = []; for (const c of q) { while (s.length > 1 && cr(s[s.length - 2], s[s.length - 1], c) <= 0) s.pop(); s.push(c); } s.pop(); return s; };
  return p.length < 3 ? p : [...half(p), ...half([...p].reverse())];
}
function minRect(p) { // 最小の回転長方形 {cx,cy,w,h,a}  a は w 方向の角度
  const H = hull(p); let best = null;
  for (let i = 0; i < H.length; i++) {
    const a = H[i], b = H[(i + 1) % H.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const q of H) { const u = q[0] * ux + q[1] * uy, v = -q[0] * uy + q[1] * ux; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const w = u1 - u0, h = v1 - v0;
    if (!best || w * h < best.w * best.h) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { cx: u * ux - v * uy, cy: u * uy + v * ux, w, h, a: Math.atan2(uy, ux) }; }
  }
  if (!best) return null;
  while (best.a > Math.PI / 4) { best.a -= Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
  while (best.a <= -Math.PI / 4) { best.a += Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
  return best;
}
async function detect(src, w, h, side) {
  const k = Math.min(1, side / Math.max(w, h)), W = Math.max(32, Math.round(w * k / 32) * 32), H = Math.max(32, Math.round(h * k / 32) * 32);
  const s = resize(src, w, h, W, H), N = W * H, x = new Float32Array(N * 3), M = [.485, .456, .406], D = [.229, .224, .225];
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (s[i * 3 + 2 - c] / 255 - M[c]) / D[c];
  const o = await det.run({ [det.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, H, W]) }), p = o[det.outputNames[0]].data;
  const seen = new Uint8Array(N), st = new Int32Array(N), out = [], fx = w / W, fy = h / H;
  for (let i0 = 0; i0 < N; i0++) {
    if (seen[i0] || p[i0] <= .2) continue;
    let n = 0, sum = 0, cnt = 0; st[n++] = i0; seen[i0] = 1; const row = new Map();
    while (n) {
      const i = st[--n], X = i % W, Y = (i / W) | 0; sum += p[i]; cnt++;
      const r = row.get(Y); if (!r) row.set(Y, [X, X]); else { if (X < r[0]) r[0] = X; if (X > r[1]) r[1] = X; }
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const a = X + dx, b = Y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (!seen[j] && p[j] > .2) { seen[j] = 1; st[n++] = j; } }
    }
    if (cnt < 12 || sum / cnt < .45) continue;
    const pts = []; row.forEach((r, Y) => pts.push([r[0] * fx, Y * fy], [(r[1] + 1) * fx, Y * fy], [r[0] * fx, (Y + 1) * fy], [(r[1] + 1) * fx, (Y + 1) * fy]));
    const b = minRect(pts); if (!b || Math.min(b.w, b.h) < 5) continue;
    const d = b.w * b.h * 1.4 / (2 * (b.w + b.h)); b.w += 2 * d; b.h += 2 * d; out.push(b);
  }
  return out;
}

/* ---- 1行を切り出して読む ---- */
function crop(src, w, h, b, vert) { // 高さ48にそろえた RGB。vert のときは 90° 回す
  const L = vert ? b.h : b.w, T = vert ? b.w : b.h, W = Math.max(16, Math.min(3200, Math.round(L * 48 / T))), H = 48, out = new Float32Array(W * H * 3);
  const c = Math.cos(b.a), s = Math.sin(b.a), n = Math.max(1, Math.min(4, Math.round(T / 48)));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let R = 0, G = 0, B = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const al = ((x + (i + .5) / n) / W - .5) * L, ac = ((y + (j + .5) / n) / H - .5) * T, u = vert ? -ac : al, v = vert ? al : ac;
      let X = b.cx + u * c - v * s - .5, Y = b.cy + u * s + v * c - .5; X = X < 0 ? 0 : X > w - 1.001 ? w - 1.001 : X; Y = Y < 0 ? 0 : Y > h - 1.001 ? h - 1.001 : Y;
      const x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = (y0 * w + x0) * 4, q = p + w * 4, a = (1 - fx) * (1 - fy), d = fx * (1 - fy), e = (1 - fx) * fy, f = fx * fy;
      R += src[p] * a + src[p + 4] * d + src[q] * e + src[q + 4] * f; G += src[p + 1] * a + src[p + 5] * d + src[q + 1] * e + src[q + 5] * f; B += src[p + 2] * a + src[p + 6] * d + src[q + 2] * e + src[q + 6] * f;
    }
    const o = (y * W + x) * 3, k = 1 / (n * n); out[o] = R * k; out[o + 1] = G * k; out[o + 2] = B * k;
  }
  return { W, H, d: out };
}
async function read(im) {
  const { W, H, d } = im, N = W * H, x = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = d[i * 3 + 2 - c] / 127.5 - 1;
  const o = (await rec.run({ [rec.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, H, W]) }))[rec.outputNames[0]], [, T, C] = o.dims, p = o.data, ch = [];
  let last = 0;
  for (let t = 0; t < T; t++) {
    let m = 0, v = -1; const q = t * C; for (let u = 0; u < use.length; u++) { const c = use[u]; if (c < C && p[q + c] > v) { v = p[q + c]; m = c; } }
    if (m && m != last) ch.push({ c: dict[m], p: v, x: (t + .5) / T * W, x1: (t + .5) / T * W }); else if (m && ch.length) ch[ch.length - 1].x1 = (t + .5) / T * W;
    last = m;
  }
  return ch;
}
const mean = ch => ch.length ? ch.reduce((a, c) => a + c.p, 0) / ch.length : 0;

/* 色のついた字（赤字など）は k:1、マーカーを引いた字は k:2 */
function colors(im, ch) { // 1文字ごとに、紙の色とインクの色をはかる
  const { W, H, d } = im;
  return ch.map((c, i) => {
    const pit = H * .5, l = i ? (ch[i - 1].x1 + c.x) / 2 : 0, r = i < ch.length - 1 ? (c.x1 + ch[i + 1].x) / 2 : W;
    const a = Math.max(0, l, c.x - pit) | 0, z = Math.min(W, r, c.x1 + pit) | 0, px = [];
    for (let y = 5; y < H - 5; y++) for (let x = a; x < z; x++) { const j = (y * W + x) * 3; px.push([d[j + 1] + (d[j] + d[j + 2]) / 2, j]); }
    if (px.length < 40) return null;
    px.sort((p, q) => p[0] - q[0]);
    const avg = (f, t) => { const s = [0, 0, 0]; for (let k = f; k < t; k++) for (let m = 0; m < 3; m++) s[m] += d[px[k][1] + m]; return s.map(v => v / (t - f)); };
    const n = px.length; return { I: avg(0, Math.max(6, n * .06 | 0)), P: avg(n * .7 | 0, n * .95 | 0) };
  });
}
function applyMarks(rows) { // 照明の色は写真ごとに違うので、ページ全体の紙の色を基準にする
  const med = a => { a = [...a].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 1; };
  const all = rows.flatMap(r => r.st).filter(Boolean), rg = med(all.map(s => s.P[0] / s.P[1])), bg = med(all.map(s => s.P[2] / s.P[1]));
  for (const r of rows) {
    r.ch.forEach((c, i) => {
      const s = r.st[i]; c.k = 0; if (!s || /[、。，．,.\s]/.test(c.c)) return;
      const q = [s.P[0] / s.P[1] / rg, 1, s.P[2] / s.P[1] / bg], hi = 1 - Math.min(...q) / Math.max(...q) > .2;
      const drop = s.I.map((v, j) => 1 - v / s.P[j]), mx = Math.max(...drop), mn = Math.min(...drop);
      c.k = hi ? 2 : mx > .15 && (mx - mn) / mx > .42 ? 1 : 0;
    });
    const T = r.ch, w = /[、。，．,.\s]/;
    for (let i = 1; i < T.length - 1; i++) if (T[i - 1].k == T[i + 1].k && !w.test(T[i].c)) T[i].k = T[i - 1].k;
    delete r.st;
  }
}
/* たて書きでは「、」「。」が読み落とされやすい。字の間があいていて点があるところに補う */
function dots(im, ch) {
  const { W, H, d } = im, lum = j => d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11;
  for (let i = ch.length - 1; i > 0; i--) {
    const a = ch[i - 1], b = ch[i]; if (b.x - a.x1 < H * 1.35 || /[、。，．,.\s]/.test(a.c + b.c)) continue;
    let lo = 255, hi = 0; for (let y = 6; y < H - 6; y++) for (let x = a.x1 + H * .55 | 0; x < Math.min(W, b.x - H * .5); x++) { const v = lum((y * W + x) * 3); if (v < lo) lo = v; if (v > hi) hi = v; }
    if (hi - lo < hi * .3) continue;
    const t = ch.slice(Math.max(0, i - 3), i).map(c => c.c).join(""), x = (a.x1 + b.x) / 2;
    ch.splice(i, 0, { c: /(った|した|いた|れた|えた|きた|だ|いる|ある|する|れる|です|ます|ない)$/.test(t) ? "。" : "、", p: .9, x, x1: x });
  }
}
async function run(id, src, w, h, side) {
  await load(); postMessage({ t: "ready" });
  const bs = await detect(src, w, h, side || 1280), out = []; let i = 0, flip = false;
  bs.forEach(b => { b.v = b.h > b.w * 1.5; b.L = b.v ? b.h : b.w; });
  const one = async (b, f) => { const im = crop(src, w, h, f ? { ...b, a: b.a + Math.PI } : b, b.v), ch = await read(im); return { im, ch, p: mean(ch) }; };
  // さかさまに撮った写真：長い行をいくつか両向きで読み、読みやすい向きにそろえる
  const probe = [...bs].sort((a, b) => b.L - a.L).slice(0, 3); let up = 0, dn = 0;
  for (const b of probe) { up += (await one(b)).p; dn += (await one(b, true)).p; }
  flip = dn > up + .1 * probe.length;
  for (const b of bs) {
    postMessage({ t: "step", id, i: i++, n: bs.length });
    const { im, ch, p } = await one(b, flip);
    if (!ch.length || p < .5) continue;
    if (b.v) dots(im, ch);
    out.push({ cx: flip ? w - b.cx : b.cx, cy: flip ? h - b.cy : b.cy, w: b.w, h: b.h, a: b.a, v: b.v, p, st: colors(im, ch), ch });
  }
  applyMarks(out);
  return { flip, lines: out.map(l => ({ ...l, ch: l.ch.map(c => [c.c, Math.round(c.p * 100) / 100, c.k]) })) };
}
let q = Promise.resolve();
onmessage = e => { const m = e.data; q = q.then(async () => {
  try { if (m.t == "load") { await load(); postMessage({ t: "ready" }); } else postMessage({ t: "done", id: m.id, ...await run(m.id, new Uint8ClampedArray(m.buf), m.w, m.h, m.side) }); }
  catch (x) { postMessage({ t: "err", id: m.id, m: String(x && x.message || x) }); }
}); };
