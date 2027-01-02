// みんなで遊ぶための通信（2〜4人）。部屋を作った人が中心になり、ほかの人どうしのデータを中継する（WebRTC / PeerJS）。
// 合言葉は5けたの数字。中心の人が抜けたら、残った人のひとりが同じ合言葉で部屋を引きつぐ（部屋の番号 slot を1つ進める）。
const Net = (() => {
  const PRE = 'yoru-gakkou-mp-', MAX = 4, SLOTS = [0, 1, 2, 3], opt = () => ({ debug: 0, ...(window.YORU_BROKER || {}) }), wait = ms => new Promise(r => setTimeout(r, ms)), now = () => performance.now();
  const me = Array.from(crypto.getRandomValues(new Uint8Array(8)), v => v.toString(16).padStart(2, '0')).join(''), code5 = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000), pid = (cd, s) => PRE + cd + (s ? '-' + s : '');
  let peer = null, hub = null, hubId = '', role = null, code = '', slot = 0, col = 0, gen = 0, tick = 0, roster = [], drops = [], onMsg = () => {}, onStat = () => {};
  const conns = new Map(); // 中心の人だけが使う：id → つながり
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error('lib')); }; document.head.append(s); });
  const put = (c, m) => { try { if (c?.open) c.send(m); } catch {} }, shut = c => { try { c?.close(); } catch {} }, full = c => (c?.dataChannel?.bufferedAmount || 0) > 65536;
  const okRoster = a => Array.isArray(a) && a.length <= MAX && a.every(e => Array.isArray(e) && /^[0-9a-f]{16}$/.test(e[0]) && Number.isInteger(e[1]) && e[1] >= 0 && e[1] < MAX);
  const watchConn = (c, data, end) => { c.seen = now(); c.on('data', m => { if (!m || typeof m !== 'object') return; c.seen = now(); if (m.t === 'k') return; if (m.t === 'bye') return end(true); data(m); }); c.on('close', () => end(false)); c.on('error', () => {}); c.on('iceStateChanged', s => { if (s === 'failed') end(false); }); c.end = end; };
  // ---- 部屋の中心 ----
  const tellRoster = () => { for (const c of conns.values()) put(c, { t: 'r', a: roster }); };
  function relay(id, m) { m.from = id; if (m.t === 'p') return onMsg(m); if (m.to) return m.to === me ? onMsg(m) : put(conns.get(m.to), m); for (const [i, c] of conns) if (i !== id) put(c, m); onMsg(m); }
  function gone(id, c, bye) {
    if (conns.get(id) !== c) return; conns.delete(id); shut(c); roster = roster.filter(e => e[0] !== id); tellRoster(); onStat('leave', id, bye);
    if (!bye) { drops = drops.filter(t => now() - t < 12000); drops.push(now()); if (!conns.size && drops.length > 1) recover(false, true); } // 全員が一度に切れたら、自分のほうが取り残されている
  }
  function accept(c) {
    c.on('open', () => {
      const id = c.metadata?.i; if (role !== 'host' || !/^[0-9a-f]{16}$/.test(id) || id === me) return shut(c); const old = conns.get(id);
      if (!old && conns.size >= MAX - 1) { put(c, { t: 'full' }); return setTimeout(() => shut(c), 800); }
      if (old) { conns.delete(id); shut(old); roster = roster.filter(e => e[0] !== id); onStat('leave', id, true, true); }
      const used = roster.map(e => e[1]), w = c.metadata.c, k = Number.isInteger(w) && w >= 0 && w < MAX && !used.includes(w) ? w : [0, 1, 2, 3].find(n => !used.includes(n));
      conns.set(id, c); roster = [...roster, [id, k]]; watchConn(c, m => { if (conns.get(id) === c) relay(id, m); }, bye => gone(id, c, bye)); put(c, { t: 'hi', a: roster, h: me }); tellRoster(); onStat('join', id, k);
    });
  }
  const tryHost = (cd, s, g) => new Promise(res => {
    const p = new Peer(pid(cd, s), opt()); let live = false; const end = r => { clearTimeout(tm); if (r !== 'ok') p.destroy(); res(r); }, tm = setTimeout(() => end('net'), 12000);
    p.on('open', () => { if (live) return; if (g !== gen) return end('stop'); live = true; peer = p; role = 'host'; code = cd; slot = s; hub = null; conns.clear(); drops = []; roster = [[me, col]]; end('ok'); });
    p.on('connection', accept); p.on('error', e => { if (!live) end(e.type === 'unavailable-id' ? 'taken' : 'net'); });
  });
  async function create() {
    stop(); const g = gen; try { await lib(); } catch { if (g === gen) onStat('fail', 'net'); return; }
    for (let i = 0; i < 5; i++) { if (g !== gen) return; const r = await tryHost(code5(), 0, g); if (g !== gen) return; if (r === 'ok') return onStat('room'); if (r !== 'taken') break; }
    onStat('fail', 'net');
  }
  // ---- 入る側 ----
  const setRoster = a => { const was = roster; roster = a; col = a.find(e => e[0] === me)?.[1] ?? col; for (const e of was) if (!a.some(n => n[0] === e[0])) onStat('leave', e[0], true); for (const e of a) if (e[0] !== me && !was.some(n => n[0] === e[0])) onStat('join', e[0], e[1]); };
  // 引きつがれた部屋も見つかるように、ありうる番号へ同時につなぎに行く
  const tryJoin = (cd, slots, g, ms = 14000, want) => new Promise(res => {
    const p = new Peer(opt()), cs = []; let done = false, none = 0; const end = r => { if (done) return; done = true; clearTimeout(tm); if (r !== 'ok') p.destroy(); res(r); }, tm = setTimeout(() => end(p.open ? 'timeout' : 'net'), ms);
    p.on('error', e => { if (e.type !== 'peer-unavailable') end('net'); else if (++none >= slots.length) end('none'); });
    p.on('open', () => {
      if (done || cs.length) return;
      for (const s of slots) { const c = p.connect(pid(cd, s), { reliable: true, serialization: 'json', metadata: { i: me, c: want } }); if (!c) continue; cs.push(c);
        c.on('data', m => {
          if (done || !m) return; if (m.t === 'full') return end('full'); if (m.t !== 'hi' || !okRoster(m.a)) return; if (g !== gen) return end('stop');
          peer = p; hub = c; hubId = m.h; role = 'guest'; code = cd; slot = s; conns.clear(); roster = [[me, 0]]; end('ok'); for (const o of cs) if (o !== c) shut(o);
          watchConn(c, m => { if (hub !== c) return; if (m.t === 'r') { if (okRoster(m.a)) setRoster(m.a); } else onMsg(m); }, bye => lostHub(c, bye)); onStat('up'); setRoster(m.a);
        }); }
    });
  });
  async function join(cd) { stop(); const g = gen; try { await lib(); } catch { if (g === gen) onStat('fail', 'net'); return; } if (g !== gen) return; const r = await tryJoin(cd, SLOTS, g); if (g === gen && r !== 'ok') { stop(); onStat('fail', r); } }
  function lostHub(c, bye) { if (hub !== c) return; hub = null; shut(c); if (bye && roster.length < 3) { stop(); return onStat('bye'); } recover(bye, false); }
  // つなぎ直す。ほかにも人がいたなら、順番の早い人が新しい中心になる
  async function recover(skip, ex) {
    const g = ++gen, cd = code, base = slot, t0 = now(), rest = roster.filter(e => e[0] !== hubId), many = ex || rest.length > 1, rank = ex ? 5 : Math.max(0, rest.findIndex(e => e[0] === me)), next = (base + 1) % 4, slots = SLOTS.filter(s => !(skip && s === base)), mine = col;
    peer?.destroy(); peer = hub = role = null; conns.clear(); roster = []; onStat('re'); let first = skip && many && rank === 0;
    while (g === gen && now() - t0 < 120000) {
      let r = ''; if (!first) { r = await tryJoin(cd, slots, g, 7000, mine); if (g !== gen || r === 'ok') return; if (r === 'full') break; }
      if (many && (first || r !== 'net' && now() - t0 >= rank * 5000)) { col = mine; r = await tryHost(cd, next, g); if (g !== gen) return; if (r === 'ok') return onStat('host'); }
      if (!first) await wait(600 + Math.random() * 1200); first = false;
    }
    if (g === gen) { stop(); onStat('gone'); }
  }
  function stop() { gen++; const p = peer, cs = [...conns.values(), hub].filter(Boolean); peer = hub = role = null; code = ''; slot = col = 0; roster = []; conns.clear(); for (const c of cs) put(c, { t: 'bye' }); if (p) setTimeout(() => p.destroy(), cs.length ? 250 : 0); }
  setInterval(() => {
    const n = now(), froze = n - tick > 3500; tick = n; // 自分の画面が止まっていた分は数えない
    for (const c of [...conns.values(), hub]) if (c) { if (froze) c.seen = n; put(c, { t: 'k' }); if (n - c.seen > 8000) c.end(false); }
    if (role === 'host' && peer?.disconnected && !peer.destroyed) try { peer.reconnect(); } catch {}
  }, 1000);
  addEventListener('pagehide', () => { for (const c of [...conns.values(), hub]) put(c, { t: 'bye' }); });
  // light：おくれてもかまわない位置のデータ。つまっている相手には送らない
  const send = (m, to, light) => { if (role === 'host') { m.from = me; for (const [i, c] of conns) if ((!to || to === i) && !(light && full(c))) put(c, m); } else if (hub && !(light && full(hub))) put(hub, to ? { ...m, to } : m); };
  return { me, MAX, create, join, leave: stop, send, listen(m, s) { onMsg = m; onStat = s; }, get code() { return code; }, get role() { return role; }, get hub() { return hubId; }, get col() { return role === 'host' || role === 'guest' ? roster.find(e => e[0] === me)?.[1] ?? col : col; }, get count() { return roster.length; } };
})();
