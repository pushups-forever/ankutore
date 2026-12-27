// レースの計算(描画なし)。1台ずつの運動、ボットの運転、BOX、順位。
import { CARS, DRIVERS } from './data.js';
import { MU, DF, AMAX, POWER, DRAG, PIT, latLimit } from './track.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const STEP = 1 / 120;
const GEARS = [0, 26, 38, 50, 61, 71, 80, 88, 200];
const LEVEL = [{ pace: .90, err: .55 }, { pace: .94, err: .3 }, { pace: .99, err: .12 }];

export function makeEntry(o) {   // o: {id, name, car, driver, kind:'me'|'bot'|'remote'}
  const car = CARS.find(c => c.id === o.car) || CARS[0], drv = DRIVERS.find(d => d.id === o.driver) || DRIVERS[0];
  return { ...o, carDef: car, drv, x: 0, y: 0, z: 0, h: 0, vx: 0, vz: 0, r: 0, v: 0, steer: 0, thr: 0, brk: 0, gear: 1, rpm: 0, ax: 0, ay: 0, slip: 0,
    s: 0, lat: 0, i: -1, prog: 0, lap: 0, tyre: 1, ers: 1, boost: false, dmg: 0, off: false, slipstream: 0, hit: 0,
    pitReq: false, pit: null, pits: 0, stopT: 0, finished: false, finishT: 0, best: 0, last: 0, lapStart: 0, stuck: 0, pos: 1,
    inp: { steer: 0, thr: 0, brk: 0, boost: false } };
}

export class Race {
  constructor(track, entries, opt) {
    this.T = track; this.cars = entries; this.opt = opt; this.laps = opt.laps; this.box = opt.box !== false; this.wet = track.gp.wet;
    this.t = -7.5; this.on = {}; this.done = false; this.resetGrid(); this.rank();
  }
  emit(k, ...a) { this.on[k]?.(...a); }
  resetGrid() {
    this.cars.forEach((c, n) => {
      const p = -10 - n * 9, a = this.T.at(p, (n % 2 ? 1 : -1) * 3.2);
      Object.assign(c, { x: a.x, y: a.y, z: a.z, h: a.h, prog: p, i: a.i, slot: n, lat: (n % 2 ? 1 : -1) * 3.2, s: (p + this.T.L) % this.T.L });
      const g = c.drv, rnd = Math.random;
      c.ai = { off: 0, want: 0, noise: 0, nt: 0, react: .16 + rnd() * .22 - g.start * .012,
        pitLap: 1 + Math.floor(rnd() * Math.max(1, this.laps - 1)) };
    });
  }
  // 走りの係数
  grip(c) {
    const d = c.drv, k = c.carDef;
    let g = 1 + (k.corner - 7) * .011 + (d.corner - 7) * .005;
    if (this.wet) g *= .80 + (d.rain - 7) * .008;
    const t = c.tyre; g *= t > .45 ? .955 + .045 * (t - .45) / .55 : .955 - .13 * (.45 - t) / .45;
    return g * (1 - c.dmg * .10);
  }
  step(dt = STEP) {
    const was = this.t; this.t += dt;
    if (was < 0 && this.t >= 0) this.emit('go');
    for (const c of this.cars) {
      if (c.kind === 'remote') { this.follow(c, dt); continue; }
      if (c.kind === 'bot' || c.finished || c.auto) this.drive(c, dt);
      this.move(c, dt);
    }
    this.contacts();
    this.rank();
  }
  follow(c, dt) {               // 友達の車: 届いた位置を先読みしてなめらかに追う
    const n = c.net; if (!n) return;
    n.age += dt; const a = Math.min(n.age, .5);
    const h = n.h + n.r * a, tx = n.x + n.vx * a, tz = n.z + n.vz * a, k = 1 - Math.exp(-dt * 9);
    if (Math.hypot(tx - c.x, tz - c.z) > 25) { c.x = tx; c.z = tz; c.i = -1; }
    c.x += n.vx * dt * (n.age < .5 ? 1 : 0); c.z += n.vz * dt * (n.age < .5 ? 1 : 0);
    c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; c.h += wrap(h - c.h) * k;
    c.vx = n.vx; c.vz = n.vz; c.v = Math.hypot(n.vx, n.vz); c.r = n.r;
    const l = this.T.locate(c.x, c.z, c.i); if (c.i >= 0) c.prog += this.T.signed(l.s - c.s);
    if (Math.abs(n.prog - c.prog) > 30) c.prog = n.prog;
    c.s = l.s; c.lat = l.lat; c.i = l.i; c.y = this.T.val(this.T.y, c.s); this.gears(c, dt);
  }
  gears(c, dt) {
    while (c.v > GEARS[c.gear] && c.gear < 8) { c.gear++; c.shift = .06; if (c.kind === 'me') this.emit('shift', 1); }
    while (c.gear > 1 && c.v < GEARS[c.gear - 1] - 5) { c.gear--; if (c.kind === 'me') this.emit('shift', -1); }
    const lo = c.gear === 1 ? 0 : GEARS[c.gear - 1] * .62, hi = c.gear === 8 ? 96 : GEARS[c.gear];
    const w = clamp((c.v - lo) / (hi - lo), 0, 1.02), idle = this.t < 0 && c.thr > .1 ? .6 + Math.random() * .06 : .16;
    c.rpm += (Math.max(idle, .3 * Math.min(1, c.v / 8) + .7 * w) - c.rpm) * (1 - Math.exp(-dt * 22)); c.shift = Math.max(0, (c.shift || 0) - dt);
  }
  move(c, dt) {
    const T = this.T, inp = c.inp, d = c.drv, k = c.carDef;
    if (c.pit) return this.pitMove(c, dt);
    const go = this.t >= 0, thr = go ? clamp(inp.thr, 0, 1) : 0, brk = go ? clamp(inp.brk, 0, 1) : 1;
    c.thr = inp.thr; c.brk = brk;
    c.steer += clamp(inp.steer - c.steer, -dt * 5.5, dt * 5.5);
    const f = [Math.cos(c.h), Math.sin(c.h)];
    let vf = c.vx * f[0] + c.vz * f[1], vr = -c.vx * f[1] + c.vz * f[0];
    const v = Math.hypot(vf, vr), hw = T.hw + .9;
    c.off = Math.abs(c.lat) > hw;
    let g = this.grip(c); if (c.off) g *= this.wet ? .5 : .56;
    const A = latLimit(v, g);
    // 曲がる
    const rMax = Math.min(v / 7.5, 1.04 * A / Math.max(v, 3)) * Math.sqrt(1 - .28 * brk * brk);
    const beta = Math.atan2(vr, Math.max(Math.abs(vf), 3));
    let rWant = c.steer * rMax; if (Math.abs(beta) > .12) rWant += (beta - Math.sign(beta) * .12) * 5;
    c.r += (rWant - c.r) * (1 - Math.exp(-dt * 10));
    const aLat = -A * Math.tanh(beta * 17), use = clamp(Math.abs(aLat) / A, 0, 1);
    // 前後
    const long = A * Math.sqrt(1 - use * use * .86);
    const start = c.prog < 60 && c.lap === 0 ? 1 + (d.start - 7) * .025 : 1;
    let pw = POWER * (1 + (k.speed - 7) * .012) * (1 + (k.accel - 7) * .006);
    c.boost = !!inp.boost && c.ers > .01 && thr > .5 && !c.finished && v > 10;
    if (c.boost) { pw *= 1.2; c.ers = Math.max(0, c.ers - dt / 7); } else c.ers = Math.min(1, c.ers + dt * (brk > .2 && v > 20 ? .11 : .012));
    const trac = long * .74 * (1 + (k.accel - 7) * .02) * start;
    let a = thr * Math.min(trac, pw / Math.max(v, 6)) * (c.shift > 0 ? .55 : 1);
    a -= brk * long * .86 * (1 + (d.brake - 7) * .012) * Math.sign(vf || 0) * Math.min(1, Math.abs(vf) / 1.5);
    a -= DRAG * v * vf * (1 - .30 * c.slipstream) + .25 * Math.sign(vf) * Math.min(1, Math.abs(vf));
    if (c.off) a -= vf * .30;
    if (go && inp.rev && v < 9) a = -4;
    c.ax += (a - c.ax) * .1; c.ay += (aLat - c.ay) * .1; c.slip = Math.max(Math.abs(beta) > .1 && v > 12 ? Math.min(1, Math.abs(beta) * 4) : 0, brk > .9 && v > 25 ? .35 : 0);
    vf += a * dt; vr += aLat * dt;
    if (!go) { vf = 0; vr = 0; c.r = 0; }
    c.vx = f[0] * vf - f[1] * vr; c.vz = f[1] * vf + f[0] * vr; c.h += c.r * dt; c.v = Math.hypot(vf, vr); c.vf = vf;
    c.x += c.vx * dt; c.z += c.vz * dt;
    // タイヤ: 1セットでおよそ3周弱おいしく使える
    if (go) c.tyre = Math.max(0, c.tyre - dt * v / T.L * (.18 + .42 * use + .15 * brk + .5 * c.slip) * (1 - (k.tyre - 7) * .035) * (1 - (d.tyre - 7) * .03) * (this.box ? 1 : .55));
    this.place(c, dt); this.gears(c, dt);
  }
  place(c, dt) {
    const T = this.T, l = T.locate(c.x, c.z, c.i), before = c.prog;
    c.prog += T.signed(l.s - c.s); c.s = l.s; c.lat = l.lat; c.i = l.i; c.y = T.val(T.y, c.s);
    if (!c.pit) {                // 壁
      const lim = (l.lat > 0 ? T.val(T.wr, c.s) : T.val(T.wl, c.s)) - 1.05;
      if (Math.abs(l.lat) > lim) {
        const sg = Math.sign(l.lat), rx = T.rx[l.i] * sg, rz = T.rz[l.i] * sg, over = Math.abs(l.lat) - lim, vn = c.vx * rx + c.vz * rz;
        c.x -= rx * over; c.z -= rz * over; c.lat = sg * lim;
        if (vn > 0) {
          const keep = vn > 2 ? .985 - Math.min(.25, vn * .012) : 1 - dt * .5;
          c.vx = (c.vx - rx * vn * 1.25) * keep; c.vz = (c.vz - rz * vn * 1.25) * keep;
          const th = Math.atan2(T.tz[l.i], T.tx[l.i]), dh = wrap(th - c.h); if (Math.abs(dh) < 1.6) c.h += dh * Math.min(.5, .04 + vn * .015);
          if (vn > 4) { c.dmg = Math.min(1, c.dmg + vn * .014); c.hit = Math.min(1, vn / 18); this.emit('hit', c, c.hit); }
        }
      }
      if (this.t > 3 && c.v < 3 && !c.finished) { c.stuck += dt; if (c.stuck > (c.kind === 'me' ? 4 : 2.5)) this.reset(c); } else c.stuck = 0;
      if (c.pitReq && this.box && !c.finished) {
        const p = T.signed(c.s); if (p > -PIT.in && p < -PIT.in + 25 && c.lap < this.laps && c.prog > 0 && Math.floor((c.prog + PIT.in + 1) / T.L) < this.laps) this.enterPit(c);
      }
    }
    const L0 = Math.floor(before / T.L), L1 = Math.floor(c.prog / T.L);
    if (L1 > L0 && c.prog > 0) {
      if (L1 >= 1 && L1 > (c.maxLap || 0)) {
        c.maxLap = L1; c.last = this.t - c.lapStart; if (!c.best || c.last < c.best) c.best = c.last; c.lapStart = this.t; this.emit('lap', c, L1);
      }
      if (L1 >= this.laps && !c.finished) { c.finished = true; c.penalty = this.box && !c.pits ? 20 : 0; c.finishT = this.t + c.penalty; this.emit('finish', c); }
    }
    c.lap = clamp(L1, 0, this.laps);
  }
  reset(c) { if (c.pit) return; const a = this.T.at(c.s, this.T.val(this.T.line, c.s)); c.x = a.x; c.z = a.z; c.h = a.h; c.r = 0; const f = 12; c.vx = Math.cos(a.h) * f; c.vz = Math.sin(a.h) * f; c.i = a.i; c.stuck = 0; }

  // BOX: 入口から出口まで自動運転
  enterPit(c) { c.pitReq = false; c.pit = { st: 'in', lat0: c.lat, p0: this.T.signed(c.s), t: 0, need: 2.9, gauge: 0, tapped: false }; c.steer = 0; this.emit('pit', c, 'in'); }
  boxP(c) { return PIT.first + PIT.gap * c.slot; }
  tap(c) {                       // ミニゲーム: 緑の範囲で押すと速い
    const q = c.pit; if (!q || q.st !== 'stop' || q.tapped) return; q.tapped = true;
    const e = Math.abs(q.gauge - .5); q.need = e < .09 ? 2.0 : e < .2 ? 2.5 : 3.5; this.emit('pit', c, e < .09 ? 'perfect' : e < .2 ? 'good' : 'slow');
  }
  pitMove(c, dt) {
    const T = this.T, q = c.pit, p = T.signed(c.s), bp = this.boxP(c); c.brk = 0; c.thr = .4; c.boost = false; c.slip = 0;
    let v = c.v;
    if (q.st === 'stop') {
      v = 0; c.brk = 1; c.thr = 0; q.t += dt; q.gauge = .5 + .5 * Math.sin(q.t * 4.6 - 1.5);
      if (q.t >= q.need) { q.st = 'out'; c.tyre = 1; c.dmg = 0; c.pits++; c.stopT = q.t; this.emit('pit', c, 'go'); }
    } else {
      let want = PIT.speed;
      if (q.st === 'in') { const left = bp - p; want = Math.min(want, Math.sqrt(Math.max(0, 2 * 14 * left))); if (left < .35) { q.st = 'stop'; q.t = 0; if (c.kind === 'bot') q.need = 2.1 + Math.random() * 1.1; this.emit('pit', c, 'stop'); } want = Math.max(want, .8); }
      v += clamp(want - v, -42 * dt, 13 * dt); if (v > want + 2) c.brk = 1;
    }
    const np = p + v * dt; let lat = T.pitLat(np);
    const b = clamp((np - q.p0) / 40, 0, 1); lat = q.lat0 + (lat - q.lat0) * b * b * (3 - 2 * b);
    // 作業場所は1段外側
    const bx = Math.max(0, 1 - Math.abs(np - bp) / 13); lat += T.pitSide * 3.4 * bx * bx * (3 - 2 * bx);
    const a = T.at(np, lat), dx = a.x - c.x, dz = a.z - c.z;
    if (v > .5) { const h = Math.atan2(dz, dx); c.h += wrap(h - c.h) * Math.min(1, dt * 12); }
    c.x = a.x; c.z = a.z; c.v = v; c.vf = v; c.vx = Math.cos(c.h) * v; c.vz = Math.sin(c.h) * v; c.r = 0; c.ax = 0; c.ay = 0; c.off = false; c.ers = Math.min(1, c.ers + dt * .06);
    this.place(c, dt); this.gears(c, dt);
    if (np > PIT.out - 12 && np < PIT.out + 40) { c.pit = null; this.emit('pit', c, 'exit'); }
  }

  drive(c, dt) {                 // ボットの運転
    const T = this.T, ai = c.ai, lv = LEVEL[this.opt.level ?? 1], inp = c.inp; inp.boost = false; inp.rev = false;
    if (this.t < 0) { inp.thr = this.t > -2.5 ? .7 : 0; inp.steer = 0; inp.brk = 0; return; }
    if (this.t < ai.react && !c.finished) { inp.thr = 0; return; }
    const v = c.v; ai.nt -= dt; if (ai.nt < 0) { ai.nt = 1 + Math.random() * 2; ai.noise = (Math.random() - .5) * 2 * lv.err; }
    // 前の車をよける
    let side = 0, block = 1, near = 1e9;
    for (const o of this.cars) {
      if (o === c || o.pit) continue; const d = T.signed(o.s - c.s), dl = o.lat - c.lat;
      if (d > -5.5 && d < 5.5 && Math.abs(dl) < 3.4) side -= Math.sign(dl || c.slot - o.slot) * (3.4 - Math.abs(dl)) * 1.1;
      else if (d > 0 && d < 9 + Math.max(0, v - o.v) * 1.7 && d < near) { near = d; const close = v - o.v;
        if (Math.abs(dl) < 2.5) { const room = o.lat > 0 ? -1 : 1; ai.want = clamp(o.lat + room * 3.1, -T.hw + 1.4, T.hw - 1.4) - T.val(T.line, c.s + 15); ai.hold = 1.1; if (d < 7.5 && close > -1) block = clamp((d - 5) / 3, 0, .8); } }
    }
    ai.hold = (ai.hold || 0) - dt; if (ai.hold < 0) ai.want = 0;
    if (c.prog < 160 && c.lap === 0) ai.want = c.lat - T.val(T.line, c.s) + (ai.hold > 0 ? ai.want * .02 : 0);
    ai.off += clamp(ai.want + side - ai.off, -dt * 5, dt * 5);
    const look = 7 + v * .30, ln = T.val(T.line, c.s + look);
    let tl = clamp(ln + ai.off + ai.noise * .5, -T.hw + 1.2, T.hw - 1.2);
    if (c.finished) tl = clamp(T.hw - 2, 0, 5) * -T.pitSide;
    const p = T.at(c.s + look, tl), al = wrap(Math.atan2(p.z - c.z, p.x - c.x) - c.h), r = 2 * v * Math.sin(al) / look;
    const g = this.grip(c), A = latLimit(v, g); inp.steer = clamp(r / Math.max(.02, Math.min(v / 7.5, 1.04 * A / Math.max(v, 3))), -1, 1);
    let tv = Math.min(T.val(T.vmax, c.s + v * .06), T.val(T.vmax, c.s + v * .02)) * Math.sqrt(g) * (lv.pace + ai.noise * .012 + (c.drv.brake - 7) * .001) ;
    tv *= 1 - Math.min(.10, Math.abs(ai.off) * .012);
    if (this.catchup) tv *= this.catchup(c);
    if (c.finished) tv = Math.min(tv, 42);
    const e = tv - v; inp.thr = e > 0 ? Math.min(1, .35 + e * .5) * block : e > -1 ? .2 : 0; inp.brk = e < -1 ? Math.min(1, -e * .22) : 0;
    if (T.val(T.vmax, c.s + 90) > v + 8 && c.ers > .35 || (near < 28 && c.ers > .15 && T.vmax[T.I(c.i + 20)] > v)) inp.boost = true;
    if (this.box && !c.finished && !c.pit && c.pits === 0 && c.prog > 0 && c.lap >= Math.min(ai.pitLap, this.laps - 1) - 1 && c.lap < this.laps - 1) c.pitReq = true;
  }

  contacts() {
    const cs = this.cars, T = this.T;
    for (const c of cs) c.slipstream = Math.max(0, c.slipstream - .02);
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j], dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 > 2500) continue;
      const h = a.h, fx = Math.cos(h), fz = Math.sin(h), al = dx * fx + dz * fz, la = -dx * fz + dz * fx;
      if (Math.abs(la) < 2.4 && Math.abs(al) > 5 && a.v > 35 && b.v > 35) { const q = 1 - Math.abs(al) / 50, w = al > 0 ? a : b; w.slipstream = Math.min(1, Math.max(w.slipstream, w.slipstream + .035 * q)); }
      if (a.pit || b.pit) continue;
      const ox = 5.3 - Math.abs(al), oz = 1.95 - Math.abs(la); if (ox <= 0 || oz <= 0) continue;
      let nx, nz, o; if (oz < ox * .55) { const s = Math.sign(la) || 1; nx = -fz * s; nz = fx * s; o = oz; } else { const s = Math.sign(al) || 1; nx = fx * s; nz = fz * s; o = ox; }
      const ma = a.kind === 'remote' ? 0 : 1, mb = b.kind === 'remote' ? 0 : 1, m = ma + mb; if (!m) continue;
      const pa = m === 2 ? .5 : ma, pb = m === 2 ? .5 : mb, push = Math.min(o, .12);
      a.x -= nx * push * pa; a.z -= nz * push * pa; b.x += nx * push * pb; b.z += nz * push * pb;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) {
        const J = -rv * .62; a.vx -= nx * J * ma; a.vz -= nz * J * ma; b.vx += nx * J * mb; b.vz += nz * J * mb;
        if (rv < -3) { const e = Math.min(1, -rv / 14); for (const c of [a, b]) if (c.kind !== 'remote') { c.dmg = Math.min(1, c.dmg + e * .10); c.hit = e; } this.emit('hit', a, e, b); }
      }
    }
  }
  rank() {
    const o = this.order = [...this.cars].sort((a, b) => (a.finished && b.finished) ? a.finishT - b.finishT : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
    o.forEach((c, i) => c.pos = i + 1);
    if (!this.done && o.every(c => c.finished || c.gone)) { this.done = true; this.emit('done'); }
  }
  // 前の車とのおよその時間差
  gap(ahead, behind) { return ahead.finished && behind.finished ? behind.finishT - ahead.finishT : (ahead.prog - behind.prog) / Math.max(behind.v, 25); }
}
