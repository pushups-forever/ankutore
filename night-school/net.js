// ふたりで遊ぶための通信。部屋を作った人に、合言葉（5けたの数字）で友達がつながる（WebRTC / PeerJS）。
// 切れたら、参加した側が同じ合言葉でつなぎ直す。
const Net = (() => {
  const PRE = 'yoru-gakkou-2p-', opt = () => ({ debug: 0, ...(window.YORU_BROKER || {}) }), wait = ms => new Promise(r => setTimeout(r, ms));
  const me = Array.from(crypto.getRandomValues(new Uint8Array(8)), v => v.toString(16).padStart(2, '0')).join(''), code5 = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
  let peer = null, conn = null, role = null, code = '', gen = 0, seen = 0, tick = 0, onMsg = () => {}, onStat = () => {};
  const lib = () => window.Peer ? Promise.resolve() : new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error('lib')); }; document.head.append(s); });
  const put = (c, m) => { try { if (c?.open) c.send(m); } catch {} };
  const drop = c => { try { c?.close(); } catch {} };
  function lost(c, bye) { if (conn !== c) return; conn = null; drop(c); if (role === 'guest') { if (bye) { stop(); onStat('bye'); } else recover(); } else onStat(bye ? 'bye' : 'lost'); }
  const bind = c => { c.on('data', m => { if (conn !== c || !m || typeof m !== 'object') return; seen = performance.now(); if (m.t === 'k') return; if (m.t === 'bye') return lost(c, true); onMsg(m); }); c.on('close', () => lost(c)); c.on('error', () => {}); c.on('iceStateChanged', s => { if (s === 'failed') lost(c); }); };
  // ---- 部屋を作る側 ----
  function accept(c) {
    c.on('open', () => {
      if (role !== 'host') return drop(c); const id = c.metadata?.i;
      if (conn && conn.metadata?.i !== id) { put(c, { t: 'full' }); return setTimeout(() => drop(c), 800); }
      const old = conn; conn = c; seen = performance.now(); if (old) drop(old); bind(c); put(c, { t: 'hi' }); onStat('up');
    });
  }
  const tryHost = (cd, g) => new Promise(res => {
    const p = new Peer(PRE + cd, opt()); let live = false; const end = r => { clearTimeout(tm); if (r !== 'ok') p.destroy(); res(r); }, tm = setTimeout(() => end('net'), 12000);
    p.on('open', () => { if (live) return; if (g !== gen) return end('stop'); live = true; peer = p; role = 'host'; code = cd; end('ok'); });
    p.on('connection', accept); p.on('error', e => { if (!live) end(e.type === 'unavailable-id' ? 'taken' : 'net'); });
  });
  async function create() {
    stop(); const g = gen; try { await lib(); } catch { if (g === gen) onStat('fail', 'net'); return; }
    for (let i = 0; i < 5; i++) { if (g !== gen) return; const r = await tryHost(code5(), g); if (g !== gen) return; if (r === 'ok') return onStat('room'); if (r !== 'taken') break; }
    onStat('fail', 'net');
  }
  // ---- 入る側 ----
  const tryJoin = (cd, g) => new Promise(res => {
    const p = new Peer(opt()); let done = false; const end = r => { if (done) return; done = true; clearTimeout(tm); if (r !== 'ok') p.destroy(); res(r); }, tm = setTimeout(() => end(p.open ? 'timeout' : 'net'), 14000);
    p.on('error', e => end(e.type === 'peer-unavailable' ? 'none' : 'net'));
    p.on('open', () => {
      if (done) return; const c = p.connect(PRE + cd, { reliable: true, serialization: 'json', metadata: { i: me } });
      c.on('data', m => { if (done || !m) return; if (m.t === 'full') return end('full'); if (m.t !== 'hi') return; if (g !== gen) return end('stop'); peer = p; conn = c; role = 'guest'; code = cd; seen = performance.now(); end('ok'); bind(c); onStat('up'); });
      c.on('close', () => end('timeout'));
    });
  });
  async function join(cd) { stop(); const g = gen; try { await lib(); } catch { if (g === gen) onStat('fail', 'net'); return; } if (g !== gen) return; const r = await tryJoin(cd, g); if (g === gen && r !== 'ok') { stop(); onStat('fail', r); } }
  async function recover() {
    const g = ++gen, cd = code, until = performance.now() + 120000; peer?.destroy(); peer = null; onStat('re');
    while (g === gen && performance.now() < until) { const r = await tryJoin(cd, g); if (g !== gen || r === 'ok') return; if (r === 'full') break; await wait(1500 + Math.random() * 1500); }
    if (g === gen) { stop(); onStat('gone'); }
  }
  function stop() { gen++; const p = peer, c = conn; peer = conn = role = null; code = ''; if (c) { put(c, { t: 'bye' }); } if (p) setTimeout(() => p.destroy(), c ? 250 : 0); }
  setInterval(() => {
    const n = performance.now(); if (n - tick > 3500) seen = n; tick = n; // 自分の画面が止まっていた分は数えない
    if (conn) { put(conn, { t: 'k' }); if (n - seen > 8000) lost(conn); }
    if (role === 'host' && peer?.disconnected && !peer.destroyed) try { peer.reconnect(); } catch {}
  }, 1000);
  addEventListener('pagehide', () => put(conn, { t: 'bye' }));
  return { create, join, leave: stop, send: m => put(conn, m), busy: () => (conn?.dataChannel?.bufferedAmount || 0) > 65536, listen(m, s) { onMsg = m; onStat = s; }, get code() { return code; }, get up() { return !!conn; }, get role() { return role; } };
})();
