import { GAME, CARS, DRIVERS, GPS } from './data.js';
import { buildTrack } from './track.js';
import { Race, makeEntry, STEP } from './race.js';
import { View } from './view.js';
import { Sound } from './audio.js';
import { Net, unpack, now } from './net.js';
import { THEMES } from './world.js';

const $ = id => document.getElementById(id), el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, Q = new URLSearchParams(location.search);
const store = (() => { try { return JSON.parse(localStorage.slipline || '{}'); } catch { return {}; } })();
const S = { name: '', car: 'aurora', driver: 'kuon', assist: true, guide: true, vol: .8, music: true, bots: 9, level: 0, box: true, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, ...store };
const save = () => { try { localStorage.slipline = JSON.stringify(S); } catch {} };
const carOf = id => CARS.find(c => c.id === id) || CARS[0], drvOf = id => DRIVERS.find(d => d.id === id) || DRIVERS[0], fmt = t => { const m = Math.floor(t / 60), s = (t - m * 60).toFixed(3).padStart(6, '0'); return m + ':' + s; };
S.car = carOf(S.car).id; S.driver = drvOf(S.driver).id;

let view, screen = 'title', net = null, gp = GPS[0], race = null, me = null, paused = false, raceT0 = 0, pauseAt = 0, resultShown = false, waiting = null, tracks = {};
const snd = new Sound(); snd.vol = S.vol; snd.music = S.music;
const track = g => tracks[g.id] ??= buildTrack(g);

function go(s) { screen = s; document.body.dataset.s = s; }
let toastT; function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); }
const loading = t => { $('load').classList.toggle('on', !!t); if (t) $('loadT').textContent = t; };
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
function modal(title, body, btns) { $('mTitle').textContent = title; $('mBody').replaceChildren(...body); $('mBtn').replaceChildren(...btns.map(([t, f, hot]) => { const b = el('button', 'big' + (hot ? ' hot' : ''), t); b.onclick = () => { snd.click(); closeModal(); f?.(); }; return b; })); $('modal').classList.add('on'); }
const closeModal = () => $('modal').classList.remove('on');

// ---- GP選択 ----
function gpCards() {
  $('gpList').replaceChildren(...GPS.map(g => {
    const T = track(g), t = THEMES[g.theme], b = el('button', 'gp'); b.style.background = `linear-gradient(${t.top},${t.mid} 48%,${t.hor} 74%,${t.ground[0]} 74.2%,${t.ground[1]})`;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, d = ''; for (let i = 0; i <= T.N; i += 3) { const j = i % T.N; x0 = Math.min(x0, T.x[j]); x1 = Math.max(x1, T.x[j]); z0 = Math.min(z0, T.z[j]); z1 = Math.max(z1, T.z[j]); d += (i ? 'L' : 'M') + T.x[j].toFixed(0) + ' ' + T.z[j].toFixed(0); }
    const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('viewBox', `${x0 - 30} ${z0 - 30} ${x1 - x0 + 60} ${z1 - z0 + 60}`); for (const c of ['in', '']) { const p = document.createElementNS(sv.namespaceURI, 'path'); p.setAttribute('d', d + 'Z'); p.setAttribute('class', c); sv.append(p); }
    b.append(sv, el('b', '', g.name), el('span', '', g.place), el('span', '', g.cond), el('span', '', `1周 ${(T.L / 1000).toFixed(1)}km × ${GAME.laps}周`));
    b.onclick = () => { snd.ok(); gp = g; if (net?.isHost) { net.opt.gp = g.id; net.sync(); } openSetup(); }; return b;
  }));
}

// ---- 車とレーサー ----
let icons = {};
const stat = rows => { const d = el('div', 'st'); for (const [n, v] of rows) { const s = el('s'); s.style.setProperty('--v', v); d.append(el('span', '', n), s); } return d; };
function openSetup() { go('setup'); drawSetup(); drawRoom(); }
function drawSetup() {
  $('cars').replaceChildren(...CARS.map(c => { const b = el('button', 'car' + (c.id === S.car ? ' on' : '')); for (const k of 'abc') b.style.setProperty('--' + k, c[k]); b.append(el('i'), el('b', '', c.team), el('em', '', c.code), el('span', '', c.note), stat([['最高速', c.speed], ['コーナー', c.corner], ['加速', c.accel], ['タイヤ', c.tyre]])); b.onclick = () => { S.car = c.id; pick(); }; return b; }));
  $('drvs').replaceChildren(...DRIVERS.map(d => { const b = el('button', 'drv' + (d.id === S.driver ? ' on' : '')), im = el('img'); im.src = icons[d.id] || ''; im.alt = d.name; b.append(im); b.onclick = () => { S.driver = d.id; pick(); }; return b; }));
  const d = drvOf(S.driver); $('drvInfo').replaceChildren(el('b', '', d.name), el('p', '', `${d.land}・${d.title}`), el('p', '', d.note), stat([['コーナー', d.corner], ['ブレーキ', d.brake], ['スタート', d.start], ['タイヤ', d.tyre], ['雨', d.rain]]));
  view.showCar(carOf(S.car), d);
}
function pick() { snd.click(); save(); drawSetup(); net?.pick({ car: S.car, driver: S.driver }); }
const stepper = (label, get, set, lo, hi) => { const o = el('div', 'opt'), v = get(), a = el('button', '', '−'), b = el('button', '', '+'), out = el('output', '', v); a.setAttribute('aria-label', label + 'を減らす'); b.setAttribute('aria-label', label + 'を増やす'); a.disabled = v <= lo; b.disabled = v >= hi; a.onclick = () => { snd.click(); set(v - 1); }; b.onclick = () => { snd.click(); set(v + 1); }; o.append(el('span', '', label), a, out, b); return o; };
const choice = (label, items, get, set) => { const o = el('div', 'opt'); o.append(el('span', '', label)); items.forEach(([t, v]) => { const b = el('button', get() === v ? 'on' : '', t); b.onclick = () => { snd.click(); set(v); }; o.append(b); }); return o; };
const text = t => { const o = el('div', 'opt'); o.style.paddingRight = '14px'; o.textContent = t; return o; };
function drawRoom() {
  const r = $('room'), o = $('opts'), st = $('bStart'); r.replaceChildren(); o.replaceChildren();
  const lv = [['ふつう', 0], ['つよい', 1], ['プロ', 2]];
  if (!net) {
    $('suTitle').textContent = gp.name; st.textContent = 'スタート'; st.disabled = false; const u = (k, v) => { S[k] = v; save(); drawRoom(); };
    o.append(stepper('ボット', () => S.bots, v => u('bots', v), 0, 9), choice('強さ', lv, () => S.level, v => u('level', v)), choice('BOX', [['あり', true], ['なし', false]], () => S.box, v => u('box', v))); return;
  }
  const p = net.opt, u = (k, v) => { p[k] = v; p.bots = Math.min(p.bots, 10 - p.max); net.sync(); }; gp = GPS.find(g => g.id === p.gp) || GPS[0]; $('suTitle').textContent = gp.name;
  const inv = el('button', '', '招待リンクをコピー'); inv.onclick = async () => { const l = location.origin + location.pathname + '?room=' + net.code; try { await navigator.clipboard.writeText(l); toast('リンクをコピーしました。友達に送ってください'); } catch { modal('招待リンク', [Object.assign(el('input'), { value: l, readOnly: true })], [['閉じる']]); } };
  r.append(el('span', 'code', net.code), inv); for (const q of net.players) { const e = el('span', 'pl'), i = el('i'); const c = carOf(q.car); i.style.background = c.a; e.append(i, q.name + (q.id === net.id ? '(自分)' : '')); r.append(e); }
  const free = p.max - net.players.length; if (free > 0) r.append(el('span', 'pl', `あと${free}人入れる`));
  if (net.isHost) { o.append(stepper('参加人数', () => p.max, v => u('max', v), Math.max(2, net.players.length), 6), stepper('ボット', () => p.bots, v => u('bots', v), 0, 10 - p.max), choice('強さ', lv, () => p.level, v => u('level', v)), choice('BOX', [['あり', true], ['なし', false]], () => p.box, v => u('box', v))); st.textContent = net.players.length < 2 ? '友達を待っています' : `${net.players.length}人でスタート`; st.disabled = net.players.length < 2; }
  else { o.append(text(`ボット ${p.bots}台`), text(`強さ ${lv[p.level]?.[0] ?? ''}`), text(`BOX ${p.box ? 'あり' : 'なし'}`)); st.textContent = '部屋主のスタート待ち'; st.disabled = true; }
}

// ---- 友達対戦 ----
const who = () => ({ name: S.name || 'プレイヤー', car: S.car, driver: S.driver });
function hooks() {
  return {
    lobby: () => { if (screen === 'setup') { drawRoom(); } }, start: d => begin(d), go: at => launch(at), back: () => { if (race) endRace(); openSetup(); },
    loaded: id => { waiting?.delete(id); if (waiting && !waiting.size) release(); },
    state: (list, age) => { if (race && Array.isArray(list)) for (const a of list) { const c = race.cars.find(c => c.id === a?.[0]); if (c && c.kind === 'remote') unpack(a, c, age); } },
    left: id => { waiting?.delete(id); if (waiting && !waiting.size) release(); const c = race?.cars.find(c => c.id === id); if (c) { toast(`${c.name}が抜けました。ボットが引き継ぎます`); c.kind = 'bot'; c.net = null; c.netPit = 0; c.pit = null; c.wasBot = true; c.pitReq = false; } else toast('友達が部屋を出ました'); },
    gone: () => { toast('部屋との接続が切れました'); leave(); }
  };
}
const netError = e => { console.info('net', e?.type || e?.message); const m = e?.why || (e?.type === 'peer-unavailable' ? '部屋が見つかりません。コードを確かめてください。' : 'つながりませんでした。ネットの状態を確かめて、もう一度試してください。'); net?.close(); net = null; loading(); go('title'); modal('入れませんでした', [el('p', '', m)], [['閉じる', null, true]]); };
async function hostRoom() { snd.ok(); loading('部屋を作っています'); net = new Net(hooks()); net.opt.box = S.box; net.opt.level = S.level; try { await net.host(who()); loading(); go('gps'); } catch (e) { netError(e); } }
async function joinRoom(code) { code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) return toast('5文字の部屋コードを入れてください'); snd.ok(); loading('部屋に入っています'); net = new Net(hooks()); try { await net.join(code, who()); loading(); openSetup(); } catch (e) { netError(e); } }
function leave() { net?.close(); net = null; endRace(); loading(); go('title'); }

// ---- レース開始 ----
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function botList(n, used) { const d = shuffle(DRIVERS.filter(d => !used.includes(d.id))).concat(shuffle([...DRIVERS])), cs = shuffle([...CARS, ...CARS]); return Array.from({ length: n }, (_, i) => ({ id: 'b' + i, name: d[i].name, driver: d[i].id, car: cs[i].id, bot: true })); }
function startSolo() { const list = botList(S.bots, [S.driver]); list.splice(Math.min(5, list.length), 0, { id: 'me', ...who() }); begin({ gp: gp.id, list, opt: { laps: GAME.laps, box: S.box, level: S.level } }); }
function startNet() { const p = net.opt, hu = net.players.map(q => ({ ...q })), list = shuffle([...hu, ...botList(p.bots, hu.map(h => h.driver))]), d = { t: 'start', gp: p.gp, list, opt: { laps: GAME.laps, box: p.box, level: p.level } }; net.racing = true; net.all(d); waiting = new Set(hu.map(h => h.id)); begin(d); setTimeout(() => { if (waiting) release(); }, 20000); }
function release() { waiting = null; const at = now() + 7800; net.all({ t: 'go', at }); launch(at); }
async function begin(d) {
  closeModal(); snd.playMusic(false); gp = GPS.find(g => g.id === d.gp) || GPS[0]; loading(gp.name); await tick(); const mine = net ? net.id : 'me';
  const cars = d.list.slice(0, 10).map((e, i) => { const c = makeEntry({ ...e, kind: e.id === mine ? 'me' : e.bot && (!net || net.isHost) ? 'bot' : 'remote' }); c.isBot = !!e.bot; c.num = [7, 11, 18, 22, 29, 34, 41, 55, 63, 88][i]; return c; });
  race = new Race(track(gp), cars, d.opt); me = race.cars.find(c => c.kind === 'me'); if (Q.has('auto')) { me.auto = true; } raceEvents(); resultShown = false; paused = false;
  view.target = null; view.tv = false; view.load(race, me); view.world.guide.visible = S.guide; view.calm = S.calm; buildHud(); view.world.lights(0); await tick();
  race.t = -7.5; raceT0 = null; if (!net) launch(now() + 7500); else { loading('友達の準備を待っています'); if (net.isHost) hooks().loaded('h'); else net.c.send({ t: 'loaded' }); }
}
function launch(at) { if (!race) return; net?.fresh(); raceT0 = at; loading(); go('race'); snd.raceOn(true); lightN = -1; }
const clock = () => net ? net.clock() : now();
function endRace() { if (!race) return; race = null; me = null; snd.raceOn(false); view.unload(); view.tv = false; waiting = null; if (net) net.racing = false; closeModal(); $('gauge').classList.remove('on'); snd.playMusic(true); }

function raceEvents() {
  const R = race; R.on.shift = d => { if (screen === 'race') snd.shift(d > 0); }; R.on.go = () => { snd.go(); view.world.lights(0); say('GO', '', .9); };
  R.on.hit = (a, e, b) => { if (a === me || b === me) snd.hit(e); };
  R.on.lap = (c, n) => { if (c !== me || n >= R.laps) return; const left = R.laps - n; say(left === 1 ? 'ファイナルラップ' : `残り${left}周`, fmt(c.last) + (c.last <= c.best ? '  自己ベスト' : ''), 2.4); };
  R.on.pit = (c, k) => { if (c !== me) return; if (k === 'in') say('BOX', '自動でピットに入ります', 1.8); if (k === 'stop') { snd.gun(); $('gauge').classList.add('on'); } if (k === 'perfect') { snd.ok(); say('完璧', '2.0秒', 1.2); } if (k === 'good') say('いいぞ', '2.5秒', 1.2); if (k === 'slow') say('手間取った', '3.5秒', 1.2); if (k === 'go') $('gauge').classList.remove('on'); if (k === 'exit') say('タイヤ交換完了', '', 1.2); };
  R.on.finish = c => { if (c !== me) return; snd.flag(); view.tv = true; const p = R.cars.filter(o => o !== me && o.finished && o.finishT < c.finishT).length + 1; say(p === 1 ? '優勝' : `${p}位`, c.penalty ? 'BOXに入らなかったため20秒加算' : fmt(c.finishT), 3.4); setTimeout(() => { if (race === R) showResult(); }, 4200); };
}
let sayT; function say(a, b = '', t = 2) { $('msg').textContent = a; $('msg2').textContent = b; $('msg').classList.add('show'); $('msg2').classList.toggle('show', !!b); clearTimeout(sayT); sayT = setTimeout(() => { $('msg').classList.remove('show'); $('msg2').classList.remove('show'); }, t * 1000); }

// ---- 操作 ----
const key = {}, K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'b', ShiftLeft: 'b', ShiftRight: 'b' }, tch = { s: 0, gas: 0, brk: 0, boost: 0 };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = K[e.code]; if (screen === 'race' && k) { e.preventDefault(); document.activeElement?.blur?.(); } if (k) key[k] = 1; if (e.repeat || screen !== 'race' || !race) { if (e.code === 'Escape' && $('modal').classList.contains('on') && screen !== 'race') closeModal(); return; }
  if (e.code === 'Space') race.tap(me); if (e.code === 'KeyB') askBox(); if (e.code === 'KeyC') cam(); if (e.code === 'KeyR') race.reset(me); if (e.code === 'KeyV') view.look = true; if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', e => { const k = K[e.code]; if (k) key[k] = 0; if (e.code === 'KeyV') view.look = false; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
const cam = () => { view.mode = (view.mode + 1) % 3; view.camPos = null; toast(['うしろから', '運転席', '車載カメラ'][view.mode]); };
function askBox() { if (!race?.box || me.pit || me.finished) return; if (me.lap >= race.laps - 1) return toast('最終ラップはBOXに入れません'); me.pitReq = !me.pitReq; snd.click(); toast(me.pitReq ? 'この周の終わりにBOXへ入ります' : 'BOXを取り消しました'); }
// 縦持ちのスマホでは画面を90度回している(style.css)ので、指の縦の動きが画面の横になる
const turned = matchMedia('(max-width:600px) and (orientation:portrait) and (pointer:coarse)'), along = e => turned.matches ? e.clientY : e.clientX;
let touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('tc', touch);
{ const hold = (id, k) => { const b = $(id), set = v => e => { e.preventDefault(); tch[k] = v; b.classList.toggle('dn', !!v); if (v) b.setPointerCapture?.(e.pointerId); }; b.addEventListener('pointerdown', set(1)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(0)); }; hold('tGas', 'gas'); hold('tBrk', 'brk'); hold('tBoost', 'boost');
  const s = $('tS'), mv = e => { const r = s.getBoundingClientRect(), w = s.offsetWidth; tch.s = clamp((along(e) - (turned.matches ? r.top : r.left) - w / 2) / (w * .38), -1, 1); s.firstChild.style.transform = `translateX(${tch.s * w * .33}px)`; }; let on = false; s.addEventListener('pointerdown', e => { on = true; s.setPointerCapture(e.pointerId); mv(e); }); s.addEventListener('pointermove', e => on && mv(e)); for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { on = false; tch.s = 0; s.firstChild.style.transform = ''; }); $('gauge').style.pointerEvents = 'auto'; $('gauge').addEventListener('pointerdown', () => race?.tap(me)); }
let padBtn = {};
function input() {
  const i = me.inp; let st = (key.r ? 1 : 0) - (key.l ? 1 : 0) || tch.s, th = key.u || tch.gas ? 1 : 0, br = key.d || tch.brk ? 1 : 0, bo = key.b || tch.boost;
  const gp0 = [...(navigator.getGamepads?.() || [])].find(p => p && p.connected); if (gp0) { const b = n => gp0.buttons[n]?.value || 0, x = gp0.axes[0] || 0; if (Math.abs(x) > .08) st = Math.sign(x) * ((Math.abs(x) - .08) / .92) ** 1.4; th = Math.max(th, b(7)); br = Math.max(br, b(6)); bo = bo || b(0) > .5; const edge = (n, f) => { const v = b(n) > .5; if (v && !padBtn[n]) f(); padBtn[n] = v; }; edge(0, () => race.tap(me)); edge(2, askBox); edge(3, cam); edge(9, pause); }
  const T = race.T, v = me.v; i.rev = br > .5 && v < 9 && (me.vf ?? 0) < 2 && race.t > 0;
  if (S.assist && !me.off && race.t > 0) {          // 運転アシスト: 早めの減速と、道なりの補助
    const g = Math.sqrt(race.grip(me)), tv = Math.min(T.val(T.vmax, me.s + v * .16), T.val(T.vmax, me.s + v * .04)) * g * .985; if (v > tv + 1) { th = 0; br = Math.max(br, clamp((v - tv) * .16, 0, 1)); }
    const a = T.at(me.s + 6 + v * .22, me.lat * .92), d = Math.atan2(a.z - me.z, a.x - me.x) - me.h, w = Math.atan2(Math.sin(d), Math.cos(d)), rr = 2 * v * Math.sin(w) / (6 + v * .22), A = Math.min(v / 7.5, 48 / Math.max(v, 3)); st = clamp(st * .8 + clamp(rr / Math.max(.05, A), -1, 1) * (st ? .45 : .8), -1, 1);
  }
  i.steer = st; i.thr = th; i.brk = br; i.boost = !!bo;
}

// ---- レース中の表示 ----
let rows = [], revs = [], mapBase, lightN = -1, hudT = 0;
function buildHud() {
  $('tower').replaceChildren(...race.cars.map(() => { const l = el('li'); l.append(el('span'), el('i'), el('span', 'n'), el('span', 'g')); return l; })); rows = [...$('tower').children]; $('rev').replaceChildren(...Array.from({ length: 14 }, () => el('i'))); revs = [...$('rev').children]; $('hOf').textContent = '/' + race.cars.length; $('bBox').style.display = race.box ? '' : 'none'; $('msg').classList.remove('show'); $('msg2').classList.remove('show');
  const T = race.T; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); } const k = 268 / Math.max(x1 - x0, z1 - z0); mapBase = { k, ox: 150 - (x0 + x1) / 2 * k, oz: 150 - (z0 + z1) / 2 * k, c: document.createElement('canvas') }; const c = mapBase.c; c.width = c.height = 300; const g = c.getContext('2d'); g.lineJoin = 'round'; for (const [w, s] of [[13, 'rgba(10,12,18,.55)'], [6, '#fff']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); for (let i = 0; i <= T.N; i++) { const j = i % T.N; g.lineTo(T.x[j] * k + mapBase.ox, T.z[j] * k + mapBase.oz); } g.stroke(); }
}
function hud(dt) {
  $('hSpd').textContent = Math.round(me.v * 3.6); $('hGear').textContent = race.t < 0 ? 'N' : me.gear; revs.forEach((r, i) => r.style.background = me.rpm > .42 + i * .042 ? (i < 6 ? '#35d07f' : i < 11 ? '#ffcf3f' : '#ff4b2b') : ''); if (me.pit?.st === 'stop') $('gauge').lastElementChild.lastElementChild.style.left = me.pit.gauge * 100 + '%';
  if ((hudT -= dt) > 0) return; hudT = .1; $('hPos').textContent = me.pos; $('hLap').textContent = `${Math.min(race.laps, me.lap + 1)} / ${race.laps}周`;
  const ty = $('tyre'), tv = Math.max(.02, me.tyre); ty.firstChild.style.setProperty('--v', tv); ty.firstChild.style.setProperty('--k', me.tyre > .5 ? '#35d07f' : me.tyre > .28 ? '#ffcf3f' : '#ff4b2b'); $('ers').firstChild.style.setProperty('--v', Math.max(.02, me.ers));
  const b = $('bBox'), n = me.lap < race.laps - 1 && !me.pits; b.className = me.pits ? 'done' : me.pitReq ? 'on' : n ? 'need' : ''; b.lastChild.textContent = me.pits ? '義務クリア' : me.pitReq ? '次で入る' : n ? 'Bキー・1回必須' : '残り周なし';
  race.order.forEach((c, i) => { const r = rows[i], k = r.children; r.className = c === me ? 'me' : !c.isBot && net ? 'hu' : ''; k[0].textContent = i + 1; k[1].style.background = c.carDef.id === 'obsidian' ? c.carDef.b : c.carDef.a; k[2].textContent = c.isBot ? c.drv.tag : c === me && !net ? drvOf(S.driver).tag : c.name; const ld = race.order[0]; k[3].textContent = c.pit ? 'BOX' : i ? (race.t > 4 ? '+' + Math.max(0, race.gap(ld, c)).toFixed(1) : '') : ''; });
  const g = $('map').getContext('2d'), m = mapBase; g.clearRect(0, 0, 300, 300); g.drawImage(m.c, 0, 0); for (const c of [...race.order].reverse().concat(me)) { g.beginPath(); g.arc(c.x * m.k + m.ox, c.z * m.k + m.oz, c === me ? 9 : 6, 0, 7); g.fillStyle = c === me ? '#ff4b2b' : c.carDef.id === 'obsidian' ? c.carDef.b : c.carDef.a; g.fill(); g.lineWidth = c === me ? 3 : 1.5; g.strokeStyle = c === me ? '#fff' : '#14161d'; g.stroke(); }
}
function showResult() { resultShown = true; go('result'); drawResult(); const h = !net || net.isHost; $('bAgain').disabled = !h; $('bAgain').textContent = net ? (h ? '部屋にもどる' : '部屋主を待っています') : 'もう一度'; $('bHome').textContent = net ? '部屋を出る' : 'GPを選ぶ'; }
function drawResult() { const o = race.order; $('rTitle').textContent = `${gp.name}  ${me.pos === 1 ? '優勝' : me.pos + '位'}`; $('rBody').replaceChildren(...o.map((c, i) => { const r = el('tr', c === me ? 'me' : ''); const f = o[0]; r.append(el('td', '', i + 1), el('td', '', c.isBot ? c.name : `${c.name}`), el('td', '', c.finished ? (i ? '+' + (c.finishT - f.finishT).toFixed(3) : fmt(c.finishT)) : '走行中'), el('td', '', c.best ? fmt(c.best) : '')); return r; })); $('rNote').textContent = '右の数字は一番速かった1周のタイム'; }

// ---- 設定 ----
const setRow = (t, ctl) => { const d = el('div', 'set'); d.append(el('span', '', t), ctl); return d; }, toggle = (k, f) => { const b = el('button', S[k] ? 'on' : '', S[k] ? 'オン' : 'オフ'); b.onclick = () => { S[k] = !S[k]; save(); b.className = S[k] ? 'on' : ''; b.textContent = S[k] ? 'オン' : 'オフ'; f?.(); snd.click(); }; return b; };
function settings(title, btns) {
  const v = el('input'); v.type = 'range'; v.min = 0; v.max = 1; v.step = .05; v.value = S.vol; v.oninput = () => { S.vol = +v.value; snd.setVol(S.vol); save(); }; const dl = el('dl'); for (const [a, b] of [['矢印 / WASD', 'ハンドル・アクセル・ブレーキ'], ['Space', 'ブースト。BOX作業中は緑で押す'], ['B', 'BOXに入る予約'], ['C', '視点を変える'], ['V', '後ろを見る'], ['R', 'コースに戻る'], ['Esc', 'メニュー']]) dl.append(el('dt', '', a), el('dd', '', b));
  modal(title, [setRow('運転アシスト(減速と道なり)', toggle('assist')), setRow('走行ラインの目安', toggle('guide', () => { if (view.world) view.world.guide.visible = S.guide; })), setRow('画面のゆれを減らす', toggle('calm', () => { view.calm = S.calm; })), setRow('メニューの音楽', toggle('music', () => { snd.music = S.music; snd.playMusic(!race); })), setRow('音量', v), dl], btns);
}
function pause() { if (screen !== 'race') return; if ($('modal').classList.contains('on')) { closeModal(); return resume(); } if (!net) { paused = true; pauseAt = now(); snd.raceOn(false); } const quit = () => net ? leave() : (paused = false, endRace(), go('gps')); settings(net ? 'メニュー(レースは進行中)' : '一時停止', [['レースにもどる', resume, true], [net ? '部屋を出る' : 'やめる', quit]]); }
function resume() { if (paused) { raceT0 += now() - pauseAt; paused = false; snd.raceOn(true); } }

// ---- 毎フレーム ----
function simulate() {
  if (!race || raceT0 === null || paused) return; const want = (clock() - raceT0) / 1000; let n = 0; if (want - race.t > 3 && race.t > -7) { if (!net) { raceT0 += (want - race.t - .05) * 1000; } }
  const lim = net ? 480 : 24; if (!me.auto && !me.finished) input(); while (race.t + STEP <= want && n++ < lim) race.step(STEP); if (n >= lim && !net) raceT0 = clock() - race.t * 1000;
  const L = race.t < -5 || race.t >= 0 ? 0 : Math.min(5, Math.floor(race.t + 5) + 1); if (L !== lightN) { if (L > lightN && L > 0) snd.light(); lightN = L; view.world.lights(L); }
}
let sendT = 0; const sendNet = () => { if (net && race && raceT0 !== null && now() - sendT > 48) { sendT = now(); net.sendState(race.cars); net.watch(); } };
let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (t - last) / 1000); last = t; if (!view) return;
  if (race && raceT0 !== null && !$('load').classList.contains('on')) {
    simulate(); sendNet(); view.frame(paused ? 0 : dt); if (screen === 'race') hud(dt); else if (resultShown && (hudT -= dt) < 0) { hudT = .5; drawResult(); }
    const near = race.cars.filter(c => c !== me && !c.gone).map(c => { const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz) || 1, rv = ((c.vx - me.vx) * dx + (c.vz - me.vz) * dz) / d; return { c, d, pan: clamp((-Math.sin(me.h) * dx + Math.cos(me.h) * dz) / 14, -.8, .8), dop: 1 / (1 + clamp(rv, -120, 120) / 340) }; }).sort((a, b) => a.d - b.d).slice(0, 2); me.stand = race.T.signed(me.s); if (snd.ac) snd.frame(me, near, race.wet, view.mode);
  } else if (!race && screen !== 'gps') view.garageFrame(dt, screen === 'title' ? (view.w > view.h ? .23 : 0) : 0);
}
// 部屋主が別のタブを見ていてもレースが止まらないようにする
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)'], { type: 'text/javascript' }))); w.onmessage = () => { if (document.hidden && net) { simulate(); sendNet(); } }; } catch {}
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'race' && !net && !paused) pause(); });

// ---- アプリとして追加 ----
let askInstall = null; const isApp = () => matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || navigator.standalone === true;
const appBtn = () => { $('bApp').style.display = isApp() ? 'none' : ''; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInstall = e; }); addEventListener('appinstalled', () => { askInstall = null; toast('SLIPLINEを追加しました'); $('bApp').style.display = 'none'; });
async function addApp() {
  snd.click(); if (askInstall) { const p = askInstall; askInstall = null; await p.prompt(); return; }
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), and = /Android/.test(ua);
  const steps = ios ? ['Safariでこのページを開く', '共有ボタン(四角から上向きの矢印)を押す', '「ホーム画面に追加」を選ぶ'] : and ? ['Chromeでこのページを開く', '右上のメニュー(点が3つ)を押す', '「ホーム画面に追加」か「アプリをインストール」を選ぶ'] : ['ChromeかEdgeでこのページを開く', 'アドレス欄の右にあるインストールのマークを押す', '「インストール」を選ぶ'];
  const top = el('div', 'app'), im = el('img'), ol = el('ol'); im.src = 'icons/icon-192.png'; im.alt = 'SLIPLINEのアイコン'; top.append(im, el('p', '', '追加すると、アイコンから全画面で開けます。')); steps.forEach(t => ol.append(el('li', '', t))); modal('アプリとして追加', [top, ol], [['閉じる', null, true]]);
}
appBtn(); $('bApp').onclick = addApp;
if ('serviceWorker' in navigator && !Q.has('test')) navigator.serviceWorker.register('sw.js').catch(() => {});

addEventListener('pagehide', () => net?.close());

// ---- 起動 ----
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { snd.click(); if (screen === 'setup' && (!net || net.isHost)) go('gps'); else if (net) leave(); else go('title'); };
$('bSolo').onclick = () => { snd.ok(); go('gps'); }; $('bHost').onclick = hostRoom; $('joinF').onsubmit = e => { e.preventDefault(); joinRoom($('code').value); }; $('name').value = S.name; $('name').oninput = e => { S.name = e.target.value.trim().slice(0, 10); save(); }; $('bSet').onclick = () => { snd.click(); settings('設定と操作方法', [['閉じる', null, true]]); };
$('bStart').onclick = () => { snd.ok(); net ? startNet() : startSolo(); }; $('bBox').onclick = askBox; $('bPause').onclick = pause;
$('bAgain').onclick = () => { snd.ok(); if (net) { net.all({ t: 'back' }); endRace(); openSetup(); } else { endRace(); startSolo(); } }; $('bHome').onclick = () => { snd.click(); if (net) leave(); else { endRace(); go('gps'); } };
addEventListener('pointerdown', () => { const f = !snd.ac; snd.start(); if (f && !race) snd.playMusic(true); }, { capture: true }); addEventListener('keydown', () => { const f = !snd.ac; snd.start(); if (f && !race) snd.playMusic(true); }, { capture: true });
{ let px = null; $('gl').addEventListener('pointerdown', e => px = along(e)); addEventListener('pointermove', e => { if (px !== null && !race) { view.drag = (along(e) - px) * .006; px = along(e); } }); addEventListener('pointerup', () => px = null); }
loading('準備中'); await tick();
try { view = new View($('gl')); if (Q.has('q')) { view.pin = true; view.setLevel(+Q.get('q')); } icons = view.helmetIcons(DRIVERS); gpCards(); view.showCar(carOf(S.car), drvOf(S.driver)); go('title'); loading(); } catch (e) { console.error(e); $('loadT').textContent = 'このブラウザでは3D表示が使えません。ChromeかEdge、Safariの新しい版で開いてください。'; }
requestAnimationFrame(frame);
if (Q.get('room')) { $('code').value = Q.get('room').slice(0, 5).toUpperCase(); history.replaceState(null, '', location.pathname); modal('友達の部屋に入る', [Object.assign(el('input'), { id: 'jn', maxLength: 10, placeholder: '名前', value: S.name })], [['参加する', () => { S.name = $('jn').value.trim().slice(0, 10); $('name').value = S.name; save(); joinRoom($('code').value); }, true]]); }
if (Q.has('test')) window.__g = { get race() { return race; }, get me() { return me; }, get view() { return view; }, get net() { return net; }, S, launch, set t0(v) { raceT0 = v; }, get t0() { return raceT0; }, simulate, input, hud };
