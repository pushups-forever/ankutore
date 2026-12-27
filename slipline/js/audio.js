// 音はすべてその場で合成する。
export class Sound {
  constructor() { this.vol = .8; this.music = true; }
  start() {
    if (this.ac) { this.ac.resume(); return; }
    const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = A.createGain(); this.out.gain.value = this.vol;
    const cp = A.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.out.connect(cp).connect(A.destination);
    const n = this.nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.race = A.createGain(); this.race.gain.value = 0; this.race.connect(this.out);
    this.me = this.engine(.30); this.others = [this.engine(.16), this.engine(.12)];
    this.wind = this.noise('bandpass', 700, .6); this.skid = this.noise('bandpass', 1500, 3); this.rain = this.noise('highpass', 2400, .3); this.crowd = this.noise('bandpass', 520, .8);
  }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ac.currentTime, .05); }
  noise(type, f, q) { const A = this.ac, s = A.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.race); s.start(0, Math.random()); return { b, g }; }
  engine(level) {
    const A = this.ac, g = A.createGain(), lp = A.createBiquadFilter(), sh = A.createWaveShaper(), pan = A.createStereoPanner(), os = []; g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 1.2;
    const cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 3.2) * .8; } sh.curve = cv;
    for (const [r, v, ty] of [[1, .36, 'sawtooth'], [.5, .34, 'sawtooth'], [1.005, .2, 'square'], [2.01, .14, 'sawtooth'], [.25, .16, 'triangle']]) { const o = A.createOscillator(), a = A.createGain(); o.type = ty; a.gain.value = v; o.connect(a).connect(sh); o.start(); os.push([o, r]); }
    const s = A.createBufferSource(); s.buffer = this.nb; s.loop = true; const bp = A.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5; const ng = A.createGain(); ng.gain.value = .12; s.connect(bp).connect(ng).connect(sh); s.start();
    sh.connect(lp).connect(g).connect(pan).connect(this.race); return { os, lp, g, bp, pan, level };
  }
  setEngine(e, rpm, thr, vol, pan = 0, dop = 1) { const t = this.ac.currentTime, f = (85 + rpm * 430) * dop; for (const [o, r] of e.os) o.frequency.setTargetAtTime(f * r, t, .018); e.bp.frequency.setTargetAtTime(f * 4, t, .03); e.lp.frequency.setTargetAtTime(700 + rpm * 2600 + thr * 2600, t, .04); e.g.gain.setTargetAtTime(e.level * vol * (.45 + thr * .55), t, .03); e.pan.pan.setTargetAtTime(pan, t, .05); }
  frame(me, near, wet, cam) {
    if (!this.ac) return; const t = this.ac.currentTime, S = (n, v) => n.g.gain.setTargetAtTime(v, t, .06);
    this.setEngine(this.me, me.rpm, me.pit?.st === 'stop' ? 0 : me.thr, 1); this.others.forEach((e, i) => { const o = near[i]; o ? this.setEngine(e, o.c.rpm, .8, Math.max(0, 1 - o.d / 90) ** 1.6 * 1.7, o.pan, o.dop) : e.g.gain.setTargetAtTime(0, t, .1); });
    S(this.wind, Math.min(.22, (me.v / 95) ** 2 * .22) * (cam === 1 ? 1.5 : 1)); this.wind.b.frequency.setTargetAtTime(400 + me.v * 9, t, .1); S(this.skid, me.slip > .3 && !wet && !me.off ? me.slip * .12 : me.off && me.v > 5 ? .10 : 0); this.skid.b.frequency.setTargetAtTime(me.off ? 260 : 1450, t, .05); S(this.rain, wet ? .05 : 0);
    S(this.crowd, Math.abs(me.stand ?? 999) < 220 ? .05 : .008);
  }
  raceOn(v) { if (this.ac) this.race.gain.setTargetAtTime(v ? 1 : 0, this.ac.currentTime, .15); }
  tone(f, d = .12, type = 'sine', v = .2, at = 0, to) { if (!this.ac) return; const A = this.ac, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d + .03); }
  burst(f, d, v, q = 1, at = 0) { if (!this.ac) return; const A = this.ac, t = A.currentTime + at, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + d + .02); }
  click() { this.tone(620, .06, 'triangle', .14); } ok() { this.tone(520, .1, 'triangle', .16); this.tone(780, .16, 'triangle', .16, .07); }
  shift(up) { this.burst(up ? 900 : 380, up ? .07 : .12, up ? .35 : .3, .8); } light() { this.tone(440, .22, 'square', .10); } go() { this.tone(880, .7, 'square', .13); }
  hit(e) { this.burst(180, .28, .5 + e, .7); this.burst(1800, .16, .3 * e, 1); } gun() { for (const a of [0, .09, .2, 1.25, 1.33]) { this.burst(2600, .16, .4, 5, a); this.tone(170, .16, 'sawtooth', .1, a, 320); } }
  flag() { [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, .5, 'triangle', .2, i * .13); this.tone(f / 2, .5, 'sawtooth', .05, i * .13); }); }
  // メニュー曲(このゲームのために作ったループ)
  playMusic(on) {
    this.wantMusic = on; if (!this.ac) return; clearInterval(this.mt); if (!on || !this.music) return; const A = this.ac; let step = 0, next = A.currentTime + .1;
    const ch = [[57, 60, 64, 71], [53, 57, 60, 67], [55, 59, 62, 69], [52, 55, 59, 66]], hz = n => 440 * 2 ** ((n - 69) / 12), arp = [0, 2, 1, 3, 2, 0, 3, 1];
    this.mt = setInterval(() => { while (next < A.currentTime + .25) { const at = next - A.currentTime, bar = Math.floor(step / 16) % 4, k = step % 16, c = ch[bar], sec = Math.floor(step / 64) % 4; if (k % 4 === 0) { this.tone(120, .16, 'sine', .22, at, 42); } if (k % 4 === 2 && sec > 0) this.burst(7500, .04, .05, 1, at); if ((k === 4 || k === 12) && sec > 0) this.burst(1700, .11, .10, .8, at); if (k % 2 === 0) this.tone(hz(c[0] - 24 + (k === 14 ? 7 : 0)), .15, 'sawtooth', .055, at); if (k % 2 === 1 || sec > 1) this.tone(hz(c[arp[(k + bar * 3) % 8]] + 12), .22, 'triangle', .05, at); if (k === 0) for (const n of c) this.tone(hz(n), 1.7, 'triangle', .022, at); next += 60 / 118 / 4; step++; } }, 80);
  }
}
