// ゲーム本体：進行・操作・見回りの先生・音・画面。
{
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
const angd = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const DIFF = [{ patrol: 1.15, chase: 2.9, det: .55, range: .8, sta: 8 }, { patrol: 1.4, chase: 3.45, det: .9, range: 1, sta: 6 }, { patrol: 1.7, chase: 3.95, det: 1.4, range: 1.2, sta: 5 }];

// ==== 文章 ====
const NOTES = {
  phone: ['スマホに届いていたメッセージ', '母　17:42\n「まだ学校？\n　まさか授業中に寝てないよね」\n\n母　17:43\n「あの学校で夜まで残っちゃだめ。\n　先生が、心配するから」\n\n……圏外。時計は0:00のまま動かない。'],
  diary: ['2年A組　日直日誌', '理科室の掃除当番が指を切ったので、\n保健室につれていきました。\n\nそのとき理科室の鍵を、保健室のどこかに\n置いてきてしまったみたいです。\n\n見つけた人は職員室に返してください。'],
  nurse: ['保健室　来室記録', '2年B組　水無瀬 灯（みなせ あかり）\n\n「眠れていない」とのこと。\n家でなにかあったようだが、話さない。\n\n宿直の黒田先生が、毎日ようすを\n見に来てくれている。いい先生だ。'],
  sketch: ['スケッチの裏のメモ', '黒田先生。\nこわい顔だけど、ほんとは優しい。\n\n「居残りの子がいたら、家に帰すまでが\n　先生の仕事だ」だって。\n\n　　　　　　　　　2-B　あかり\n\n（心臓の模型、また理科室から借りちゃった。\n　描いたら返すこと！）'],
  log: ['宿直日誌　黒田', '11月24日。\n戸締まりのとき、2年B組を見なかった。\nだれもいないと思いこんでいた。\n\nあの子が放課後に弾いていた四つの音が、\n耳からはなれない。\n\n　　　ラ　・　ド　・　シ　・　ミ\n\n見つけるまで、わたしは見回りをつづける。'],
  news: ['新聞の切り抜き', '昭和63年11月26日　朝刊\n\n「女子生徒、校内で行方不明」\n24日の夜、高校2年の女子生徒が\n教室で居眠りをしたまま取り残され、\nそのまま行方が分からなくなった。\n\n宿直の教員は「自分の責任だ」と\n話している。'],
  memo: ['職員室のメモ', '鍵箱の番号について\n\n黒田先生が亡くなってからも、\n番号は先生が決めたままにしてあります。\n\n「あの子がいなくなった日」の4けたです。\n　（例：4月1日なら 0401）'],
  letter: ['封の切られていない手紙', '黒田先生へ\n\nあの夜、わたしは窓から帰りました。\n家族で急に町を出ることになって、\nだれにも言えませんでした。\n\nわたしは元気です。\nもう、探さなくて大丈夫です。\nいつか子どもができたら、\n先生の学校に通わせたいです。\n\n　　　　　　　　　　　水無瀬 灯'] };
const KEYN = { sci: '理科室の鍵', mus: '音楽室の鍵', sta: '職員室の鍵', pri: '校長室の鍵', exit: '昇降口の鍵', heart: '心臓の模型', omamori: '古いお守り', letter: '先生への手紙' };
const LOCKN = { sci: '理科室', mus: '音楽室', sta: '職員室', pri: '校長室' };

// ==== 状態 ====
let S = null, mode = 'load', modal = null, busy = null, touch = matchMedia('(pointer:coarse)').matches;
const fresh = diff => ({ diff, items: {}, f: {}, notes: [], seen: {}, t: 0, deaths: 0, r: [Math.random() * 3 | 0, Math.random() * 3 | 0] });
const KEY = 'yoru-gakkou-1', SET = 'yoru-gakkou-set';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const opt = { b: 1, s: 1, v: .8, ...(load(SET) || {}) };
const save = () => store(KEY, S);

// ==== 描画の準備 ====
let ren, scene, cam, spot, hemi, gl, sen, dust, frameT = 0, slow = 0;
const P = { x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.55, crouch: false, light: true, sta: 1, tired: false, hide: null, bob: 0, noise: 0 };
const en = { x: 0, z: 0, yaw: 0, st: 'off', path: [], detect: 0, wait: 0, lost: 0, t: 0, lx: 0, lz: 0, step: 0, stun: 0, calm: 0, re: 0, talk: 0 };

function init3d() {
  ren = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.25 : 1.5)); ren.outputEncoding = THREE.sRGBEncoding;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x020405); scene.fog = new THREE.Fog(0x020507, 4, 27);
  cam = new THREE.PerspectiveCamera(68, 1, .05, 60); cam.rotation.order = 'YXZ'; scene.add(cam);
  buildWorld(scene, ren.capabilities.getMaxAnisotropy());
  hemi = new THREE.HemisphereLight(0x6f9bb0, 0x1c2a26, .3); scene.add(hemi);
  spot = new THREE.SpotLight(0xfff0d2, 1.9, 20, .52, .65, 1.1); spot.position.set(.22, -.2, .05); spot.target.position.set(0, -.03, -4); cam.add(spot, spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = .3; spot.shadow.bias = -.002; spot.shadow.radius = 3;
  gl = new THREE.PointLight(0x35e08c, .75, 7, 1.6); scene.add(gl);
  sen = buildSensei(scene);
  const n = 140, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 6 - 3; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb9c4b8, size: .012, transparent: true, opacity: .5, depthWrite: false })); scene.add(dust);
  makeSpots(); buildNav(); size(); addEventListener('resize', size);
}
const size = () => { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); };

// ==== 当たり判定・見通し・道さがし ====
const doorShut = d => d.k < .6;
function collide(p, r) {
  for (let n = 0; n < 2; n++) { const go = b => { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1); let dx = p.x - cx, dz = p.z - cz; const q = dx * dx + dz * dz; if (q >= r * r) return; if (q > 1e-9) { const l = Math.sqrt(q); p.x = cx + dx / l * r; p.z = cz + dz / l * r; } else { const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...o), i = o.indexOf(m); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; } };
    for (const b of W.cols) if (p.x > b.x0 - r && p.x < b.x1 + r && p.z > b.z0 - r && p.z < b.z1 + r) go(b);
    for (const d of W.doors) if (doorShut(d)) go(d.box); }
}
const segHit = (ax, az, bx, bz, b) => { const dx = bx - ax, dz = bz - az; let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; } else { let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } } return true; };
const sees = (ax, az, bx, bz, low) => { for (const b of W.cols) if ((low || !b.low) && segHit(ax, az, bx, bz, b)) return false; for (const d of W.doors) if (doorShut(d) && segHit(ax, az, bx, bz, d.box)) return false; return true; };
const C = .5, NX = 90, NZ = 58, stat = new Uint8Array(NX * NZ), dcell = new Array(NX * NZ).fill(null);
function buildNav() { const r = .23; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = (i + .5) * C, z = (j + .5) * C; if (W.cols.some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)) stat[j * NX + i] = 1; const d = W.doors.find(d => x > d.box.x0 && x < d.box.x1 && Math.abs(z - d.z) < .6); if (d) dcell[j * NX + i] = d; } }
const locked = d => d.lock && !S?.f['u_' + d.lock], free = c => !stat[c] && !(dcell[c] && locked(dcell[c]));
const cellOf = (x, z) => { const i = clamp(x / C | 0, 0, NX - 1), j = clamp(z / C | 0, 0, NZ - 1); if (free(j * NX + i)) return j * NX + i; let best = -1, bd = 1e9; for (let b = Math.max(0, j - 4); b <= Math.min(NZ - 1, j + 4); b++) for (let a = Math.max(0, i - 4); a <= Math.min(NX - 1, i + 4); a++) { const c = b * NX + a; if (!free(c)) continue; const X = (a + .5) * C, Z = (b + .5) * C, d = hyp(X - x, Z - z) + (roomAt(X, Z) === roomAt(x, z) ? 0 : 4); if (d < bd) { bd = d; best = c; } } return best; };
const from = new Int32Array(NX * NZ);
function findPath(ax, az, bx, bz) {
  const s = cellOf(ax, az), t = cellOf(bx, bz); if (s < 0 || t < 0) return []; from.fill(-1); from[s] = s; const q = [s]; let h = 0;
  while (h < q.length && from[t] < 0) { const c = q[h++], i = c % NX, j = c / NX | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const n = J * NX + I; if (from[n] >= 0 || !free(n) || (a && b && (!free(j * NX + I) || !free(J * NX + i)))) continue; from[n] = c; q.push(n); } }
  if (from[t] < 0) return []; const out = []; for (let c = t; c !== s; c = from[c]) out.push({ x: (c % NX + .5) * C, z: ((c / NX | 0) + .5) * C }); return out.reverse();
}
const lineFree = (ax, az, bx, bz) => { const n = Math.ceil(hyp(bx - ax, bz - az) / .2); for (let k = 1; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (!free((z / C | 0) * NX + (x / C | 0))) return false; } return true; };

// ==== 音（すべて合成） ====
let AC, out, nb, chaseG, ambG, heartT = 0;
function audio() {
  if (AC) { AC.resume?.(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return; AC = new K(); out = AC.createGain(); out.gain.value = opt.v; const cp = AC.createDynamicsCompressor(); out.connect(cp); cp.connect(AC.destination);
  nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ambG = AC.createGain(); ambG.gain.value = .5; ambG.connect(out);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; const lg = AC.createGain(); lg.gain.value = .16; lp.connect(lg); lg.connect(ambG); for (const f of [41, 41.6, 61.9]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
  const w = AC.createBufferSource(); w.buffer = nb; w.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 1.6; const wg = AC.createGain(); wg.gain.value = .045; w.connect(bp); bp.connect(wg); wg.connect(ambG); w.start(); const lf = AC.createOscillator(); lf.frequency.value = .09; const la = AC.createGain(); la.gain.value = 170; lf.connect(la); la.connect(bp.frequency); lf.start();
  chaseG = AC.createGain(); chaseG.gain.value = 0; chaseG.connect(out); const cl = AC.createBiquadFilter(); cl.type = 'lowpass'; cl.frequency.value = 700; const pul = AC.createGain(); pul.gain.value = .5; cl.connect(pul); pul.connect(chaseG); for (const f of [55, 58.3, 77.8, 110.7, 233, 247]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = AC.createGain(); g.gain.value = f > 200 ? .05 : .16; o.connect(g); g.connect(cl); o.start(); } const pl = AC.createOscillator(); pl.type = 'square'; pl.frequency.value = 4.6; const pg = AC.createGain(); pg.gain.value = .35; pl.connect(pg); pg.connect(pul.gain); pl.start();
}
const dest = (v, pan = 0, cut = 0) => { let n = AC.createGain(); n.gain.value = v; const p = AC.createStereoPanner ? AC.createStereoPanner() : null; if (p) { p.pan.value = clamp(pan, -1, 1); n.connect(p); } let e = p || n; if (cut) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; e.connect(f); e = f; } e.connect(out); return n; };
const tone = (f, t, len, v, type = 'sine', to = dest(1)) => { const o = AC.createOscillator(), g = AC.createGain(), T = AC.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, T); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .008); g.gain.exponentialRampToValueAtTime(.0001, T + len); o.connect(g); g.connect(to); o.start(T); o.stop(T + len + .05); return o; };
const noise = (t, len, v, f, q, type = 'bandpass', to = dest(1), f2) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(), T = AC.currentTime + t; s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + len); b.Q.value = q; g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.0001, T + len); s.connect(b); b.connect(g); g.connect(to); s.start(T, Math.random()); s.stop(T + len + .05); };
const at3 = (x, z, far = 17) => { const dx = x - P.x, dz = z - P.z, d = hyp(dx, dz), v = clamp(1 - d / far, 0, 1) ** 2, pan = d < .1 ? 0 : (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d * .85; return dest(v, pan, sees(x, z, P.x, P.z) ? 0 : 750); };
const PF = { ド: 523.25, レ: 587.33, ミ: 659.25, ファ: 698.46, ソ: 783.99, ラ: 880, シ: 987.77, 'ド↑': 1046.5 };
const fx = {
  step: v => { noise(0, .09, v, 240, 1, 'lowpass'); noise(.01, .04, v * .35, 1500, 2); },
  estep: (x, z) => { const o = at3(x, z); noise(0, .16, 1.1, 170, 1, 'lowpass', o); tone(62, 0, .16, .5, 'sine', o); },
  keys: (x, z) => { const o = at3(x, z, 20); for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 3200, i * .035 + Math.random() * .03, .16, .07, 'triangle', o); },
  door: (x, z) => { const o = at3(x, z); noise(0, .4, .5, 500, 1.5, 'bandpass', o, 220); noise(.36, .08, .9, 160, 1, 'lowpass', o); },
  lock: () => { noise(0, .05, .5, 2200, 3); noise(.1, .07, .6, 900, 3); },
  unlock: () => { for (const t of [0, .12, .24]) noise(t, .05, .5, 2600, 4); noise(.36, .1, .8, 500, 2); },
  pick: () => { tone(1318, 0, .5, .13, 'triangle'); tone(1975, .09, .8, .11, 'triangle'); },
  paper: () => { noise(0, .18, .22, 4200, .8); noise(.12, .14, .16, 5200, .8); },
  search: () => { noise(0, .22, .3, 700, 1.2, 'bandpass', dest(1), 400); noise(.24, .05, .4, 260, 1, 'lowpass'); },
  heart: v => { tone(52, 0, .16, v, 'sine'); tone(46, .19, .18, v * .8, 'sine'); },
  note: (n, v = .3, to) => { const f = PF[n] * .5; to = to || dest(1); tone(f, 0, 1.7, v, 'triangle', to); tone(f * 2.004, 0, 1, v * .35, 'sine', to); tone(f * 3.01, 0, .4, v * .14, 'sine', to); },
  chime: () => { const o = dest(.5, 0, 1500); [[659, 0], [523, .8], [587, 1.6], [392, 2.4], [392, 4], [587, 4.8], [659, 5.6], [523, 6.4]].forEach(([f, t]) => { tone(f * .985, t, 2.4, .3, 'triangle', o); tone(f * 1.49, t, 1.2, .07, 'sine', o); tone(f * .955, t + .02, 2, .1, 'triangle', o); }); },
  sting: () => { for (const f of [311, 330, 466, 494]) { const o = tone(f, 0, 1.3, .1, 'sawtooth'); o.frequency.linearRampToValueAtTime(f * 1.12, AC.currentTime + 1.2); } noise(0, .5, .5, 160, 1, 'lowpass'); },
  scare: () => { for (const f of [180, 191, 277, 415, 622, 880, 933]) { const o = tone(f * 1.5, 0, 1.5, .22, 'sawtooth'); o.frequency.exponentialRampToValueAtTime(f * .6, AC.currentTime + 1.4); } noise(0, 1.1, 1.2, 1400, .5, 'bandpass', dest(1), 300); tone(38, 0, 1.2, .9); },
  warm: () => { [[392, 0], [494, .4], [587, .8], [784, 1.3], [740, 2.4], [587, 3], [659, 3.7], [494, 4.5]].forEach(([f, t]) => tone(f, t, 3, .13, 'triangle')); } };
const sfx = (n, ...a) => { if (AC && AC.state === 'running') try { fx[n](...a); } catch {} };

// ==== 画面の小物 ====
let sayT = 0; const sayQ = [];
const say = (t, who) => { if (sayQ.length < 3) sayQ.push([t, who]); }, sayNow = (t, who) => { sayQ.length = 0; sayT = 0; sayQ.push([t, who]); };
function open(id) { modal = id; $(id).hidden = false; $('act').hidden = true; keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); }
function close() { if (!modal || modal === 'mLetter') return; $(modal).hidden = true; modal = null; if (mode === 'play') lockPtr(); after?.(); after = null; }
let after = null;
function note(id, cb) { if (!S.notes.includes(id)) { S.notes.push(id); save(); } sfx('paper'); const [h, t] = NOTES[id]; $('paper').querySelector('h2').textContent = h; $('paper').querySelector('p').textContent = t; after = cb || null; open('mNote'); }
const need = () => { const f = S.f, i = S.items; if (i.exit) return i.letter ? ['昇降口から外に出る', '手紙を先生に渡すこともできるかもしれない'] : ['昇降口から外に出る', f.u_pri ? '' : i.pri ? '校長室の鍵も手に入れた' : '']; if (f.u_sta) return ['職員室の鍵箱を開ける', S.notes.includes('news') ? '「あの子がいなくなった日」の4けた' : '番号の手がかりは図書室にありそうだ']; if (i.sta) return ['職員室へ行く', '']; if (f.u_mus) return ['音楽室のピアノを調べる', S.notes.includes('log') ? '四つの音は日誌に書いてあった' : '放送室になにか残っていないだろうか']; if (i.mus) return ['音楽室へ行く', '']; if (f.u_sci) return i.heart ? ['人体模型に心臓をもどす', ''] : ['人体模型の心臓を探す', S.notes.includes('sketch') ? '美術室のどこかにある' : '「借りた」人がいるらしい。美術室？']; if (i.sci) return ['理科室へ行く', '']; if (f.exitSeen) return ['昇降口の鍵を手に入れる', S.notes.includes('diary') ? '保健室に理科室の鍵があるらしい' : '開いている教室を調べてみよう']; return ['昇降口へ行ってみる', '一階の右下。地図で確かめられる']; };
function hud() { const [a, b] = need(); $('goal').textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; $('goal').append(s); } $('items').replaceChildren(...Object.keys(S.items).filter(k => S.items[k]).map(k => { const s = document.createElement('span'); s.textContent = KEYN[k]; return s; })); W.vis.heart.visible = !!S.f.model; for (const s of marks) s.o.done = s.o.gone?.(); }
const gain = (k, t) => { S.items[k] = 1; sfx('pick'); say(t || `${KEYN[k]}を手に入れた。`); wake(); save(); hud(); };

// ==== 調べられる場所 ====
const marks = [];
function makeSpots() {
  const sp = (x, y, z, name, act, o = {}) => { const s = { kind: 'use', x, y, z, name, act, ...o }; W.spots.push(s); const g = W.glow(o.key ? 0xfff0b0 : 0xd8efe2, x, y, z, .28, 0); scene.add(g); marks.push({ o: s, g }); return s; };
  const hunt = (id, x, y, z, name, empty, hit) => sp(x, y, z, name, () => { S.seen[id] = 1; sfx('search'); const h = hit?.(); if (!h) say(empty); save(); hud(); }, { gone: () => S.seen[id] });
  const rd = (id, x, y, z, name, cb) => sp(x, y, z, name, () => note(id, () => { hud(); cb?.(); }), { gone: () => S.notes.includes(id), keep: 1 });
  rd('phone', W.seat.x - .45, .78, W.seat.z, 'スマホを見る');
  rd('diary', 11.4, 1.12, 3.6, '日直日誌を読む');
  hunt('a2a', 18.5, .6, 3, 'ロッカーの荷物を調べる', '体操服と、だれかの古い笛。鍵はない。');
  hunt('b2a', 20.4, 1.1, 3.6, '教卓を調べる', '出席簿だ。今日のページに「水無瀬」という名字がある。……もう、いないはずの子だ。');
  // 保健室：3か所のどこかに理科室の鍵
  const sci = n => () => S.r[0] === n && (gain('sci', '理科室の鍵を見つけた！'), true);
  hunt('n0', 10.8, .72, 17, '机の引き出しを調べる', '包帯と体温計。鍵はない。', sci(0)); hunt('n1', 10.75, 1.2, 13.4, '薬品棚を調べる', '茶色いびんが並んでいる。鍵はない。', sci(1)); hunt('n2', 20.3, .72, 14.3, 'まくらの下を調べる', 'まだ、あたたかい。……鍵はない。', sci(2));
  rd('nurse', 11, .76, 16.05, '来室記録を読む');
  // 美術室：心臓
  const ht = n => () => S.r[1] === n && (gain('heart', '心臓の模型だ。理科室の人体模型のものらしい。'), true);
  hunt('h0', 32.4, 1.35, 14, '石こう像のうしろを調べる', '像と目が合った。……うしろには、なにもない。', ht(0)); hunt('h1', 28.6, .76, 14.4, '作業机を調べる', '乾いた絵の具だけが残っている。', ht(1)); hunt('h2', 24.95, .9, 12.6, '画材の箱を調べる', '赤い絵の具だけが、新しい。', ht(2));
  rd('sketch', 25.05, 1, 15.6, 'スケッチを見る');
  // 理科室
  sp(1.1, 1.25, 6.9, '人体模型を調べる', () => { if (S.f.model) return say('心臓がもどって、すこし満足そうに見える。'); if (!S.items.heart) return say('胸に穴が空いている。右手は、なにかを固くにぎっている。'); S.items.heart = 0; S.f.model = 1; sfx('unlock'); say('心臓をはめると、にぎっていた手がゆっくり開いた。'); gain('mus', '音楽室の鍵を手に入れた！'); }, { key: 1, gone: () => S.f.model });
  // 放送室・図書室・倉庫
  rd('log', 3.75, .85, 15.7, '宿直日誌を読む'); hunt('br', 6.8, 1.2, 17.45, '棚を調べる', '下校放送のテープ。ラベルに「毎日かならず流すこと　黒田」とある。');
  rd('news', 33.4, .76, 6.2, '新聞の切り抜きを読む'); hunt('li', 28.7, 1.05, 5, 'カウンターを調べる', '貸出カード。最後の名前は「水無瀬 灯」。返却日は、空白。');
  sp(35.6, 1, 11.65, '古い棚を調べる', () => { S.seen.st = 1; sfx('search'); gain('omamori', '古いお守りを見つけた。一度だけ、守ってくれそうな気がする。'); }, { key: 1, gone: () => S.seen.st });
  // 音楽室・職員室・校長室
  sp(4.5, .8, 25.4, 'ピアノを弾く', () => { if (S.f.piano) return say('もう、ピアノは鳴らない。'); played.length = 0; $('played').textContent = '四つの音を弾く'; open('mPiano'); }, { key: 1, gone: () => S.f.piano });
  rd('memo', 23.1, .95, 25.1, '机のメモを読む');
  sp(30.75, 1.5, 25, '鍵箱を調べる', () => { if (S.f.box) return say('中はもう空っぽだ。'); $('boxmsg').textContent = '4けたの番号を合わせる'; open('mBox'); }, { key: 1, gone: () => S.f.box });
  sp(13.65, .8, 26.5, '机の上の手紙を調べる', () => { S.items.letter = 1; note('letter', () => { save(); hud(); say('先生は、これを読めないまま……。今も、探しているんだ。'); say('この手紙を持っていれば、つかまっても話を聞いてくれるかもしれない。'); }); }, { key: 1, gone: () => S.items.letter });
  // 出口
  sp(38, 1.1, 28.85, '出口を調べる', () => { if (S.items.exit) { busy = { t: 0, d: 3, x: P.x, z: P.z, done: () => ending('a') }; say('鍵を回している……はやく……！'); sfx('unlock'); return; } sfx('lock'); if (!S.f.exitSeen) { S.f.exitSeen = 1; say('鎖と南京錠。鍵がないと開かない。'); setTimeout(() => { if (mode !== 'play') return; sfx('chime'); say('「……下校時刻です。残っている生徒は……」', 1); say('だれもいないはずの放送室から、チャイムが流れた。'); wake(true); }, 1600); save(); hud(); } else say('やっぱり開かない。職員室の鍵箱に、昇降口の鍵があるはずだ。'); }, { key: 1, r: 2.1 });
}
function useDoor(d) {
  if (locked(d)) { if (S.items[d.lock]) { S.items[d.lock] = 0; S.f['u_' + d.lock] = 1; sfx('unlock'); say(`${KEYN[d.lock]}を使った。`); save(); hud(); toggle(d, true); } else { sfx('lock'); say(`鍵がかかっている。${LOCKN[d.lock]}の鍵が必要だ。`); if (d.lock === 'mus' && !S.f.pn) { S.f.pn = 1; setTimeout(() => { sfx('note', 'ラ', .16); say('……中で、ピアノがひとつ鳴った。'); }, 1300); } } return; }
  toggle(d, !d.open);
}
function toggle(d, v) { if (d.open === v) return; d.open = v; sfx('door', d.x, d.z); if (P.noise < 4) P.noise = 4; }
function hide(s) { if (P.hide) { const h = P.hide; P.hide = null; P.x = h.x + h.dx * .75; P.z = h.z + h.dz * .75; sfx('door', P.x, P.z); return; } const saw = en.st === 'chase' && en.lost < .6 && hyp(en.x - P.x, en.z - P.z) < 6; P.hide = s; P.x = s.x + s.dx * .1; P.z = s.z + s.dz * .1; P.yaw = Math.atan2(-s.dx, -s.dz); P.pitch = 0; P.crouch = false; sfx('door', P.x, P.z); if (saw) { en.found = true; say('……入るところを、見られた！'); } else if (en.st === 'chase') { en.st = 'search'; en.t = 6; goto(en, s.x + s.dx * 1.2, s.z + s.dz * 1.2); say('息をひそめる……。'); } }

// ==== 鍵箱とピアノ ====
const dial = [0, 0, 0, 0], played = [];
$('dials').innerHTML = dial.map((_, i) => `<div><button data-i="${i}" data-v="1" aria-label="${i + 1}けた目を増やす">▲</button><output>0</output><button data-i="${i}" data-v="9" aria-label="${i + 1}けた目を減らす">▼</button></div>`).join('');
$('dials').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; dial[i] = (dial[i] + +b.dataset.v) % 10; $('dials').querySelectorAll('output')[i].textContent = dial[i]; sfx('lock'); };
$('bBoxOk').onclick = () => { if (dial.join('') !== '1124') { sfx('lock'); $('boxmsg').textContent = S.notes.includes('news') ? 'ちがうようだ。新聞の「いなくなった夜」の日付は？' : 'ちがうようだ。いつの日付だろう？'; return; } S.f.box = 1; close(); sfx('unlock'); S.items.pri = 1; gain('exit', '昇降口の鍵と、校長室の鍵を手に入れた！'); say('……じゃらり、と廊下で鍵束の音がした。'); };
$('keys').innerHTML = Object.keys(PF).map(k => `<button data-n="${k}">${k.replace('↑', '')}</button>`).join('');
const press = n => { sfx('note', n); played.push(n); if (played.length > 4) played.shift(); $('played').textContent = played.map(x => x.replace('↑', '')).join('　'); if (played.map(x => x[0]).join('') === 'ラドシミ') { S.f.piano = 1; setTimeout(() => { close(); sfx('unlock'); say('最後の音が消えると、ピアノのふたの裏からなにかが落ちた。'); gain('sta', '職員室の鍵を手に入れた！'); }, 900); } else if (played.length === 4) setTimeout(() => { if (modal === 'mPiano' && played.length === 4 && !S.f.piano) { played.length = 0; $('played').textContent = S.notes.includes('log') ? 'ちがうようだ。日誌にあった四つの音は……' : 'ちがうようだ。どこかに手がかりがあるはず'; } }, 700); };
$('keys').onclick = e => { const b = e.target.closest('button'); if (b && !S.f.piano) press(b.dataset.n); };

// ==== 見回りの先生 ====
const WAY = [[1.5, 9.5], [10, 9.5], [16, 9.5], [22.5, 9.5], [30, 9.5], [37, 9.5], [43.5, 9.5], [1.5, 19.5], [8, 19.5], [15, 19.5], [22.5, 19.5], [30, 19.5], [38, 19.5], [43.5, 19.5], [1.5, 15], [22.8, 15], [43.3, 15], [14, 6.8], [23, 6.8], [33, 7.2], [42, 5], [15, 15.4], [28, 16.6], [39, 15], [6, 13], [38, 23], [38, 27], [7, 7], [6, 23], [16, 23.2], [25, 22.3]];
const goto = (e, x, z) => { e.path = findPath(e.x, e.z, x, z); return e.path.length > 0; };
function wake(now) { if (S.f.awake || (!now && !S.f.exitSeen && !S.items.sci)) return; S.f.awake = 1; spawn(); if (!now) say('……どこかで、鍵束の鳴る音がする。'); hud(); save(); }
function spawn() { let b = null, bd = -1; for (const [x, z] of WAY.slice(0, 14)) { const d = hyp(x - P.x, z - P.z); if (d > bd) { bd = d; b = [x, z]; } } Object.assign(en, { x: b[0], z: b[1], st: 'patrol', path: [], detect: 0, wait: 1, stun: 0, calm: 10, found: false, lost: 0 }); }
function nextWay() { const far = en.calm > 0, near = !far && Math.random() < .45; let c = WAY.filter(([x, z]) => { const r = W.rooms[roomAt(x, z)]; if (r?.lock && !S.f['u_' + r.lock]) return false; const d = hyp(x - P.x, z - P.z); return hyp(x - en.x, z - en.z) > 4 && (far ? d > 14 : near ? d < 13 : true); }); if (!c.length) c = WAY.slice(0, 14); const w = c[Math.random() * c.length | 0]; goto(en, ...w); }
function enemy(dt) {
  const D = DIFF[S.diff], dx = P.x - en.x, dz = P.z - en.z, dist = hyp(dx, dz); if (en.st === 'off') return;
  en.t -= dt; en.calm -= dt; en.talk -= dt; if (en.stun > 0) { en.stun -= dt; if (en.stun <= 0) { en.st = 'patrol'; en.calm = 12; en.path = []; } return; }
  const los = !P.hide && sees(en.x, en.z, P.x, P.z, P.crouch), fc = Math.cos(angd(en.yaw, Math.atan2(dx, dz)));
  const rng = (P.light ? 11 : 7.5) * (P.crouch ? .62 : 1) * D.range * (en.st === 'chase' ? 1.6 : 1), vis = los && (dist < rng && fc > .3 || dist < 1.6);
  if (en.st !== 'chase') { en.detect = clamp(en.detect + (vis ? dt * D.det * (dist < 4 ? 2 : 1) * (en.calm > 0 ? .5 : 1) : -dt * .45), 0, 1); if (en.detect >= 1) { en.st = 'chase'; en.lost = 0; en.re = 0; sfx('sting'); sayNow('「……まだ、残っているのか」', 1); } }
  if (P.noise > 0 && en.st !== 'chase' && dist < P.noise && en.calm <= 0) { if (en.st !== 'hear') { say('……足音が、こっちに向いた。'); } en.st = 'hear'; goto(en, P.x, P.z); en.t = 9; }
  P.noise = Math.max(0, P.noise - dt * 12);
  let sp = D.patrol * (S.items.exit ? 1.12 : 1);
  if (en.st === 'chase') { sp = D.chase; if (vis) { en.lost = 0; en.lx = P.x; en.lz = P.z; } else en.lost += dt; if (en.found) { en.lx = P.hide ? P.hide.x + P.hide.dx * .8 : P.x; en.lz = P.hide ? P.hide.z + P.hide.dz * .8 : P.z; en.lost = 0; } else if (en.lost < 1.2 && !P.hide) { en.lx = P.x; en.lz = P.z; } en.re -= dt; if (en.re <= 0) { en.re = .3; goto(en, en.lx, en.lz); } if (en.lost > 3.2 || (en.lost > .8 && hyp(en.x - en.lx, en.z - en.lz) < .8)) { en.st = 'search'; en.t = 7; en.path = []; } }
  else if (en.st === 'search' || en.st === 'hear') { sp *= 1.35; if (!en.path.length && en.wait <= 0) { if (en.st === 'hear') { en.st = 'search'; en.t = 5; } en.wait = .9; const a = Math.random() * 6.3; goto(en, en.x + Math.cos(a) * 2.6, en.z + Math.sin(a) * 2.6); } if (en.t <= 0) { en.st = 'patrol'; en.calm = 9; en.path = []; en.detect = 0; if (dist < 14) say('「……気のせいか」', 1); } }
  else if (!en.path.length && en.wait <= 0) { nextWay(); en.wait = Math.random() < .4 ? 1.4 : 0; if (en.talk <= 0 && dist < 13) { en.talk = 22; say(['「……戸締まりを、しなければ」', '「どこにいる……家に、帰りなさい」', '「もう、おそい時間だ……」'][Math.random() * 3 | 0], 1); } }
  en.mv = 0;
  if (en.wait > 0) { en.wait -= dt; if (en.st !== 'chase') en.yaw += Math.sin(en.t * 1.7) * dt * .8; }
  if ((en.wait <= 0 || en.st === 'chase' && !en.opening) && en.path.length) {
    while (en.path.length > 1 && lineFree(en.x, en.z, en.path[1].x, en.path[1].z)) en.path.shift();
    const q = en.path[0], ex = q.x - en.x, ez = q.z - en.z, l = hyp(ex, ez), ux = ex / (l || 1), uz = ez / (l || 1);
    const d = W.doors.find(d => !d.open && segHit(en.x, en.z, en.x + ux * .8, en.z + uz * .8, d.box));
    if (d) { en.wait = en.st === 'chase' ? .55 : .8; en.opening = d; }
    else { const m = Math.min(l, sp * dt); en.x += ux * m; en.z += uz * m; en.mv = 1; en.yaw += angd(en.yaw, Math.atan2(ex, ez)) * Math.min(1, dt * 7); if (l < .12 || m >= l) en.path.shift(); en.step -= m; if (en.step <= 0) { en.step = en.st === 'chase' ? 1.1 : .75; sfx('estep', en.x, en.z); if ((en.k = !en.k)) sfx('keys', en.x, en.z); } }
  }
  if (en.opening && en.wait <= 0) { toggle(en.opening, true); P.noise = 0; en.opening = null; }
  if ((en.st === 'chase' || dist < .6 && !P.hide) && dist < (en.found ? 1.45 : .95) && (en.found || sees(en.x, en.z, P.x, P.z))) caught();
}
function caught() {
  en.found = false; if (P.hide) hide();
  if (S.items.letter) { mode = 'letter'; en.yaw = Math.atan2(P.x - en.x, P.z - en.z); keys.clear(); open('mLetter'); return; }
  if (S.items.omamori) { S.items.omamori = 0; stun(); sayNow('お守りが燃えるように光った！　……今のうちに逃げろ！'); $('fade').style.cssText = 'background:#fff;transition:none;opacity:.9'; setTimeout(() => $('fade').style.cssText = '', 90); save(); hud(); sfx('sting'); return; }
  mode = 'caught'; S.deaths++; save(); en.ct = 0; sfx('scare'); if (document.pointerLockElement) document.exitPointerLock();
}
const stun = () => { en.st = 'search'; en.stun = 5; en.detect = 0; en.path = []; };
$('bGive').onclick = () => { $('mLetter').hidden = true; modal = null; mode = 'cut'; en.cut = 0; $('hud').hidden = true; if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .4); story(['先生は、ふるえる指で封を切った。', '長い、長い沈黙。', '「……そうか。\n　帰れたのか。あの子は」', '先生は、こちらの顔をじっと見た。\n「……よく似ている」', '「もうおそい。\n　気をつけて、帰りなさい」', 'ランタンの火が、ふっと消えた。\n昇降口の鍵が、ひとりでに外れる音がした。'], () => ending('b'), true); };
$('bFlee').onclick = () => { $('mLetter').hidden = true; modal = null; mode = 'play'; stun(); say('ふりほどいた！　今のうちに……！'); lockPtr(); };

// ==== 進行 ====
const show = id => { for (const s of ['title', 'story', 'over', 'end', 'load']) $(s).hidden = s !== id; };
let stI = 0, stL = null, stCb = null, stT = 0;
function story(lines, cb, clear) { stL = lines; stI = -1; stCb = cb; show('story'); $('story').style.background = clear ? 'rgba(0,0,0,.45)' : '#000'; stNext(); }
function stNext() { if (!stL) return; const p = $('story').querySelector('p'); if (++stI >= stL.length) { stL = null; show(null); const c = stCb; stCb = null; c(); return; } p.style.opacity = 0; const t = stL[stI]; setTimeout(() => { p.textContent = t; p.style.opacity = 1; }, stI ? 260 : 0); stT = performance.now(); }
$('story').onclick = () => { if (performance.now() - stT > 350) stNext(); };
function place() { P.x = W.seat.x + .1; P.z = W.seat.z + .75; P.yaw = Math.PI / 2; P.pitch = -.1; P.hide = null; P.crouch = false; P.sta = 1; P.light = true; P.noise = 0; for (const d of W.doors) { d.open = false; d.k = 0; } en.st = 'off'; en.stun = 0; en.detect = 0; busy = null; sayQ.length = 0; sayT = 0; sen.g.visible = false; if (S.f.awake) { spawn(); en.calm = 14; } }
function start(cont) {
  audio(); if (!cont) { S = fresh(+document.querySelector('[name=d]:checked').value); save(); } document.body.classList.add('shut'); $('fade').style.cssText = '';
  const go = () => { place(); show(null); hud(); $('hud').hidden = false; mode = 'play'; document.body.classList.remove('shut'); lockPtr(); if (!cont) { P.pitch = -.55; en.intro = 2.6; say('……あれ？'); say('みんな、いない。外が、もう真っ暗だ。'); say(touch ? '左の丸で移動、右側をなぞって見まわす。' : 'WASDで移動、マウスで見まわす、Eで調べる。'); } else say('……また、この席で目が覚めた。'); };
  cont ? go() : story(['5時間目、古典。', '先生の声が、だんだん遠くなって——', '…………'], go);
}
function title() { mode = 'title'; S = S || fresh(1); modal && ($(modal).hidden = true); modal = null; $('hud').hidden = true; show('title'); $('red').style.opacity = 0; $('slit').style.opacity = 0; $('fade').style.cssText = ''; document.body.classList.remove('shut'); const s = load(KEY); $('bCont').hidden = !(s && s.f && (s.notes.length || Object.keys(s.f).length) && !s.done); for (const d of W.doors) { d.open = ['d11', 'd7'].includes(d.id); d.k = d.open ? 1 : 0; } if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .2); if (document.pointerLockElement) document.exitPointerLock(); }
function ending(k) {
  mode = 'end'; $('hud').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .2); S.done = k; save(); sfx('warm'); const m = S.t / 60 | 0, s = String(S.t % 60 | 0).padStart(2, '0');
  $('end').className = 'scr ' + k; $('end').querySelector('h2').textContent = k === 'b' ? 'さようなら、先生' : '脱出成功';
  $('endt').textContent = k === 'b' ? '夜が明けていた。校門の前に、母が立っている。「おそかったね」。母は校舎を見上げて、小さく頭を下げた。母の旧姓は、水無瀬という。' : '冷たい夜の空気を、思いきり吸いこむ。ふり返ると、窓の奥でランタンの明かりがまだ動いていた。先生は今夜も、だれかを探している。';
  const n = Object.keys(NOTES).length, rows = [['結末', k === 'b' ? '真の結末（2/2）' : 'もうひとつの結末がある（1/2）'], ['時間', `${m}分${s}秒`], ['見つけた記録', `${S.notes.length} / ${n}`], ['つかまった回数', `${S.deaths}回`]]; $('end').querySelector('dl').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); show('end');
}
$('bNew').onclick = () => start(false); $('bCont').onclick = () => { const s = load(KEY); if (!s) return; S = s; start(true); };
$('bRetry').onclick = () => start(true); $('bOverQ').onclick = $('bEnd').onclick = title; $('bQuit').onclick = () => { save(); title(); };
$('bNoteX').onclick = close; document.querySelectorAll('[data-x]').forEach(b => b.onclick = close);
$('bPause').onclick = () => mode === 'play' && !modal && open('mPause'); $('bMap').onclick = () => mode === 'play' && !modal && map(); $('bNotes').onclick = () => mode === 'play' && !modal && list();
$('ctl').textContent = touch ? '左の丸：移動／右側をなぞる：見まわす／緑のボタン：調べる。走ると足音でばれます。しゃがむと見つかりにくくなります。' : 'WASD：移動／マウス・左右キー：見まわす／E・クリック：調べる／Shift：走る／C：しゃがむ／F：ライト／M：地図／N：記録。走ると足音でばれます。しゃがむと窓の下に隠れられます。';
for (const [id, k] of [['rB', 'b'], ['rS', 's'], ['rV', 'v']]) { $(id).value = opt[k]; $(id).oninput = e => { opt[k] = +e.target.value; store(SET, opt); if (out) out.gain.value = opt.v; }; }
function list() { $('list').innerHTML = Object.keys(NOTES).map(k => S.notes.includes(k) ? `<button class="go sub" style="margin:0 0 6px" data-k="${k}">${NOTES[k][0]}</button>` : `<p style="margin:0 0 6px;color:var(--dim);padding:6px 20px">？？？</p>`).join(''); $('list').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { close(); note(b.dataset.k); } }; open('mList'); }
function map() {
  open('mMap'); const c = $('mapc'), g = c.getContext('2d'), k = 30, ox = 25, oz = 45; g.fillStyle = '#0c241d'; g.fillRect(0, 0, c.width, c.height); g.save(); g.translate(ox, oz); g.fillStyle = '#1d4a3c'; g.fillRect(0, 0, 45 * k, 29 * k); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const r of Object.values(W.rooms)) { const lk = r.lock && !S.f['u_' + r.lock]; g.fillStyle = r.id === 'hall' ? '#2f7a5c' : lk ? '#4a2f2a' : '#12352b'; g.fillRect(r.x0 * k, r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.strokeStyle = '#eef2e6'; g.lineWidth = 4; g.strokeRect(r.x0 * k, r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.fillStyle = '#eef2e6'; g.font = '700 42px "Zen Kaku Gothic New",sans-serif'; const cx = (r.x0 + r.x1) / 2 * k, cz = (r.z0 + r.z1) / 2 * k; g.fillText(r.name, cx, cz, (r.x1 - r.x0) * k - 14); if (lk) { g.font = '30px "Zen Kaku Gothic New",sans-serif'; g.fillStyle = '#ffb3a3'; g.fillText('鍵', cx, cz + 48); } }
  for (const d of W.doors) { g.fillStyle = locked(d) ? '#ff8a75' : '#49d18d'; g.fillRect((d.x - .6) * k, d.z * k - 6, 1.2 * k, 12); } g.fillStyle = '#49d18d'; g.fillRect(36.4 * k, 29 * k - 8, 3.2 * k, 16);
  g.translate(P.x * k, P.z * k); g.rotate(-P.yaw); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -26); g.lineTo(17, 18); g.lineTo(0, 8); g.lineTo(-17, 18); g.fill(); g.restore();
}

// ==== 操作 ====
const keys = new Set(), stick = { x: 0, y: 0, id: null }, look = { id: null, x: 0, y: 0 }; let run = false, lastUnlock = 0, focus = null;
const lockPtr = () => { if (touch) return; try { $('c').requestPointerLock?.()?.catch?.(() => {}); } catch {} };
const turn = (dx, dy, k) => { if (mode !== 'play' || modal) return; P.yaw -= dx * k * opt.s; P.pitch = clamp(P.pitch - dy * k * opt.s, -1.3, 1.3); };
const interact = () => { if (mode !== 'play' || modal || busy) return; if (P.hide) return hide(); if (!focus) return; if (focus.kind === 'hide') hide(focus); else if (focus.kind === 'door') useDoor(focus.d); else focus.act(); };
addEventListener('keydown', e => { if (e.target.type === 'range') return; const k = e.code; if (/Arrow|Space/.test(k)) e.preventDefault();
  if (stL && (k === 'Enter' || k === 'Space' || k === 'KeyE')) { if (!e.repeat) $('story').onclick(); return; }
  if (modal) { if (!e.repeat && (k === 'Escape' || (modal === 'mNote' && (k === 'KeyE' || k === 'Space')) || (modal === 'mMap' && k === 'KeyM') || (modal === 'mList' && k === 'KeyN'))) close(); return; }
  if (mode !== 'play' || e.repeat) return; keys.add(k);
  if (k === 'KeyE' || k === 'Space' || k === 'Enter' && e.target === document.body) interact(); else if (k === 'KeyC' || k === 'ControlLeft') P.crouch = !P.crouch && !P.hide; else if (k === 'KeyF') { P.light = !P.light; sfx('lock'); } else if (k === 'KeyM') map(); else if (k === 'KeyN') list(); else if (k === 'Escape' || k === 'KeyP') open('mPause'); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !modal && document.hasFocus()) open('mPause'); });
document.addEventListener('mousemove', e => { if (document.pointerLockElement) turn(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200), .0022); });
const setTouch = v => { touch = v; document.body.classList.toggle('touch', v); };
$('c').addEventListener('pointerdown', e => { if (mode !== 'play' || modal) return; if (e.pointerType !== 'mouse') { setTouch(true); if (e.clientX < innerWidth * .42 && e.clientY > innerHeight * .35 && stick.id === null) { stick.id = e.pointerId; mvStick(e); } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); $('c').setPointerCapture(e.pointerId); } else { if (document.pointerLockElement) interact(); else { Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); $('c').setPointerCapture(e.pointerId); if (touch) setTouch(false); lockPtr(); } } });
const mvStick = e => { const b = $('stick').getBoundingClientRect(); let x = (e.clientX - b.left - 60) / 50, y = (e.clientY - b.top - 60) / 50; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('stick').firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
$('c').addEventListener('pointermove', e => { if (e.pointerId === stick.id) mvStick(e); else if (e.pointerId === look.id && !document.pointerLockElement) { turn(e.clientX - look.x, e.clientY - look.y, .0052); look.x = e.clientX; look.y = e.clientY; } });
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === look.id) look.id = null; }; $('c').addEventListener('pointerup', up); $('c').addEventListener('pointercancel', up);
$('act').onclick = interact; $('bLight').onclick = () => { P.light = !P.light; sfx('lock'); }; $('bCrouch').onclick = () => { P.crouch = !P.crouch && !P.hide; }; $('bRun').onclick = () => { run = !run; };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !modal) open('mPause'); AC?.suspend(); } else AC?.resume(); });

// ==== 1コマ ====
function findFocus() {
  if (P.hide) return { name: '外に出る' }; let best = null, bs = touch ? .5 : .62; const here = roomAt(P.x, P.z), cy = Math.cos(P.pitch), fx0 = -Math.sin(P.yaw) * cy, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cy;
  const tryIt = (o, x, y, z, r, loose) => { const dx = x - P.x, dy = y - P.eye, dz = z - P.z, h = hyp(dx, dz); if (h > r) return; const l = hyp(h, dy) || 1, dot = (dx * fx0 + dy * fy + dz * fz) / l - h * .06 - (loose || 0); if (dot > bs) { bs = dot; best = o; } };
  for (const s of W.spots) if ((s.kind === 'hide' || !s.gone?.() || s.keep || s.key) && (roomAt(s.x, s.z) === here || s.r)) tryIt(s, s.x, s.y, s.z, s.r || 1.75, s.gone?.() ? .2 : 0);
  for (const d of W.doors) tryIt(d.o || (d.o = { kind: 'door', d }), d.x, clamp(P.eye + P.pitch * .6, .6, 1.6), d.z, 1.7, .05); return best;
}
const nameOf = f => f.kind !== 'door' ? f.name : locked(f.d) ? (S.items[f.d.lock] ? `${KEYN[f.d.lock]}で開ける` : `鍵のかかったドア（${W.rooms[f.d.room].name}）`) : f.d.open ? 'ドアを閉める' : `ドアを開ける（${roomAt(P.x, P.z) === 'cor' ? W.rooms[f.d.room].name : '廊下'}）`;
let tm = 0, manYaw = .8;
function update(dt) {
  tm += dt; const D = DIFF[S.diff]; for (const d of W.doors) { d.k = clamp(d.k + (d.open ? 1 : -1) * dt * 2.8, 0, 1); }
  // せりふ
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').style.opacity = 0; } else if (sayQ.length && !modal) { const [t, w] = sayQ.shift(); $('say').textContent = t; $('say').className = w ? 'sensei' : ''; $('say').style.opacity = 1; sayT = 1.7 + t.length * .085; }
  if (mode === 'play' && !modal) {
    S.t += dt; if (en.intro > 0) { en.intro -= dt; P.pitch += (-.02 - P.pitch) * dt * 1.2; }
    let mx = stick.x, mz = stick.y; const K = (...a) => a.some(k => keys.has(k)); if (K('KeyW', 'ArrowUp')) mz--; if (K('KeyS', 'ArrowDown')) mz++; if (K('KeyA')) mx--; if (K('KeyD')) mx++; if (K('ArrowLeft')) P.yaw += dt * 2.1 * opt.s; if (K('ArrowRight')) P.yaw -= dt * 2.1 * opt.s;
    const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; } const mv = Math.min(1, l); let rn = (K('ShiftLeft', 'ShiftRight') || run) && mv > .3 && !P.tired && !P.hide; if (rn) P.crouch = false;
    P.sta = clamp(P.sta + (rn ? -dt / D.sta : dt / (mv ? 7 : 4)), 0, 1); if (P.sta <= 0) { P.tired = true; run = false; } if (P.sta > .35) P.tired = false;
    if (!P.hide && mv > .02) { const sp = P.crouch ? 1.35 : rn ? 4.3 : 2.45, s = Math.sin(P.yaw), c = Math.cos(P.yaw); P.x += (mx * c + mz * s) * sp * dt; P.z += (-mx * s + mz * c) * sp * dt; collide(P, .26); const o = P.bob; P.bob += dt * mv * (rn ? 11.5 : P.crouch ? 5 : 7.6); if (Math.floor(o / Math.PI) !== Math.floor(P.bob / Math.PI)) { sfx('step', P.crouch ? .05 : rn ? .55 : .2); if (rn) P.noise = Math.max(P.noise, 9); } }
    P.eye += ((P.hide ? 1.5 : P.crouch ? .92 : 1.55) - P.eye) * Math.min(1, dt * 9);
    if (busy) { busy.t += dt; $('hold').hidden = false; $('hold').firstElementChild.style.width = busy.t / busy.d * 100 + '%'; if (hyp(P.x - busy.x, P.z - busy.z) > .5) { busy = null; say('手をはなしてしまった。'); } else if (busy.t >= busy.d) { const b = busy; busy = null; b.done(); } } else $('hold').hidden = true;
    if (mode === 'play') { enemy(dt); }
    if (mode === 'play' && !modal) { focus = busy ? null : findFocus(); $('act').hidden = !focus; if (focus) { const n = nameOf(focus); if ($('act').dataset.n !== n) { $('act').dataset.n = n; $('act').innerHTML = '<b>E</b>'; $('act').append(n); } } }
    // こわさの表示
    const dist = en.st === 'off' ? 99 : hyp(en.x - P.x, en.z - P.z), ch = en.st === 'chase', fear = ch ? 1 : clamp(1 - dist / 11, 0, 1);
    heartT -= dt; if (fear > .12 && heartT <= 0) { heartT = 1.15 - fear * .65; sfx('heart', .12 + fear * .5); }
    if (chaseG) { chaseG.gain.setTargetAtTime(ch ? .34 : 0, AC.currentTime, .35); }
    $('red').style.opacity = ch ? .55 + Math.sin(tm * 7) * .12 : en.detect * .4; const ey = ch ? 1 : en.detect; $('eye').style.opacity = ey > .03 ? 1 : 0; $('pupil').setAttribute('r', 2 + ey * 9); $('eyet').textContent = ch ? '逃げろ！' : 'みられている';
    $('slit').style.opacity = P.hide ? 1 : 0; $('sta').style.opacity = P.sta < .99 ? 1 : 0; $('sta').firstElementChild.style.cssText = `width:${P.sta * 100}%;${P.tired ? 'background:#ff8a75' : ''}`; $('bRun').className = run ? 'on' : ''; $('bCrouch').className = P.crouch ? 'on' : ''; $('bLight').className = P.light ? 'on' : '';
    // しかけ
    const here = roomAt(P.x, P.z); if (here !== 'b2') S.f.left = S.f.left || (S.f.awake ? 1 : 0); if (S.f.left && !S.f.behind && here === 'b2' && S.items.sci !== undefined) { W.board.visible = false; W.boardAlt.visible = true; if (Math.cos(angd(P.yaw, Math.PI / 2)) > .8 && P.x > 21) { S.f.behind = 1; sfx('sting'); say('黒板の字が、変わっている。'); } }
    const ma = Math.atan2(W.man.position.x - P.x, W.man.position.z - P.z), looking = here === 'sci' && Math.cos(angd(P.yaw + Math.PI, ma)) > .45; if (!looking) manYaw = Math.atan2(P.x - W.man.position.x, P.z - W.man.position.z); W.man.rotation.y = manYaw;
  }
  if (mode === 'caught') { en.ct += dt; const f = Math.min(1, en.ct / .16); $('red').style.opacity = f * .6; if (en.ct > 1.15) $('fade').style.cssText = 'transition:opacity .25s;opacity:1'; if (en.ct > 1.6) { mode = 'over'; $('hud').hidden = true; $('fade').style.cssText = ''; $('red').style.opacity = 0; $('slit').style.opacity = 0; if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .1); $('overt').textContent = ['見つかったら、ドアを閉めて時間をかせごう。', '見られていないときにロッカーへ。中なら見つからない。', '走る音は遠くまでひびく。近くにいるときは歩こう。', 'しゃがめば、廊下の窓の下をこっそり通れる。'][S.deaths % 4] + '　持ち物はそのまま残っています。'; show('over'); } }
}
function draw() {
  for (const d of W.doors) d.mesh.position.x = d.x - 1.14 * d.k * (d.x % 1 ? 1 : 1), d.mesh.position.z = d.z + d.side * (.02 + .13 * Math.min(1, d.k * 3));
  const b = Math.sin(P.bob * 1) * .028; let glx = P.x, glz = P.z;
  if (mode === 'title' || mode === 'load') { glx = 30; glz = 9.5; cam.position.set(33.4 + Math.sin(tm * .2) * .15, 1.45, 9.75); cam.rotation.set(.02, Math.PI / 2 + .1 + Math.sin(tm * .16) * .035, 0); sen.g.visible = true; sen.g.position.set(27.6, 0, 9.25); sen.g.rotation.y = Math.PI / 2; sen.pose(tm, 0, false); spot.intensity = 1.1; }
  else {
    cam.position.set(P.x + Math.cos(P.yaw) * b * .5, P.eye + Math.abs(b), P.z - Math.sin(P.yaw) * b * .5); cam.rotation.set(P.pitch, P.yaw, 0); spot.intensity = P.light && !P.hide ? 1.9 * (en.st === 'chase' && Math.random() < .08 ? .35 : 1) : 0;
    const on = en.st !== 'off'; sen.g.visible = on; if (on) { sen.g.position.set(en.x, 0, en.z); sen.g.rotation.y = en.yaw; sen.pose(tm, en.mv || 0, en.st === 'chase' && !en.stun && mode !== 'cut' && mode !== 'letter'); }
    if (mode === 'caught' || mode === 'over') { const fxx = -Math.sin(P.yaw), fzz = -Math.cos(P.yaw), k = Math.min(1, en.ct / .13), r = 1.25 - .72 * k, sh = .018 * (en.ct < 1.2 ? 1 : 0); sen.pose(tm, 0, true); sen.body.rotation.x = 0; sen.head.rotation.x = 0; sen.mouth.scale.set(.036, .012 + .062 * k, .034); sen.mouth.position.y = -.088 - sen.mouth.scale.y * .55; sen.head.rotation.z = .12 + (Math.random() - .5) * .1; $('hud').hidden = true; sen.g.position.set(P.x + fxx * r, P.eye - 2.17, P.z + fzz * r); sen.g.rotation.y = P.yaw; cam.rotation.set((Math.random() - .5) * sh * 3, P.yaw + (Math.random() - .5) * sh * 3, (Math.random() - .5) * sh * 6); spot.intensity = .3; }
    if (mode === 'letter' || mode === 'cut') { const a = Math.atan2(en.x - P.x, en.z - P.z) + Math.PI; P.yaw += angd(P.yaw, a) * .1; P.pitch += (.16 - P.pitch) * .1; }
  }
  sen.light.intensity = (1.35 + Math.sin(tm * 11) * .12 + Math.sin(tm * 17.3) * .1); sen.light.visible = true; if (!sen.g.visible) sen.light.intensity = 0;
  let g = W.greens[0], gd = 1e9; for (const q of W.greens) { const d = hyp(q[0] - glx, q[2] - glz); if (d < gd) { gd = d; g = q; } } gl.position.set(...g);
  hemi.intensity = (mode === 'caught' ? .07 : .23) * opt.b; ren.toneMappingExposure = 1; dust.position.set(cam.position.x + Math.sin(tm * .1) * .4, cam.position.y + Math.sin(tm * .13) * .3, cam.position.z); dust.visible = P.light && mode === 'play';
  for (const m of marks) { const d = hyp(m.o.x - P.x, m.o.z - P.z); m.g.material.opacity = m.o.done || mode !== 'play' ? 0 : clamp(1 - d / (m.o.key ? 6 : 4), 0, .75) * (.65 + Math.sin(tm * 3 + m.o.x) * .35); m.g.visible = m.g.material.opacity > .01; }
  ren.render(scene, cam);
}
function loop(t) { requestAnimationFrame(loop); const raw = (t - frameT) / 1000; frameT = t; const dt = Math.min(.05, raw || .016); if (raw < .5) { slow = slow * .97 + (raw > .034 ? .03 : 0); if (slow > .75 && ren.shadowMap.enabled && tm > 4) { slow = 0; if (spot.castShadow) spot.castShadow = false; else ren.setPixelRatio(.8); size(); } } update(dt); draw(); }

// ==== はじまり ====
(async () => {
  setTouch(touch); const L = $('load');
  if (!window.THREE) { L.textContent = 'ゲームの読みこみに失敗しました。通信を確かめて、もう一度開いてください。'; return; }
  try { await Promise.race([Promise.all(['700 40px "Zen Kaku Gothic New"', '600 40px "Klee One"', '400 40px "Zen Antique"'].map(f => document.fonts.load(f, '夜の学校年月日理科室音楽保健美術図書放送倉庫校長職員昇降口非常口黒板下時刻'))), new Promise(r => setTimeout(r, 3500))]); } catch {}
  try { S = fresh(1); init3d(); } catch (e) { console.error(e); L.textContent = 'この端末では3D表示（WebGL）が使えないため、遊べません。別のブラウザで開いてみてください。'; return; }
  title();
  if (window.__TEST) window.__TEST = { S: () => S, P, en, W, update, draw, start, interact, findPath, stNext, press, dial, close, caught, ending, note, map, list, keys, sees, mode: () => mode, modal: () => modal, focus: () => focus, cellOf, free, setS: s => (S = s, hud()) }; else requestAnimationFrame(loop);
})();
}
