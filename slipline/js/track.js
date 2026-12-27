// コースの形を計算する(描画なし)。lat は進行方向の右がプラス。
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const TYRE_G = 9.81, MU = 1.72, DF = .0041, AMAX = 50, POWER = 940, DRAG = .00118;
export const latLimit = (v, g) => Math.min(AMAX, MU * TYRE_G + DF * v * v) * g;

export const PIT = { in: 245, out: 205, taper: 62, lat: 11.5, speed: 27.8, first: -72, gap: 14 };

function spline(pts) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    const t = [0]; for (let j = 1; j < 4; j++) t[j] = t[j - 1] + Math.sqrt(Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
    for (let m = 0; m < 60; m++) {
      const u = t[1] + (t[2] - t[1]) * m / 60, q = [];
      for (let k = 0; k < 3; k++) {
        const L = (a, b, ta, tb) => a * (tb - u) / (tb - ta) + b * (u - ta) / (tb - ta);
        const a1 = L(p[0][k], p[1][k], t[0], t[1]), a2 = L(p[1][k], p[2][k], t[1], t[2]), a3 = L(p[2][k], p[3][k], t[2], t[3]);
        q[k] = L(L(a1, a2, t[0], t[2]), L(a2, a3, t[1], t[3]), t[1], t[2]);
      }
      out.push(q);
    }
  }
  return out;
}

export function buildTrack(gp) {
  const src = gp.pts.map(([x, z, y]) => [x, gp.mirror ? -z : z, y]);
  const raw = spline(src), cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum[i] = cum[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1]); }
  const L = cum[raw.length], N = Math.round(L / 4), ds = L / N;
  // スタートラインは x=+60, z=0
  let s0 = 0; for (let i = 0; i < raw.length; i++) if (Math.abs(raw[i][1]) < 1 && raw[i][0] <= 60 && raw[i][0] > 40) s0 = cum[i];
  const T = { gp, N, ds, L, hw: gp.hw, pitSide: gp.mirror ? -1 : 1 };
  for (const k of ['x', 'y', 'z', 'tx', 'tz', 'rx', 'rz', 'k', 'wl', 'wr', 'line', 'vmax', 'kl']) T[k] = new Float64Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = (s0 + i * ds) % L; if (s < cum[j]) j = 0; while (cum[j + 1] < s) j++;
    const u = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    T.x[i] = a[0] + (b[0] - a[0]) * u; T.z[i] = a[1] + (b[1] - a[1]) * u; T.y[i] = a[2] + (b[2] - a[2]) * u;
  }
  const I = i => ((i % N) + N) % N; T.I = I;
  for (const arr of [T.x, T.z, T.y]) for (let r = 0; r < (arr === T.y ? 30 : 6); r++) { const c = arr.slice(); for (let i = 0; i < N; i++) arr[i] = c[i] * .5 + (c[I(i - 1)] + c[I(i + 1)]) * .25; }
  for (let i = 0; i < N; i++) {
    const dx = T.x[I(i + 1)] - T.x[I(i - 1)], dz = T.z[I(i + 1)] - T.z[I(i - 1)], d = Math.hypot(dx, dz);
    T.tx[i] = dx / d; T.tz[i] = dz / d; T.rx[i] = -dz / d; T.rz[i] = dx / d;
  }
  for (let i = 0; i < N; i++) { const a = I(i - 1), b = I(i + 1); T.k[i] = (T.tx[a] * T.tz[b] - T.tz[a] * T.tx[b]) / (2 * ds); }
  for (let r = 0; r < 4; r++) { const c = T.k.slice(); for (let i = 0; i < N; i++) T.k[i] = c[i] * .5 + (c[I(i - 1)] + c[I(i + 1)]) * .25; }

  // 壁までの距離。内側は半径、近くを通る別区間とぶつからない幅にする
  const near = (x, z, i, own) => { for (let m = 0; m < N; m += 2) { const g = Math.min(I(m - i), I(i - m)); if (g * ds < 70) continue; if (Math.hypot(T.x[m] - x, T.z[m] - z) < own + 3) return true; } return false; };
  for (let i = 0; i < N; i++) for (const sd of [-1, 1]) {
    let w = T.hw + gp.runoff;
    if (T.k[i] * sd > 0) w = Math.min(w, Math.max(T.hw + 1.6, .72 / Math.abs(T.k[i])));
    while (w > T.hw + 1.6 && near(T.x[i] + T.rx[i] * sd * w, T.z[i] + T.rz[i] * sd * w, i, w)) w -= 1;
    const p = i * ds > L / 2 ? i * ds - L : i * ds;
    if (sd === T.pitSide && p > -PIT.in - 20 && p < PIT.out + 20) w = T.hw + 2.2;
    (sd > 0 ? T.wr : T.wl)[i] = w;
  }
  for (const w of [T.wl, T.wr]) { for (let r = 0; r < 8; r++) { const c = w.slice(); for (let i = 0; i < N; i++) w[i] = Math.min(c[i], (c[I(i - 1)] + c[I(i + 1)]) / 2 + .25); } }

  // 走行ライン: 曲がりを最小にする横位置
  const m = T.hw - 1.7;
  for (const st of [12, 6, 3, 1]) for (let r = 0; r < 260; r++) for (let i = 0; i < N; i += st) {
    const a = I(i - st), b = I(i + st);
    const mx = (T.x[a] + T.rx[a] * T.line[a] + T.x[b] + T.rx[b] * T.line[b]) / 2 - T.x[i], mz = (T.z[a] + T.rz[a] * T.line[a] + T.z[b] + T.rz[b] * T.line[b]) / 2 - T.z[i];
    const want = clamp(mx * T.rx[i] + mz * T.rz[i], -m, m);
    T.line[i] = want;
    if (st > 1 && r === 259) for (let q = 1; q < st; q++) T.line[I(i + q)] = T.line[i] + (T.line[I(i + st)] - T.line[i]) * q / st;
  }
  for (let r = 0; r < 10; r++) { const c = T.line.slice(); for (let i = 0; i < N; i++) T.line[i] = c[i] * .5 + (c[I(i - 1)] + c[I(i + 1)]) * .25; }
  const X = i => T.x[I(i)] + T.rx[I(i)] * T.line[I(i)], Z = i => T.z[I(i)] + T.rz[I(i)] * T.line[I(i)];
  for (let i = 0; i < N; i++) {
    const ax = X(i) - X(i - 3), az = Z(i) - Z(i - 3), bx = X(i + 3) - X(i), bz = Z(i + 3) - Z(i);
    T.kl[i] = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2);
  }
  for (let r = 0; r < 3; r++) { const c = T.kl.slice(); for (let i = 0; i < N; i++) T.kl[i] = c[i] * .5 + (c[I(i - 1)] + c[I(i + 1)]) * .25; }
  for (let i = 0; i < N; i++) { const k = Math.abs(T.kl[i]) / .92; let v = k > DF ? Math.sqrt(MU * TYRE_G / (k - DF)) : 95; v = Math.min(v, Math.sqrt(AMAX / Math.max(k, 1e-5)), 95); T.vmax[i] = v; }
  for (let r = 0; r < 2; r++) for (let q = N - 1; q >= 0; q--) {
    const n = I(q + 1), v = T.vmax[n], A = latLimit(v, 1), u = Math.min(1, v * v * Math.abs(T.kl[n]) / A), br = A * .8 * Math.sqrt(Math.max(.05, 1 - u * u)) + DRAG * v * v;
    T.vmax[q] = Math.min(T.vmax[q], Math.sqrt(v * v + 2 * br * ds));
  }

  T.signed = s => { s = ((s % L) + L) % L; return s > L / 2 ? s - L : s; };
  T.pitLat = p => {           // ピットレーンの横位置。p はラインからの距離
    const f = Math.min(smooth((p + PIT.in) / PIT.taper), smooth((PIT.out - p) / PIT.taper));
    return T.pitSide * (T.hw - 2 + (PIT.lat + 2) * f);
  };
  T.at = (s, lat = 0) => {
    const f = (((s % L) + L) % L) / ds, i = Math.floor(f) % N, n = (i + 1) % N, u = f - Math.floor(f), g = a => a[i] + (a[n] - a[i]) * u;
    const rx = g(T.rx), rz = g(T.rz);
    return { x: g(T.x) + rx * lat, y: g(T.y), z: g(T.z) + rz * lat, h: Math.atan2(g(T.tz), g(T.tx)), rx, rz, i };
  };
  T.val = (arr, s) => { const f = (((s % L) + L) % L) / ds, i = Math.floor(f) % N, u = f - Math.floor(f); return arr[i] + (arr[(i + 1) % N] - arr[i]) * u; };
  T.locate = (x, z, hint = -1) => {
    let b = 0, bd = 1e18;
    const lo = hint < 0 ? 0 : -14, hi = hint < 0 ? N : 15;
    for (let q = lo; q < hi; q++) { const i = hint < 0 ? q : I(hint + q), d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } }
    const dx = x - T.x[b], dz = z - T.z[b], al = dx * T.tx[b] + dz * T.tz[b];
    return { i: b, s: (b * ds + al + L) % L, lat: dx * T.rx[b] + dz * T.rz[b] };
  };
  return T;
}
