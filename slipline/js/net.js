// 友達対戦の通信。部屋を作った人が中心になり、全員の車の位置を中継する。
import { CARS, DRIVERS } from './data.js';
const PRE = 'slipline-gp-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const now = () => performance.timeOrigin + performance.now();
const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 10) || 'ゲスト';
const cleanPick = p => ({ car: CARS.some(c => c.id === p?.car) ? p.car : CARS[0].id, driver: DRIVERS.some(d => d.id === p?.driver) ? p.driver : DRIVERS[0].id });
const loadPeer = () => window.Peer ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = ng; document.head.append(s); });

export function pack(c) { const r = (v, k = 100) => Math.round(v * k) / k; return [c.id, r(c.x), r(c.z), r(c.h, 1000), r(c.vx), r(c.vz), r(c.r, 1000), r(c.prog, 10), r(c.steer), r(c.brk, 10), r(c.tyre), c.finished ? r(c.finishT, 1000) : 0, c.pit ? (c.pit.st === 'stop' ? 2 : 1) : 0, c.pits, r(c.best, 1000), (c.boost ? 1 : 0) | (c.off ? 2 : 0), r(c.slip), r(c.last, 1000)]; }
export function unpack(a, c, age) {
  if (!Array.isArray(a) || a.length < 18 || a.slice(1).some(v => typeof v !== 'number' || !isFinite(v))) return;
  c.net = { x: a[1], z: a[2], h: a[3], vx: a[4], vz: a[5], r: a[6], prog: a[7], age: Math.max(0, Math.min(.4, age || 0)) };
  if (c.i < 0 || c.v === undefined) { c.x = a[1]; c.z = a[2]; c.h = a[3]; }
  c.steer = a[8]; c.brk = a[9]; c.tyre = a[10]; if (a[11] && !c.finished) { c.finished = true; c.finishT = a[11]; }
  c.netPit = a[12]; c.pit = a[12] ? { st: a[12] === 2 ? 'stop' : 'in' } : null; c.pits = a[13]; c.best = a[14]; c.boost = !!(a[15] & 1); c.off = !!(a[15] & 2); c.slip = a[16]; c.last = a[17];
}

export class Net {
  constructor(on) { this.on = on; this.players = []; this.opt = { gp: 'tokyo', max: 3, bots: 5, box: true, level: 1 }; this.offset = 0; this.conns = new Map(); this.closed = false; }
  clock() { return now() + this.offset; }
  async host(me) {
    await loadPeer(); this.isHost = true; this.id = 'h';
    this.players = [{ id: 'h', name: cleanName(me.name), ...cleanPick(me) }];
    for (let t = 0; t < 4; t++) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), v => ABC[v % ABC.length]).join('');
      try { this.peer = await this.open(PRE + code); this.code = code; break; } catch (e) { if (e.type !== 'unavailable-id') throw e; }
    }
    if (!this.peer) throw new Error('room');
    this.peer.on('connection', c => this.accept(c));
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { if (!this.closed && !this.peer.destroyed) this.peer.reconnect(); }, 1500); });
  }
  open(id) { return new Promise((ok, ng) => { const p = id ? new Peer(id) : new Peer(), t = setTimeout(() => { p.destroy(); ng(new Error('timeout')); }, 12000); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { clearTimeout(t); if (!p.open) ng(e); else this.on.peerError?.(e); }); }); }
  accept(c) {
    if (c.label === 'st') { c.on('data', d => { const q = this.conns.get(c.peer); if (q) { q.st = c; this.gotState(q, d); } }); c.on('open', () => { const q = this.conns.get(c.peer); if (q) q.st = c; }); return; }
    c.on('open', () => {
      if (this.racing) { c.send({ t: 'no', why: 'レース中です。終わるまで少し待って、もう一度入ってください。' }); return setTimeout(() => c.close(), 500); }
      if (this.players.length >= this.opt.max) { c.send({ t: 'no', why: 'この部屋は満員です。' }); return setTimeout(() => c.close(), 500); }
      const id = 'p' + Math.random().toString(36).slice(2, 8), m = c.metadata || {};
      this.conns.set(c.peer, { c, id }); this.players.push({ id, name: cleanName(m.name), ...cleanPick(m) }); c.send({ t: 'hi', id }); this.sync();
    });
    c.on('data', d => this.fromGuest(c, d)); c.on('close', () => this.drop(c.peer)); c.on('error', () => this.drop(c.peer));
    c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') this.drop(c.peer); });
  }
  drop(peer) { const q = this.conns.get(peer); if (!q) return; this.conns.delete(peer); this.players = this.players.filter(p => p.id !== q.id); this.on.left?.(q.id); this.sync(); }
  fromGuest(c, d) {
    const q = this.conns.get(c.peer); if (!q || !d) return;
    if (d.t === 'ping') c.send({ t: 'pong', a: d.a, b: now() });
    if (d.t === 'pick') { const p = this.players.find(p => p.id === q.id); if (p) Object.assign(p, cleanPick(d)); this.sync(); }
    if (d.t === 'loaded') this.on.loaded?.(q.id);
    if (d.t === 's') this.gotState(q, d);
  }
  gotState(q, d) { q.seen = now(); if (d?.t === 's' && Array.isArray(d.c)) { d.c[0] = q.id; this.on.state?.([d.c], (now() - d.at) / 1000); } }
  sync() { if (this.isHost) this.all({ t: 'lobby', players: this.players, opt: this.opt }); this.on.lobby?.(); }
  all(m) { for (const q of this.conns.values()) if (q.c.open) q.c.send(m); }
  pick(p) { if (this.isHost) { Object.assign(this.players[0], cleanPick(p)); this.sync(); } else this.c?.send({ t: 'pick', ...p }); }

  async join(code, me) {
    await loadPeer(); this.code = code; this.peer = await this.open();
    await new Promise((ok, ng) => {
      const to = setTimeout(() => ng(new Error('timeout')), 15000), id = PRE + code, meta = { name: cleanName(me.name), ...cleanPick(me) };
      this.peer.on('error', e => { clearTimeout(to); ng(e); });
      const c = this.c = this.peer.connect(id, { label: 'ctl', reliable: true, serialization: 'json', metadata: meta });
      c.on('data', d => {
        if (d.t === 'hi') { this.id = d.id; clearTimeout(to); this.st = this.peer.connect(id, { label: 'st', reliable: false, serialization: 'json' }); this.st.on('data', d => this.fromHost(d)); this.ping(); ok(); }
        else if (d.t === 'no') { clearTimeout(to); ng(Object.assign(new Error('no'), { why: d.why })); } else this.fromHost(d);
      });
      const gone = () => { if (!this.closed) { this.closed = true; this.on.gone?.(); } }; c.on('close', gone); c.on('iceStateChanged', s => { if (s === 'failed') gone(); });
    });
  }
  ping() { let n = 0, best = 1e9; const f = () => { if (this.closed) return; this.c.send({ t: 'ping', a: now() }); if (++n < 8) setTimeout(f, 250); else setTimeout(() => { n = 5; best = 1e9; f(); }, 15000); }; this.pong = d => { const r = now() - d.a; if (r < best) { best = r; this.rtt = r; this.offset = d.b + r / 2 - now(); } }; f(); }
  fromHost(d) {
    if (!d) return;
    if (d.t === 'pong') this.pong?.(d);
    if (d.t === 'lobby') { this.players = d.players; this.opt = d.opt; this.on.lobby?.(); }
    if (d.t === 'start') this.on.start?.(d); if (d.t === 'go') this.on.go?.(d.at); if (d.t === 'back') this.on.back?.();
    if (d.t === 's') this.seen = now(); if (d.t === 's') this.on.state?.(d.c, (this.clock() - d.at) / 1000);
  }
  // 通信が途切れた相手を見つける。レース中だけ使う
  watch() { const t = now(); if (this.isHost) { for (const [k, q] of [...this.conns]) if (q.seen && t - q.seen > 6000) { try { q.c.close(); } catch {} this.drop(k); } } else if (this.seen && t - this.seen > 9000 && !this.closed) { this.closed = true; this.on.gone?.(); } }
  fresh() { this.seen = 0; for (const q of this.conns.values()) q.seen = 0; }
  sendState(cars) {               // 20回/秒
    if (this.isHost) { for (const q of this.conns.values()) { const m = { t: 's', at: now(), c: cars.filter(c => c.id !== q.id).map(pack) }, ch = q.st?.open ? q.st : q.c; if (ch.open) ch.send(m); } }
    else { const me = cars.find(c => c.id === this.id), ch = this.st?.open ? this.st : this.c; if (me && ch?.open) ch.send({ t: 's', at: this.clock(), c: pack(me) }); }
  }
  close() { this.closed = true; try { this.peer?.destroy(); } catch {} }
}
