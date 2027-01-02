// ゲーム本体：進行・操作・見回りの先生・音・画面。
{
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
const angd = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const DIFF = [{ patrol: 1.15, chase: 2.9, det: .55, range: .8, sta: 8, scr: 1.3 }, { patrol: 1.4, chase: 3.45, det: .9, range: 1, sta: 6, scr: .95 }, { patrol: 1.7, chase: 3.95, det: 1.4, range: 1.2, sta: 5, scr: .7, sharp: 1 }, { patrol: 1.85, chase: 4.05, det: 1.6, range: 1.3, sta: 4.6, scr: .65, sharp: 1 }];
// レベルごとの「出やすさ」。上のレベルほど早く、よく出る。出たあとは必ず間をあける
// wake=先生が動きだす秒数（0は昇降口を調べてから） ev=物音の間かく same/near=先生が同じ階・近くへ来る割合 ph=まぼろしの間かく[最短,ゆらぎ] bed=ベッドの下にいる割合[初回,2回目から] grab=足首をつかむ間かく girl=女の子が次に出るまで[最短,ゆらぎ]
const LV = [
  { wake: 0, ev: 1, same: .72, near: .5, ph: null, bed: [.75, .35], grab: 90, girl: [30, 10], rest: 14 },
  { wake: 40, ev: .9, same: .78, near: .57, ph: [64, 26], bed: [.8, .4], grab: 80, girl: [30, 10], rest: 14 },
  { wake: 28, ev: .8, same: .81, near: .6, ph: [45, 25], bed: [.85, .45], grab: 70, girl: [30, 10], rest: 13 },
  { wake: 20, ev: .7, same: .84, near: .63, ph: [38, 20], bed: [.9, .5], grab: 60, girl: [24, 12], rest: 12 },
  { wake: 10, ev: .6, same: .88, near: .68, ph: [28, 16], bed: [1, .6], grab: 50, girl: [20, 10], rest: 11 }]; // 最後の行は「終わらない夜」の第四夜から
const spook = () => LV[S.night ? S.night > 3 ? 4 : 3 : S.diff] || LV[1];
const DNAME = ['やさしい', 'ふつう', 'こわい', 'まじ怖い'];
// 「終わらない夜」は、夜が進むほど先生が強くなる
const dif = () => { if (!S.night) return DIFF[S.diff]; const n = Math.min(S.night - 1, 8); return { patrol: 1.45 + n * .07, chase: 3.5 + n * .06, det: .95 + n * .1, range: 1 + n * .04, sta: 6 - n * .1, scr: Math.max(.7, 1 - n * .05), sharp: n > 2 }; };

// ==== 文章 ====
const NOTES = {
  phone: ['スマホに届いていたメッセージ', '母　17:42\n「まだ学校？\n　まさか授業中に寝てないよね」\n\n母　17:43\n「あの学校で夜まで残っちゃだめ。\n　先生が、心配するから」\n\n……圏外。時計は0:00のまま動かない。'],
  diary: ['2年A組　日直日誌', '理科室の掃除当番が指を切ったので、\n保健室につれていきました。\n\nそのとき理科室の鍵を、保健室のどこかに\n置いてきてしまったみたいです。\n\n見つけた人は職員室に返してください。'],
  nurse: ['保健室　来室記録', '2年B組　水無瀬 灯（みなせ あかり）\n\n「眠れていない」とのこと。\n家でなにかあったようだが、話さない。\n\n宿直の黒田先生が、毎日ようすを\n見に来てくれている。いい先生だ。'],
  sketch: ['スケッチの裏のメモ', '黒田先生。\nこわい顔だけど、ほんとは優しい。\n\n「居残りの子がいたら、家に帰すまでが\n　先生の仕事だ」だって。\n\n　　　　　　　　　2-B　あかり\n\n（心臓の模型、また理科室から借りちゃった。\n　描いたら返すこと！）'],
  log: ['宿直日誌　黒田', '11月24日。\n戸締まりのとき、2年B組を見なかった。\nだれもいないと思いこんでいた。\n\nあの子が放課後に弾いていた四つの音が、\n耳からはなれない。\n\n　　　ラ　・　ド　・　シ　・　ミ\n\n見つけるまで、わたしは見回りをつづける。'],
  news: ['新聞の切り抜き', '昭和63年11月26日　朝刊\n\n「女子生徒、校内で行方不明」\n24日の夜、高校2年の女子生徒が\n教室で居眠りをしたまま取り残され、\nそのまま行方が分からなくなった。\n\n宿直の教員は「自分の責任だ」と\n話している。'],
  memo: ['職員室のメモ', '鍵箱の番号について\n\n黒田先生が亡くなってからも、\n番号は先生が決めたままにしてあります。\n\n「あの子がいなくなった日」の4けたです。\n　（例：4月1日なら 0401）'],
  duty: ['黒田先生の手帳', '見回りの心得\n\n一、三階から一階まで、階段も見ること。\n一、走る音は、上の階にも下の階にも\n　　よくひびく。\n一、隠れている子は、戸をたたけば\n　　息をのむ。\n一、明かりがちらついたら、近くにいる。\n\n　……わたしの、ことだ。'],
  lost: ['生徒の書きのこし', 'あしおとが とまったら\nふりむかないで\n\nうえのかいで はしってるのは\nせんせいじゃない'],
  roster: ['2年B組　名簿', '四十人の組のはずなのに、\n四十一番がある。\n\n　四十　　わたなべ　ゆきお\n　四十一　■■■　■■（女）\n\nどの先生に聞いても、知らないと言う。\nでも、小さな女の子を見た生徒はいる。\n\n　※ 出席で、呼ばないこと。\n　　呼ばれるのを、待っているから。'],
  letter: ['封の切られていない手紙', '黒田先生へ\n\nあの夜、わたしは窓から帰りました。\n家族で急に町を出ることになって、\nだれにも言えませんでした。\n\nわたしは元気です。\nもう、探さなくて大丈夫です。\nいつか子どもができたら、\n先生の学校に通わせたいです。\n\n　　　　　　　　　　　水無瀬 灯'] };
const KEYN = { sci: '理科室の鍵', mus: '音楽室の鍵', sta: '職員室の鍵', pri: '校長室の鍵', exit: '昇降口の鍵', heart: '心臓の模型', omamori: '古いお守り', letter: '先生への手紙' };
const LOCKN = { sci: '理科室', mus: '音楽室', sta: '職員室', pri: '校長室' }, FL = f => `${f + 1}階`;

// ==== 状態 ====
let S = null, mode = 'load', modal = null, busy = null, touch = matchMedia('(pointer:coarse)').matches;
const fresh = diff => ({ diff, items: {}, f: {}, notes: [], seen: {}, t: 0, deaths: 0, r: [Math.random() * 3 | 0, Math.random() * 3 | 0] });
const KEY = 'yoru-gakkou-1', SET = 'yoru-gakkou-set';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const opt = { b: 1, s: 1, v: .8, ...(load(SET) || {}) };
const KEY2 = 'yoru-gakkou-2p', KEY3 = 'yoru-gakkou-night', REC = 'yoru-gakkou-night-rec', save = () => store(co ? KEY2 : S.night ? KEY3 : KEY, S);
let co = null; // 友達と遊んでいる間だけ入る。1人のときは null のまま

// ==== 描画の準備 ====
let baseFov = 66, ren, scene, cam, spot, hemi, gl, sen, dust, frameT = 0, slow = 0;
const P = { f: 2, x: 0, z: 0, yaw: 0, pitch: 0, eye: 1.55, crouch: false, light: true, sta: 1, tired: false, hide: null, bob: 0, noise: 0, jolt: 0, walk: 0, dark: 0, det: 0, down: 0 };
const newPal = (id, col) => ({ id, col, on: false, f: 2, x: 0, z: 0, yaw: 0, pitch: 0, crouch: false, light: true, hide: null, noise: 0, modal: false, down: false, away: false, det: 0, mv: 0, run: false, vx: 0, vy: 0, vz: 0, vyaw: 0, ph: 0, callT: 0, raw: null, m: null }), PL = new Map(), pals = () => [...PL.values()], NOONE = newPal('', 0); // いっしょに遊んでいる友達（最大3人）。NOONE は、だれか分からない時の代わり
const en = { f: 0, x: 0, z: 0, yaw: 0, st: 'off', path: [], tg: P, hold: null, wait: 0, lost: 0, t: 0, lx: 0, lz: 0, step: 0, stun: 0, calm: 0, re: 0, talk: 0, scr: 0, moan: 6, vx: 0, vy: 0, vz: 0, vyaw: 0 };
const gap = (T = P) => hyp(T.x - en.x, T.z - en.z) + Math.max(0, Math.abs(levelOf(T) - levelOf(en)) - .9) * 3; // 階のちがいも入れた先生との距離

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
  sen = buildSensei(scene); for (const g of INO) g.m = buildIno(scene); PH.m = buildIno(scene);
  const n = 140, a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 6 - 3; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb9c4b8, size: .012, transparent: true, opacity: .5, depthWrite: false })); scene.add(dust);
  makeSpots(); buildNav(); size(); addEventListener('resize', size);
}
const size = () => { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = baseFov = w < h ? 78 : 66; cam.updateProjectionMatrix(); };

// ==== 当たり判定・見通し・道さがし ====
const doorShut = d => d.k < .6;
function collide(p, r) {
  for (let n = 0; n < 2; n++) { const go = b => { const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1); let dx = p.x - cx, dz = p.z - cz; const q = dx * dx + dz * dz; if (q >= r * r) return; if (q > 1e-9) { const l = Math.sqrt(q); p.x = cx + dx / l * r; p.z = cz + dz / l * r; } else { const o = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...o), i = o.indexOf(m); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; } };
    for (const b of W.cols[p.f]) if (p.x > b.x0 - r && p.x < b.x1 + r && p.z > b.z0 - r && p.z < b.z1 + r) go(b);
    for (const d of W.doors) if (d.f === p.f && doorShut(d)) go(d.box); }
}
const segHit = (ax, az, bx, bz, b) => { const dx = bx - ax, dz = bz - az; let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; } else { let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } } return true; };
const sees = (ax, az, bx, bz, low, f) => { for (const b of W.cols[f]) if ((low || !b.low) && segHit(ax, az, bx, bz, b)) return false; for (const d of W.doors) if (d.f === f && doorShut(d) && segHit(ax, az, bx, bz, d.box)) return false; return true; };
const seesE = (a, b, low) => { const s = shaftOf(a.x) && shaftOf(a.x) === shaftOf(b.x); if (a.f !== b.f && !s) return false; if (Math.abs(levelOf(a) - levelOf(b)) > 1.9) return false; return sees(a.x, a.z, b.x, b.z, low, a.f); };
// 道さがし：各階を0.5mのマスに分け、踊り場で上下の階のマスをつなぐ
const C = .5, NX = 118, NZ = 58, NF = W.NF, OX = -7, FN = NX * NZ, stat = new Uint8Array(FN * NF), dcell = new Array(FN * NF).fill(null);
const cx = c => (c % NX + .5) * C + OX, cz = c => ((c % FN) / NX | 0) * C + C / 2, cf = c => c / FN | 0;
function buildNav() {
  const r = .23; for (let c = 0; c < FN * NF; c++) {
    const x = cx(c), z = cz(c), f = cf(c), u = stairU(x), up = z < stairMid(x);
    if (shaftOf(x) ? u > ST.len || Math.abs(z - stairMid(x)) > 1.5 || (u > ST.pad && (up ? f === NF - 1 : f === 0)) : z > 29) stat[c] = 1;
    if (W.cols[f].some(b => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r)) stat[c] = 1;
    const d = W.doors.find(d => d.f === f && x > d.box.x0 && x < d.box.x1 && Math.abs(z - d.z) < .6); if (d) dcell[c] = d;
  }
}
const locked = d => d.lock && !S?.f['u_' + d.lock], free = c => !stat[c] && !(dcell[c] && locked(dcell[c]));
const at = (x, z, f) => f * FN + clamp(z / C | 0, 0, NZ - 1) * NX + clamp((x - OX) / C | 0, 0, NX - 1);
const cellOf = (x, z, f) => { const o = at(x, z, f); if (free(o)) return o; const i = o % NX, j = (o % FN) / NX | 0; let best = -1, bd = 1e9; for (let b = Math.max(0, j - 4); b <= Math.min(NZ - 1, j + 4); b++) for (let a = Math.max(0, i - 4); a <= Math.min(NX - 1, i + 4); a++) { const c = f * FN + b * NX + a; if (!free(c)) continue; const X = cx(c), Z = cz(c), d = hyp(X - x, Z - z) + (roomAt(X, Z, f) === roomAt(x, z, f) ? 0 : 4) + (shaftOf(X) === shaftOf(x) ? 0 : 1); if (d < bd) { bd = d; best = c; } } return best; };
const from = new Int32Array(FN * NF), que = new Int32Array(FN * NF);
function findPath(ax, az, af, bx, bz, bf) {
  const s = cellOf(ax, az, af), t = cellOf(bx, bz, bf); if (s < 0 || t < 0) return []; from.fill(-1); from[s] = s; que[0] = s; let h = 0, e = 1;
  while (h < e && from[t] < 0) {
    const c = que[h++], i = c % NX, j = (c % FN) / NX | 0, f = cf(c), x = cx(c), u = stairU(x), m = stairMid(x) / C;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; let g = f;
      if (b && u > ST.pad && j < m !== J < m) { if (a || u < ST.pad + ST.run) continue; g += j < m ? 1 : -1; if (g < 0 || g >= NF) continue; } // 踊り場で折り返す
      const o = g * FN, n = o + J * NX + I; if (from[n] >= 0 || !free(n) || (a && b && (!free(o + j * NX + I) || !free(o + J * NX + i)))) continue; from[n] = c; que[e++] = n;
    }
  }
  if (from[t] < 0) return []; const out = []; for (let c = t; c !== s; c = from[c]) out.push({ x: cx(c), z: cz(c), f: cf(c) }); return out.reverse();
}
const lineFree = (e, q) => { if (e.f !== q.f) return false; const dx = q.x - e.x, dz = q.z - e.z, n = Math.ceil(hyp(dx, dz) / .2); for (let k = 1; k <= n; k++) if (!free(at(e.x + dx * k / n, e.z + dz * k / n, e.f))) return false; return true; };

// ==== 音（すべて合成） ====
let AC, out, rev, nb, chaseG, ambG, heartT = 0, drumT = 0;
function audio() {
  if (AC) { AC.resume?.(); return; } const K = window.AudioContext || window.webkitAudioContext; if (!K) return; AC = new K(); out = AC.createGain(); out.gain.value = opt.v; // ふだんは静かに、見つかった時だけ大きく聞こえるよう、割れる手前だけをおさえる
  const cp = AC.createDynamicsCompressor(); cp.threshold.value = -7; cp.knee.value = 5; cp.ratio.value = 14; cp.attack.value = .002; cp.release.value = .18; out.connect(cp); cp.connect(AC.destination);
  nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // 廊下のひびき
  const ir = AC.createBuffer(2, AC.sampleRate * 2.4 | 0, AC.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / AC.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.5 - .16 * t); q[i] = lp * Math.exp(-t * 2.7) + (i % (AC.sampleRate * .067 | 0) < 3 && t < .5 ? .5 * Math.exp(-t * 5) : 0); } }
  const cv = AC.createConvolver(); cv.buffer = ir; rev = AC.createGain(); rev.gain.value = .8; rev.connect(cv); cv.connect(out);
  ambG = AC.createGain(); ambG.gain.value = .22; ambG.connect(out);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 130; const lg = AC.createGain(); lg.gain.value = .2; lp.connect(lg); lg.connect(ambG); for (const f of [41, 41.6, 61.9]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
  const w = AC.createBufferSource(); w.buffer = nb; w.loop = true; const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 1.6; const wg = AC.createGain(); wg.gain.value = .045; w.connect(bp); bp.connect(wg); wg.connect(ambG); w.start(); const lf = AC.createOscillator(); lf.frequency.value = .09; const la = AC.createGain(); la.gain.value = 170; lf.connect(la); la.connect(bp.frequency); lf.start();
  chaseG = AC.createGain(); chaseG.gain.value = 0; chaseG.connect(out); const cl = AC.createBiquadFilter(); cl.type = 'lowpass'; cl.frequency.value = 700; const pul = AC.createGain(); pul.gain.value = .5; cl.connect(pul); pul.connect(chaseG); for (const f of [55, 58.3, 77.8, 110.7, 233, 247]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = AC.createGain(); g.gain.value = f > 200 ? .05 : .16; o.connect(g); g.connect(cl); o.start(); } const pl = AC.createOscillator(); pl.type = 'square'; pl.frequency.value = 4.6; const pg = AC.createGain(); pg.gain.value = .35; pl.connect(pg); pg.connect(pul.gain); pl.start();
}
const dest = (v, pan = 0, cut = 0, wet = 0) => { let n = AC.createGain(); n.gain.value = v; const p = AC.createStereoPanner ? AC.createStereoPanner() : null; if (p) { p.pan.value = clamp(pan, -1, 1); n.connect(p); } let e = p || n; if (cut) { const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; e.connect(f); e = f; } e.connect(out); if (wet) { const w = AC.createGain(); w.gain.value = wet; e.connect(w); w.connect(rev); } return n; };
const tone = (f, t, len, v, type = 'sine', to = dest(1)) => { const o = AC.createOscillator(), g = AC.createGain(), T = AC.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, T); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .008); g.gain.exponentialRampToValueAtTime(.0001, T + len); o.connect(g); g.connect(to); o.start(T); o.stop(T + len + .05); return o; };
const noise = (t, len, v, f, q, type = 'bandpass', to = dest(1), f2) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(), T = AC.currentTime + t; s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + len); b.Q.value = q; g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(.0001, T + len); s.connect(b); b.connect(g); g.connect(to); s.start(T, Math.random()); s.stop(T + len + .05); };
// 場所のある音。ちがう階の音は、天井や床ごしにこもって聞こえる
const at3 = (x, z, f = P.f, far = 24, wet = .5) => { const dx = x - P.x, dz = z - P.z, up = Math.abs(f - P.f), d = hyp(dx, dz), v = up > 1 ? 0 : clamp(1 - (d + up * 5) / far, 0, 1) ** 1.5, pan = d < .1 ? 0 : (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d * .85; return dest(v, pan, up ? 520 : sees(x, z, P.x, P.z, false, f) ? 0 : 1000, wet); };
const drive = to => { const w = AC.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 5); w.curve = c; w.connect(to); return w; };
// 人の悲鳴のような声
const howl = (t, len, v, f0, f1, f2, to) => { const T = AC.currentTime + t, g = AC.createGain(), d = drive(g); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .03); g.gain.setValueAtTime(v, T + len * .6); g.gain.exponentialRampToValueAtTime(.0001, T + len); g.connect(to);
  for (const [k, q, a] of [[820, 5, 1], [1350, 7, .8], [2900, 6, .7]]) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = k; b.Q.value = q; const bg = AC.createGain(); bg.gain.value = a; b.connect(bg); bg.connect(d); for (const m of [1, 1.013, 1.49]) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * m, T); o.frequency.exponentialRampToValueAtTime(f1 * m, T + len * .22); o.frequency.exponentialRampToValueAtTime(f2 * m, T + len); const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 17 + m * 9; lg.gain.value = f1 * .07; l.connect(lg); lg.connect(o.frequency); for (const n of [o, l]) { n.start(T); n.stop(T + len + .05); } o.connect(b); } } };
const swell = (t, len, v, f, q, to) => { const s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(), T = AC.currentTime + t; s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, T); b.frequency.linearRampToValueAtTime(f * 1.5, T + len * .5); b.frequency.linearRampToValueAtTime(f * .8, T + len); b.Q.value = q; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + len * .45); g.gain.linearRampToValueAtTime(0, T + len); s.connect(b); b.connect(g); g.connect(to); s.start(T, Math.random()); s.stop(T + len + .05); };
const PF = { ド: 523.25, レ: 587.33, ミ: 659.25, ファ: 698.46, ソ: 783.99, ラ: 880, シ: 987.77, 'ド↑': 1046.5 };
const fx = {
  step: v => { noise(0, .09, v, 240, 1, 'lowpass'); noise(.01, .04, v * .35, 1500, 2); },
  // 先生の足音。歩きは「コツ……ズルッ」、追ってくる時は床が鳴るほど重い。スマホのスピーカーでも聞こえるよう中音を足す
  estep: (x, z, f, run, drag) => { const o = at3(x, z, f, run ? 32 : 26, run ? .5 : .75), v = run ? 3 : 1.9; noise(0, .2, 1.9 * v, 210, 1, 'lowpass', o); const t = tone(105, 0, .2, 1 * v, 'sine', o); t.frequency.exponentialRampToValueAtTime(46, AC.currentTime + .16); tone(196 + Math.random() * 20, 0, .09, .4 * v, 'triangle', o); noise(0, .035, .9 * v, 1750, 2.5, 'bandpass', o); noise(.012, .06, .5 * v, 620, 4, 'bandpass', o); if (drag) noise(.24, .42, 1, 1100, 1.4, 'bandpass', o, 380); if (run) noise(.03, .12, .35, 3400, 5, 'bandpass', o); },
  pstep: (x, z, f, run) => { const o = at3(x, z, f, run ? 24 : 13, .4); noise(0, .09, run ? 1.5 : .8, 260, 1, 'lowpass', o); noise(.01, .04, run ? .6 : .3, 1600, 2, 'bandpass', o); },
  call: (x, z, f) => { const o = at3(x, z, f, 60, .6); for (const [t, a, b] of [[0, 980, 1240], [.24, 1240, 930]]) { const q = tone(a, t, .24, .5, 'sine', o); q.frequency.exponentialRampToValueAtTime(b, AC.currentTime + t + .2); } },
  scream: (x, z, f) => howl(0, 1.5, .7, 300, 760, 320, at3(x, z, f, 60, 1)),
  far: (n, x, z, f) => fx.note(n, .5, at3(x, z, f, 34, .6)),
  // 上の階を走る、軽い足音
  patter: (x, z, f) => { const o = at3(x, z, f, 30, .7); for (let i = 0; i < 9; i++) { const t = i * .17 + Math.random() * .03; noise(t, .09, 2.4, 300, 1.2, 'lowpass', o); tone(150 + (i % 2) * 24, t, .09, .9, 'sine', o); } },
  behind: () => { const o = at3(P.x + Math.sin(P.yaw) * 1.6, P.z + Math.cos(P.yaw) * 1.6, P.f, 24, .7); noise(0, .12, 1.3, 260, 1, 'lowpass', o); noise(.01, .05, .5, 1500, 2, 'bandpass', o); },
  breath: (x, z, f) => { const o = at3(x, z, f, 9, .15); swell(0, 1, 1.5, 620, 1.6, o); swell(1.15, 1.25, 1.9, 380, 1.4, o); const g = AC.createGain(); g.gain.value = .12; g.connect(o); for (let i = 0; i < 14; i++) tone(58 + Math.random() * 14, 1.2 + i * .07, .06, .9, 'sawtooth', g); },
  gasp: () => { swell(0, .34, .3, 1500, 1.2, dest(1)); swell(.42, .4, .2, 900, 1.2, dest(1)); },
  moan: (x, z, f) => howl(0, 2.2, .16, 92, 118, 70, at3(x, z, f, 22, 1)),
  whisper: () => { const o = dest(.9, Math.random() < .5 ? -.9 : .9, 0, .3); [[0, .16, 2600], [.2, .1, 1500], [.34, .2, 3200], [.62, .12, 1900], [.78, .32, 2400]].forEach(([t, l, f]) => swell(t, l, .55, f, 2.2, o)); },
  bang: (x, z, f, n = 1) => { const o = at3(x, z, f, 30, .9); for (let i = 0; i < n; i++) { const t = i * .27; noise(t, .3, 3, 230, 1, 'lowpass', o); noise(t, .1, 1.5, 900, 1.2, 'bandpass', o); const q = tone(118, t, .28, 1.5, 'sine', o); q.frequency.exponentialRampToValueAtTime(48, AC.currentTime + t + .25); } },
  rattle: (x, z, f) => { const o = at3(x, z, f, 14, .4); for (let i = 0; i < 7; i++) { const t = i * .075 + Math.random() * .02; noise(t, .07, 1.9, 700 + Math.random() * 900, 3, 'bandpass', o); tone(310 + Math.random() * 60, t, .1, .35, 'square', o); } },
  drum: k => { noise(0, .2, 1.1, 150, 1, 'lowpass'); const o = tone(125, 0, .22, .85, 'sine'); o.frequency.exponentialRampToValueAtTime(42, AC.currentTime + .18); if (k) noise(.1, .07, .22, 2600, 1.5); },
  bell: () => { const o = dest(.32, 0, 3600, .7); for (let i = 0; i < 56; i++) { tone(1870, i * .062, .09, .3, 'square', o); tone(2630, i * .062, .07, .16, 'triangle', o); } },
  // 見つかった：地鳴り → 弦の突き刺し → 悲鳴
  found: () => { ambG.gain.cancelScheduledValues(AC.currentTime); ambG.gain.setValueAtTime(.05, AC.currentTime); ambG.gain.linearRampToValueAtTime(.22, AC.currentTime + 4);
    const o = dest(1, 0, 0, .55), T = AC.currentTime, b = tone(150, 0, 1.6, 1.4, 'sine', drive(o)); b.frequency.exponentialRampToValueAtTime(33, T + 1.1); noise(0, .5, 2.4, 420, .8, 'lowpass', o); noise(0, .16, 1.6, 3000, .7, 'bandpass', o);
    for (let i = 0; i < 5; i++) for (const f of [1244, 1318, 1397, 1864, 1976]) { const q = tone(f * (1 + i * .012), .02 + i * .19, .24, .2, 'sawtooth', o); q.frequency.linearRampToValueAtTime(f * 1.09, T + .02 + i * .19 + .2); }
    howl(.12, 1.7, .55, 300, 860, 340, o); swell(.8, 1.4, .8, 900, .8, o); },
  keys: (x, z, f) => { const o = at3(x, z, f, 24); for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 3200, i * .035 + Math.random() * .03, .16, .07, 'triangle', o); },
  door: (x, z, f) => { const o = at3(x, z, f); noise(0, .4, .5, 500, 1.5, 'bandpass', o, 220); noise(.36, .08, .9, 160, 1, 'lowpass', o); },
  lock: () => { noise(0, .05, .5, 2200, 3); noise(.1, .07, .6, 900, 3); },
  unlock: () => { for (const t of [0, .12, .24]) noise(t, .05, .5, 2600, 4); noise(.36, .1, .8, 500, 2); },
  pick: () => { tone(1318, 0, .5, .13, 'triangle'); tone(1975, .09, .8, .11, 'triangle'); },
  paper: () => { noise(0, .18, .22, 4200, .8); noise(.12, .14, .16, 5200, .8); },
  search: () => { noise(0, .22, .3, 700, 1.2, 'bandpass', dest(1), 400); noise(.24, .05, .4, 260, 1, 'lowpass'); },
  heart: v => { tone(52, 0, .16, v, 'sine'); tone(46, .19, .18, v * .8, 'sine'); },
  note: (n, v = .3, to) => { const f = PF[n] * .5; to = to || dest(1); tone(f, 0, 1.7, v, 'triangle', to); tone(f * 2.004, 0, 1, v * .35, 'sine', to); tone(f * 3.01, 0, .4, v * .14, 'sine', to); },
  chime: () => { const o = dest(.5, 0, 1500); [[659, 0], [523, .8], [587, 1.6], [392, 2.4], [392, 4], [587, 4.8], [659, 5.6], [523, 6.4]].forEach(([f, t]) => { tone(f * .985, t, 2.4, .3, 'triangle', o); tone(f * 1.49, t, 1.2, .07, 'sine', o); tone(f * .955, t + .02, 2, .1, 'triangle', o); }); },
  sting: () => { for (const f of [311, 330, 466, 494]) { const o = tone(f, 0, 1.3, .1, 'sawtooth'); o.frequency.linearRampToValueAtTime(f * 1.12, AC.currentTime + 1.2); } noise(0, .5, .5, 160, 1, 'lowpass'); },
  scare: () => { ambG.gain.cancelScheduledValues(AC.currentTime); ambG.gain.setValueAtTime(0, AC.currentTime); ambG.gain.linearRampToValueAtTime(.22, AC.currentTime + 5); const D = dest(1, 0, 0, .6); howl(0, 1.5, 1.1, 520, 1250, 420, D); howl(.05, 1.4, .8, 210, 470, 120, D); noise(0, .9, 2.6, 300, .8, 'lowpass', D); for (const f of [180, 191, 277, 415, 622, 880, 933]) { const o = tone(f * 1.5, 0, 1.5, .22, 'sawtooth'); o.frequency.exponentialRampToValueAtTime(f * .6, AC.currentTime + 1.4); } noise(0, 1.1, 1.2, 1400, .5, 'bandpass', dest(1), 300); tone(110, 0, 1.2, 1.4, 'sine', D).frequency.exponentialRampToValueAtTime(30, AC.currentTime + .9); },
  // 校舎のあちこちで鳴る音
  scratch: (x, z, f) => { const o = at3(x, z, f, 13, .25); for (let i = 0; i < 6; i++) { const t = i * .24 + (i > 2 ? .35 : 0) + Math.random() * .04; swell(t, .17, 2.2, 2300 + Math.random() * 500, 2.2, o); noise(t, .05, .7, 800, 2, 'bandpass', o); } },
  creak: (x, z, f) => { const o = at3(x, z, f, 22, .8), T = AC.currentTime, q = AC.createOscillator(), b = AC.createBiquadFilter(), g = AC.createGain(); q.type = 'sawtooth'; q.frequency.setValueAtTime(34, T); q.frequency.linearRampToValueAtTime(92, T + .9); q.frequency.linearRampToValueAtTime(48, T + 1.9); b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(700, T); b.frequency.linearRampToValueAtTime(1500, T + 1); b.frequency.linearRampToValueAtTime(850, T + 1.9); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1.9, T + .25); g.gain.linearRampToValueAtTime(0, T + 1.95); q.connect(b); b.connect(g); g.connect(o); q.start(T); q.stop(T + 2); },
  drip: (x, z, f) => { const o = at3(x, z, f, 18, 1); for (const t of [0, 1.3, 2.5]) { const q = tone(780, t, .11, .7, 'sine', o); q.frequency.exponentialRampToValueAtTime(1750, AC.currentTime + t + .09); } },
  flush: (x, z, f) => { const o = at3(x, z, f, 24, .6); noise(0, .08, 1.4, 500, 2, 'bandpass', o); swell(.05, 2.6, 2.2, 620, .7, o); swell(1.6, 2.6, 1, 1500, 1.2, o); },
  knock: (x, z, f, n = 3) => { const o = at3(x, z, f, 20, .6); for (let i = 0; i < n; i++) { const t = i * .42; noise(t, .07, 2.4, 620, 2.4, 'bandpass', o); tone(205, t, .1, 1, 'sine', o); } },
  marble: (x, z, f) => { const o = at3(x, z, f, 30, .5), u = [0, .34, .6, .79, .93, 1.03, 1.1, 1.15]; u.forEach((t, i) => { tone(1900, t, .05, 2.2 - i * .2, 'sine', o); noise(t, .04, 2.6 - i * .25, 480, 2, 'bandpass', o); }); swell(1.15, 2.2, 1.6, 300, 2, o); },
  sob: (x, z, f) => { const o = at3(x, z, f, 24, 1); for (const [t, n, l] of [[0, 560, .3], [.42, 530, .3], [.84, 590, .9], [2.1, 540, .28], [2.5, 500, .9]]) { const q = tone(n, t, l, .4, 'triangle', o), v = AC.createOscillator(), g = AC.createGain(); q.frequency.linearRampToValueAtTime(n * .78, AC.currentTime + t + l); v.frequency.value = 9; g.gain.value = 16; v.connect(g); g.connect(q.frequency); v.start(); v.stop(AC.currentTime + t + l + .1); swell(t, l * .7, .5, 1700, 1.5, o); } },
  phone: (x, z, f) => { const o = at3(x, z, f, 46, .9); for (const s of [0, 2.2]) for (let i = 0; i < 20; i++) tone(i % 2 ? 1120 : 1480, s + i * .05, .07, .4, 'triangle', o); },
  radio: (x, z, f) => { const o = at3(x, z, f, 26, .5); noise(0, .05, 1.5, 1500, 1, 'bandpass', o); swell(.05, 2.4, 1.3, 1900, .9, o); for (let i = 0; i < 9; i++) tone(240 + Math.random() * 260, .5 + i * .15, .12, .5, 'square', o); noise(2.4, .06, 1.3, 900, 1, 'bandpass', o); },
  nail: (x, z, f) => { const o = at3(x, z, f, 24, .6), T = AC.currentTime; for (const k of [1, 1.03, 1.51]) { const q = tone(2300 * k, 0, 1.1, .22, 'sawtooth', o); q.frequency.linearRampToValueAtTime(3100 * k, T + .35); q.frequency.linearRampToValueAtTime(2000 * k, T + 1); } noise(0, 1, .5, 3600, 4, 'bandpass', o); },
  book: (x, z, f) => { const o = at3(x, z, f, 22, .7); noise(0, .16, 2.8, 240, 1, 'lowpass', o); noise(0, .05, 1.5, 1300, 1, 'bandpass', o); noise(.05, .25, .5, 3800, 1, 'bandpass', o); },
  // 名札の声：小さな子の鼻歌
  hum: (x, z, f) => { const o = at3(x, z, f, 26, .9); [[659, 0, .5], [587, .5, .4], [659, .9, .4], [494, 1.35, 1.1]].forEach(([n, t, l]) => { const q = tone(n, t, l + .25, .42, 'sine', o), v = AC.createOscillator(), g = AC.createGain(); v.frequency.value = 5.3; g.gain.value = 9; v.connect(g); g.connect(q.frequency); v.start(); v.stop(AC.currentTime + t + l + .4); tone(n * 2.01, t, l, .07, 'triangle', o); }); },
  // いのこり：はだしの足音、笑い声、つかまった時
  peta: (x, z, f) => { const o = at3(x, z, f, 17, .55); noise(0, .05, 1.5, 950, 1.3, 'bandpass', o); noise(.005, .1, 1.3, 260, 1, 'lowpass', o); noise(.06, .05, .35, 2600, 2, 'bandpass', o); },
  giggle: (x, z, f) => { const o = at3(x, z, f, 24, 1); for (let i = 0; i < 6; i++) { const q = tone(1050 - i * 45 + Math.random() * 60, i * .13, .11, .34, 'triangle', o); q.frequency.exponentialRampToValueAtTime(760 - i * 30, AC.currentTime + i * .13 + .1); noise(i * .13, .07, .25, 2300, 3, 'bandpass', o); } },
  found2: () => { const o = dest(1, 0, 0, .5), T = AC.currentTime; noise(0, .35, 3, 300, .8, 'lowpass', o); noise(0, .22, 2, 2600, .6, 'bandpass', o); for (const f of [1108, 1174, 1661, 1760, 2349]) { const q = tone(f, 0, .9, .26, 'sawtooth', o); q.frequency.linearRampToValueAtTime(f * 1.12, T + .7); } howl(0, .8, .8, 1100, 1700, 800, o); tone(120, 0, .8, 1.5, 'sine', o).frequency.exponentialRampToValueAtTime(32, T + .6); },
  scare2: () => { ambG.gain.cancelScheduledValues(AC.currentTime); ambG.gain.setValueAtTime(0, AC.currentTime); ambG.gain.linearRampToValueAtTime(.22, AC.currentTime + 5); const D = dest(1, 0, 0, .7); howl(0, 1.5, 1.1, 900, 1850, 700, D); howl(.04, 1.5, .9, 640, 1370, 300, D); noise(0, .5, 2.6, 260, .8, 'lowpass', D); noise(0, 1.3, 1.1, 3200, .6, 'bandpass', D, 700); tone(140, 0, 1.1, 1.4, 'sine', D).frequency.exponentialRampToValueAtTime(30, AC.currentTime + .8); },
  warm: () => { [[392, 0], [494, .4], [587, .8], [784, 1.3], [740, 2.4], [587, 3], [659, 3.7], [494, 4.5]].forEach(([f, t]) => tone(f, t, 3, .13, 'triangle')); } };
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const sfx = (n, ...a) => { if ((n === 'estep' || n === 'keys') && cur('mute')) return; if (AC && AC.state === 'running') try { fx[n](...a); } catch {} };

// ==== 画面の小物 ====
let sayT = 0; const sayQ = [];
const say = (t, who) => { if (sayQ.length < 3) sayQ.push([t, who]); }, sayNow = (t, who) => { sayQ.length = 0; sayT = 0; sayQ.push([t, who]); };
function open(id) { modal = id; $(id).hidden = false; $('act').hidden = true; keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); }
function close() { if (!modal || modal === 'mLetter') return; $(modal).hidden = true; modal = null; if (mode === 'play') lockPtr(); after?.(); after = null; }
let after = null;
function note(id, cb) { if (!S.notes.includes(id)) { S.notes.push(id); save(); } sfx('paper'); const [h, t] = NOTES[id]; $('paper').querySelector('h2').textContent = h; $('paper').querySelector('p').textContent = t; after = cb || null; open('mNote'); }
const need = () => { if (S.night) return nightNeed(); if (S.ms && !S.items.exit) return misNeed(); const f = S.f, i = S.items; if (i.exit) return i.letter ? ['昇降口から外に出る', '手紙を先生に渡すこともできるかもしれない'] : ['昇降口から外に出る', f.u_pri ? '' : i.pri ? '校長室の鍵も手に入れた（1階）' : '']; if (f.u_sta) return ['職員室の鍵箱を開ける', S.notes.includes('news') ? '「あの子がいなくなった日」の4けた' : '番号の手がかりは2階の図書室にありそうだ']; if (i.sta) return ['職員室へ行く', '1階にある']; if (f.u_mus) return ['音楽室のピアノを調べる', S.notes.includes('log') ? '四つの音は日誌に書いてあった' : '2階の放送室になにか残っていないだろうか']; if (i.mus) return ['音楽室へ行く', '3階にある']; if (f.u_sci) return i.heart ? ['人体模型に心臓をもどす', '2階の理科室'] : ['人体模型の心臓を探す', S.notes.includes('sketch') ? '3階の美術室のどこかにある' : '「借りた」人がいるらしい。3階の美術室？']; if (i.sci) return ['理科室へ行く', '2階にある']; if (f.exitSeen) return ['昇降口の鍵を手に入れる', S.notes.includes('diary') ? '1階の保健室に理科室の鍵があるらしい' : '1階の保健室や、開いている教室を調べてみよう']; return ['昇降口へ行ってみる', '1階にある。階段は廊下のつきあたり']; };
function hud() { if (!S.night) showMis(); const [a, b] = need(); $('goal').textContent = a; $('fl').textContent = floorTxt(); if (b) { const s = document.createElement('small'); s.textContent = b; $('goal').append(s); } $('items').replaceChildren(...Object.keys(S.items).filter(k => S.items[k] && !(S.night && k === 'exit')).map(k => { const s = document.createElement('span'); s.textContent = KEYN[k]; return s; }), ...misHave().map(t => { const s = document.createElement('span'); s.textContent = t; return s; })); W.vis.heart.visible = !!S.f.model; for (const s of marks) s.o.done = s.o.gone?.() || !live(s.o); }
// いまの目的がある階。ちがう階にいる間は、階段までの道を矢印と距離で案内する
const goalF = () => { if (S.night) return S.items.exit ? 0 : P.f; if (S.ms && !S.items.exit) return misF(); const f = S.f, i = S.items, n = k => S.notes.includes(k); if (i.exit) return 0; if (f.u_sta) return n('news') ? 0 : 1; if (i.sta) return 0; if (f.u_mus) return n('log') ? 2 : 1; if (i.mus) return 2; if (f.u_sci) return i.heart ? 1 : 2; if (i.sci) return 1; return 0; };
let wayT = 0, wayTo = null, wayD = 0;
function guide(dt) {
  const g = goalF(), el = $('way'); if (g === P.f || P.hide) { el.hidden = true; wayT = 0; return; }
  wayT -= dt; if (wayT <= 0) { wayT = .25; const n = P.f + Math.sign(g - P.f); let best = null; for (const [x, z] of [[43, 9.5], [1.5, 19.5]]) { const p = findPath(P.x, P.z, P.f, x, z, n); if (p.length && (!best || p.length < best.length)) best = p; } if (best) { let i = Math.min(1, best.length - 1); while (i < 9 && i + 1 < best.length && lineFree(P, best[i + 1])) i++; wayTo = best[i]; } else wayTo = null; /* 手すりや壁をまたがず、まっすぐ行ける所まで */ wayD = 0; if (best) { let a = P; for (const q of best) { if (shaftOf(q.x)) break; wayD += hyp(q.x - a.x, q.z - a.z); a = q; } } }
  el.hidden = !wayTo; if (!wayTo) return; $('wayt').textContent = `${g < P.f ? '下り' : '上り'}階段${shaftOf(P.x) ? '' : ` ${Math.round(wayD)}m`}（${FL(g)}へ）`; $('waya').style.transform = `rotate(${-angd(P.yaw + Math.PI, Math.atan2(wayTo.x - P.x, wayTo.z - P.z))}rad)`;
}
const gain = (k, t) => { S.items[k] = 1; sfx('pick'); say(t || `${KEYN[k]}を手に入れた。`); wake(); save(); hud(); };

// ==== 調べられる場所 ====
const marks = [];
function makeSpots() {
  let F = 2;
  const sp = (x, y, z, name, act, o = {}) => { const s = { kind: 'use', f: F, x, y, z, name, act, ...o }; W.spots.push(s); const g = W.glow(o.key ? 0xfff0b0 : 0xd8efe2, x, y, z, .28, 0); W.groups[F].add(g); marks.push({ o: s, g }); return s; };
  const hunt = (id, x, y, z, name, empty, hit) => sp(x, y, z, name, () => { S.seen[id] = 1; sfx('search'); const h = hit?.(); if (!h) say(empty); save(); hud(); }, { gone: () => S.seen[id] });
  const rd = (id, x, y, z, name, cb) => sp(x, y, z, name, () => note(id, () => { hud(); cb?.(); }), { gone: () => S.notes.includes(id), keep: 1 });
  rd('phone', W.seat.x - .45, .78, W.seat.z, 'スマホを見る');
  rd('diary', 11.4, 1.12, 3.6, '日直日誌を読む').st = 1;
  hunt('a2a', 18.5, .6, 3, 'ロッカーの荷物を調べる', '体操服と、だれかの古い笛。鍵はない。');
  hunt('b2a', 20.4, 1.1, 3.6, '教卓を調べる', '出席簿だ。今日のページに「水無瀬」という名字がある。……もう、いないはずの子だ。');
  rd('lost', 27.7, 1, 3, 'うしろの棚の紙きれを読む');
  hunt('sw', 13.5, .8, 15.7, 'ミシンのまわりを調べる', 'ぬいかけの制服。名札には、なにも書かれていない。');
  F = 0;
  // 保健室：3か所のどこかに理科室の鍵
  const sci = n => () => !S.ms && S.r[0] === n && (gain('sci', '理科室の鍵を見つけた！'), true);
  hunt('n0', 10.8, .72, 17, '机の引き出しを調べる', '包帯と体温計。鍵はない。', sci(0)); hunt('n1', 10.75, 1.2, 13.4, '薬品棚を調べる', '茶色いびんが並んでいる。鍵はない。', sci(1)); hunt('n2', 20.3, .72, 14.3, 'まくらの下を調べる', 'まだ、あたたかい。……鍵はない。', sci(2));
  sp(18.8, .35, 14.3, 'ベッドの下をのぞく', () => { peek = { t: 0, z: 14.3, hit: Math.random() < spook().bed[S.f.bed ? 1 : 0] }; S.f.bed = 1; PH.kind = ''; quiet(3); sfx('search'); }, { both: 1, r: 1.5 });
  rd('nurse', 11, .76, 16.05, '来室記録を読む');
  F = 2; // 美術室：心臓
  const ht = n => () => !S.ms && S.r[1] === n && (gain('heart', '心臓の模型だ。理科室の人体模型のものらしい。'), true);
  hunt('h0', 32.4, 1.35, 14, '石こう像のうしろを調べる', '像と目が合った。……うしろには、なにもない。', ht(0)); hunt('h1', 28.6, .76, 14.4, '作業机を調べる', '乾いた絵の具だけが残っている。', ht(1)); hunt('h2', 24.95, .9, 12.6, '画材の箱を調べる', '赤い絵の具だけが、新しい。', ht(2));
  rd('sketch', 25.05, 1, 15.6, 'スケッチを見る');
  F = 1; // 理科室
  sp(1.1, 1.25, 6.9, '人体模型を調べる', () => { if (S.f.model) return say('心臓がもどって、すこし満足そうに見える。'); if (!S.items.heart) return say('胸に穴が空いている。右手は、なにかを固くにぎっている。'); S.items.heart = 0; S.f.model = 1; sfx('unlock'); say('心臓をはめると、にぎっていた手がゆっくり開いた。'); gain('mus', '音楽室の鍵を手に入れた！'); }, { key: 1, st: 1, gone: () => S.f.model });
  // 放送室・図書室・倉庫
  rd('log', 3.75, .85, 15.7, '宿直日誌を読む'); hunt('br', 6.8, 1.2, 17.45, '棚を調べる', '下校放送のテープ。ラベルに「毎日かならず流すこと　黒田」とある。');
  rd('news', 33.4, .76, 6.2, '新聞の切り抜きを読む'); hunt('li', 28.7, 1.05, 5, 'カウンターを調べる', '貸出カード。最後の名前は「水無瀬 灯」。返却日は、空白。');
  hunt('pc', 28.55, .95, 15, 'ついている画面を見る', '電源コードは、抜けている。');
  F = 0; sp(35.6, 1, 11.65, '古い棚を調べる', () => { S.seen.st = 1; sfx('search'); gain('omamori', '古いお守りを見つけた。一度だけ、守ってくれそうな気がする。'); }, { key: 1, gone: () => S.seen.st });
  rd('duty', 6.05, .45, 14.62, '机の上の手帳を読む'); hunt('hm', 2.5, .9, 2.45, '包丁を数える', '……5本しかない。'); rd('roster', 12.1, 1.65, 4, '演台の名簿を読む', () => say('ひとりだけ、呼ばれなかった名前がある。'));
  F = 2; // 音楽室・職員室・校長室
  sp(4.5, .8, 25.4, 'ピアノを弾く', () => { if (S.f.piano) return say('もう、ピアノは鳴らない。'); played.length = 0; $('played').textContent = '四つの音を弾く'; open('mPiano'); }, { key: 1, st: 1, gone: () => S.f.piano });
  F = 0; rd('memo', 23.1, .95, 25.1, '机のメモを読む').st = 1;
  sp(30.75, 1.5, 25, '鍵箱を調べる', () => { if (S.f.box) return say('中はもう空っぽだ。'); $('boxmsg').textContent = '4けたの番号を合わせる'; open('mBox'); }, { key: 1, st: 1, gone: () => S.f.box });
  sp(13.65, .8, 26.5, '机の上の手紙を調べる', () => { S.items.letter = 1; note('letter', () => { save(); hud(); say('先生は、これを読めないまま……。今も、探しているんだ。'); say('この手紙を持っていれば、つかまっても話を聞いてくれるかもしれない。'); }); }, { key: 1, gone: () => S.items.letter });
  nightSpots(sp, f => F = f); misSpots(sp, f => F = f); F = 0;
  // 出口
  sp(38, 1.1, 28.85, '出口を調べる', () => { if (S.night) return nightExit(); if (S.items.exit) { const late = missing(); if (late.length) { sfx('lock'); const d = late.find(q => q.down); say(d ? `${nm(d)}が動けないままだ。先に助けに行こう。` : `${late.map(nm).join('と')}がまだ校舎の中にいる。いっしょに出よう。`); return tx({ t: 'come' }); } busy = { t: 0, d: 3, x: P.x, z: P.z, done: () => { tx({ t: 'end', k: 'a' }); ending('a'); } }; say('鍵を回している……はやく……！'); sfx('unlock'); return; } sfx('lock'); if (!S.f.exitSeen) { S.f.exitSeen = 1; say('鎖と南京錠。鍵がないと開かない。'); setTimeout(() => { if (mode !== 'play') return; sfx('chime'); cast('chime'); say('「……下校時刻です。残っている生徒は……」', 1); say('だれもいないはずの放送室から、チャイムが流れた。'); wake(true); }, 1600); save(); hud(); } else say(S.ms ? `やっぱり開かない。先に「${need()[0].replace(/^【.*?】/, '').trim()}」だ。` : 'やっぱり開かない。職員室の鍵箱に、昇降口の鍵があるはずだ。'); }, { key: 1, r: 2.1, both: 1 });
}
function useDoor(d) {
  if (d.lock === 'seal') { sfx('lock'); say('板で打ちつけられている。'); if (!S.seen['s_' + d.id]) { S.seen['s_' + d.id] = 1; setTimeout(() => { if (mode !== 'play') return; sfx('bang', d.x, d.z + d.side, d.f, 3); P.jolt = .8; buzz([60, 80, 60]); say('……内側から、だれかがたたいた。'); }, 1100 + Math.random() * 900); } return; }
  if (locked(d)) { if (S.items[d.lock]) { S.items[d.lock] = 0; S.f['u_' + d.lock] = 1; sfx('unlock'); say(`${KEYN[d.lock]}を使った。`); save(); hud(); toggle(d, true); } else { sfx('lock'); say(`鍵がかかっている。${LOCKN[d.lock]}の鍵が必要だ。`); if (d.lock === 'mus' && !S.f.pn) { S.f.pn = 1; setTimeout(() => { sfx('note', 'ラ', .16); say('……中で、ピアノがひとつ鳴った。'); }, 1300); } } return; }
  toggle(d, !d.open);
}
function toggle(d, v) { if (d.open === v) return; d.open = v; sfx('door', d.x, d.z, d.f); tx({ t: 'door', id: d.id, v }); if (P.noise < 4) P.noise = 4; }
function hide(s) { if (!P.hide && taken(s)) return stall(s); if (P.hide) { const h = P.hide; P.hide = null; P.chk = false; P.x = h.x + h.dx * .75; P.z = h.z + h.dz * .75; sfx('door', P.x, P.z); return; } if (boss()) hid(P, s); P.hide = s; hideT = 0; full = cur('full') && !full && Math.random() < .15; P.x = s.x + s.dx * .34; P.z = s.z + s.dz * .34; P.yaw = Math.atan2(-s.dx, -s.dz); P.pitch = 0; P.crouch = false; sfx('door', P.x, P.z); }
// 隠れるところを先生に見られたか
function hid(T, s) { if (en.st !== 'chase' || en.tg !== T) return; if (en.lost < .6 && gap(T) < 6) { en.found = true; tell(T, '……入るところを、見られた！'); } else { en.st = 'search'; en.t = 6; goto(en, s.x + s.dx * 1.2, s.z + s.dz * 1.2, T.f); tell(T, '息をひそめる……。'); } }

// ==== 鍵箱とピアノ ====
const dial = [0, 0, 0, 0], played = [];
$('dials').innerHTML = dial.map((_, i) => `<div><button data-i="${i}" data-v="1" aria-label="${i + 1}けた目を増やす">▲</button><output>0</output><button data-i="${i}" data-v="9" aria-label="${i + 1}けた目を減らす">▼</button></div>`).join('');
$('dials').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; dial[i] = (dial[i] + +b.dataset.v) % 10; $('dials').querySelectorAll('output')[i].textContent = dial[i]; sfx('lock'); };
$('bBoxOk').onclick = () => { if (S.ms === 'digit') { if (dial.join('') !== S.mr.slice(4).join('')) { sfx('lock'); $('boxmsg').textContent = `ちがうようだ。わかっている数字：${misCode()}`; return; } close(); sfx('unlock'); return misSet('mend'); } if (dial.join('') !== '1124') { sfx('lock'); $('boxmsg').textContent = S.notes.includes('news') ? 'ちがうようだ。新聞の「いなくなった夜」の日付は？' : 'ちがうようだ。いつの日付だろう？'; return; } S.f.box = 1; close(); sfx('unlock'); S.items.pri = 1; gain('exit', '昇降口の鍵と、校長室の鍵を手に入れた！'); say('……非常ベルが、ひとりでに鳴りだした。'); sfx('bell'); cast('bell'); P.dark = 2.2; };
$('keys').innerHTML = Object.keys(PF).map(k => `<button data-n="${k}">${k.replace('↑', '')}</button>`).join('');
const press = n => { sfx('note', n); cast('far', n, 4.5, 25.4, 2); played.push(n); if (played.length > 4) played.shift(); $('played').textContent = played.map(x => x.replace('↑', '')).join('　'); if (played.map(x => x[0]).join('') === 'ラドシミ') { S.f.piano = 1; setTimeout(() => { close(); sfx('unlock'); say('最後の音が消えると、ピアノのふたの裏からなにかが落ちた。'); gain('sta', '職員室の鍵を手に入れた！'); }, 900); } else if (played.length === 4) setTimeout(() => { if (modal === 'mPiano' && played.length === 4 && !S.f.piano) { played.length = 0; $('played').textContent = S.notes.includes('log') ? 'ちがうようだ。日誌にあった四つの音は……' : 'ちがうようだ。どこかに手がかりがあるはず'; } }, 700); };
$('keys').onclick = e => { const b = e.target.closest('button'); if (b && !S.f.piano) press(b.dataset.n); };

// ==== 見回りの先生 ====
const HALL = [[1.5, 9.5], [10, 9.5], [16, 9.5], [22.5, 9.5], [30, 9.5], [37, 9.5], [43.5, 9.5], [1.5, 19.5], [8, 19.5], [15, 19.5], [22.5, 19.5], [30, 19.5], [38, 19.5], [43.5, 19.5]];
const ROOMS = [[[1.5, 15], [22.8, 15], [43.3, 15], [15, 15.4], [39, 15], [38, 23], [38, 27], [16, 23.2], [25, 22.3], [16, 7.3], [33, 7.3], [8.3, 6.8], [6, 17], [42, 5]], [[1.5, 15], [22.8, 15], [43.3, 15], [14, 6.8], [23, 6.8], [33, 7.2], [42, 5], [6, 13], [7, 7], [30, 17], [27, 12]], [[1.5, 15], [22.8, 15], [43.3, 15], [14, 6.8], [23, 6.8], [42, 5], [28, 16.6], [6, 23], [15.4, 16.9], [18.8, 16.5]]];
const WAY = ROOMS.flatMap((r, f) => [...HALL, ...r].map(([x, z]) => [x, z, f])), far3 = (x, z, f, T = P) => hyp(x - T.x, z - T.z) + Math.abs(f - T.f) * 12;
const goto = (e, x, z, f = e.f) => { e.path = findPath(e.x, e.z, e.f, x, z, f); return e.path.length > 0; };
function wake(now) { if (S.f.awake || (!now && !S.ms && !S.f.exitSeen && !S.items.sci)) return; S.f.awake = 1; if (boss()) spawn(); if (!now) say('……どこかで、鍵束の鳴る音がする。'); hud(); save(); }
// 次に現れるのは、同じ階の遠くか、となりの階
const pair = () => co?.up ? [P, ...pals().filter(q => q.on)] : [P], anyT = () => { const a = foes(); return a.length ? a[Math.random() * a.length | 0] : P; };
function spawn() { const T = anyT(), L = pair(), near = (w, m) => Math.abs(w[2] - T.f) < 2 && roomAt(w[0], w[1], w[2]) === 'cor' && L.every(t => far3(...w, t) > m); let c = WAY.filter(w => near(w, 20)); if (!c.length) c = WAY.filter(w => near(w, 12)); if (!c.length) c = WAY.filter(w => near(w, 6)); if (!c.length) { const h = WAY.filter(w => roomAt(w[0], w[1], w[2]) === 'cor'), m = w => Math.min(...L.map(t => far3(...w, t))); c = [h.reduce((a, b) => m(b) > m(a) ? b : a)]; } /* 人が散らばっている時は、みんなからいちばん遠い所 */ const b = c[Math.random() * c.length | 0]; for (const q of [P, ...pals()]) { q.det = 0; q.chk = false; } Object.assign(en, { x: b[0], z: b[1], f: b[2], st: 'patrol', path: [], tg: T, wait: 1, stun: 0, calm: 10, found: false, lost: 0, scr: 0, opening: null }); }
function nextWay() { const T = anyT(), far = en.calm > 0, same = !far && Math.random() < spook().same, near = same && Math.random() < spook().near; let c = WAY.filter(([x, z, f]) => { const r = W.rooms[roomAt(x, z, f)]; if (r?.lock && !S.f['u_' + r.lock]) return false; if (Math.abs(f - en.f) > 1) return false; const d = far3(x, z, f, T); return (f !== en.f || hyp(x - en.x, z - en.z) > 4) && (far ? d > 14 : same ? f === T.f && (!near || d < 14) : f !== T.f); }); if (!c.length) c = WAY.filter(w => w[2] === (Math.abs(T.f - en.f) > 1 ? 1 : T.f)).slice(0, 14); const w = c[Math.random() * c.length | 0]; goto(en, ...w); }
// 先生がねらえる相手。1人のときは自分だけ
const foes = () => { const a = []; if (mode === 'play' && !P.down) a.push(P); if (co?.up && !co.cut) for (const q of PL.values()) if (q.on && !q.down && !q.away) a.push(q); return a; };
const readingT = T => T === P ? !!(co && modal) : T.modal, closest = L => L.reduce((a, b) => gap(b) < gap(a) ? b : a);
function enemy(dt) {
  const D = dif(); if (en.st === 'off' || en.hold) return; const L = foes(); if (!L.length) { en.mv = 0; return; }
  if (!L.includes(en.tg)) { if (en.st === 'chase' || en.st === 'check') { en.st = 'search'; en.t = 4; en.path = []; } en.found = false; en.tg = closest(L); } else if (en.st !== 'chase' && en.st !== 'check') en.tg = closest(L);
  en.t -= dt; en.calm -= dt; en.talk -= dt; if (en.stun > 0) { en.stun -= dt; if (en.stun <= 0) { en.st = 'patrol'; en.calm = 12; en.path = []; } return; }
  if (en.scr > 0) { en.scr -= dt; en.mv = 0; en.yaw += angd(en.yaw, Math.atan2(en.tg.x - en.x, en.tg.z - en.z)) * Math.min(1, dt * 14); return; } // 見つけた瞬間、立ちどまって叫ぶ
  for (const T of L) {
    const d = gap(T), los = !T.hide && seesE(en, T, T.crouch), fc = Math.cos(angd(en.yaw, Math.atan2(T.x - en.x, T.z - en.z))), hot = en.st === 'chase' && en.tg === T, rng = (T.light ? 11 : 7.5) * (T.crouch ? .62 : 1) * D.range * (hot ? 1.6 : 1);
    T.vis = los && (d < rng && fc > .3 || d < 1.6) && (hot || !readingT(T)); // 友達とのときは時間が止まらないので、読んでいる間は新しく見つからない
    if (en.st !== 'chase') { T.det = clamp(T.det + (T.vis ? dt * D.det * (d < 4 ? 2 : 1) * (en.calm > 0 ? .5 : 1) : -dt * .45), 0, 1); if (T.det >= 1) { en.tg = T; en.st = 'chase'; en.lost = 0; en.re = 0; en.scr = D.scr; en.path = []; en.opening = null; en.wait = 0; jolt(T, 1.6, .5, [250, 60, 400]); spotted(T); } }
    else if (!hot) { T.det = Math.max(0, T.det - dt * .45); if (T.vis && !en.found && d + 2 < gap(en.tg)) { tell(en.tg, '先生が、ほかの子のほうを向いた。'); en.tg = T; en.lost = 0; en.re = 0; tell(T, '先生が、こっちに向きを変えた！'); } } // 近くに出れば、おとりになれる
    if (T.noise > 0 && en.st !== 'chase' && d < T.noise && en.calm <= 0) { if (en.st !== 'hear') tell(T, '……足音が、こっちに向いた。'); en.st = 'hear'; goto(en, T.x, T.z, T.f); en.t = 9; }
  }
  const T = en.tg, dx = T.x - en.x, dz = T.z - en.z, dist = gap(T);
  let sp = D.patrol * (S.items.exit ? 1.12 : 1);
  if (en.st === 'chase') { sp = D.chase; if (T.vis) { en.lost = 0; en.lx = T.x; en.lz = T.z; en.lf = T.f; } else en.lost += dt * (shaftOf(T.x) || shaftOf(en.x) ? .4 : 1); if (en.found) { en.lx = T.hide ? T.hide.x + T.hide.dx * .8 : T.x; en.lz = T.hide ? T.hide.z + T.hide.dz * .8 : T.z; en.lf = T.f; en.lost = 0; } else if (en.lost < 1.2 && !T.hide) { en.lx = T.x; en.lz = T.z; en.lf = T.f; } en.re -= dt; if (en.re <= 0) { en.re = .3; goto(en, en.lx, en.lz, en.lf); } if (en.lost > 3.2 || (en.lost > .8 && en.f === en.lf && hyp(en.x - en.lx, en.z - en.lz) < .8)) { en.st = 'search'; en.t = 7; en.path = []; } }
  else if (en.st === 'check') { // 隠れ場所の前まで来て、のぞきこむ。中にいれば見つからない
    if (!T.hide) { en.st = 'search'; en.t = 4; } else if (!en.path.length) { en.yaw += angd(en.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 5); const o = en.look; en.look += dt; if (o === 0 || o < 2.7 && en.look >= 2.7) esfx('breath', en.x, en.z, en.f); if (o < 1.9 && en.look >= 1.9) { esfx('rattle', T.x, T.z, T.f); jolt(T, 1, 0, [80, 40, 80, 40, 80]); } if (en.look > 5.4) { en.st = 'patrol'; en.calm = 9; T.det = 0; tell(T, '「……ここには、いないか」', 1); } } }
  else if (en.st === 'search' || en.st === 'hear') { sp *= 1.35; if (!en.path.length && en.wait <= 0) { if (en.st === 'hear') { en.st = 'search'; en.t = 5; } en.wait = .9; const a = Math.random() * 6.3; goto(en, en.x + Math.cos(a) * 2.6, en.z + Math.sin(a) * 2.6); } if (en.t <= 0) { en.st = 'patrol'; en.calm = 9; en.path = []; for (const t of L) t.det = 0; if (dist < 14) tell(T, '「……気のせいか」', 1); } }
  else if (!en.path.length && en.wait <= 0) { nextWay(); en.wait = Math.random() < .4 ? 1.4 : 0; if (en.talk <= 0 && dist < 13) { en.talk = 22; tell(T, ['「……戸締まりを、しなければ」', '「どこにいる……家に、帰りなさい」', '「もう、おそい時間だ……」'][Math.random() * 3 | 0], 1); } }
  for (const H of L) if (H.hide && !en.found && !H.chk && en.f === H.f && (en.st === 'search' && gap(H) < 9 || en.st === 'patrol' && gap(H) < 6 && Math.random() < dt * .15)) { H.chk = true; if (D.sharp || Math.random() < .7) { const h = H.hide; if (goto(en, h.x + h.dx * 1.15, h.z + h.dz * 1.15)) { en.tg = H; en.st = 'check'; en.look = 0; en.wait = 0; tell(H, '……足音が、目の前で止まった。'); } } }
  en.moan -= dt; if (en.moan <= 0) { en.moan = 9 + Math.random() * 12; if (en.st !== 'chase' && en.st !== 'check' && dist < 18) esfx(dist < 6 ? 'breath' : 'moan', en.x, en.z, en.f); }
  en.mv = 0;
  if (en.wait > 0) { en.wait -= dt; if (en.st !== 'chase') en.yaw += Math.sin(en.t * 1.7) * dt * .8; }
  if (en.opening && en.wait <= 0) { const n = P.noise; toggle(en.opening, true); P.noise = n; en.opening = null; } // 歩きだす前に開ける。後にすると同じドアの前で止まり続ける
  if ((en.wait <= 0 || en.st === 'chase' && !en.opening) && en.path.length) {
    while (en.path.length > 1 && lineFree(en, en.path[1])) en.path.shift();
    const q = en.path[0], ex = q.x - en.x, ez = q.z - en.z, l = hyp(ex, ez), ux = ex / (l || 1), uz = ez / (l || 1);
    const d = W.doors.find(d => d.f === en.f && !d.open && segHit(en.x, en.z, en.x + ux * .8, en.z + uz * .8, d.box));
    if (d) { en.wait = en.st === 'chase' ? .55 : .8; en.opening = d; }
    else { const m = Math.min(l, sp * dt); const oz = en.z; en.x += ux * m; en.z += uz * m; crossed(en, oz); en.mv = 1; en.yaw += angd(en.yaw, Math.atan2(ex, ez)) * Math.min(1, dt * 7); if (l < .12 || m >= l) en.path.shift(); en.step -= m; if (en.step <= 0) { const c = en.st === 'chase'; en.step = c ? 1.05 : .75; en.k = !en.k; esfx('estep', en.x, en.z, en.f, c, en.k); if (en.k) esfx('keys', en.x, en.z, en.f); if (c && dist < 6) jolt(T, .3 * (1 - dist / 7)); } }
  }
  for (const T of L) { const g = gap(T), hot = en.st === 'chase' && en.tg === T; if ((hot || g < .6 && !T.hide && !readingT(T)) && g < (hot && en.found ? 1.45 : .95) && (hot && en.found || seesE(en, T))) { caught(T); break; } }
}
// つかまった時に何が起きるかは、先生を動かしている側が決める
function caught(T = P) {
  en.found = false; T.det = 0; const how = S.items.letter ? 'letter' : S.items.omamori ? 'omamori' : 'down';
  if (how === 'letter') { if (co?.up) en.hold = T; } else if (how === 'omamori') { S.items.omamori = 0; stun(); } else if (co?.up) { T.down = T !== P || T.down; spawn(); en.calm = spook().rest; }
  if (T === P) gotMe(how); else { tx({ t: 'got', how }, T.id); if (how !== 'down') hud(); }
}
function gotMe(how) {
  if (P.hide) hide(); if (modal && modal !== 'mLetter') { after = null; close(); } busy = null;
  if (how === 'letter') { mode = 'letter'; en.yaw = Math.atan2(P.x - en.x, P.z - en.z); keys.clear(); open('mLetter'); return; }
  if (how === 'omamori') { S.items.omamori = 0; sayNow('お守りが燃えるように光った！　……今のうちに逃げろ！'); $('fade').style.cssText = 'background:#fff;transition:none;opacity:.9'; setTimeout(() => $('fade').style.cssText = '', 90); save(); hud(); sfx('sting'); return; }
  mode = 'caught'; S.deaths++; S.cp = P.f; if (S.night) S.dead = 1; save(); en.ct = 0; buzz([700]); sfx(killer ? 'scare2' : 'scare'); tx({ t: 'fell' }); keys.clear(); if (document.pointerLockElement) document.exitPointerLock();
}
const stun = () => { en.scr = 0; en.st = 'search'; en.stun = 5; en.path = []; en.hold = null; for (const q of [P, ...pals()]) q.det = 0; };
$('bGive').onclick = () => { tx({ t: 'give' }); give(); };
function give() { if (modal) $(modal).hidden = true; modal = null; after = null; busy = null; P.down = 0; if (co) co.run = false; if (document.pointerLockElement) document.exitPointerLock(); mode = 'cut'; en.cut = 0; $('hud').hidden = true; if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .4); story(['先生は、ふるえる指で封を切った。', '長い、長い沈黙。', '「……そうか。\n　帰れたのか。あの子は」', '先生は、こちらの顔をじっと見た。\n「……よく似ている」', '「もうおそい。\n　気をつけて、帰りなさい」', 'ランタンの火が、ふっと消えた。\n昇降口の鍵が、ひとりでに外れる音がした。'], () => ending('b'), true); }
$('bFlee').onclick = () => { $('mLetter').hidden = true; modal = null; mode = 'play'; if (boss()) stun(); else tx({ t: 'flee' }); say('ふりほどいた！　今のうちに……！'); lockPtr(); };

// ==== 進行 ====
const show = id => { for (const s of ['title', 'story', 'over', 'end', 'load']) $(s).hidden = s !== id; };
let stI = 0, stL = null, stCb = null, stT = 0;
function story(lines, cb, clear) { stL = lines; stI = -1; stCb = cb; show('story'); $('story').style.background = clear ? 'rgba(0,0,0,.45)' : '#000'; stNext(); }
function stNext() { if (!stL) return; const p = $('story').querySelector('p'); if (++stI >= stL.length) { stL = null; show(null); const c = stCb; stCb = null; c(); return; } p.style.opacity = 0; const t = stL[stI]; setTimeout(() => { p.textContent = t; p.style.opacity = 1; }, stI ? 260 : 0); stT = performance.now(); }
$('story').onclick = () => { if (performance.now() - stT > 350) stNext(); };
// つかまったら、その階のどこかで目が覚める
const WAKE = [[18.1, 14.35, 0, Math.PI / 2, '……保健室のベッドのそばで、目が覚めた。'], [27.3, 6.1, 1, Math.PI / 2, '……1年B組の教室で、目が覚めた。'], [0, 0, 2, Math.PI / 2, '……また、この席で目が覚めた。'], [42.35, 1.5, 2, Math.PI, '……トイレの個室で、目が覚めた。'], [33.4, 7.45, 1, 0, '……図書室で、目が覚めた。']];
function placeMe(cp) { const w = WAKE[cp ?? 2]; const seat = w === WAKE[2]; P.x = seat ? W.seat.x + .1 : w[0]; P.z = seat ? W.seat.z + .75 : w[1]; P.f = w[2]; if (co && Net.col) beside(Net.col); P.yaw = w[3]; P.pitch = -.1; P.hide = null; P.crouch = false; P.sta = 1; P.light = true; P.noise = P.jolt = P.dark = P.walk = P.det = P.down = 0; P.chk = false; P.wake = P.held = 0; peek = null; op = []; armT = 0; killer = null; if (w === WAKE[3]) { const s = W.spots.find(s => s.stall && s.f === 2 && !taken(s)); P.hide = s; P.x = s.x + s.dx * .34; P.z = s.z + s.dz * .34; } hideT = 0; inoCut = false; inoReset([0, 0, 0, 18][S.diff] || 28); PH.kind = ''; PH.t = (spook().ph || [99])[0] * .7; creepT = 45; if (!P.hide) collide(P, .26); ev.t = 12; ev.shade = 0; W.shade.visible = false; busy = null; sayQ.length = 0; sayT = 0; }
function resetWorld() { for (const d of W.doors) { d.open = false; d.k = 0; } en.st = 'off'; en.stun = 0; en.hold = null; en.tg = P; for (const q of PL.values()) q.det = 0; sen.g.visible = false; if (S.f.awake && boss()) { spawn(); en.calm = spook().rest; } }
function place() { placeMe(S.cp); resetWorld(); }
function start(cont, made) {
  audio(); if (made) save(); else if (!cont) { S = misPick(setCurse(fresh(+document.querySelector('[name=d]:checked').value))); save(); } document.body.classList.add('shut'); $('fade').style.cssText = '';
  if (co) { placeMe(S.cp); resetWorld(); }
  const go = () => { if (co) placeMe(S.cp); else place(); if (modal) { $(modal).hidden = true; modal = null; } show(null); hud(); $('hud').hidden = false; mode = 'play'; document.body.classList.remove('shut'); lockPtr(); if (!cont) { P.pitch = -.55; en.intro = 2.6; opening(); say('……あれ？'); say(co ? 'みんな、いない。残っているのは、' + KAZU() + 'だけだ。' : START[S.cp ?? 2].say); say(touch ? '左の丸で移動、右側をなぞって見まわす。' : 'WASDで移動、マウスで見まわす、Eで調べる。'); say(P.f ? `ここは${FL(P.f)}だ。左上の矢印をたどれば、階段で下りられる。` : 'ここは1階だ。昇降口は、廊下の東のはし。'); if (co) say(touch ? 'はなれた友達には「呼ぶ」で合図できる。先生にも聞こえる。' : 'はなれた友達にはQキーで合図できる。先生にも聞こえる。'); } else say(WAKE[S.cp ?? 2][4]); };
  cont ? go() : story([...START[S.cp ?? 2].lines, ...(co ? ['「……ねえ、起きて」'] : []), ...(lv() ? [...INTRO, `${DNAME[S.diff]}　今夜の怪異`, ...curseLines()] : []), ...misIntro()], go);
}
// 開いたままの古い画面は、タイトルに来た時に新しい版へ切りかえる
const BUILD = 'yoru-18';
const tally = k => { try { Count[k](); } catch {} }; // 人数をかぞえる。読みこめなくてもゲームは止めない
let freshAt = 0;
// 見はじめた時・もどってきた時・つながった時と、タイトルを開いたままの間は1分ごとに確かめる。読みこむ前に保存分を入れかえ、古い物が混ざらないようにする
const idle = () => mode === 'title' && !co && !modal && !stL;
async function freshen() {
  if (!idle() || performance.now() - freshAt < 5000 && freshAt) return; freshAt = performance.now();
  try {
    const r = await fetch('sw.js', { cache: 'no-store' }), v = r.ok && /yoru-\d+/.exec(await r.text())?.[0]; if (!v || v === BUILD) return;
    const [was, at] = (sessionStorage.getItem('yoru-re') || '').split('|'); if (was === v && Date.now() - at < 120000) return; // 切りかわらない時に、読みこみをくり返さない
    await Promise.all(['./', 'index.html', 'world.js', 'game.js', 'net.js', 'people.js'].map(f => fetch(f, { cache: 'reload' }))); if (!idle()) return; sessionStorage.setItem('yoru-re', v + '|' + Date.now()); location.reload();
  } catch {}
}
setInterval(() => { if (!document.hidden) freshen(); }, 60000); addEventListener('focus', freshen); addEventListener('online', freshen); addEventListener('pageshow', freshen); document.addEventListener('visibilitychange', () => { if (!document.hidden) freshen(); });
function title() { leaveCo(); mode = 'title'; S = S || fresh(1); modal && ($(modal).hidden = true); modal = null; $('hud').hidden = true; show('title'); nightTitle(); freshen(); $('red').style.opacity = 0; $('slit').style.opacity = 0; $('fade').style.cssText = ''; document.body.classList.remove('shut'); const s = load(KEY); $('bCont').hidden = !(s && s.f && (s.notes.length || Object.keys(s.f).length) && !s.done); for (const d of W.doors) { d.open = ['f7', 'd7'].includes(d.id); d.k = d.open ? 1 : 0; } if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .2); if (document.pointerLockElement) document.exitPointerLock(); }
function ending(k) {
  if (co) co.run = false; if (modal) { $(modal).hidden = true; modal = null; } after = null; busy = null; P.down = 0;
  mode = 'end'; $('hud').hidden = true; if (document.pointerLockElement) document.exitPointerLock(); if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .2); S.done = k; save(); sfx('warm'); const m = S.t / 60 | 0, s = String(S.t % 60 | 0).padStart(2, '0');
  $('end').className = 'scr ' + k; $('end').querySelector('h2').textContent = k === 'b' ? 'さようなら、先生' : '脱出成功';
  $('endt').textContent = k === 'b' ? '夜が明けていた。校門の前に、母が立っている。「おそかったね」。母は校舎を見上げて、小さく頭を下げた。母の旧姓は、水無瀬という。' : '冷たい夜の空気を、思いきり吸いこむ。ふり返ると、窓の奥でランタンの明かりがまだ動いていた。先生は今夜も、だれかを探している。';
  if (co?.up) { const k2 = KAZU(), all = PL.size > 1 ? 'みんな' : '二人とも', mom = Net.col === 0; $('endt').textContent = k === 'b' ? (mom ? `夜が明けていた。校門の前に、母が立っている。「${all}、おそかったね」。母は校舎を見上げて、小さく頭を下げた。母の旧姓は、水無瀬という。` : `夜が明けていた。校門の前に、友達の母が立っている。「${all}、おそかったね」。その人は校舎を見上げて、小さく頭を下げた。旧姓は、水無瀬というらしい。`) : `${k2}で、冷たい夜の空気を思いきり吸いこむ。ふり返ると、窓の奥でランタンの明かりがまだ動いていた。先生は今夜も、だれかを探している。`; }
  const n = noteKeys().length, rows = [['ミッション', MIS[S.ms || 'key'].name], ['結末', k === 'b' ? '真の結末（2/2）' : 'もうひとつの結末がある（1/2）'], ['時間', `${m}分${s}秒`], ['見つけた記録', `${S.notes.length} / ${n}`], ['つかまった回数', `${S.deaths}回`]]; $('end').querySelector('dl').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); show('end');
}
$('bNew').onclick = () => { tally('start'); start(false); }; $('bCont').onclick = () => { const s = noYabai(load(KEY)); if (!s) return; S = s; tally('start'); start(true); };
$('bRetry').onclick = () => { if (S.night) return nightNew(); tx({ t: 'retry', cp: S.cp }); start(true); }; $('bOverQ').onclick = $('bEnd').onclick = title; $('bQuit').onclick = () => { save(); title(); };
$('bNoteX').onclick = close; document.querySelectorAll('[data-x]').forEach(b => b.onclick = close);
$('bPause').onclick = () => mode === 'play' && !modal && open('mPause'); $('bMap').onclick = () => mode === 'play' && !modal && map(); $('bNotes').onclick = () => mode === 'play' && !modal && list();
$('ctl').textContent = touch ? '左の丸：移動／右側をなぞる：見まわす／緑のボタン：調べる。走ると足音でばれます。しゃがむと見つかりにくくなります。' : 'WASD：移動／マウス・左右キー：見まわす／E・クリック：調べる／Shift：走る／C：しゃがむ／F：ライト／M：地図／N：記録。走ると足音でばれます。しゃがむと窓の下に隠れられます。';
for (const [id, k] of [['rB', 'b'], ['rS', 's'], ['rV', 'v']]) { $(id).value = opt[k]; $(id).oninput = e => { opt[k] = +e.target.value; store(SET, opt); if (out) out.gain.value = opt.v; }; }
function list() { $('mList').querySelector('h2').textContent = S.night ? '今夜の怪異' : '見つけた記録'; if (S.night) { nightList(); return open('mList'); } $('list').innerHTML = (lv() ? `<p style="margin:0 0 10px;white-space:pre-line">${['【いのこり　名簿の四十一番】\n見ているあいだは動けない。', ...curseLines()].join('\n')}</p>` : '') + noteKeys().map(k => S.notes.includes(k) ? `<button class="go sub" style="margin:0 0 6px" data-k="${k}">${NOTES[k][0]}</button>` : `<p style="margin:0 0 6px;color:var(--dim);padding:6px 20px">？？？</p>`).join(''); $('list').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { close(); note(b.dataset.k); } }; open('mList'); }
let mapF = 0;
function map() { if (cur('map')) { sfx('paper'); return say('地図は、まっ黒に塗りつぶされている。'); } open('mMap'); drawMap(P.f); }
$('mapf').onclick = e => { const b = e.target.closest('button'); if (b) drawMap(+b.dataset.f); };
function drawMap(F) {
  mapF = F; $('mapf').innerHTML = [2, 1, 0].map(f => `<button data-f="${f}" class="${f === F ? 'on' : ''}">${FL(f)}${f === P.f ? '（いまここ）' : ''}</button>`).join('');
  const c = $('mapc'), g = c.getContext('2d'), k = 23.4, font = '"Zen Kaku Gothic New",sans-serif'; g.fillStyle = '#0c241d'; g.fillRect(0, 0, c.width, c.height); g.save(); g.translate(173, 16); g.fillStyle = '#1d4a3c'; g.fillRect(0, 0, 45 * k, (F ? 21 : 29) * k); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, z] of [[-6, 18], [45, 8]]) { g.fillStyle = '#2b6450'; g.fillRect(x * k, z * k, 6 * k, 3 * k); g.strokeStyle = '#eef2e6'; g.lineWidth = 3; g.strokeRect(x * k, z * k, 6 * k, 3 * k); g.fillStyle = '#eef2e6'; g.font = `700 34px ${font}`; g.fillText('階段', (x + 3) * k, (z + 1.5) * k); }
  for (const r of Object.values(W.rooms)) { if (r.f !== F) continue; const seal = r.lock === 'seal', lk = r.lock && !S.f['u_' + r.lock], w = (r.x1 - r.x0) * k, h = (r.z1 - r.z0) * k, x = (r.x0 + r.x1) / 2 * k, z = (r.z0 + r.z1) / 2 * k; g.fillStyle = r.id === 'hall' ? '#2f7a5c' : seal ? '#0a1512' : lk ? '#4a2f2a' : '#12352b'; g.fillRect(r.x0 * k, r.z0 * k, w, h); g.strokeStyle = '#eef2e6'; g.lineWidth = 3; g.strokeRect(r.x0 * k, r.z0 * k, w, h); g.fillStyle = seal ? '#7d8f86' : '#eef2e6'; g.font = `700 36px ${font}`; g.fillText(r.name, x, z - (lk ? 16 : 0), w - 12); if (lk) { g.font = `26px ${font}`; g.fillStyle = seal ? '#7d8f86' : '#ffb3a3'; g.fillText(seal ? '入れない' : '鍵', x, z + 24); } }
  for (const d of W.doors) if (d.f === F) { g.fillStyle = d.lock === 'seal' ? '#55625c' : locked(d) ? '#ff8a75' : '#49d18d'; g.fillRect((d.x - .6) * k, d.z * k - 5, 1.2 * k, 10); } if (!F) { g.fillStyle = '#49d18d'; g.fillRect(36.4 * k, 29 * k - 7, 3.2 * k, 14); }
  if (co?.up) for (const q of PL.values()) if (q.on && q.f === F) { g.fillStyle = q.down ? '#ff8a75' : COL[q.col][1]; g.beginPath(); g.arc(q.x * k, q.z * k, 14, 0, 7); g.fill(); g.strokeStyle = '#04140c'; g.lineWidth = 3; g.stroke(); g.font = `700 28px ${font}`; g.fillText(PL.size > 1 ? COL[q.col][0] : '友達', q.x * k, q.z * k - 30); }
  if (F === P.f) { g.translate(P.x * k, P.z * k); g.rotate(-P.yaw); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -24); g.lineTo(16, 17); g.lineTo(0, 8); g.lineTo(-16, 17); g.fill(); } g.restore();
}

// ==== 操作 ====
const keys = new Set(), stick = { x: 0, y: 0, id: null }, look = { id: null, x: 0, y: 0 }; let run = false, lastUnlock = 0, focus = null;
const lockPtr = () => { if (touch) return; try { $('c').requestPointerLock?.()?.catch?.(() => {}); } catch {} };
const turn = (dx, dy, k) => { if (mode !== 'play' || modal) return; P.yaw -= dx * k * opt.s; P.pitch = clamp(P.pitch - dy * k * opt.s, -1.3, 1.3); };
const interact = () => { if (mode !== 'play' || modal || busy) return; if (P.down) return callPal(); if (P.hide) return hide(); if (!focus) return; if (focus.kind === 'hide') hide(focus); else if (focus.kind === 'pal') { const q = focus.q; busy = { t: 0, d: 2.5, x: P.x, z: P.z, done: () => { tx({ t: 'up' }, q.id); q.down = false; say(`${nm(q)}を助け起こした。`); sfx('pick'); } }; } else if (focus.kind === 'door') useDoor(focus.d); else focus.act(); };
addEventListener('keydown', e => { if (e.target.type === 'range') return; const k = e.code; if (/Arrow|Space/.test(k)) e.preventDefault();
  if (stL && (k === 'Enter' || k === 'Space' || k === 'KeyE')) { if (!e.repeat) $('story').onclick(); return; }
  if (modal === 'mRoom') { if (!e.repeat) roomKey(e); return; }
  if (modal) { if (!e.repeat && (k === 'Escape' || (modal === 'mNote' && (k === 'KeyE' || k === 'Space')) || (modal === 'mMap' && k === 'KeyM') || (modal === 'mList' && k === 'KeyN'))) close(); return; }
  if (mode !== 'play' || e.repeat) return; keys.add(k);
  if (k === 'KeyE' || k === 'Space' || k === 'Enter' && e.target === document.body) interact(); else if (k === 'KeyC' || k === 'ControlLeft') P.crouch = !P.crouch && !P.hide; else if (k === 'KeyF') { P.light = !P.light; sfx('lock'); } else if (k === 'KeyQ') callPal(); else if (k === 'KeyM') map(); else if (k === 'KeyN') list(); else if (k === 'Escape' || k === 'KeyP') open('mPause'); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !modal && document.hasFocus()) open('mPause'); });
document.addEventListener('mousemove', e => { if (document.pointerLockElement) turn(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200), .0022); });
const setTouch = v => { touch = v; document.body.classList.toggle('touch', v); };
$('c').addEventListener('pointerdown', e => { if (mode !== 'play' || modal) return; if (e.pointerType !== 'mouse') { setTouch(true); if (e.clientX < innerWidth * .42 && e.clientY > innerHeight * .35 && stick.id === null) { stick.id = e.pointerId; mvStick(e); } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); $('c').setPointerCapture(e.pointerId); } else { if (document.pointerLockElement) interact(); else { Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY }); $('c').setPointerCapture(e.pointerId); if (touch) setTouch(false); lockPtr(); } } });
const mvStick = e => { const b = $('stick').getBoundingClientRect(); let x = (e.clientX - b.left - 60) / 50, y = (e.clientY - b.top - 60) / 50; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('stick').firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
$('c').addEventListener('pointermove', e => { if (e.pointerId === stick.id) mvStick(e); else if (e.pointerId === look.id && !document.pointerLockElement) { turn(e.clientX - look.x, e.clientY - look.y, .0052); look.x = e.clientX; look.y = e.clientY; } });
const up = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; } if (e.pointerId === look.id) look.id = null; }; $('c').addEventListener('pointerup', up); $('c').addEventListener('pointercancel', up);
$('act').onclick = interact; $('bLight').onclick = () => { P.light = !P.light; sfx('lock'); }; $('bCrouch').onclick = () => { P.crouch = !P.crouch && !P.hide; }; $('bRun').onclick = () => { run = !run; }; $('bCall').onclick = () => callPal();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !modal) open('mPause'); AC?.suspend(); } else AC?.resume(); coAway(document.hidden); });

// ==== 友達と遊ぶ（2〜4人） ====
// 部屋の中心の人が先生を動かし、持ち物・記録・進み具合・ドアはおたがいに送り合って合わせる。
// 通信が切れている間は、それぞれが自分の画面で先生を動かして続けられる。中心の人が抜けたら、残った人のひとりが引きつぐ（net.js）。
let torch = null;
const COL = [['赤', '#ff6b5e', 0xb02a22], ['青', '#6fb1ff', 0x2b62c4], ['黄', '#ffd76a', 0xd6a21e], ['緑', '#5fdc97', 0x23905a]], KAZU = () => ['一人', '二人', '三人', '四人'][PL.size] || 'みんな';
const nm = q => PL.size > 1 ? `友達（${COL[q.col][0]}）` : '友達', byId = id => PL.get(id) || null;
const boss = () => !co || !co.up || (co.host ? !(co.wait > 0) : co.cut), tx = (m, to) => { if (co?.up) Net.send(m, to); };
const SND = new Set(['estep', 'keys', 'breath', 'moan', 'rattle', 'bell', 'chime', 'far']), cast = (n, ...a) => tx({ t: 'snd', n, a }), esfx = (n, ...a) => { sfx(n, ...a); cast(n, ...a); };
const tell = (T, x, w) => T === P ? say(x, w) : tx({ t: 'say', x, w: w ? 1 : 0 }, T.id);
const jolt = (T, j, d = 0, b = 0) => { if (T !== P) return tx({ t: 'jolt', j, d, b }, T.id); P.jolt = Math.max(P.jolt, j); P.dark = Math.max(P.dark, d); if (b) buzz(b); };
const spotted = T => { const id = T === P ? Net.me : T.id; tx({ t: 'seen', id }); seen(id); };
function seen(id) { if (id === Net.me) { sfx('found'); sayNow('「……まだ、残っているのか」', 1); } else { const q = byId(id); if (!q) return; sfx('scream', en.x, en.z, en.f); sayNow(`${nm(q)}が見つかった！`); } }
const missing = () => co?.up && !co.cut ? pals().filter(q => q.on && !q.away && (q.down || q.f !== 0 || roomAt(q.x, q.z, 0) !== 'hall')) : []; // 出口にまだ来ていない友達
// 同じ場所で目が覚める時、重ならないように、まわりの空いた所へ順番に立つ。計算はどの端末でも同じ結果になる
function beside(n) {
  const rm = roomAt(P.x, P.z, P.f), c = [], out = [[P.x, P.z]]; for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) { const x = P.x + a * .56, z = P.z + b * .5, d = hyp(x - P.x, z - P.z); if (d > .8 && roomAt(x, z, P.f) === rm) { const q = { x, z, f: P.f }; collide(q, .3); if (hyp(q.x - x, q.z - z) < .01 && free(at(x, z, P.f))) c.push([x, z, d]); } }
  c.sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]); for (const q of c) { if (out.length > n) break; if (out.every(o => hyp(o[0] - q[0], o[1] - q[1]) > .8) && findPath(P.x, P.z, P.f, q[0], q[1], P.f).length) out.push(q); } const q = out[n] || out[out.length - 1]; P.x = q[0]; P.z = q[1];
}
const EST = ['off', 'patrol', 'hear', 'search', 'chase', 'check'], r2 = v => Math.round(v * 100) / 100, num = (v, d = 0) => typeof v === 'number' && isFinite(v) ? v : d, floorOf = v => clamp(num(v) | 0, 0, 2);
const wireEn = () => ({ e: packEn(), g: en.tg === P ? Net.me : en.tg.id, d: Object.fromEntries(pals().map(q => [q.id, r2(q.det)])) });
const packEn = () => [en.f, r2(en.x), r2(en.z), r2(en.yaw), EST.indexOf(en.st), en.mv || 0, r2(en.scr), r2(en.stun), 0, 0, r2(en.look || 0), en.path.length ? 0 : 1, r2(en.lost), r2(en.calm)];
function readEn(w) { const e = w?.e; if (!Array.isArray(e) || e.length < 14 || e.some(v => typeof v !== 'number' || !isFinite(v))) return; Object.assign(en, { f: floorOf(e[0]), x: e[1], z: e[2], yaw: e[3], st: EST[e[4]] || 'off', mv: e[5], scr: e[6], stun: e[7], tg: w.g === Net.me ? P : byId(w.g) || NOONE, look: e[10], path: e[11] ? [] : [0], lost: e[12], calm: e[13] }); P.det = clamp(num(w.d?.[Net.me]), 0, 1); }
const takeOver = () => { en.path = []; en.opening = null; en.found = false; en.wait = .4; en.re = 0; en.lx = en.x; en.lz = en.z; en.lf = en.f; en.hold = mode === 'letter' ? P : null; }; // 先生を動かす役を引きつぐ
// ---- 進み具合を合わせる。持ち物は「無い→持っている→使った」の順にしか進まないので、進んでいるほうに合わせればよい ----
const MINE = new Set(['grab', 'left', 'behind', 'doll', 'pat', 'pn']), okKey = k => /^(?!__)\w{1,12}$/.test(k), only = (o, no) => Object.fromEntries(Object.keys(o).filter(k => !no?.has(k)).map(k => [k, o[k] ? 1 : 0]));
const shared = () => ({ g: S.gid, items: only(S.items), f: only(S.f, MINE), seen: only(S.seen), notes: S.notes });
const wire = () => ({ ...shared(), t: S.t, deaths: S.deaths, diff: S.diff, curse: S.curse, r: S.r, cp: S.cp ?? 2, ms: S.ms, mr: S.mr });
function merge(o, quiet, who = '友達') {
  if (!o || typeof o !== 'object' || o.g !== S.gid) return; let ch = false; const it = o.items || {}, f = o.f || {}, tellq = t => quiet || say(t);
  for (const k in KEYN) { const a = S.items[k], b = it[k]; if (b === 0 && a !== 0) { S.items[k] = 0; ch = true; } else if (b === 1 && a === undefined) { S.items[k] = 1; ch = true; if (!quiet) sfx('pick'); tellq(`${who}が${KEYN[k]}を見つけた！`); } }
  for (const n of Array.isArray(o.notes) ? o.notes : []) if (Object.hasOwn(NOTES, n) && !S.notes.includes(n)) { S.notes.push(n); ch = true; tellq(`${who}が「${NOTES[n][0]}」を見つけた。「記録」で読める。`); }
  for (const k of Object.keys(f).slice(0, 80)) if (okKey(k) && f[k] && !MINE.has(k) && !S.f[k]) {
    S.f[k] = 1; ch = true; if (k.startsWith('u_') && LOCKN[k.slice(2)]) { if (!quiet) sfx('unlock'); tellq(`${who}が${LOCKN[k.slice(2)]}の鍵を開けた。`); }
    if (k === 'awake' && !quiet) { if (boss()) spawn(); if (!S.f.exitSeen && !f.exitSeen) say('……どこかで、鍵束の鳴る音がする。'); }
    if (S.ms && /^(m\d|d\d|mend)$/.test(k)) { tellq(`${who}が${k === 'mend' ? '最後のしかけを動かした！' : k[0] === 'd' ? '忘れ物をとどけた！' : MIS[S.ms].co + '！'}`); if (k === 'mend' && modal === 'mBox') close(); }
    if (k === 'piano' && modal === 'mPiano' || k === 'box' && modal === 'mBox') close();
  }
  for (const k of Object.keys(o.seen || {}).slice(0, 80)) if (okKey(k) && !S.seen[k]) { S.seen[k] = 1; ch = true; }
  S.t = Math.max(S.t, num(o.t)); S.deaths = Math.max(S.deaths, num(o.deaths) | 0); if (ch) { save(); hud(); }
}
function setDoors(a) { if (Array.isArray(a)) for (const d of W.doors) d.open = a.includes(d.id); }
// ---- 受け取る ----
function place1(Q, p) {
  if (!Array.isArray(p) || p.length < 9 || p.some(v => typeof v !== 'number' || !isFinite(v))) return; Q.raw = p; const b = p[6], h = p[7] >= 0 && W.spots[p[7]]?.kind === 'hide' ? W.spots[p[7]] : null, was = Q.hide, on = !!(b & 1);
  if (h && !was && boss() && co.run) hid(Q, h); if (h !== was) Q.chk = false; const jump = !Q.on && on;
  Object.assign(Q, { on, f: floorOf(p[0]), x: p[1], z: p[2], yaw: p[3], pitch: p[4], mv: p[5], crouch: !!(b & 2), light: !!(b & 4), modal: !!(b & 8), down: !!(b & 16), run: !!(b & 32), away: !!(b & 64), hide: h, noise: p[8] }); if (jump) snap(Q);
}
function got(m) {
  if (!co) return; const q = byId(m.from);
  if (m.t === 'ps' && !co.host) { if (m.from !== Net.hub || !Array.isArray(m.a)) return; co.cut = false; for (const e of m.a) if (Array.isArray(e) && byId(e[0])) place1(byId(e[0]), e[1]); if (m.w) readEn(m.w); return; }
  if (!q) return;
  if (m.t === 'p') { if (co.host) place1(q, m.p); }
  else if (m.t === 's') { if (co.run) merge(m.s, false, nm(q)); }
  else if (m.t === 'start' && !co.host && m.from === Net.hub) {
    if (co.run && S.gid === m.s?.g) { merge(m.s, false, nm(q)); setDoors(m.doors); return; } // つなぎ直しただけ
    S = fresh(clamp(num(m.s?.diff, 1) | 0, 0, 3)); S.gid = String(m.s?.g).slice(0, 20); if (misOk(m.s?.ms, m.s?.mr)) { S.ms = m.s.ms; S.mr = m.s.mr.slice(); } if (Array.isArray(m.s?.curse)) S.curse = m.s.curse.filter(k => Object.hasOwn(CURSE, k)).slice(0, 4); merge({ ...m.s, g: S.gid }, true); S.cp = clamp(num(m.s?.cp, 2) | 0, 0, 4); if (Array.isArray(m.s?.r)) S.r = [floorOf(m.s.r[0]), floorOf(m.s.r[1])]; begin(!!m.cont); setDoors(m.doors);
  } else if (m.t === 'say' && typeof m.x === 'string') (m.now ? sayNow : say)(m.x.slice(0, 80), m.w);
  else if (m.t === 'seen') seen(m.id);
  else if (m.t === 'fell') { q.down = true; sfx('scream', q.x, q.z, q.f); sayNow(`${nm(q)}がつかまった！　助けに行こう。`); }
  else if (m.t === 'snd') { if (SND.has(m.n) && Array.isArray(m.a)) sfx(m.n, ...m.a.slice(0, 5)); }
  else if (m.t === 'jolt') jolt(P, clamp(num(m.j), 0, 2), clamp(num(m.d), 0, 2), Array.isArray(m.b) ? m.b.slice(0, 6).map(v => clamp(num(v), 0, 800)) : 0);
  else if (m.t === 'door') { const d = W.doors.find(d => d.id === m.id); if (d && d.lock !== 'seal' && d.open !== !!m.v) { d.open = !!m.v; sfx(m.b ? 'bang' : 'door', d.x, d.z, d.f); } }
  else if (m.t === 'got') { if (mode === 'play' && ['letter', 'omamori', 'down'].includes(m.how)) gotMe(m.how); }
  else if (m.t === 'flee') { if (boss() && en.hold === q) stun(); }
  else if (m.t === 'give') { if (co.run) give(); }
  else if (m.t === 'end') { if (co.run && m.k === 'a') ending('a'); }
  else if (m.t === 'over') { if (mode === 'play' || mode === 'caught') { if (modal) { after = null; close(); } over(); } }
  else if (m.t === 'retry') { if (co.run) { S.cp = clamp(num(m.cp, 2) | 0, 0, 4); if (modal) { $(modal).hidden = true; modal = null; } start(true); } }
  else if (m.t === 'up') { if (P.down) { P.down = 0; sayNow(`${nm(q)}が助け起こしてくれた！`); sfx('pick'); } }
  else if (m.t === 'come') say(nm(q) + 'が昇降口で待っている。いっしょに出よう！');
  else if (m.t === 'call') { sfx('call', q.x, q.z, q.f); q.callT = 4; say(q.down ? `${nm(q)}「助けて……！」` : `${nm(q)}「おーい、こっち！」`); }
  else if (m.t === 'away') { q.away = !!m.v; if (m.from === Net.hub && !co.host) { if (q.away) { takeOver(); co.cut = true; } else if (co.cut) { tx({ t: 'take', w: wireEn() }, Net.hub); co.cut = false; } } } // 中心の人の画面が閉じている間は中継も止まるので、それぞれで進める
  else if (m.t === 'take' && co.host && co.wait > 0) { readEn(m.w); takeOver(); co.wait = 0; }
}
const coAway = v => { if (!co) return; co.hid = v; tx({ t: 'away', v }); if (!v && co.host && co.up) co.wait = 1.5; };
// ---- 送る・毎コマの処理 ----
function coTick(dt) {
  if (co.wait > 0 && (co.wait -= dt) <= 0) takeOver(); for (const q of PL.values()) if (q.callT > 0) q.callT -= dt;
  const inn = mode === 'play' || mode === 'caught' || mode === 'letter';
  if (mode === 'play' && P.down > 0) { if (!co.up) P.down = Math.min(P.down, 4); P.down -= dt; if (P.down <= 0) { placeMe(P.f); say(WAKE[P.f][4]); } }
  $('dn').hidden = !(mode === 'play' && P.down > 0); if (P.down > 0) $('dnt').textContent = Math.ceil(P.down);
  if (co.up) {
    co.t1 += dt; co.t2 += dt;
    if (co.t1 > .066) {
      co.t1 = 0; const b = (inn ? 1 : 0) | (P.crouch ? 2 : 0) | (P.light && !(P.dark > .5) ? 4 : 0) | (modal ? 8 : 0) | (P.down || mode === 'caught' ? 16 : 0) | (P.noise > 6 ? 32 : 0) | (co.hid ? 64 : 0), p = [P.f, r2(P.x), r2(P.z), r2(P.yaw), r2(P.pitch), P.still === 0 && !P.hide ? 1 : 0, b, P.hide ? W.spots.indexOf(P.hide) : -1, r2(P.noise)];
      if (!co.host) Net.send({ t: 'p', p }, null, true); else Net.send({ t: 'ps', a: [[Net.me, p], ...pals().filter(q => q.raw).map(q => [q.id, q.raw])], ...(co.run && boss() ? { w: wireEn() } : {}) }, null, true);
    }
    if (co.t2 > .25 && co.run) { co.t2 = 0; const s = shared(), j = JSON.stringify(s); if (j !== co.sent) { co.sent = j; tx({ t: 's', s: wire() }); } }
  }
  for (const q of PL.values()) { const o = q.ph; ease(q, dt); if (q.on && q.mv && !q.down && !q.away) { q.ph += dt * (q.run ? 11.5 : q.crouch ? 5 : 7.6); if (Math.floor(o / Math.PI) !== Math.floor(q.ph / Math.PI) && !q.crouch) sfx('pstep', q.x, q.z, q.f, q.run); } }
  if (mode === 'play') palHud();
}
function palHud() {
  const box = $('pals'), L = pals().filter(q => q.on), n = L.length + (co.note ? 1 : 0); while (box.children.length > n) box.lastChild.remove(); while (box.children.length < n) { const d = document.createElement('div'); d.append(document.createElement('i'), document.createElement('span')); box.append(d); }
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  L.forEach((Q, i) => {
    const el = box.children[i], [a, t] = el.children, hunted = en.st === 'chase' && en.tg === Q, c = Q.down || hunted ? 'bad' : Q.callT > 0 && Math.sin(tm * 12) > 0 ? 'hey' : ''; if (el.className !== c) el.className = c; a.style.color = c ? '' : COL[Q.col][1]; const same = Q.f === P.f; set(a, same ? '↑' : '●');
    a.style.transform = same ? `rotate(${-angd(P.yaw + Math.PI, Math.atan2(Q.x - P.x, Q.z - P.z))}rad)` : ''; const rm = W.rooms[roomAt(Q.x, Q.z, Q.f)]?.name || (shaftOf(Q.x) ? '階段' : '廊下');
    set(t, `${PL.size > 1 ? COL[Q.col][0] : '友達'}　${FL(Q.f)} ${rm}${same ? ` ${Math.round(hyp(Q.x - P.x, Q.z - P.z))}m` : ''}${Q.away ? '（画面をはなれている）' : Q.down ? '　動けない！' : hunted ? '　追われている！' : Q.hide ? '（隠れている）' : ''}`);
  });
  if (co.note) { const el = box.lastChild; el.className = ''; set(el.children[0], ''); set(el.children[1], co.note); }
}
const snap = e => { e.vx = e.x; e.vz = e.z; e.vy = levelOf(e); e.vyaw = e.yaw; };
function ease(e, dt) { if (hyp(e.x - e.vx, e.z - e.vz) > 3) return snap(e); const k = 1 - Math.exp(-dt * 13); e.vx += (e.x - e.vx) * k; e.vz += (e.z - e.vz) * k; e.vy += (levelOf(e) - e.vy) * k; e.vyaw += angd(e.vyaw, e.yaw) * k; }
function drawPals(near) {
  let lit = null, ld = 1e9; for (const Q of PL.values()) {
    if (!Q.m) Q.m = buildFriend(scene, COL[Q.col][2]); const m = Q.m, on = co?.up && Q.on && !Q.hide && mode !== 'title' && (Q.f === P.f || Math.abs(Q.f - P.f) === 1 && near && shaftOf(Q.vx) > 0); m.g.visible = !!on; if (!on) continue;
    m.g.position.set(Q.vx, Q.vy, Q.vz); m.g.rotation.y = Q.vyaw + Math.PI; m.pose(Q.ph, Q.mv, Q.crouch, Q.down, Q.pitch, Q.light);
    const d = hyp(Q.x - P.x, Q.z - P.z); if (Q.light && !Q.down && d < ld && (roomAt(Q.x, Q.z, Q.f) === roomAt(P.x, P.z, P.f) || seesE(P, Q))) { ld = d; lit = Q; }
  }
  // 友達の明かりは1つだけ用意して、見えている中でいちばん近い友達に持たせる（明かりを増やすと、スマホで重くなる）
  if (torch.q !== lit) { torch.l.intensity *= .6; if (torch.l.intensity < .1 || !torch.q) torch.q = lit; } else torch.l.intensity += ((lit ? 1.25 : 0) - torch.l.intensity) * .2;
  const q = torch.q; if (q && PL.has(q.id)) { const s = Math.sin(q.vyaw), c = Math.cos(q.vyaw), y = q.vy + q.m.body.position.y + .45; torch.l.position.set(q.vx - s * .35 + c * .2, y, q.vz - c * .35 - s * .2); torch.l.target.position.set(q.vx - s * 5, y - .1 + Math.tan(clamp(q.pitch, -1, 1)) * 5, q.vz - c * 5); } else { torch.q = null; torch.l.intensity = 0; }
}
function callPal() { if (!co?.up || mode !== 'play' || modal || co.calls > performance.now()) return; co.calls = performance.now() + 1500; tx({ t: 'call' }); sfx('call', P.x, P.z, P.f); P.noise = Math.max(P.noise, 6); }
// つかまったあと。友達が無事なら、その場で助けを待つ
function coDown() {
  $('fade').style.cssText = ''; if (co.cut || !co.up || !pals().some(q => q.on && !q.down && !q.away)) { tx({ t: 'over' }); return over(); }
  mode = 'play'; killer = null; inoReset(45); P.down = 40; P.det = 0; P.pitch = -.1; $('hud').hidden = false; $('red').style.opacity = 0; lockPtr(); sayNow('体が動かない……。友達が助けに来るのを待とう。');
}
// ---- 部屋 ----
let pin = '', roomSt = '';
const WHY = { none: 'その合言葉の部屋が見つからない。数字と、友達が部屋を開いたままかを確かめて。', full: 'その部屋には、もう4人いる。', net: '通信できなかった。電波を確かめて、もう一度ためして。', timeout: '友達の端末とつながらなかった。みんな同じWi-Fiにするか、別の回線でためして。' };
const inviteUrl = () => location.origin + location.pathname.replace(/index\.html$/, '') + '#r=' + Net.code;
function room(st, arg) {
  if (modal !== 'mRoom') { if (mode !== 'title') return; open('mRoom'); } roomSt = st; const q = $('roomb'), H = { menu: '友達と遊ぶ', making: '部屋を作っています…', room: '友達に伝える合言葉', join: '合言葉を入れる', link: '友達の部屋に入る', joining: 'つないでいます…', wait: '部屋に入った！', fail: 'つながらなかった' }; $('roomh').textContent = H[st]; q.replaceChildren();
  const p = (t, c) => { const e = document.createElement('p'); e.textContent = t; if (c) e.className = c; q.append(e); return e; }, b = (t, f, sub) => { const e = document.createElement('button'); e.className = 'go' + (sub ? ' sub' : ''); e.textContent = t; e.onclick = f; q.append(e); return e; };
  if (st === 'menu') { p('同じ校舎に、友達と閉じ込められる。2人から4人まで。鍵や記録はみんなで共有。つかまっても、友達が助け起こせる。'); b('部屋を作る', () => { audio(); room('making'); Net.create(); }); b('合言葉で入る', () => { audio(); pin = ''; room('join'); }, 1); }
  const who = () => { const d = document.createElement('div'); d.id = 'who'; for (const [c, t] of [[Net.col, 'あなた'], ...pals().map(q => [q.col, '友達'])].sort((a, b) => a[0] - b[0])) { const e = document.createElement('span'); e.textContent = `${COL[c][0]}　${t}`; e.style.borderColor = COL[c][1]; d.append(e); } q.append(d); };
  if (st === 'room') {
    p(Net.code, 'code'); who(); const o = load(KEY2), can = o && o.f && o.items && Array.isArray(o.notes) && (o.notes.length || Object.keys(o.f).length) && !o.done;
    if (!PL.size) p('友達が「友達と遊ぶ」からこの数字を入れるか、リンクを開くと入れる。この画面のまま待っていて。'); else { p(`${PL.size + 1 < Net.MAX ? '4人まで入れる。' : ''}むずかしさは「${DNAME[+document.querySelector('[name=d]:checked').value]}」。始まったら、設定や記録を開いても時間は止まらない。`); b(`${PL.size + 1}人で始める`, () => hostStart(false)); if (can) b('前の続きから', () => hostStart(true), 1); }
    b('招待リンクを送る', invite, PL.size > 0);
  }
  if (st === 'join') { p(pin.padEnd(5, '・'), 'code'); const k = document.createElement('div'); k.id = 'pin'; for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) { const e = document.createElement('button'); e.textContent = n; e.onclick = () => typePin(String(n)); k.append(e); } q.append(k); b('1文字消す', () => typePin(''), 1); }
  if (st === 'link') { p(arg, 'code'); pin = arg; p('友達に招待されています。イヤホン推奨。大きな音とびっくりする場面があります。'); b('この部屋に入る', () => { audio(); room('joining'); Net.join(pin); }); }
  if (st === 'wait') { who(); p('部屋を作った友達が始めるのを待っています。始まったら、設定や記録を開いても時間は止まらない。'); }
  if (st === 'fail') { p(WHY[arg] || WHY.net); b('もう一度', () => pin ? room('join') : room('menu')); }
  b(st === 'menu' ? 'とじる' : 'やめる', roomX, 1);
}
const typePin = n => { if (roomSt !== 'join') return; pin = n ? (pin + n).slice(0, 5) : pin.slice(0, -1); sfx('lock'); if (pin.length === 5) { room('joining'); Net.join(pin); } else room('join'); };
const roomX = () => { Net.leave(); co = null; PL.clear(); pin = ''; if (modal === 'mRoom') { $('mRoom').hidden = true; modal = null; } if (location.hash) history.replaceState(null, '', location.pathname + location.search); };
const roomKey = e => { if (e.code === 'Escape') roomX(); else if (roomSt === 'join' && /^\d$/.test(e.key)) typePin(e.key); else if (roomSt === 'join' && e.key === 'Backspace') typePin(''); };
async function invite(e) {
  const url = inviteUrl(), el = e.currentTarget; if (touch && navigator.share) { try { await navigator.share({ title: '夜の学校', text: `夜の学校で、いっしょに脱出しよう。合言葉は ${Net.code}`, url }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); el.textContent = 'リンクをコピーした。友達に送って'; } catch { const i = document.createElement('input'); i.readOnly = true; i.value = url; i.id = 'url'; el.replaceWith(i); i.select(); }
}
function hostStart(cont) {
  if (!co?.up) return; const o = cont && noYabai(load(KEY2)); S = setCurse(fresh(+document.querySelector('[name=d]:checked').value)); S = o ? Object.assign(S, o) : misPick(S); delete S.done; S.gid = Math.random().toString(36).slice(2, 10); tx({ t: 'start', s: wire(), cont: !!o, doors: [] }); begin(!!o);
}
function begin(cont) { if (modal) { $(modal).hidden = true; modal = null; } co.run = true; co.sent = ''; document.body.classList.add('two'); $('pcode').hidden = false; $('pcode').textContent = `合言葉 ${Net.code}　途中からでも、4人まで入れる。`; if (!torch) { const l = new THREE.SpotLight(0xffeccb, 0, 13, .46, .7, 1.2); scene.add(l, l.target); torch = { l, q: null }; } tally('start'); start(cont, true); }
const dropPal = q => { PL.delete(q.id); if (q.m) scene.remove(q.m.g); if (en.hold === q) stun(); }, clearPals = () => { for (const q of pals()) dropPal(q); };
function leaveCo() { if (!co) return; Net.leave(); co = null; en.hold = null; clearPals(); P.down = 0; en.tg = P; document.body.classList.remove('two'); $('pals').replaceChildren(); $('pcode').hidden = $('dn').hidden = true; }
const newCo = host => ({ host, up: false, cut: false, run: false, hid: false, t1: 0, t2: 0, sent: '', wait: 0, calls: 0, note: '' }), lobby = () => { if (!co?.run && modal === 'mRoom') room(co.host ? 'room' : 'wait'); };
Net.listen(m => { try { got(m); } catch (e) { console.error(e); } }, (st, a, b, again) => {
  if (st === 'room') { if (modal !== 'mRoom') return Net.leave(); co = newCo(true); return room('room'); }
  if (st === 'fail') { if (co) return; if (modal === 'mRoom') room('fail', a); return; }
  if (st === 'up') { if (!co) { if (modal !== 'mRoom') return Net.leave(); co = newCo(false); sfx('pick'); } clearPals(); Object.assign(co, { host: false, up: true, cut: false, wait: 0, note: '', sent: '' }); if (co.run) say('友達とつながった。'); return lobby(); }
  if (!co) return;
  if (st === 'host') { Object.assign(co, { host: true, up: false, cut: false, wait: 0, note: '友達がもどるのを待っている…' }); takeOver(); return lobby(); }
  if (st === 'join') {
    const q = newPal(a, b); PL.set(a, q); co.note = ''; if (co.host) { co.up = true; co.sent = ''; } sfx('pick'); if (!co.run) return lobby();
    if (co.host) tx({ t: 'start', s: wire(), cont: S.t > 20, doors: W.doors.filter(d => d.open).map(d => d.id) }, a); if (S.t > 3 && mode !== 'title') say(`${nm(q)}が校舎に入ってきた。`); return;
  }
  if (st === 'leave') {
    const q = byId(a); if (!q) return; const n = nm(q); dropPal(q); if (co.host && !PL.size) { co.up = false; if (co.wait > 0) { co.wait = 0; takeOver(); } } if (!co.run) return lobby(); if (again) return;
    if (S.f.piano && S.items.sta === undefined) gain('sta'); if (!PL.size && co.host) co.note = `友達を待っている（合言葉 ${Net.code}）`; say(PL.size ? `${n}${b ? 'がいなくなった。' : 'との通信が切れた。'}` : b ? '友達がいなくなった。……ここからは、一人だ。' : '友達との通信が切れた。もどるまで、一人で進もう。'); return;
  }
  // ここからは、自分のつながりが切れた時
  clearPals(); const lead = !boss(); co.up = co.cut = false; if (lead || co.wait > 0) { co.wait = 0; takeOver(); }
  if (!co.run) { if (modal === 'mRoom' && st !== 're') { Net.leave(); co = null; pin = ''; room('fail', 'none'); } return; }
  if (S.f.piano && S.items.sta === undefined) gain('sta'); co.note = st === 're' ? '友達とつなぎ直している…' : ''; say(st === 're' ? '友達との通信が切れた。もどるまで、一人で進もう。' : st === 'bye' ? '友達がいなくなった。……ここからは、一人だ。' : '友達とはつなぎ直せなかった。ここからは、一人だ。');
});
$('bTwo').onclick = () => room('menu');

// ==== 終わらない夜 ====
// 毎回ちがう場所に散らばる名札を集めて、昇降口から出る。出るたびに次の夜になり、怪異がひとつずつ増える。つかまったら終わり。
// 「いのこり」は、見られている間は動けない。見つめ続けると消えるが、そのあいだに明かりがまたたき、一歩ずつ近づいてくる。
const CURSE = {
  mute: ['聞こえない先生', '先生の足音も、鍵束の音も、聞こえない。'],
  full: ['先客', 'ロッカーや個室に、たまに、だれかが先に入っている。息が聞こえたら、早く出て。'],
  dim: ['弱い電池', 'ライトの電池が、いつもより早く減る。'],
  two: ['ふたりめ', 'いのこりが、ふたりいる。'],
  slam: ['閉まる戸', '開けた戸が、ひとりでに閉まる。その音は、先生にも聞こえる。'],
  map: ['塗られた地図', '地図が、まっ黒に塗りつぶされている。'],
  lure: ['まねる声', 'いのこりが、名札の鼻歌をまねる。'] };
const KAN = n => '〇一二三四五六七八九十'[n] || String(n), cur = k => !!S?.curse?.includes(k), lv = () => S.night || [0, 0, 0, 2][S.diff] || 0, live = s => s.kind === 'hide' || s.both || !!s.night === !!S.night && (s.ms ? s.ms === S.ms && s.on() : !S.ms || !s.st && !s.off);
const floorTxt = () => (S.night ? `第${KAN(S.night)}夜　` : '') + FL(P.f), pick1 = a => a[Math.random() * a.length | 0], shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SLOT = [[11.4, 1.1, 3.6, 2], [18.6, .95, 3, 2], [20.4, 1.1, 3.6, 2], [27.6, .95, 3.4, 2], [13.5, .78, 15.9, 2], [28.6, .76, 14.9, 2], [24.9, .84, 12.5, 2], [4.5, .78, 25.4, 2], [39.5, .93, 4.5, 2],
  [2.9, .9, 5.5, 1], [6.3, .9, 2.9, 1], [28.6, 1.04, 5, 1], [33.9, .76, 6.3, 1], [28.5, .76, 14, 1], [8.5, .76, 15, 1], [11.4, 1.1, 3.6, 1], [27.6, .95, 3.4, 1], [20.4, 1.1, 3.6, 1], [39.5, .93, 4.5, 1],
  [10.9, .76, 16.8, 0], [20.2, .7, 14.3, 0], [35.6, .9, 11.6, 0], [6.3, .88, 5.5, 0], [12.1, 1.64, 4, 0], [6.1, .43, 14.5, 0], [23.1, .76, 25.1, 0], [13.7, .8, 26.4, 0], [39.5, .93, 4.5, 0]];
const SNAME = { tag: '名札を拾う', bat: '電池を拾う', oma: 'お守りを拾う' }, KIDS = ['さとう　みお', 'たかはし　けん', 'いとう　さち', 'なかむら　りく', 'おがわ　ゆう', 'もり　かなえ', 'よしだ　まこと', 'きのした　はる', 'あべ　しおり', 'みやた　そう'];
const INO = [0, 1].map(() => ({ on: false, f: 0, x: 0, z: 0, yaw: 0, path: [], t: 0, re: 0, wait: 0, look: 0, at: 0, un: 0, fl: 0, step: 0, d: 99, door: null, m: null }));
let met = !!load('yoru-gakkou-met'), killer = null, inoCut = false, humT = 0, slamT = 0, hideT = 0, full = false, batW = -1;
function nightSpots(sp, setF) {
  SLOT.forEach(([x, y, z, f], i) => { setF(f); const s = sp(x, y, z, '', () => { busy = { t: 0, d: 1.1, x: P.x, z: P.z, done: () => take(i) }; sfx('search'); }, { night: 1, gone: () => !S.slots?.[i] });
    s.mesh = W.mk(new THREE.BoxGeometry(1, 1, 1), 0xf4f0e2, x, y + .01, z, .13, .012, .07, W.groups[f], { emissive: 0x2a2822 }); s.mesh.rotation.y = i * 1.7; s.mesh.visible = false; SLOT[i].s = s; });
}
const leftTags = f => Object.keys(S.slots).filter(i => S.slots[i] === 'tag' && (f === undefined || SLOT[i][3] === f));
// 名札などを置く。同じ部屋には1つだけ、階はかたよらないように
function lay(n) {
  const cnt = Math.min(6, 3 + Math.ceil(n / 2)), here = ['nur', 'b1', 'b2', 'wc3', 'lib'][S.cp], used = new Set([here]), fl = [0, 0, 0], out = {}; let got = 0; const all = shuf(SLOT.map((_, i) => i)), room = i => roomAt(SLOT[i][0], SLOT[i][2], SLOT[i][3]);
  const put = (k, ok = () => true) => { const i = all.find(i => !(i in out) && !used.has(room(i)) && ok(i)); if (i === undefined) return false; out[i] = k; used.add(room(i)); fl[SLOT[i][3]]++; return true; };
  while (got < cnt && put('tag', i => fl[SLOT[i][3]] < Math.ceil(cnt / 3))) got++;
  put('bat'); put('bat'); if (!S.items.omamori && n % 2 === 0) put('oma'); S.slots = out; S.total = got;
}
const showSlots = () => SLOT.forEach((q, i) => { const k = S.night && S.slots[i]; q.s.name = SNAME[k] || ''; q.s.mesh.visible = !!k; if (k) q.s.mesh.material.color.setHex({ tag: 0xf4f0e2, bat: 0x3a6ea8, oma: 0xa8281e }[k]); });
function take(i) {
  const k = S.slots[i]; if (!k) return; delete S.slots[i]; showSlots(); sfx('pick');
  if (k === 'bat') { S.bat = Math.min(1, S.bat + .5); say('電池を入れかえた。明かりが、少しもどった。'); }
  else if (k === 'oma') { S.items.omamori = 1; say('古いお守りだ。一度だけ、守ってくれる。'); }
  else {
    S.tags++; const n = leftTags().length;
    if (!n) { S.items.exit = 1; sayNow('最後の名札。……書いてあるのは、自分の名前だった。'); say('「みんな　そろったね」', 1); sfx('bell'); P.dark = 2; P.jolt = 1; buzz([80, 60, 80, 60, 300]); en.calm = 0; for (const g of INO) if (!g.on) g.t = Math.min(g.t, 4); }
    else { say(`「${KIDS[(S.tags * 3 + S.seed) % KIDS.length]}」と書いてある。あと${n}枚。`); P.dark = .7; setTimeout(() => mode === 'play' && sfx('giggle', P.x + Math.sin(P.yaw) * 5, P.z + Math.cos(P.yaw) * 5, P.f), 900); }
    if (['patrol', 'search'].includes(en.st) && !en.stun && (!n || S.night > 1 && Math.random() < .6)) { en.st = 'hear'; en.calm = 0; en.t = 14; goto(en, P.x, P.z, P.f); if (n) say('……遠くで、足音が向きを変えた。'); }
    for (const g of INO) if (!g.on && g.t > 12) g.t = 6 + Math.random() * 6;
  }
  save(); hud();
}
const nightNeed = () => { if (S.items.exit) return ['昇降口から、外に出る', '1階。……うしろを、見て']; const h = leftTags(P.f).length, o = [2, 1, 0].filter(f => leftTags(f).length).map(FL).join('・'); return [`名札を集める　${S.total - leftTags().length} / ${S.total}`, h ? `この階に、あと${h}枚。鼻歌が聞こえるほうへ` : `この階には、もうない。のこりは${o}`]; };
function nightExit() {
  if (!S.items.exit) { sfx('lock'); return say(`扉に、名札をかける釘がならんでいる。あと${leftTags().length}枚、足りない。`); }
  sfx('unlock'); say('名札をかけている……はやく……！'); busy = { t: 0, d: 3, x: P.x, z: P.z, done: nightNext };
}
// ---- 目が覚める場所（0=保健室 2=教室 3=トイレの個室 4=図書室）。続けて同じ場所にはならない ----
const START = {
  0: { lines: ['5時間目。\n熱っぽくて、保健室へ行った。', '「すこし、休んでいきなさい」\nカーテンの閉まる音。', '……気づいたら、夜だった。'], say: '保健室だ。先生も、だれもいない。' },
  1: { lines: ['……'], say: 'だれもいない。' },
  2: { lines: ['5時間目、古典。', '先生の声が、だんだん遠くなって——', '…………'], say: 'みんな、いない。外が、もう真っ暗だ。' },
  3: { lines: ['昼休み。\nだれにも会いたくなくて、\nトイレの個室に入った。', '目を閉じた。\nほんの、すこしだけ。', '……水の落ちる音で、目が覚めた。'], say: '個室の中だ。電気が、消えている。' },
  4: { lines: ['放課後の図書室。\n読みかけの本。', '「もう閉めるよ」と、\nだれかに言われた気がする。', '……顔を上げると、夜だった。'], say: '図書室だ。だれもいない。' } };
const pickStart = () => { const o = load('yoru-gakkou-st'), c = o === null ? 0 : pick1((co ? [0, 2, 4] : [0, 2, 3, 4]).filter(k => k !== o)); store('yoru-gakkou-st', c); return c; }; // 友達とのときは、せまい個室からは始めない
let op = [], peek = null, armT = 0, armZ = 0, bedT = 0, stallN = 0;
function opening() {
  const c = S.cp ?? 2, stl = P.hide; op = []; const add = (t, f) => op.push({ t, f });
  if (c === 0) { P.wake = 2.8; P.pitch = 1.15; add(9, () => sfx('creak', 12, 11, 0)); add(14, () => { sfx('scratch', 19.5, 14.3, 0); say('……ベッドの下から、音がする。'); }); add(21, () => roomAt(P.x, P.z, P.f) === 'nur' && sfx('scratch', 19.5, 14.3, 0)); }
  if (c === 3) { P.wake = 2; add(4, () => sfx('drip', 39.4, 4.5, 2)); add(9, () => { if (P.hide === stl) { sfx('knock', P.x, P.z + .3, 2); P.jolt = .5; buzz(60); say('……だれかが、ドアをたたいた。'); } }); add(14, () => { if (P.hide === stl) { sfx('peta', P.x - .6, 2.4, 2); sfx('creak', 41, 1.6, 2); say('となりの個室の戸が、ゆっくり開く音がした。'); } }); add(19, () => P.hide === stl && sfx('giggle', P.x, P.z - .8, 2)); }
  if (c === 4) { add(8, () => { sfx('book', 30.9, 2.2, 1); P.jolt = .4; say('……奥の棚から、本が一冊、落ちた。'); }); add(13, () => sfx('book', 32.8, 3, 1)); add(18, () => sfx('patter', 33, 2, 1)); }
  if (c === 2) { add(10, () => sfx('nail', 10.2, 3.6, 2)); add(17, () => sfx('creak', 26.5, 8, 2)); }
}
// 各階に一つ、ずっと「使用中」の個室がある。たたくと、返事がある
const taken = s => !!s.stall && s.stall - 1 === (S.r[0] + S.r[1] + s.f) % 3;
function stall(s) {
  stallN++; sfx('knock', P.x, P.z, P.f, 2); const again = stallN % 3; say(again === 1 ? '赤い印。使用中だ。……こんな時間に？' : '……');
  op.push({ t: 1.5, f: () => { if (hyp(P.x - s.x, P.z - s.z) > 4 || P.f !== s.f) return; if (again === 1) { sfx('knock', s.x, s.z, s.f, 2); say('中から、同じ回数だけ、たたき返された。'); } else if (again === 2) { sfx('bang', s.x, s.z, s.f, 4); P.jolt = 1.1; buzz([60, 60, 60, 60, 200]); say('「はいってます」', 1); } else { say('「……あけて　いいよ」', 1); sfx('creak', s.x, s.z, s.f); op.push({ t: 1.6, f: () => { P.dark = .7; if (!phStart('back')) sfx('giggle', P.x, P.z, P.f); } }); } } });
}
// ---- 時間で起きること・ベッドの下 ----
function scenes(dt) {
  const go = []; for (const o of op) if ((o.t -= dt) <= 0) go.push(o); if (go.length) { op = op.filter(o => o.t > 0); for (const o of go) if (en.st !== 'chase') o.f(); }
  if (peek) { // のぞきこむ
    const k = peek, o = k.t; k.t += dt; P.yaw += angd(P.yaw, -Math.PI / 2) * Math.min(1, dt * 7); P.pitch += ((k.t < .5 ? -.5 : .0) - P.pitch) * Math.min(1, dt * 7); P.z += (k.z - P.z) * Math.min(1, dt * 5); P.x += (18.25 - P.x) * Math.min(1, dt * 5);
    if (o < 1.7 && k.t >= 1.7) { if (k.hit) { Object.assign(PH, { kind: 'bed', x: 19.05, z: k.z, f: 0, seen: 0 }); sfx('found2'); P.jolt = 1.8; buzz([250, 40, 300]); } else { sfx('breath', P.x - 1, P.z, 0); } }
    if (k.hit && k.t > 2.5) { P.dark = 1.2; phEnd(); sfx('whisper'); say('「みつかっちゃった」', 1); peek = null; } else if (k.t > 3.4) { peek = null; say(pick1(['……なにもない。上ばきが、かたほうだけ。', '……だれもいない。床に、小さな手のあと。', '……なにもいない。でも、息の音は、うしろから聞こえた。'])); }
    if (!peek && PH.kind === 'bed') phEnd(); return;
  }
  // ベッドのそばに立っていると、足首をつかまれる
  if (armT > 0) armT -= dt; const z = P.f === 0 && !P.hide && P.x > 17.9 && P.x < 18.75 ? [12.1, 14.3].find(z => Math.abs(P.z - z) < .55) : 0;
  if (z && !busy && en.st !== 'chase') { bedT += dt; if (bedT > 1.6 && S.t > 26 && !op.length && (!S.f.grab || S.t - S.f.grab > spook().grab)) { S.f.grab = Math.max(1, S.t); bedT = 0; armT = 1.5; armZ = z; P.held = 1.1; P.pitch = -1.15; P.yaw = -Math.PI / 2; P.jolt = 1.3; P.noise = Math.max(P.noise, 7); sfx('sting'); sfx('peta', P.x, P.z, 0); buzz([120, 40, 200]); say('足首を、つかまれた！'); } } else bedT = 0;
}
// 本編の「まじ怖い」にも、いのこりと怪異が出る
const noYabai = s => { if (s && s.diff > 3) { s.diff = 3; s.curse = (s.curse || []).filter(c => ['mute', 'full', 'slam'].includes(c)).slice(0, 1); } return s; }; // なくした「やばい」の続きは「まじ怖い」で
const setCurse = s => { s.cp = pickStart(); if (s.diff === 3) s.curse = shuf(['mute', 'full', 'slam']).slice(0, 1); return s; };
// 夜をこえるたびに、名簿のつづきが読める
const ROSTER = ['名簿が、床に落ちている。\n\n四十一番の名前だけ、黒くぬりつぶされている。', '名簿の余白に、先生の字。\n\n「朝の出席では、四十人。\n　帰りには、四十一人いる」', '名簿にはさまれた、集合写真。\n\nうしろの列の小さな女の子だけ、\nどの写真でも、こちらを見ている。', '名簿の余白に、子どもの字。\n\n「わたしも　よんで」', '名簿の四十一番。\n\n出席の丸が、今日の日付までついている。', '名簿のいちばん下。線が一本、引いてある。\n\n　四十二　＿＿＿＿＿＿'];
const INTRO = ['上の階を走っていたのは、\n先生じゃない。', '2年B組は、四十人。\nなのに名簿には、四十一番がいる。', 'だれも知らない、小さな女の子。\nまだ、教室にのこっている。', '「いのこり」は、\n見られているあいだ、動けない。', 'ライトを当てて見つめれば、やがて消える。\nでも、明かりがまたたくたびに——'];
const inoReset = t => INO.forEach((g, i) => { g.on = false; g.look = g.at = 0; g.door = null; g.t = t + i * 18; });
// ---- 夜のはじまりと終わり ----
const nrec = () => ({ best: 0, runs: 0, ...(load(REC) || {}) });
function nightGo(lines) {
  audio(); if (modal) { $(modal).hidden = true; modal = null; } after = null; busy = null; mode = 'cut'; $('hud').hidden = true; $('red').style.opacity = 0; if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .2); document.body.classList.add('shut'); $('fade').style.cssText = ''; save();
  story(lines, () => { place(); en.calm = 16; humT = 4; slamT = 12; hideT = 0; inoCut = false; inoReset(S.night > 1 ? 16 : 38); showSlots(); hud(); $('hud').hidden = false; mode = 'play'; document.body.classList.remove('shut'); lockPtr(); opening(); say(WAKE[S.cp][4]); if (S.night === 1) { say('どこかで、小さな子が鼻歌をうたっている。'); say('うしろから足音がしたら、ふり返って。見ていれば、動けない。'); } });
}
function nightSet(n) {
  const old = S.curse || []; S.night = n; S.cp = pickStart(); if (!S.r) S.r = [0, 0]; S.f = { awake: 1, exitSeen: 1, left: 0, u_sci: 1, u_mus: 1, u_sta: 1, u_pri: 1 }; delete S.items.exit; S.bat = 1; S.seed = Math.random() * 10 | 0;
  const want = Math.min(4, n - 1), k = Object.keys(CURSE); S.curse = shuf(k.filter(c => !old.includes(c))).concat(shuf(old.slice())).slice(0, want); lay(n); // 前の夜とちがう怪異を優先する
}
const curseLines = () => S.curse.map(c => `【${CURSE[c][0]}】\n${CURSE[c][1]}`);
function nightNew() {
  const r = nrec(); tally('start'); S = fresh(1); S.tags = 0; S.items.omamori = 1; nightSet(1);
  nightGo(r.runs ? ['第一夜'] : ['目を開けると、また夜の校舎。\n時計は、2時22分で止まっている。', ...INTRO, '第一夜']); store(REC, { ...r, runs: r.runs + 1 });
}
function nightNext() {
  const n = S.night, r = nrec(); if (n > r.best) store(REC, { ...r, best: n }); sfx('warm'); const a = n === 7 ? ['名簿を、開いた。', '声に出して、呼んでみる。\n「……四十一番」', '「はい」\n\nすぐ、うしろで。', '「やっと　よんでくれた」\n「こんどは　わたしが　よぶね」', '四十二番に、名前が書いてある。\n\n……自分の字だった。'] : [`扉を開けた。\n冷たい風。校庭。門。`, '……目を開けると、また校舎の中にいた。', ...(ROSTER[n - 1] ? [ROSTER[n - 1]] : [])];
  nightSet(n + 1); nightGo([...a, `第${KAN(n + 1)}夜`, ...curseLines()]);
}
const RANK = [[7, '夜の先生'], [5, '宿直当番'], [3, '夜の日直'], [2, '居残り常連'], [1, '夜ふかし'], [0, 'ねぼすけ']];
function nightOver() { const n = S.night - 1, r = nrec(); try { localStorage.removeItem(KEY3); } catch {} $('overt').textContent = `第${KAN(S.night)}夜で、つかまった。\n生きのびた夜：${n}　　集めた名札：${S.tags}枚\n称号「${RANK.find(k => n >= k[0])[1]}」　　最高記録：${r.best}夜${killer ? `\n名簿の四十二番に、名前がふえた。\n……いま、${nowTxt()}。うしろは、見た？` : ''}`; }
function nightList() { const d = $('list'); d.replaceChildren(); d.onclick = null; for (const t of ['【いのこり　名簿の四十一番】\nいるはずのない、小さな女の子。見ているあいだは動けない。見つめ続けると消える。', ...curseLines()]) { const p = document.createElement('p'); p.style.cssText = 'margin:0 0 10px;white-space:pre-line'; p.textContent = t; d.append(p); } }
const nightSave = () => { const s = load(KEY3); return s && s.night && !s.dead && s.slots && Array.isArray(s.curse) ? s : null; };
function nightTitle() { const b = nrec().best; $('bNight').textContent = b ? `終わらない夜　最高${b}夜` : '終わらない夜'; }
$('bNight').onclick = () => {
  const d = $('nightb'), r = nrec(), s = nightSave(); d.replaceChildren(); for (const [t, c] of [['名札の場所も、起きることも、毎回変わる。外に出るたびに次の夜が来て、怪異が増えていく。むずかしさの設定は関係ない。'], ['追ってくるのは、先生だけじゃない。お守りは一つ。つかまったら、第一夜から。'], [r.runs ? `最高記録　${r.best}夜` : 'とても怖いので、大きな音に注意。', 'rec']]) { const p = document.createElement('p'); p.textContent = t; if (c) p.className = c; d.append(p); }
  $('bNightCont').hidden = !s; if (s) $('bNightCont').textContent = `第${KAN(s.night)}夜のつづきから`; open('mNight');
};
const DNOTE = ['先生はのんびり。物音はする。', '先生が見回る。たまに、だれかが見える。', '先生が早い。見えることが、ふえる。', '先生のほかに、もうひとり追ってくる。']; $('diff').onchange = () => { $('dnote').textContent = DNOTE[+document.querySelector('[name=d]:checked').value]; };
$('bNightNew').onclick = nightNew; $('bNightCont').onclick = () => { const s = nightSave(); if (!s) return; S = s; tally('start'); nightGo([`第${KAN(S.night)}夜`, ...curseLines()]); };
// ---- ライトの電池。切れても、足もとだけは見える ----
const power = () => !S.night ? 1 : S.bat <= 0 ? .22 : S.bat < .15 ? .45 + S.bat * 3.6 : 1;
// ---- まぼろし：つかまえには来ないが、いちばん近くに出る ----
// back=ふり返ると真後ろにいる　ceil=廊下の天井からぶら下がる　pause=休んでいる画面のむこうに立つ
const PH = { kind: '', t: 30, k: 0, seen: 0, m: null, x: 0, z: 0, f: 0, last: '' };
const quiet = s => { if (!AC || !ambG) return; const T = AC.currentTime; ambG.gain.cancelScheduledValues(T); ambG.gain.setTargetAtTime(0, T, .25); ambG.gain.setTargetAtTime(.22, T + s, .8); }; // 音が消える
const phEnd = () => { PH.kind = ''; PH.seen = 0; const q = spook().ph || [99, 0]; PH.t = q[0] + Math.random() * q[1]; };
function phStart(kind) {
  if (kind === 'back') { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), x = P.x + s * 1.25, z = P.z + c * 1.25; if (!free(at(x, z, P.f)) || !sees(P.x, P.z, x, z, true, P.f) || climb(P)) return false; Object.assign(PH, { kind, x, z, f: P.f, k: 14, seen: 0 }); quiet(5); sfx('breath', x, z, P.f); return true; }
  const c = HALL.filter(([x, z]) => { const d = hyp(x - P.x, z - P.z); return d > 3.6 && d < 10 && inView(x, z, .8) && sees(P.x, P.z, x, z, false, P.f); }); if (!c.length || climb(P)) return false; const [x, z] = pick1(c); Object.assign(PH, { kind, x, z, f: P.f, k: 9, seen: 0 }); quiet(4); return true;
}
function phantom(dt) {
  if (!PH.kind) { PH.t -= dt; if (PH.t > 0 || P.hide || busy || en.st === 'chase' || en.st === 'check' || INO.some(g => g.on && g.d < 9)) return; const ks = shuf(['back', 'ceil']); if (!(ks[0] !== PH.last && phStart(ks[0]) || phStart(ks[1]) || phStart(ks[0]))) PH.t = 1.5; else PH.last = PH.kind; return; }
  if (PH.kind === 'bed') return; const d = hyp(PH.x - P.x, PH.z - P.z), v = P.f === PH.f && P.dark <= 0 && inView(PH.x, PH.z, .75) && sees(P.x, P.z, PH.x, PH.z, true, P.f); PH.k -= dt;
  if (PH.kind === 'back') { if (!PH.seen && d > 1.2) { const l = d || 1, x = P.x + (PH.x - P.x) / l * 1.15, z = P.z + (PH.z - P.z) / l * 1.15; if (free(at(x, z, P.f)) && P.f === PH.f) { PH.x = x; PH.z = z; } else return phEnd(); } // 歩いても、ぴったりついてくる
    if (v && !PH.seen) { PH.seen = .001; sfx('found2'); P.jolt = 1.7; buzz([200, 40, 300]); } else if (PH.seen) { PH.seen += dt; if (PH.seen > .5) { P.dark = .9; sfx('whisper'); return phEnd(); } } }
  else { if (v && !PH.seen) { PH.seen = .001; sfx('sting'); P.jolt = .8; } else if (PH.seen) PH.seen += dt; if (PH.seen > 1.6 || PH.seen && d < 2.8) { P.dark = 1.1; P.jolt = 1; sfx('giggle', P.x + Math.sin(P.yaw) * 2, P.z + Math.cos(P.yaw) * 2, P.f); return phEnd(); } }
  if (PH.k <= 0 || P.hide || P.f !== PH.f) phEnd();
}
function drawPh() {
  const m = PH.m, pz = lv() && mode === 'play' && modal === 'mPause' && !co && !P.hide && !PH.kind; PH.p = pz ? (PH.p || 0) + 1 : 0;
  if (pz) { if (PH.p < 240) return m.g.visible = false; const r = Math.max(.8, 1.9 - (PH.p - 240) / 420), ya = P.yaw + .8, x = P.x - Math.sin(ya) * r, z = P.z - Math.cos(ya) * r; m.g.visible = sees(P.x, P.z, x, z, true, P.f) && !climb(P); m.g.position.set(x, P.f * W.FH + .35, z); m.g.rotation.set(0, Math.atan2(P.x - x, P.z - z), 0); return m.pose(r, 0); } // 休んでいるあいだに、すこしずつ寄ってくる
  if (PH.kind === 'bed') { m.g.visible = true; m.g.position.set(PH.x + 1.1, .1, PH.z); m.g.rotation.order = 'YXZ'; m.g.rotation.set(Math.PI / 2 - .04, -Math.PI / 2, 0); m.pose(1, 0); m.body.rotation.x = 0; m.head.rotation.set(-1.45, 0, 0); m.head.rotation.y = Math.sin(tm * 30) * .12; for (const a of m.arms) a.rotation.x = -2.7; return; }
  m.g.visible = !!PH.kind && mode === 'play' && P.f === PH.f; if (!m.g.visible) return; const a = Math.atan2(P.x - PH.x, P.z - PH.z), up = PH.kind === 'ceil'; m.g.position.set(PH.x, PH.f * W.FH + (up ? 2.97 : P.eye - m.headY), PH.z); m.g.rotation.order = 'YXZ'; m.g.rotation.set(0, a, up ? Math.PI : 0); m.pose(up ? 3 : 1, 0); if (up) m.head.rotation.z = Math.sin(tm * 1.3) * .5; else { m.head.rotation.x = -.05; m.body.rotation.x = 0; }
}
// 遊んでいる、本当の時刻を言ってくる
const nowTxt = () => { const d = new Date(), h = d.getHours(); return `${h < 5 ? '夜中の' : h < 11 ? '朝の' : h < 17 ? '昼の' : '夜の'}${h % 12 || 12}時${d.getMinutes() ? d.getMinutes() + '分' : ''}`; };
const CREEP = [() => `「いま　${nowTxt()}だね」`, () => new Date().getHours() < 5 || new Date().getHours() > 20 ? '「まだ　ねないの？」' : '「よるに　なったら　いくね」', () => '「しゅっせき　とるよ。……ひとり　たりないね」', () => '「がめんの　そとも　みえてるよ」', () => '「いま　うしろ　みた？」', () => '「へやの　ドア　ちゃんと　しめた？」', () => '「ねたら　となりに　いるね」', () => '「よんじゅういちばん。……はい」'];
let creepT = 50, creepI = 0;
// ---- いのこり ----
const gapI = g => hyp(P.x - g.x, P.z - g.z) + Math.max(0, Math.abs(levelOf(P) - levelOf(g)) - .9) * 3;
function watched(g) { // 画面に入っていて、明かりが届いているか
  if (P.hide || P.dark > 0 && inoCut) return false; const d = gapI(g); if (d > (P.light && power() > .3 && !(P.dark > .5) ? 15 : 4)) return false; const half = Math.atan(Math.tan(baseFov * Math.PI / 360) * cam.aspect) + .06;
  return (d < .5 || inView(g.x, g.z, Math.cos(Math.min(half, 1.5)))) && seesE(P, g);
}
function inoPut(g, min = 13) {
  const ok = (w, m) => Math.abs(w[2] - P.f) < (m > 9 ? 1 : 2) && far3(...w) > m && roomAt(w[0], w[1], w[2]) === 'cor' && !(w[2] === P.f && sees(P.x, P.z, w[0], w[1], false, P.f) && inView(w[0], w[1], .4)); let c = WAY.filter(w => ok(w, min)); if (!c.length) c = WAY.filter(w => ok(w, 9)); if (!c.length) { g.t = 3; return false; }
  const w = pick1(c); Object.assign(g, { on: true, x: w[0], z: w[1], f: w[2], path: [], re: 0, wait: 0, look: 0, at: 0, un: 1, fl: .8, step: 0, door: null }); g.yaw = Math.atan2(P.x - g.x, P.z - g.z); return true;
}
function inoGone(g, t) { g.on = false; if (t === undefined && !S.night) { const q = spook().girl; t = q[0] + Math.random() * q[1]; for (const o of INO) if (o !== g && !o.on) o.t = Math.max(o.t, 8); } g.t = t ?? Math.max(9, 26 - lv() * 2) + Math.random() * 10; sfx('whisper'); }
function inoMove(g, m) { // 道にそって m だけ進む
  while (g.path.length > 1 && lineFree(g, g.path[1])) g.path.shift(); if (!g.path.length) return 0; const q = g.path[0], ex = q.x - g.x, ez = q.z - g.z, l = hyp(ex, ez) || 1e-6, ux = ex / l, uz = ez / l, s = Math.min(l, m);
  const d = W.doors.find(d => d.f === g.f && !d.open && segHit(g.x, g.z, g.x + ux * (s + .5), g.z + uz * (s + .5), d.box)); if (d) { if (!g.door) { g.door = d; g.wait = 2.4; sfx('rattle', d.x, d.z, d.f); } return 0; }
  const oz = g.z; g.x += ux * s; g.z += uz * s; crossed(g, oz); if (l - s < .1) g.path.shift(); return s;
}
function inoTick(g, dt) {
  if (!g.on) { g.t -= dt; if (g.t <= 0) inoPut(g); return; }
  const d = g.d = gapI(g), w = watched(g); g.far = d > 20 || g.f !== P.f ? (g.far || 0) + dt : 0; if (!w && g.far > 9) { g.far = 0; inoPut(g); return; } // おいていかれたら、近くに出なおす
  if (w) {
    if (g.un > .8 && d < 7) { sfx('sting'); P.jolt = Math.max(P.jolt, .9); buzz(90); } g.un = 0; if (d < 15) g.look += dt; g.fl -= dt;
    if (g.look > Math.min(4, 2.4 + lv() * .2)) { P.dark = .45; inoCut = false; return inoGone(g); }
    if (g.fl <= 0) { g.fl = .75 + Math.random() * .8; P.dark = .15; inoCut = true; g.re = 0; if (d > 3.2) { if (!g.path.length) g.path = findPath(g.x, g.z, g.f, P.x, P.z, P.f); let m = Math.min(1.7, d - 2); for (let i = 0; i < 12 && m > .01; i++) { const k = inoMove(g, m); if (!k) break; m -= k; } g.yaw = Math.atan2(P.x - g.x, P.z - g.z); sfx('peta', g.x, g.z, g.f); } } // またたきのあいだに、一歩
    return;
  }
  g.un += dt; g.look = Math.max(0, g.look - dt * .25); if (g.un < .2) return; if (en.st === 'chase' && lv() < 3) return; // はじめの夜は、二人いっぺんには来ない
  if (P.hide && d < 1.7) { const q = P.hide; g.x += (q.x + q.dx * .98 - g.x) * Math.min(1, dt * 1.5); g.z += (q.z + q.dz * .98 - g.z) * Math.min(1, dt * 1.5); g.yaw = Math.atan2(P.x - g.x, P.z - g.z); if (!g.at) { sfx('giggle', g.x, g.z, g.f); say('……すきまの向こうに、立っている。'); } g.at += dt; if (g.at > 4.5) { g.at = 0; inoGone(g); } return; }
  g.at = 0; if (g.door) { g.wait -= dt; if (g.wait > 0) return; const n = P.noise; toggle(g.door, true); P.noise = n; g.door = null; }
  if (d < .95 && g.un > .4 && !P.hide && seesE(g, P)) return inoGot(g);
  g.re -= dt; if (g.re <= 0) { g.re = .5; const h = P.hide; g.path = findPath(g.x, g.z, g.f, h ? h.x + h.dx * 1.2 : P.x, h ? h.z + h.dz * 1.2 : P.z, P.f); if (!g.path.length && d > 1.6 && !h) return inoGone(g, 5); }
  const sp = Math.min(2.55, 1.6 + lv() * (S.night ? .12 : .09)) * (S.items.exit ? 1.15 : 1), m = g.path.length ? inoMove(g, sp * dt) : d < 1.6 && !P.hide && seesE(g, P, true) ? (() => { const k = Math.min(sp * dt, d - .5), ox = P.x - g.x, oz = P.z - g.z, l = hyp(ox, oz) || 1; g.x += ox / l * k; g.z += oz / l * k; return k; })() : 0;
  g.yaw += angd(g.yaw, Math.atan2(P.x - g.x, P.z - g.z)) * Math.min(1, dt * 8); g.step -= m; if (g.step <= 0 && m) { g.step = .55; sfx('peta', g.x, g.z, g.f); }
}
function inoGot(g) { if (S.items.omamori) { S.items.omamori = 0; inoGone(g, 22); for (const o of INO) if (o !== g) { o.on = false; o.t = Math.max(o.t, 16); } return gotMe('omamori'); } killer = g; met = true; store('yoru-gakkou-met', 1); gotMe('down'); }
function haunt(dt) {
  if (P.dark <= 0) inoCut = false; if (!S.f.awake || P.down || modal || peek) return; if (S.night) night(dt);
  // 先客：たまに、先にだれかが入っている。長く隠れていると、押し出される
  if (P.hide && full) { const o = hideT; hideT += dt; if (o < 3.5 && hideT >= 3.5) { sfx('breath', P.x, P.z, P.f); say('……すぐ横で、だれかが息をしている。'); } if (hideT > 8) { hideT = 0; hide(); sfx('bang', P.x, P.z, P.f); sfx('whisper'); P.jolt = 1.2; P.noise = 10; buzz([80, 40, 200]); say('「ここ　ぼくの」', 1); } } else hideT = Math.max(0, hideT - dt * .5);
  if (cur('slam')) { slamT -= dt; if (slamT <= 0) { slamT = 8 + Math.random() * 8; const c = W.doors.filter(d => d.open && d.f === P.f && hyp(d.x - P.x, d.z - P.z) > 1.3 && hyp(d.x - P.x, d.z - P.z) < 13 && hyp(d.x - en.x, d.z - en.z) > 1.2); if (c.length) { const d = pick1(c); d.open = false; sfx('bang', d.x, d.z, d.f); P.noise = Math.max(P.noise, 11); P.jolt = .5; } } }
  for (let i = 0; i < (cur('two') ? 2 : 1); i++) { inoTick(INO[i], dt); if (mode !== 'play') return; }
}
function night(dt) {
  if (P.light && !P.hide && S.bat > 0) { S.bat = Math.max(0, S.bat - dt / (cur('dim') ? 115 : 210)); if (!S.bat) { sfx('lock'); say('電池が切れた。……足もとしか、見えない。'); } } const bw = Math.ceil(S.bat * 50) * 2; if (bw !== batW) { batW = bw; $('bat').querySelector('b').style.width = bw + '%'; $('bat').className = S.bat < .2 ? 'low' : ''; }
  // 名札の鼻歌。いちばん近いものから聞こえる
  humT -= dt; if (humT <= 0) { humT = 5.5 + Math.random() * 2; const g = INO.find(g => g.on && g.f === P.f && g.un > 0), t = leftTags(P.f).map(i => SLOT[i]).sort((a, b) => hyp(a[0] - P.x, a[2] - P.z) - hyp(b[0] - P.x, b[2] - P.z))[0]; if (cur('lure') && g && Math.random() < .45) sfx('hum', g.x, g.z, g.f); else if (t) sfx('hum', t[0], t[2], t[3]); }
}
function drawIno(near) { for (const g of INO) { const on = g.on && mode === 'play' && (g.f === P.f || Math.abs(g.f - P.f) === 1 && near && shaftOf(g.x) > 0); g.m.g.visible = on; if (!on) continue; g.m.g.position.set(g.x, levelOf(g) + (P.hide && g.at ? .4 : 0), g.z); g.m.g.rotation.y = g.yaw; if (g.un > 0 || g.look < .05 || inoCut) g.m.pose(g.d, g.step); } }
function faceIno(py) { // つかまった時：目の前に顔がある
  const m = killer.m, k = Math.min(1, en.ct / .12), r = 1.1 - .75 * k, sh = .02 * (en.ct < 1.2 ? 1 : 0); m.pose(0, 0); m.body.rotation.x = 0; m.head.rotation.z = -.35 + (Math.random() - .5) * .22; m.hang.rotation.z = -m.head.rotation.z * .75; m.g.visible = true; sen.g.visible = false; $('hud').hidden = true; m.g.position.set(P.x - Math.sin(P.yaw) * r, py + P.eye - m.headY + .035, P.z - Math.cos(P.yaw) * r); m.g.rotation.y = P.yaw; cam.rotation.set((Math.random() - .5) * sh * 3, P.yaw + (Math.random() - .5) * sh * 3, (Math.random() - .5) * sh * 6); spot.intensity = 1.5;
}

// ==== ミッション ====
// 本編の目的は、はじめるたびにランダムで決まる（S.ms。無ければ、もとからある「開かない昇降口」）。どれも最後に昇降口の鍵が手に入り、そこから先は同じ。
// S.mr は場所などの組み合わせ。進み具合は S.f の m0〜・d0〜・mend に入れるので、友達とも今までの仕組みでそろう。
const MIS = {
  key: { name: '開かない昇降口', goal: '昇降口の鍵は、どこかにある。\n手がかりをたどって、見つけ出す。' },
  fuse: { name: '停電の校舎', goal: 'ヒューズを３つ見つけて、\n１階の倉庫の分電盤に入れる。', co: 'ヒューズを見つけた' },
  digit: { name: '四つの数字', goal: '数字の紙を４枚見つけて、\n１階の職員室の鍵箱を開ける。', co: '数字の紙を見つけた' },
  myst: { name: '五つの不思議', goal: '学校の不思議を、５つ。\nその場所へ行って、確かめる。', co: '不思議をひとつ確かめた' },
  lost: { name: '忘れ物がかり', goal: '忘れ物を３つ見つけて、\nもとの教室へ返す。', co: '忘れ物を見つけた' },
  lock: { name: '戸締まり当番', goal: '開いたままの窓を、５つ閉める。\n閉める音は、先生にも聞こえる。', co: '窓をひとつ閉めた' } };
const MYST = [
  [4.5, .8, 25.4, 2, 'ひとりでに鳴るピアノ', 'だれも弾いていないのに、鍵盤がひとつ、しずんだ。', () => sfx('note', 'ラ', .3)],
  [1.1, 1.25, 6.9, 1, '人体模型の目', 'さっきまで、窓のほうを見ていたはずだ。', () => sfx('rattle', 1.1, 6.9, 1)],
  [32.4, 1.35, 14, 2, '石こう像のなみだ', 'ほおに、ぬれたあと。……さわると、あたたかい。', () => sfx('drip', 32.4, 14, 2)],
  [2.5, .9, 2.45, 0, '足りない包丁', '５本。数えなおすと、６本。もう一度数えると、５本。', () => sfx('lock')],
  [26.3, .7, 3.95, 0, 'うしろ向きのいす', 'いすに、だれかの体温がのこっている。', () => sfx('creak', 26.3, 3.95, 0)],
  [39.5, 1.3, 4.5, 2, 'おくれて動く鏡', '鏡の中の自分が、すこしおくれて、こちらを見た。', () => sfx('breath', 40.5, 5, 2)],
  [28.7, 1.05, 5, 1, '自分の名前の貸出カード', '借りたおぼえのない本。返却日は、あした。', () => sfx('book', 31, 3, 1)]];
const LOST = [
  ['笛', '音楽室のピアノ', 4.5, .8, 25.4, 2], ['絵筆', '美術室の画材の箱', 24.95, .9, 12.6, 2], ['図書室の本', '図書室のカウンター', 28.7, 1.05, 5, 1],
  ['ビーカー', '理科室の実験台', 6.3, .95, 5.2, 1], ['６本目の包丁', '家庭科室の調理台', 2.5, .9, 2.45, 0]];
const WIN = [[5.2, .14, 0], [33.5, .14, 0], [21.3, 28.86, 0], [44.86, 19.5, 0], [5.2, .14, 1], [14.6, .14, 1], [23.6, .14, 1], [34, 20.86, 1], [.14, 9.5, 1], [14.6, .14, 2], [30, 20.86, 2], [5.5, 28.86, 2], [44.86, 19.5, 2]];
const rmId = q => roomAt(q.x, q.z, q.f), rmName = q => W.rooms[rmId(q)]?.name || (q.x < 2 ? '西のはしの廊下' : q.x > 43 ? '東のはしの廊下' : '南の廊下'), slotQ = i => ({ x: SLOT[i][0], y: SLOT[i][1], z: SLOT[i][2], f: SLOT[i][3] }), noteKeys = () => Object.keys(NOTES).filter(k => !S.ms || S.notes.includes(k) || k !== 'diary' && k !== 'memo');
// 置ける場所。読み物やお守りと重なる所、校長室は使わない
const slotOk = i => { const q = slotQ(i); return rmId(q) !== 'pri' && !W.spots.some(s => s.f === q.f && !s.st && !s.ms && !s.night && (s.keep || s.key) && hyp(s.x - q.x, s.y - q.y, s.z - q.z) < 1); };
const misSlots = (fl, used) => fl.map(f => { const c = shuf(SLOT.map((_, i) => i)).filter(i => !used.has(i) && slotOk(i) && !used.has(rmId(slotQ(i)))), i = c.find(i => SLOT[i][3] === f) ?? c[0]; used.add(rmId(slotQ(i))); return i; });
function misPick(s, want) { // 最近の3回とはちがうものを選ぶ
  const K = 'yoru-gakkou-ms', all = Object.keys(MIS), old = load(K), was = Array.isArray(old) ? old : load(KEY) ? ['key'] : [], id = want || pick1(all.filter(k => !was.includes(k))); store(K, [id, ...was.filter(k => k !== id)].slice(0, 3)); delete s.ms; delete s.mr; if (id === 'key') return s;
  const used = new Set([['nur', 'b1', 'b2', 'wc3', 'lib'][s.cp]]), n = a => shuf(a.map((_, i) => i)), fl = shuf([0, 1, 2]); s.ms = id; Object.assign(s.f, { u_sci: 1, u_mus: 1, u_sta: 1 });
  if (id === 'fuse') s.mr = misSlots(fl, used.add('sto'));
  if (id === 'digit') s.mr = [...misSlots([...fl, pick1([1, 2])], used.add('sta')), ...Array.from({ length: 4 }, () => Math.random() * 10 | 0)];
  if (id === 'myst') s.mr = n(MYST).slice(0, 5);
  if (id === 'lost') { const k = n(LOST).slice(0, 3); for (const i of k) used.add(roomAt(LOST[i][2], LOST[i][4], LOST[i][5])); s.mr = [...k, ...misSlots(fl, used)]; }
  if (id === 'lock') { const c = n(WIN), o = []; for (const f of [0, 1, 2, ...shuf([0, 1, 2]).slice(0, 2)]) o.push(c.find(i => WIN[i][2] === f && !o.includes(i))); s.mr = o; }
  return s;
}
const misOk = (id, a) => { const R = { fuse: [28, 28, 28], digit: [28, 28, 28, 28, 10, 10, 10, 10], myst: Array(5).fill(MYST.length), lost: [5, 5, 5, 28, 28, 28], lock: Array(5).fill(WIN.length) }; return Object.hasOwn(R, String(id)) && Array.isArray(a) && a.length === R[id].length && a.every((v, i) => Number.isInteger(v) && v >= 0 && v < R[id][i]); };
const misSet = k => { S.f[k] = 1; wake(); save(); hud(); }, got1 = (p, n) => Array.from({ length: n }, (_, i) => i).filter(i => S.f[p + i]), misN = () => ({ fuse: 3, digit: 4, lost: 3 })[S.ms] || 5;
const misDone = () => S.ms === 'fuse' || S.ms === 'digit' ? !!S.f.mend : got1(S.ms === 'lost' ? 'd' : 'm', misN()).length === misN();
const misCode = () => S.mr.slice(4).map((d, i) => S.f['m' + i] ? d : '？').join(' ');
const misHave = () => S.items.exit !== undefined ? [] : S.ms === 'lost' ? [0, 1, 2].filter(i => S.f['m' + i] && !S.f['d' + i]).map(i => LOST[S.mr[i]][0]) : S.ms === 'fuse' && got1('m', 3).length ? [`ヒューズ ${got1('m', 3).length}本`] : [];
// 置いてある物（ヒューズ・数字の紙・忘れ物）：場所の番号 → 何番目か
const misItem = i => { const a = S.ms === 'lost' ? S.mr.slice(3) : S.ms === 'fuse' || S.ms === 'digit' ? S.mr.slice(0, misN()) : [], k = a.indexOf(i); return k < 0 || S.f['m' + k] ? -1 : k; };
// まだ残っている場所。見つける物は hid
function misLeft() {
  const o = [], n = misN(), all = (p, fn) => { for (let i = 0; i < n; i++) if (!S.f[p + i]) o.push(fn(i)); };
  if (S.ms === 'myst') all('m', i => { const q = MYST[S.mr[i]]; return { x: q[0], y: q[1], z: q[2], f: q[3] }; });
  else if (S.ms === 'lock') all('m', i => { const q = WIN[S.mr[i]]; return { x: q[0], y: 1.4, z: q[1], f: q[2] }; });
  else if (S.ms === 'lost') { for (let i = 0; i < 3; i++) if (S.f['m' + i] && !S.f['d' + i]) { const q = LOST[S.mr[i]]; o.push({ x: q[2], y: q[3], z: q[4], f: q[5], to: q }); } all('m', i => ({ ...slotQ(S.mr[3 + i]), hid: 1 })); }
  else { all('m', i => ({ ...slotQ(S.mr[i]), hid: 1 })); if (!o.length && !S.f.mend) o.push(S.ms === 'fuse' ? { x: 41.7, y: 1.45, z: 15, f: 0 } : { x: 30.75, y: 1.5, z: 25, f: 0 }); }
  return o;
}
const misF = () => { const L = misLeft(); return L.length ? L.reduce((a, b) => Math.abs(b.f - P.f) < Math.abs(a.f - P.f) ? b : a).f : 0; };
// 残りの場所の手がかり。「こわい」から上では、置いてある物は階だけ教える
function misWhere(L) {
  const fs = [...new Set(L.map(q => q.f))].sort((a, b) => Math.abs(a - P.f) - Math.abs(b - P.f));
  return fs.map(f => { const a = L.filter(q => q.f === f); return S.diff > 1 && a[0].hid ? `${FL(f)}に${a.length}つ` : `${FL(f)}：${[...new Set(a.map(rmName))].join('・')}`; }).join('　');
}
function misNeed() {
  const L = misLeft(), n = misN(), h = got1('m', n).length, t = `【${MIS[S.ms].name}】`, hid = L.filter(q => q.hid);
  if (S.ms === 'fuse') return h < n ? [`${t}ヒューズを探す　${h} / ${n}`, misWhere(L)] : [`${t}分電盤にヒューズを入れる`, '1階の倉庫。南の廊下から入れる'];
  if (S.ms === 'digit') return h < n ? [`${t}数字の紙を探す　${h} / ${n}`, `${misCode()}　${misWhere(L)}`] : [`${t}職員室の鍵箱を開ける`, `1階。番号は ${misCode()}`];
  if (S.ms === 'myst') return [`${t}不思議を確かめる　${h} / ${n}`, misWhere(L)];
  if (S.ms === 'lock') return [`${t}開いた窓を閉める　${h} / ${n}`, misWhere(L)];
  return [`${t}忘れ物を返す　${got1('d', n).length} / ${n}`, [...L.filter(q => q.to).map(q => `${q.to[0]}は${FL(q.f)}の${rmName(q)}へ`), ...(hid.length ? [`忘れ物　${misWhere(hid)}`] : [])].join('　')];
}
const misIntro = () => { const m = MIS[S.ms || 'key']; return [`今夜のミッション\n「${m.name}」`, m.goal]; };
function misFin() {
  if (S.items.pri === undefined) S.items.pri = 1; say({ fuse: '一瞬だけ、校舎じゅうの明かりがついた。分電盤の中に、鍵がふたつ。', digit: '鍵箱が開いた。中に、鍵がふたつ。', myst: '……六つ目の不思議。ポケットに、入れたおぼえのない鍵がふたつ。', lost: '最後の忘れ物の下に、鍵がふたつ、置いてあった。', lock: '「……戸締まり、ごくろうさま」　窓のそばに、鍵がふたつ。' }[S.ms], S.ms === 'lock');
  gain('exit', '昇降口の鍵と、校長室の鍵を手に入れた！'); sfx('bell'); cast('bell'); P.dark = 2.2;
}
const misHold = (d, done) => { busy = { t: 0, d, x: P.x, z: P.z, done }; sfx('search'); };
const curt = [];
function misSpots(sp, setF) {
  SLOT.forEach(([x, y, z, f], i) => { setF(f); const k = () => misItem(i), act = () => misHold(1, () => { const n = k(); if (n < 0) return; sfx('pick'); misSet('m' + n); const h = got1('m', misN()).length;
      if (S.ms === 'fuse') say(h < 3 ? `ヒューズを見つけた。あと${3 - h}本。` : 'ヒューズがそろった。1階の倉庫の分電盤へ。');
      else if (S.ms === 'digit') say(`${'一二三四'[n]}けた目は「${S.mr[4 + n]}」。${h < 4 ? `あと${4 - h}枚。` : 'これで全部だ。1階の職員室の鍵箱へ。'}`);
      else { const q = LOST[S.mr[n]]; say(`だれかの忘れ物。${q[0]}だ。${FL(q[5])}の${q[1]}に返そう。`); } });
    for (const ms of ['fuse', 'digit', 'lost']) sp(x, y, z, { fuse: 'ヒューズを拾う', digit: '数字の紙を拾う', lost: '忘れ物を拾う' }[ms], act, { ms, key: 1, on: () => k() >= 0 }); });
  MYST.forEach(([x, y, z, f, t, line, snd], i) => { setF(f); const n = () => S.ms === 'myst' ? S.mr.indexOf(i) : -1; sp(x, y, z, `「${t}」を確かめる`, () => misHold(1.4, () => { misSet('m' + n()); snd(); P.jolt = .7; P.dark = .6; buzz(90); say(line); }), { ms: 'myst', key: 1, on: () => n() >= 0 && !S.f['m' + n()] }); });
  LOST.forEach(([t, to, x, y, z, f], i) => { setF(f); const n = () => S.ms === 'lost' ? S.mr.slice(0, 3).indexOf(i) : -1; sp(x, y, z, `${t}を返す`, () => misHold(1, () => { misSet('d' + n()); sfx('pick'); const h = got1('d', 3).length; say(`${t}を返した。${h < 3 ? `あと${3 - h}つ。` : ''}`); setTimeout(() => mode === 'play' && sfx('giggle', x, z, f), 900); }), { ms: 'lost', key: 1, on: () => n() >= 0 && !!S.f['m' + n()] && !S.f['d' + n()] }); });
  WIN.forEach(([x, z, f], i) => { setF(f); const side = x < 1 || x > 44, m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6), new THREE.MeshPhongMaterial({ color: 0xd9dfd6, emissive: 0x1a2224, side: THREE.DoubleSide, transparent: true, opacity: .88 })); m.geometry.translate(0, -.8, 0); m.position.set(x, 2.5, z); m.rotation.order = 'YXZ'; m.rotation.y = side ? (x < 1 ? 1 : -1) * Math.PI / 2 : z < 1 ? 0 : Math.PI; m.visible = false; W.groups[f].add(m); curt.push(m);
    const n = () => S.ms === 'lock' ? S.mr.indexOf(i) : -1; sp(x, 1.4, z, '窓を閉める', () => misHold(1.6, () => { misSet('m' + n()); sfx('bang', x, z, f); P.noise = Math.max(P.noise, 9); const h = got1('m', 5).length; if (h < 5) say(`窓を閉めた。あと${5 - h}つ。……今の音、聞こえたかもしれない。`); }), { ms: 'lock', key: 1, on: () => n() >= 0 && !S.f['m' + n()] }); });
  setF(0); W.mk(new THREE.BoxGeometry(1, 1, 1), 0x7f8a86, 41.84, 1.45, 15, .14, .8, .6, W.groups[0]); W.mk(new THREE.BoxGeometry(1, 1, 1), 0xc9b04a, 41.76, 1.62, 15, .01, .14, .2, W.groups[0]);
  sp(41.7, 1.45, 15, '分電盤にヒューズを入れる', () => misHold(2.5, () => { sfx('unlock'); misSet('mend'); }), { ms: 'fuse', key: 1, on: () => got1('m', 3).length === 3 && !S.f.mend });
  sp(30.75, 1.5, 25, '鍵箱を調べる', () => { $('boxmsg').textContent = `わかっている数字：${misCode()}`; open('mBox'); }, { ms: 'digit', key: 1, on: () => !S.f.mend });
}
// 物の見た目と、重なる「調べる」を消す
function showMis() {
  SLOT.forEach((q, i) => { const on = S.ms && misItem(i) >= 0; q.s.mesh.visible = !!on; if (on) q.s.mesh.material.color.setHex({ fuse: 0xd08a2c, digit: 0xf4f0e2, lost: 0x6fa3c8 }[S.ms]); });
  WIN.forEach((_, i) => { const k = S.ms === 'lock' ? S.mr.indexOf(i) : -1; curt[i].visible = k >= 0 && !S.f['m' + k]; });
  const L = S.ms ? W.spots.filter(s => s.ms && live(s)) : []; for (const s of W.spots) if (s.kind === 'use' && !s.ms && !s.night && !s.keep && !s.key) s.off = L.some(q => q.f === s.f && hyp(q.x - s.x, q.y - s.y, q.z - s.z) < .9);
}

// ==== 1コマ ====
function findFocus() {
  if (P.down) return null; if (P.hide) return { name: '外に出る' }; let best = null, bs = touch ? .5 : .62; const here = roomAt(P.x, P.z, P.f), cy = Math.cos(P.pitch), fx0 = -Math.sin(P.yaw) * cy, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cy;
  if (Math.abs(climb(P)) > .1) return null; const tryIt = (o, x, y, z, r, loose) => { const dx = x - P.x, dy = y - P.eye, dz = z - P.z, h = hyp(dx, dz); if (h > r) return; const l = hyp(h, dy) || 1, dot = (dx * fx0 + dy * fy + dz * fz) / l - h * .06 - (loose || 0); if (dot > bs) { bs = dot; best = o; } };
  for (const s of W.spots) if (s.f === P.f && live(s) && (s.kind === 'hide' && !(co?.up && pals().some(q => q.hide === s)) || s.kind !== 'hide' && !s.gone?.() || s.keep || s.key) && (roomAt(s.x, s.z, s.f) === here || s.r)) tryIt(s, s.x, s.y, s.z, s.r || 1.75, s.gone?.() ? .2 : 0);
  for (const d of W.doors) if (d.f === P.f) tryIt(d.o || (d.o = { kind: 'door', d }), d.x, clamp(P.eye + P.pitch * .6, .6, 1.6), d.z, 1.7, .05); if (co?.up) for (const q of PL.values()) if (q.on && q.down && q.f === P.f) tryIt(q.o || (q.o = { kind: 'pal', q }), q.x, .5, q.z, 2.1, -.3); return best;
}
const nameOf = f => f.kind === 'pal' ? `${nm(f.q)}を助け起こす` : f.kind !== 'door' ? taken(f) ? '使用中の個室をたたく' : f.name : f.d.lock === 'seal' ? `ふさがれたドア（${W.rooms[f.d.room].name}）` : locked(f.d) ? (S.items[f.d.lock] ? `${KEYN[f.d.lock]}で開ける` : `鍵のかかったドア（${W.rooms[f.d.room].name}）`) : f.d.open ? 'ドアを閉める' : `ドアを開ける（${roomAt(P.x, P.z, P.f) === 'cor' ? W.rooms[f.d.room].name : '廊下'}）`;
let tm = 0, manYaw = .8;
function over() { $('over').querySelector('h2').textContent = killer ? 'みつけた' : 'つかまった'; $('bRetry').textContent = S.night ? 'もう一度、第一夜から' : 'つづきから'; mode = 'over'; $('hud').hidden = true; $('fade').style.cssText = ''; $('red').style.opacity = 0; $('slit').style.opacity = 0; if (chaseG) chaseG.gain.setTargetAtTime(0, AC.currentTime, .1); $('overt').textContent = ['見つかったら、ドアを閉めて時間をかせごう。', '見られていないときにロッカーへ。中なら見つからない。', '走る音は遠くまでひびく。近くにいるときは歩こう。', 'しゃがめば、廊下の窓の下をこっそり通れる。', '階段は東と西の2つ。反対側から逃げれば、引きはなせる。'][S.deaths % 5] + '　持ち物はそのまま残っています。'; show('over'); if (killer) $('overt').textContent = 'いのこりは、見ているあいだ動けない。足音がしたら、ふり返って照らそう。　持ち物はそのまま残っています。'; if (S.night) nightOver(); if (co?.up) $('overt').textContent = '全員つかまってしまった。だれかが無事なら、助け起こせる。　持ち物はそのまま残っています。'; }
// ---- 先生がいなくても起きる、こわいできごと ----
const ev = { t: 14, shade: 0, seen: 0, echo: 0, seal: 0 };
const inView = (x, z, w = .55) => Math.cos(angd(P.yaw + Math.PI, Math.atan2(x - P.x, z - P.z))) > w;
const near3 = (c, far, n) => { const q = c.map(([x, z]) => [x, z, hyp(x - P.x, z - P.z)]).sort((a, b) => a[2] - b[2])[0]; if (q[2] > far) return false; sfx(n, q[0], q[1], P.f); return true; };
const EV = {
  above: () => { if (P.f > 1) return false; const a = Math.random() * 6.3; sfx('patter', P.x + Math.cos(a) * 3, P.z + Math.sin(a) * 3, P.f + 1); if (!S.f.pat) { S.f.pat = 1; say('……上の階を、だれかが走っていった。'); } },
  slam: () => { const c = W.doors.filter(d => d.f === P.f && !d.lock && hyp(d.x - P.x, d.z - P.z) > 6 && hyp(d.x - P.x, d.z - P.z) < 22); if (!c.length) return false; const d = c[Math.random() * c.length | 0]; d.open = !d.open; sfx('bang', d.x, d.z, d.f); tx({ t: 'door', id: d.id, v: d.open, b: 1 }); },
  dark: () => { if (!P.light) return false; P.dark = 1.7; sfx('lock'); setTimeout(() => mode === 'play' && !modal && P.dark > 0 && sfx('whisper'), 700); },
  whisper: () => sfx('whisper'),
  drip: () => near3([[39.4, 4.5]], 18, 'drip'),
  flush: () => near3([[42.35, .8]], 22, 'flush') && (S.f.flu || (S.f.flu = 1, say('……トイレの水が、ひとりでに流れた。')), true),
  creak: () => { const d = pick1(W.doors.filter(d => d.f === P.f && hyp(d.x - P.x, d.z - P.z) > 3 && hyp(d.x - P.x, d.z - P.z) < 15)); if (!d) return false; sfx('creak', d.x, d.z, d.f); },
  scratch: () => { const a = Math.random() * 6.3; sfx('scratch', P.x + Math.cos(a) * 3, P.z + Math.sin(a) * 3, P.f); },
  marble: () => { if (P.f > 1) return false; const a = Math.random() * 6.3; sfx('marble', P.x + Math.cos(a) * 2, P.z + Math.sin(a) * 2, P.f + 1); },
  sob: () => { const a = Math.random() * 6.3; sfx('sob', P.x + Math.cos(a) * 9, P.z + Math.sin(a) * 9, P.f); },
  phone: () => P.f === 0 && near3([[25, 25]], 40, 'phone') && (S.f.pho || (S.f.pho = 1, say('……職員室で、電話が鳴っている。')), true),
  radio: () => { const a = Math.random() * 6.3; sfx('radio', P.x + Math.cos(a) * 6, P.z + Math.sin(a) * 6, P.f); },
  nail: () => P.f > 0 && near3([[10.2, 3.6], [19.2, 3.6]], 20, 'nail'),
  stall: () => near3([[42.35, 1.6]], 14, 'knock'),
  knock: () => { const c = W.spots.filter(s => s.kind === 'hide' && s.f === P.f && hyp(s.x - P.x, s.z - P.z) < 12); if (!c.length) return false; const s = c[Math.random() * c.length | 0]; sfx('rattle', s.x, s.z, s.f); },
  shade: () => { const c = HALL.filter(([x, z]) => { const d = hyp(x - P.x, z - P.z); return d > 8 && d < 17 && inView(x, z, .75) && sees(P.x, P.z, x, z, false, P.f); }); if (!c.length || shaftOf(P.x)) return false; const [x, z] = c[Math.random() * c.length | 0]; W.shade.position.set(x, P.f * W.FH, z); W.shade.rotation.y = Math.atan2(P.x - x, P.z - z); W.shade.visible = true; ev.shade = 9; ev.seen = 0; ev.sf = P.f; } };
function events(dt, dist) {
  if (ev.shade > 0) { const s = W.shade.position, d = hyp(s.x - P.x, s.z - P.z), v = P.f === ev.sf && inView(s.x, s.z, .8) && sees(P.x, P.z, s.x, s.z, false, P.f); ev.shade -= dt; if (v) { if (!ev.seen) { sfx('sting'); } ev.seen += dt; } if (ev.seen > 1.5 || d < 5 || ev.shade <= 0 || P.f !== ev.sf) { if (ev.seen) { P.dark = .55; sfx('whisper'); } ev.shade = 0; W.shade.visible = false; } }
  // 立ち止まると、足音がひとつ多い
  if (ev.echo > 0) { ev.echo -= dt; if (ev.echo <= 0) sfx('behind'); }
  if (P.dark > 0) P.dark -= dt;
  if (en.st === 'chase' || en.st === 'check' || P.hide || P.det > .05) return;
  ev.seal -= dt; if (ev.seal <= 0 && S.f.exitSeen) { const d = W.doors.find(d => d.lock === 'seal' && d.f === P.f && hyp(d.x - P.x, d.z - P.z) < 1.9); if (d) { ev.seal = 70; if (Math.random() < .6) { sfx('bang', d.x, d.z, d.f, 2); P.jolt = .7; buzz(120); } } }
  ev.t -= dt; if (ev.t <= 0) { ev.t = (10 + Math.random() * 12) * spook().ev; const k = Object.keys(EV).filter(k => k !== ev.last && !(lv() && k === 'shade') && (k !== 'dark' || dist > 12)); for (let i = 0; i < 4; i++) { const n = k[Math.random() * k.length | 0]; if (EV[n]() !== false) { ev.last = n; break; } } }
}
function update(dt) {
  tm += dt; const D = dif(); for (const d of W.doors) { d.k = clamp(d.k + (d.open ? 1 : -1) * dt * 2.8, 0, 1); }
  // せりふ
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').style.opacity = 0; } else if (sayQ.length && (!modal || co?.run && modal !== 'mNote')) { const [t, w] = sayQ.shift(); $('say').textContent = t; $('say').className = w ? 'sensei' : ''; $('say').style.opacity = 1; sayT = 1.7 + t.length * .085; }
  if (co) coTick(dt); if (co ? co.run && boss() : mode === 'play' && !modal) enemy(dt);
  if (mode === 'play' && (!modal || co)) {
    S.t += dt; P.noise = Math.max(0, P.noise - dt * 12); if (en.intro > 0) { en.intro -= dt; P.pitch += (-.02 - P.pitch) * dt * 1.2; }
    let mx = stick.x, mz = stick.y; const K = (...a) => a.some(k => keys.has(k)); if (K('KeyW', 'ArrowUp')) mz--; if (K('KeyS', 'ArrowDown')) mz++; if (K('KeyA')) mx--; if (K('KeyD')) mx++; if (K('ArrowLeft')) P.yaw += dt * 2.1 * opt.s; if (K('ArrowRight')) P.yaw -= dt * 2.1 * opt.s; if (modal || P.down || peek || P.held > 0 || P.wake > 1) mx = mz = 0;
    P.jolt = Math.max(0, P.jolt - dt * 1.5); const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; } const mv = Math.min(1, l); let rn = (K('ShiftLeft', 'ShiftRight') || run) && mv > .3 && !P.tired && !P.hide; if (rn) P.crouch = false;
    P.sta = clamp(P.sta + (rn ? -dt / D.sta : dt / (mv ? 7 : 4)), 0, 1); if (P.sta <= 0) { if (!P.tired) sfx('gasp'); P.tired = true; run = false; } if (P.sta > .35) P.tired = false;
    if (P.wake > 0) P.wake -= dt; if (P.held > 0) P.held -= dt;
    if (!P.hide && mv > .02) { const sp = (P.crouch ? 1.35 : rn ? 4.3 : 2.45) * (climb(P) ? .85 : 1), oz = P.z, of = P.f, s = Math.sin(P.yaw), c = Math.cos(P.yaw); P.x += (mx * c + mz * s) * sp * dt; P.z += (-mx * s + mz * c) * sp * dt; collide(P, .26); crossed(P, oz); if (of !== P.f) S.night || S.ms ? hud() : $('fl').textContent = FL(P.f); P.walk += dt; P.still = 0; const o = P.bob; P.bob += dt * mv * (rn ? 11.5 : P.crouch ? 5 : 7.6); if (Math.floor(o / Math.PI) !== Math.floor(P.bob / Math.PI)) { sfx('step', P.crouch ? .06 : rn ? .7 : .28); if (rn) P.noise = Math.max(P.noise, 9); } } else { P.still = (P.still || 0) + dt; if (P.still > .12 && P.walk) { if (P.walk > 2.5 && !P.hide && en.st !== 'chase' && Math.random() < .14) ev.echo = .3; P.walk = 0; } }
    P.eye += ((P.down ? .5 : peek ? .27 : P.hide ? P.hide.low ? .24 : P.wake > 0 ? 1.15 : 1.5 : P.wake > 0 ? .8 : P.crouch ? .92 : 1.55) - P.eye) * Math.min(1, dt * 9);
    if (busy) { busy.t += dt; $('hold').hidden = false; $('hold').firstElementChild.style.width = busy.t / busy.d * 100 + '%'; if (hyp(P.x - busy.x, P.z - busy.z) > .5) { busy = null; say('手をはなしてしまった。'); } else if (busy.t >= busy.d) { const b = busy; busy = null; b.done(); } } else $('hold').hidden = true;
    if (lv() && S.f.awake && en.st !== 'chase' && !modal && (creepT -= dt) <= 0) { creepT = 65 + Math.random() * 50; if (!sayQ.length && sayT <= 0) { sfx('whisper'); say(CREEP[creepI++ % CREEP.length](), 1); } }
    // 「ふつう」から上は、昇降口へ行かなくても、時間がたつと先生が動きだす
    if (!S.f.awake && !modal && spook().wake && S.t > spook().wake) { wake(true); en.calm = Math.min(en.calm, S.diff > 2 ? 4 : 8); say('……どこかで、鍵束の鳴る音がする。'); if (lv()) inoReset(12); PH.t = (spook().ph || [99])[0] * .6; }
    if (S.ms && S.items.exit === undefined && misDone()) misFin(); guide(dt); if (lv()) haunt(dt); $('bat').hidden = !S.night; if (mode === 'play' && !P.down && !modal) { if (PH.kind || spook().ph && S.f.awake && !peek) phantom(dt); scenes(dt); }
    if (mode !== 'play') return;
    if (mode === 'play' && !modal) { focus = busy || peek || P.wake > 0 || P.held > 0 ? null : findFocus(); $('act').hidden = !focus; if (focus) { const n = nameOf(focus); if ($('act').dataset.n !== n) { $('act').dataset.n = n; $('act').innerHTML = '<b>E</b>'; $('act').append(n); } } }
    // こわさの表示
    const dist = en.st === 'off' ? 99 : gap(), ch = en.st === 'chase' && (!co || en.tg === P), fear = ch || en.st === 'check' && (!co || en.tg === P) ? 1 : clamp(1 - dist / 12, 0, 1); events(dt, dist);
    if (ch && !en.scr) { drumT -= dt; if (drumT <= 0) { drumT = clamp(.24 + dist * .03, .27, .5); en.dk = !en.dk; sfx('drum', en.dk); } }
    heartT -= dt; if (fear > .12 && heartT <= 0) { heartT = 1.15 - fear * .65; sfx('heart', .2 + fear * .7); }
    if (chaseG) { chaseG.gain.setTargetAtTime(ch ? .5 : 0, AC.currentTime, .35); }
    $('red').style.opacity = ch ? .55 + Math.sin(tm * 7) * .12 : P.down ? .45 : P.det * .4; const ey = ch ? 1 : P.det; $('eye').style.opacity = ey > .03 ? 1 : 0; $('pupil').setAttribute('r', 2 + ey * 9); $('eyet').textContent = ch ? '逃げろ！' : 'みられている';
    $('slit').style.opacity = P.hide && !P.hide.low ? 1 : 0; document.body.classList.toggle('hid', !!P.hide); $('sta').style.opacity = P.sta < .99 ? 1 : 0; $('sta').firstElementChild.style.cssText = `width:${P.sta * 100}%;${P.tired ? 'background:#ff8a75' : ''}`; $('bRun').className = run ? 'on' : ''; $('bCrouch').className = P.crouch ? 'on' : ''; $('bLight').className = P.light ? 'on' : '';
    // しかけ
    const here = roomAt(P.x, P.z, P.f); if (here !== 'b2') S.f.left = S.f.left || (S.f.awake ? 1 : 0); if (S.f.left && !S.f.behind && here === 'b2' && (S.items.sci !== undefined || S.ms && S.f.m0)) { W.board.visible = false; W.boardAlt.visible = true; if (Math.cos(angd(P.yaw, Math.PI / 2)) > .8 && P.x > 21) { S.f.behind = 1; sfx('sting'); say('黒板の字が、変わっている。'); } }
    const ma = Math.atan2(W.man.position.x - P.x, W.man.position.z - P.z), looking = here === 'sci' && Math.cos(angd(P.yaw + Math.PI, ma)) > .45; if (!looking) manYaw = Math.atan2(P.x - W.man.position.x, P.z - W.man.position.z); W.man.rotation.y = manYaw;
    // マネキンは、見ていない間だけ動く
    if (here === 'sew') for (const g of W.dolls) { const dx = P.x - g.position.x, dz = P.z - g.position.z, d = hyp(dx, dz); if (P.light && inView(g.position.x, g.position.z, .5) && !P.hide) { if (g.moved > .5 && d < 2.6) { g.moved = 0; if (!S.f.doll) { S.f.doll = 1; sfx('sting'); P.jolt = .8; say('……さっきと、場所がちがう。'); } } continue; } g.rotation.y = Math.atan2(dx, dz); if (d > 1.15) { const nx = g.position.x + dx / d * dt * .9, nz = g.position.z + dz / d * dt * .9; if (free(at(nx, nz, 2))) { g.position.x = nx; g.position.z = nz; g.moved = (g.moved || 0) + dt * .9; } } }
    // テレビの砂あらし
    if (here === 'duty' && (tm * 15 | 0) !== W.tvT) { W.tvT = tm * 15 | 0; const g = W.tvG; for (let i = 0; i < 260; i++) { const v = Math.random() * 200 | 0; g.fillStyle = `rgb(${v},${v + 10},${v + 18})`; g.fillRect(Math.random() * 64, Math.random() * 48, 5, 1.5); } if (Math.random() < .03) { g.fillStyle = '#0a0c0e'; g.beginPath(); g.ellipse(32, 24, 9, 13, 0, 0, 7); g.fill(); g.fillRect(17, 36, 30, 12); } W.tv.needsUpdate = true; }
  }
  if (mode === 'caught' && co && en.ct + dt > 1.6) coDown(); else if (mode === 'caught') { en.ct += dt; const f = Math.min(1, en.ct / .16); $('red').style.opacity = f * .6; if (en.ct > 1.15) $('fade').style.cssText = 'transition:opacity .25s;opacity:1'; if (en.ct > 1.6) over(); }
}
function draw() {
  const menu = mode === 'title' || mode === 'load'; if (menu) for (const g of [...INO, PH]) if (g.m) g.m.g.visible = false; const F = menu ? 1 : P.f, near = !menu && (P.x > 43 || P.x < 2), py = menu ? 0 : levelOf(P); W.groups.forEach((g, f) => { g.visible = f === 3 || f === F || near && Math.abs(f - F) === 1; });
  for (const d of W.doors) d.mesh.position.x = d.x - 1.14 * d.k * (d.x % 1 ? 1 : 1), d.mesh.position.z = d.z + d.side * (.02 + .13 * Math.min(1, d.k * 3));
  const b = Math.sin(P.bob * 1) * .028; let glx = P.x, glz = P.z;
  if (mode === 'title' || mode === 'load') { glx = 30; glz = 9.5; cam.position.set(33.4 + Math.sin(tm * .2) * .15, W.FH + 1.45, 9.75); cam.rotation.set(.02, Math.PI / 2 + .1 + Math.sin(tm * .16) * .035, 0); sen.g.visible = true; sen.g.position.set(27.6, W.FH, 9.25); sen.g.rotation.y = Math.PI / 2; sen.pose(tm, 0, false); spot.intensity = 1.1; if (met && PH.m) { const c = tm % 23; if (c > 15 && c < 22.6) { const near = c > 22.3; PH.m.g.visible = true; sen.g.visible = false; PH.m.g.position.set(near ? 32.6 : 29.6, W.FH + (near ? .35 : 0), near ? 9.7 : 9.5); PH.m.g.rotation.set(0, Math.PI / 2, 0); PH.m.pose(near ? 1 : 5, 0); } } }
  else {
    cam.position.set(P.x + Math.cos(P.yaw) * b * .5, py + P.eye + Math.abs(b), P.z - Math.sin(P.yaw) * b * .5); const j = P.jolt * .035; cam.rotation.set(P.pitch + (Math.random() - .5) * j, P.yaw + (Math.random() - .5) * j, (Math.random() - .5) * j * 1.6);
    const fv = baseFov - Math.min(1, P.jolt) * 9; if (Math.abs(cam.fov - fv) > .05) { cam.fov = fv; cam.updateProjectionMatrix(); }
    const gd = en.st === 'off' ? 99 : gap(), fl = P.dark > 0 ? (P.dark < .5 && Math.random() < .5 && !inoCut ? .7 : .03) : en.st === 'chase' ? (Math.random() < .12 ? .25 : 1) : gd < 9 && Math.random() < .16 * (1 - gd / 9) ? .2 : 1; // 先生が近いと明かりがちらつく
    spot.intensity = P.light && !P.hide ? 1.9 * fl * power() : 0; drawIno(near); drawPh(); W.arm.visible = armT > 0; if (armT > 0) W.arm.position.set(19.25 - .85 * Math.min(1, (1.5 - armT) * 6) * Math.min(1, armT * 3), 0, armZ);
    if (co && !boss()) ease(en, .07); else { en.vx = en.x; en.vz = en.z; en.vy = levelOf(en); en.vyaw = en.yaw; } const on = en.st !== 'off' && (en.f === P.f || Math.abs(en.f - P.f) === 1 && near && shaftOf(en.x) > 0); sen.g.visible = on; if (on) { sen.g.position.set(en.vx, en.vy, en.vz); sen.g.rotation.y = en.vyaw; sen.pose(tm, en.mv || 0, en.st === 'chase' && !en.stun && mode !== 'cut' && mode !== 'letter'); if (en.st === 'check' && !en.path.length) { const k = Math.min(1, en.look * .8); if (en.tg.hide?.low) { sen.g.position.y -= .78 * k; sen.body.rotation.x = 1.3 * k; sen.head.rotation.x = -1 * k; sen.g.position.x -= Math.sin(en.vyaw) * .95 * k; sen.g.position.z -= Math.cos(en.vyaw) * .95 * k; } else sen.g.position.y -= .62 * k; sen.head.rotation.z = .2 + Math.sin(tm * .9) * .3; } }
    if (killer && (mode === 'caught' || mode === 'over')) faceIno(py); else if (mode === 'caught' || mode === 'over') { const fxx = -Math.sin(P.yaw), fzz = -Math.cos(P.yaw), k = Math.min(1, en.ct / .13), r = 1.25 - .72 * k, sh = .018 * (en.ct < 1.2 ? 1 : 0); sen.pose(tm, 0, true); sen.body.rotation.x = 0; sen.head.rotation.x = 0; sen.mouth.scale.set(.036, .012 + .062 * k, .034); sen.mouth.position.y = -.088 - sen.mouth.scale.y * .55; sen.head.rotation.z = .12 + (Math.random() - .5) * .1; $('hud').hidden = true; sen.g.position.set(P.x + fxx * r, py + P.eye - 2.17, P.z + fzz * r); sen.g.rotation.y = P.yaw; cam.rotation.set((Math.random() - .5) * sh * 3, P.yaw + (Math.random() - .5) * sh * 3, (Math.random() - .5) * sh * 6); spot.intensity = .3; }
    if (mode === 'letter' || mode === 'cut') { const a = Math.atan2(en.x - P.x, en.z - P.z) + Math.PI; P.yaw += angd(P.yaw, a) * .1; P.pitch += (.16 - P.pitch) * .1; }
  }
  if (torch) drawPals(near);
  sen.light.intensity = (1.35 + Math.sin(tm * 11) * .12 + Math.sin(tm * 17.3) * .1); sen.light.visible = true; if (!sen.g.visible) sen.light.intensity = 0;
  let g = W.greens[0], gd = 1e9; for (const q of W.greens) { if (q[3] !== F) continue; const d = hyp(q[0] - glx, q[2] - glz); if (d < gd) { gd = d; g = q; } } gl.position.set(g[0], g[1], g[2]); const fin = !menu && S.items.exit; gl.color.setHex(fin ? 0xff2a1c : 0x35e08c); gl.intensity = fin ? .75 + Math.sin(tm * 5) * .5 : .75; // 鍵を取ったあとは赤い明かりが脈打つ
  for (const m of curt) if (m.visible) m.rotation.x = -(.16 + Math.sin(tm * 1.7 + m.position.x) * .13); // 風でゆれるカーテン
  hemi.intensity = (mode === 'caught' ? .07 : .2) * opt.b; ren.toneMappingExposure = 1; dust.position.set(cam.position.x + Math.sin(tm * .1) * .4, cam.position.y + Math.sin(tm * .13) * .3, cam.position.z); dust.visible = P.light && mode === 'play';
  for (const m of marks) { const d = m.o.f === P.f ? hyp(m.o.x - P.x, m.o.z - P.z) : 99; m.g.material.opacity = m.o.done || mode !== 'play' ? 0 : clamp(1 - d / (m.o.key || m.o.night ? 6 : 4), 0, .75) * (.65 + Math.sin(tm * 3 + m.o.x) * .35); m.g.visible = m.g.material.opacity > .01; }
  ren.render(scene, cam);
}
function loop(t) { requestAnimationFrame(loop); const raw = (t - frameT) / 1000; frameT = t; const dt = Math.min(.05, raw || .016); if (raw < .5) { slow = slow * .97 + (raw > .034 ? .03 : 0); if (slow > .75 && ren.shadowMap.enabled && tm > 4) { slow = 0; if (spot.castShadow) spot.castShadow = false; else ren.setPixelRatio(.8); size(); } } update(dt); draw(); if (mode !== 'title') tally('beat'); }

// ==== はじまり ====
(async () => {
  setTouch(touch); const L = $('load');
  if (!window.THREE) { L.textContent = 'ゲームの読みこみに失敗しました。通信を確かめて、もう一度開いてください。'; return; }
  try { await Promise.race([Promise.all(['700 40px "Zen Kaku Gothic New"', '600 40px "Klee One"', '400 40px "Zen Antique"'].map(f => document.fonts.load(f, '夜の学校年月日理科室音楽保健美術図書放送倉庫校長職員昇降口非常口黒板下時刻'))), new Promise(r => setTimeout(r, 3500))]); } catch {}
  try { S = fresh(1); init3d(); } catch (e) { console.error(e); L.textContent = 'この端末では3D表示（WebGL）が使えないため、遊べません。別のブラウザで開いてみてください。'; return; }
  title(); const inv = /^#r=(\d{5})$/.exec(location.hash)?.[1]; if (inv) room('link', inv);
  if (window.__TEST) window.__TEST = { PL, pals, MIS, misPick, misOk, misLeft, live, hostStart, got, wire, merge, findFocus, get Q() { return pals()[0]; }, taken, WAKE, peek: () => peek, arm: () => armT, PH, phStart, CREEP, INO, SLOT, night: { nightNew, nightNext, inoPut, watched, lay, night }, load, KEY, KEY3, REC, co: () => co, boss, hud, placeMe, say: () => $('say').textContent, S: () => S, P, en, W, update, draw, start, interact, findPath, stNext, press, dial, close, caught, ending, note, map, list, keys, sees, mode: () => mode, modal: () => modal, focus: () => focus, cellOf, free, at, crossed, WAY, EV, ev, events, sfx, audio, fx, seesE, gap, hide, spawn, useDoor, audioOut: () => [AC, out], setMode: m => mode = m, setS: s => (S = s, hud()) }; else requestAnimationFrame(loop);
})();
}
