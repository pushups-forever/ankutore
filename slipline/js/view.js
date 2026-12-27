// 描画: カメラ、車の表示、雨や火花、画面効果。
import * as THREE from 'three';
import { EffectComposer } from './../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './../vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './../vendor/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from './../vendor/jsm/postprocessing/OutputPass.js';
import { buildCar, buildHelmet, canvasTex } from './carmodel.js';
import { buildWorld } from './world.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const Grade = { uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, vig: { value: .32 }, hit: { value: 0 }, asp: { value: 1.7 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float blur,vig,hit,asp;varying vec2 u;void main(){vec2 d=u-vec2(.5,.54);float r=length(d*vec2(asp,1.));float a=smoothstep(.28,1.05,r)*blur;vec3 c=vec3(0);float w=0.;for(int i=0;i<7;i++){float k=float(i)/6.;float q=1.-k*.6;c+=texture2D(tDiffuse,u-d*a*k).rgb*q;w+=q;}c/=w;c=mix(c,c*c*(3.-2.*c),.18);c*=1.-vig*smoothstep(.45,1.25,r);c+=vec3(.5,.05,.02)*hit*smoothstep(.4,1.1,r);gl_FragColor=vec4(c,1.);}` };

class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.k = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.a = new Float32Array(n * 4); this.s = new Float32Array(n * 2); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.g = new Float32Array(n); this.a0 = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.a, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 2));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 col;attribute vec2 sz;varying vec4 c;varying float hard;uniform float h;void main(){c=col;hard=sz.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,sz.x*h/max(.4,-m.z));c.a*=smoothstep(.5,3.,-m.z+sz.y*3.);}', fragmentShader: 'varying vec4 c;varying float hard;void main(){float d=length(gl_PointCoord-.5)*2.;float a=mix(pow(max(0.,1.-d),1.4),step(d,.8),hard);if(a*c.a<.004)discard;gl_FragColor=vec4(c.rgb,c.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  add(x, y, z, vx, vy, vz, r, g, b, a, size, life, grav = 0, hard = 0) { const i = this.k = (this.k + 1) % this.n, j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz; this.a.set([r, g, b, a], i * 4); this.a0[i] = a; this.s[i * 2] = size; this.s[i * 2 + 1] = hard; this.life[i] = this.max[i] = life; this.g[i] = grav; }
  update(dt) { for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { this.a[i * 4 + 3] = 0; continue; } this.life[i] -= dt; const j = i * 3, h = this.s[i * 2 + 1]; this.v[j + 1] -= this.g[i] * dt; for (let q = 0; q < 3; q++) { this.p[j + q] += this.v[j + q] * dt; this.v[j + q] *= 1 - dt * (h ? .3 : 1.8); } this.a[i * 4 + 3] = this.a0[i] * Math.max(0, this.life[i] / this.max[i]); if (!h) this.s[i * 2] += dt * 2.6; } for (const k of ['position', 'col', 'sz']) this.geo.attributes[k].needsUpdate = true; }
}

function buildCrew(car) {
  const G = new THREE.Group(), suit = new THREE.MeshStandardMaterial({ color: new THREE.Color(car.a).getHSL({}).l < .06 ? car.b : car.a, roughness: .7 }), hat = new THREE.MeshStandardMaterial({ color: new THREE.Color(car.a).getHSL({}).l < .06 ? '#f4f4f6' : car.b, roughness: .3 }), dark = new THREE.MeshStandardMaterial({ color: '#1a1b20', roughness: .8 }), body = new THREE.CapsuleGeometry(.2, .5, 4, 10), head = new THREE.SphereGeometry(.155, 14, 10), leg = new THREE.CapsuleGeometry(.09, .5, 3, 8), arm = new THREE.CapsuleGeometry(.065, .5, 3, 8), all = [];
  const man = (x, z, face, kneel) => { const g = new THREE.Group(), q = (geo, m, a, b, c, rx = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(a, b, c); k.rotation.set(rx, 0, rz); k.castShadow = true; g.add(k); return k; }; const y = kneel ? .55 : .98; q(body, suit, 0, y + .15, 0, 0, kneel ? -.5 : -.1); q(head, hat, kneel ? .24 : .06, y + .68, 0); if (kneel) { q(leg, dark, .1, .32, .13, 0, 1.2); q(leg, dark, -.1, .22, -.13, 0, 1.45); } else { q(leg, dark, 0, .36, .12); q(leg, dark, 0, .36, -.12); } const a1 = q(arm, suit, .32, y + .22, .2, 0, 1.25), a2 = q(arm, suit, .32, y + .22, -.2, 0, 1.25); g.position.set(x, 0, z); g.rotation.y = -face; G.add(g); all.push({ g, a1, a2 }); return g; };
  for (const s of [1, -1]) for (const x of [1.75, -1.75]) { man(x, s * 1.72, s > 0 ? -Math.PI / 2 : Math.PI / 2, true); man(x + .75, s * 1.95, s > 0 ? -2 : 2, false); man(x - .75, s * 1.95, s > 0 ? -1.2 : 1.2, false); }
  man(3.6, 0, Math.PI, false); man(-3.4, 0, 0, false); man(.2, 1.9, -Math.PI / 2, false);
  G.visible = false; G.userData.tick = t => all.forEach((m, i) => { m.g.position.y = Math.abs(Math.sin(t * 13 + i)) * .025; m.a1.rotation.z = 1.25 + Math.sin(t * 22 + i) * .12; }); return G;
}

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cam = new THREE.PerspectiveCamera(60, 1.7, .12, 9000); this.level = 0; this.ft = 16; this.slow = 0; this.mode = 0; this.shake = 0; this.t = 0; this.hitFlash = 0;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(r, rt); this.rp = new RenderPass(new THREE.Scene(), this.cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .2, .55, 1.0); this.grade = new ShaderPass(Grade);
    this.comp.addPass(this.rp); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.comp.addPass(this.grade); this.buildGarage(); new ResizeObserver(() => { if (document.body.clientWidth !== this.w || document.body.clientHeight !== this.h) this.size(); }).observe(document.body); this.size();
  }
  size() { const w = this.w = document.body.clientWidth, h = this.h = document.body.clientHeight, pr = Math.min(devicePixelRatio || 1, 1.5) * [1, .82, .66, .5][this.level]; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.grade.uniforms.asp.value = w / h; if (this.fx) this.fx.m.material.uniforms.h.value = h * pr * .8; }
  setLevel(l) { this.level = clamp(l, 0, 3); this.bloom.enabled = this.level < 3; if (this.world) { const on = this.level < 3; if (this.world.sun.castShadow !== on) this.world.sun.castShadow = on; } this.size(); }

  // ガレージ
  buildGarage() {
    const s = this.garage = new THREE.Scene(); s.background = new THREE.Color('#12141b'); s.fog = new THREE.Fog('#12141b', 9, 24); const e = new THREE.Scene(); e.background = new THREE.Color('#0b0d13'); const lm = k => new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.04) });
    for (const [w, h, d, x, y, z, k] of [[9, .1, .5, 0, 4.6, 1.8, 13], [9, .1, .5, 0, 4.6, -1.8, 13], [9, .1, .35, 0, 4.6, 0, 9], [.2, 3, 7, 8, 2, 0, 1.4], [9, 1.4, .1, 0, 1.6, 8, 1.6], [9, 1.4, .1, 0, 1.6, -8, 1.6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lm(k)); m.position.set(x, y, z); e.add(m); }
    const pm = new THREE.PMREMGenerator(this.r); s.environment = pm.fromScene(e, .01).texture;
    const f = new THREE.Mesh(new THREE.CircleGeometry(26, 64), new THREE.MeshStandardMaterial({ color: '#2a2e39', roughness: .32, metalness: .55, envMapIntensity: .7 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.56, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .75, .45) })); ring.rotation.x = -Math.PI / 2; ring.position.y = .006; s.add(ring); this.ring = ring;
    for (const z of [-1.8, 0, 1.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(9, .06, .16), lm(4)); m.position.set(0, 4.4, z); s.add(m); }
    const wall = new THREE.MeshStandardMaterial({ color: '#1d202a', roughness: .7 }); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(.5, 7, 3.2), wall); b.position.set(Math.cos(a) * 12.5, 3, Math.sin(a) * 12.5); b.lookAt(0, 3, 0); b.rotateY(Math.PI / 2 + .28); s.add(b); const l = new THREE.Mesh(new THREE.BoxGeometry(.06, 5.5, .06), lm(1.6)); l.position.set(Math.cos(a + .17) * 11.9, 3, Math.sin(a + .17) * 11.9); s.add(l); }
    const l = new THREE.SpotLight('#fff4e6', 160, 20, .7, .6); l.position.set(3, 8, 3); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0005; s.add(l, l.target); s.add(new THREE.HemisphereLight('#aab4cc', '#222', .5)); this.gYaw = .6;
  }
  showCar(car, drv, num = 7) { const k = car.id + drv.id; if (this.gKey === k) return; this.gKey = k; if (this.gCar) { this.garage.remove(this.gCar.group); this.gCar.dispose(); } this.gCar = buildCar(car, drv, num); this.gCar.group.position.y = .0; this.garage.add(this.gCar.group); this.pop = 1; const c = new THREE.Color(car.a), h = c.getHSL({}); this.ring.material.color.set(h.l < .15 ? car.b : car.a).multiplyScalar(2); }
  garageFrame(dt, shiftX) {
    this.t += dt; this.gYaw += dt * .22 + (this.drag || 0); this.drag = (this.drag || 0) * .9; this.pop = Math.max(0, (this.pop || 0) - dt * 2.2); const c = this.cam, asp = c.aspect, d = asp < 1 ? 9.5 : 6.9; if (this.gCar) { this.gCar.group.rotation.y = this.gYaw; this.gCar.group.position.y = this.pop ** 2 * .18; for (const w of this.gCar.wheels) if (w.front) w.st.rotation.y = -.25; }
    c.fov = 38; c.position.set(0, 1.75 + Math.sin(this.t * .3) * .12, d); c.lookAt(0, .55, 0); c.setViewOffset(this.w, this.h, -shiftX * this.w, asp < 1 ? this.h * .14 : this.h * .03, this.w, this.h); c.updateProjectionMatrix();
    this.rp.scene = this.garage; this.r.toneMappingExposure = 1.05; this.bloom.strength = .28; this.grade.uniforms.blur.value = 0; this.grade.uniforms.hit.value = 0; this.comp.render(dt);
  }
  helmetIcons(drivers) { const S = 160, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), sc = new THREE.Scene(); sc.environment = this.garage.environment; const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(2, 3, 2); sc.add(l); const c = new THREE.PerspectiveCamera(24, 1, .1, 10); c.position.set(.72, .12, .55); c.lookAt(0, -.005, 0); const out = {}, buf = new Uint8Array(S * S * 4), cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); rt.texture.colorSpace = THREE.SRGBColorSpace; const ca = this.r.getClearAlpha(); this.r.setClearAlpha(0);
    for (const d of drivers) { const h = buildHelmet(d); sc.add(h); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, c); this.r.readRenderTargetPixels(rt, 0, 0, S, S, buf); sc.remove(h); const im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = ((S - 1 - y) * S + x) * 4, b = (y * S + x) * 4; for (let q = 0; q < 4; q++) { const v = buf[a + q] / 255; im.data[b + q] = q < 3 ? 255 * Math.pow(v, 1 / 2.2) : buf[a + q]; } } g.putImageData(im, 0, 0); out[d.id] = cv.toDataURL(); }
    this.r.setRenderTarget(null); this.r.setClearAlpha(ca); rt.dispose(); return out; }

  // レース
  load(race, me) {
    this.unload(); this.race = race; this.me = me; const w = this.world = buildWorld(race.T, this.r, { low: this.level > 1, teams: race.cars.map(c => c.carDef) }); this.models = new Map(); w.sun.castShadow = this.level < 3;
    race.cars.forEach((c, i) => { const m = buildCar(c.carDef, c.drv, c.num); m.spin = 0; m.roll = m.pitch = 0; w.scene.add(m.group); this.models.set(c, m); if (c !== me) { m.tag = this.tag(c); w.scene.add(m.tag); } });
    this.crews = race.cars.map(c => { const g = buildCrew(c.carDef); w.scene.add(g); return g; });
    this.fx = new Particles(w.scene); if (race.wet) this.makeRain(w.scene); this.cam.clearViewOffset(); this.camPos = null; this.mode0 = null; this.size(); this.r.shadowMap.needsUpdate = true;
    this.placeCars(0); this.cam.position.set(0, 60, 0); this.r.compile(w.scene, this.cam);
  }
  unload() { if (this.world) { this.models.forEach(m => m.dispose()); this.world.dispose(); this.world = null; this.fx = null; this.rainM = null; this.r.renderLists.dispose(); } }
  tag(c) { const t = canvasTex(256, 64, (g) => { const hu = c.kind !== 'bot' && !c.wasBot; g.font = '800 34px "Zen Kaku Gothic New","Hiragino Sans","Noto Sans JP",sans-serif'; const s = hu ? c.name : c.drv.tag, w = Math.min(244, g.measureText(s).width + 32); g.fillStyle = hu ? '#ff4b2b' : 'rgba(14,16,22,.72)'; g.beginPath(); g.roundRect(128 - w / 2, 6, w, 48, 8); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 128, 31, 228); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, sizeAttenuation: true, fog: false })); s.scale.set(3, .75, 1); s.renderOrder = 8; s.userData.human = c.kind === 'remote' && !c.isBot; return s; }
  makeRain(sc) { const n = 1500, p = new Float32Array(n * 6), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 46, y = Math.random() * 18, z = (Math.random() - .5) * 46; p.set([x, y, z, x, y, z], i * 6); a[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(a, 1)); this.rainM = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, v: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e;uniform float t;uniform vec3 c,v;varying float a;void main(){vec3 p=position;p.y-=t*24.;p=mod(p-c+vec3(23.,2.,23.),vec3(46.,18.,46.))-vec3(23.,2.,23.);p+=c;p+=e*(vec3(0.,.55,0.)+v*.016);a=.34*(1.-e*.8);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.82,.88,.94,a);}' })); this.rainM.frustumCulled = false; this.rainM.renderOrder = 7; sc.add(this.rainM); }

  placeCars(dt) {
    const T = this.race.T, tm = this.t;
    this.race.cars.forEach((c, i) => {
      const m = this.models.get(c); m.group.visible = !c.gone; if (c.gone) { if (m.tag) m.tag.visible = false; return; }
      const f = 2.2, y1 = T.val(T.y, c.s + f), y0 = T.val(T.y, c.s - f), kerb = Math.abs(c.lat) > T.hw - .6 && Math.abs(c.lat) < T.hw + 1.4 && Math.abs(T.k[c.i] || 0) > .005 && !c.pit, bump = (c.off ? .035 : kerb ? .022 : .004) * Math.min(1, c.v / 20) * Math.sin(tm * 61 + i * 7) * Math.cos(tm * 37 + i);
      m.group.position.set(c.x, c.y + .02 + (kerb ? .05 : 0), c.z); m.group.rotation.set(0, -c.h, Math.atan2(y1 - y0, 2 * f) * (Math.abs(wrap(c.h - Math.atan2(T.tz[c.i], T.tx[c.i]))) < 1.6 ? 1 : -1), 'YXZ');
      const lift = c.pit?.st === 'stop' ? .10 : 0, k = 1 - Math.exp(-dt * 9); m.pitch += (clamp(c.ax, -45, 20) * .00055 - m.pitch) * k; m.roll += (clamp(c.ay, -45, 45) * .00062 - m.roll) * k; m.lift = (m.lift || 0) + (lift - (m.lift || 0)) * k;
      m.body.rotation.set(-m.roll, 0, m.pitch + bump * .25); m.body.position.y = bump + m.lift; m.spin -= (c.vf ?? c.v) * dt / .36;
      for (const w of m.wheels) { w.w.rotation.z = m.spin; if (w.front) w.st.rotation.y = -c.steer * (.32 - Math.min(.2, c.v * .0025)); w.st.position.y = .363 + m.lift; }
      m.wheel.rotation.x = c.steer * 1.5; m.helm.rotation.y = -c.steer * .25; const h = m.heat = clamp((m.heat || 0) + (c.brk > .3 && c.v > 15 ? dt * 2.2 : -dt * .9), 0, 1); m.discM.color.setRGB(h * h * 3.2, h * h * .7, h * .06); m.rain.visible = this.race.wet || c.pit || c.brk > .3 ? Math.sin(tm * 26) > -.2 : c.ers < .98 && c.brk > .1;
      if (m.tag) { const d = this.cam.position.distanceTo(m.group.position), hu = m.tag.userData.human; m.tag.visible = d > 13 && d < (hu ? 420 : 75); m.tag.position.set(c.x, c.y + 1.75 + d * .012, c.z); const s = Math.max(1.1, d * .05); m.tag.scale.set(s * 1.25, s * .31, 1); m.tag.material.opacity = hu ? 1 : clamp((75 - d) / 25, 0, .85); }
      const cr = this.crews[i], bp = this.race.boxP(c), dp = c.pit ? bp - T.signed(c.s) : 999, on = c.pit && dp < 45 && dp > -.7; if (on && !cr.visible) { const lt = T.pitLat(bp) + T.pitSide * 3.4, a = T.at(bp, lt); cr.position.set(a.x, a.y + .02, a.z); cr.rotation.y = -a.h; } cr.visible = !!on; if (on) cr.userData.tick(tm);
    });
  }
  emit(dt) {
    const F = this.fx, R = Math.random, wet = this.race.wet; for (const c of this.race.cars) {
      if (c.gone || Math.hypot(c.x - this.cam.position.x, c.z - this.cam.position.z) > 140) continue; const cs = Math.cos(c.h), sn = Math.sin(c.h), at = (x, z) => [c.x + cs * x - sn * z, c.z + sn * x + cs * z], n = r => R() < r * dt;
      if (wet && c.v > 14) for (const z of [-.75, .75]) if (n(26 * Math.min(1, c.v / 60))) { const [x, q] = at(-2.3, z); F.add(x, c.y + .35, q, c.vx * .45 + (R() - .5) * 4, 1.5 + R() * 3.2 * c.v / 70, c.vz * .45 + (R() - .5) * 4, .74, .79, .83, .20, 1.2 + R(), .9 + R() * .5); }
      if (c.off && c.v > 6) for (const z of [-.8, .8]) if (n(34)) { const [x, q] = at(-1.8, z), g = this.world.theme.verge; const k = g === 'sand' ? [.80, .55, .33] : g === 'grass' ? [.36, .33, .20] : [.5, .5, .5]; F.add(x, c.y + .2, q, c.vx * .3 + (R() - .5) * 5, 1 + R() * 3, c.vz * .3 + (R() - .5) * 5, ...k, .45, .8 + R(), .8 + R() * .5, 3); }
      if (!wet && !c.off && c.slip > .3 && c.v > 10) for (const z of [-.8, .8]) if (n(30 * c.slip)) { const [x, q] = at(-1.8, z); F.add(x, c.y + .15, q, c.vx * .2, .6 + R(), c.vz * .2, .86, .87, .9, .26, .6 + R() * .6, .9); }
      if (!wet && c.v > 78 && n(c.boost ? 34 : 7)) for (let k = 0; k < 4; k++) { const [x, q] = at(-1.6, (R() - .5) * .8); F.add(x, c.y + .06, q, c.vx * .75 + (R() - .5) * 6, .6 + R() * 2.6, c.vz * .75 + (R() - .5) * 6, 9, 4.2, 1.2, 1, .05, .35 + R() * .3, 9, 1); }
      if (c.hit > 0) { const e = c.hit; for (let k = 0; k < 14 * e + 4; k++) { const [x, q] = at((R() - .5) * 4, (R() < .5 ? -1 : 1)); F.add(x, c.y + .3, q, c.vx * .7 + (R() - .5) * 14, R() * 5, c.vz * .7 + (R() - .5) * 14, 9, 4.5, 1.4, 1, .06, .4 + R() * .4, 9, 1); } if (c === this.me) { this.shake = Math.min(1, this.shake + e); this.hitFlash = e * .5; } c.hit = 0; }
    } F.update(dt);
  }
  camera(dt) {
    const c = this.target || this.me, cam = this.cam, T = this.race.T, t = this.race.t, m = this.models.get(c), sp = c.v / 95; this.shake = Math.max(0, this.shake - dt * 2.6); let fov = 58, near = .12;
    const jit = (.006 * sp * sp + this.shake * .10 + (c.off ? .02 : 0)) * (this.calm ? .2 : 1), jx = Math.sin(this.t * 71) * jit, jy = Math.sin(this.t * 83 + 1) * jit; m.helm.visible = true;
    if (t < -4.6 && !this.skipIntro) {    // スタート前: グリッドを低く流す
      const u = (t + 7.5) / 2.9, a = T.at(-104 + u * 64, T.pitSide * -(T.hw + .3) * .92); cam.position.set(a.x, a.y + 1.1 + u * 1.6, a.z); const b = T.at(-40 + u * 34, 1); cam.lookAt(b.x, b.y + .7, b.z); fov = 46; this.camPos = null;
    } else if (this.tv || c.finished) {
      const p = this.pod; if (!p || Math.hypot(p.x - c.x, p.z - c.z) > 120 || this.podC !== c) { const s = c.s + 62, k = T.I(Math.round(s / T.ds)), sd = Math.abs(T.signed(s)) < 300 ? -T.pitSide : (T.k[k] > 0 ? -1 : 1), a = T.at(s, sd * ((sd > 0 ? T.wr[k] : T.wl[k]) - 1)); this.pod = { x: a.x, y: a.y + 2.2 + Math.random() * 3, z: a.z }; this.podC = c; }
      cam.position.set(this.pod.x, this.pod.y, this.pod.z); cam.lookAt(c.x, c.y + .5, c.z); fov = clamp(1500 / Math.max(20, cam.position.distanceTo(m.group.position)) + 6, 14, 60);
    } else if (c.pit?.st === 'stop') { const a = T.at(T.signed(c.s) + 5.6, T.pitLat(this.race.boxP(c)) - T.pitSide * 3.6); cam.position.set(a.x, a.y + 3.5 + Math.sin(this.t * .8) * .1, a.z); cam.lookAt(c.x, c.y + .45, c.z); fov = 58; this.camPos = null;
    } else if (this.mode === 1) { m.helm.visible = false; m.group.updateMatrixWorld(true); const p = new THREE.Vector3(-.02, .875 + jy * .5, jx * .5), q = new THREE.Vector3(6, .60 + jy, c.steer * .55 + jx); m.body.localToWorld(p); m.body.localToWorld(q); cam.position.copy(p); cam.lookAt(q); fov = 70 + sp * 9; near = .06; }
    else if (this.mode === 2) { m.group.updateMatrixWorld(true); const p = new THREE.Vector3(-.62, 1.16, 0), q = new THREE.Vector3(8, .55 + jy, c.steer * .6 + jx); m.body.localToWorld(p); m.body.localToWorld(q); cam.position.copy(p); cam.lookAt(q); fov = 66 + sp * 10; near = .06; }
    else {
      const vh = c.v > 6 ? Math.atan2(c.vz, c.vx) : c.h, want = c.h + clamp(wrap(vh - c.h), -.35, .35) * .6 + c.r * .10; if (this.camPos === null) { this.camPos = want; this.dist = 6; } this.camPos += wrap(want - this.camPos) * (1 - Math.exp(-dt * 7)); const back = this.look ? -1 : 1, a = this.camPos; this.dist += ((5.5 + sp * 1.25 - clamp(c.ax, -40, 15) * -.012 + (c.boost ? .35 : 0)) - this.dist) * (1 - Math.exp(-dt * 4)); const d = this.dist * back, x = c.x - Math.cos(a) * d, z = c.z - Math.sin(a) * d, l = T.locate(x, z, c.i), y = Math.max(c.y, T.val(T.y, l.s));
      cam.position.set(x, y + 1.95 + jy, z); cam.lookAt(c.x + Math.cos(a) * 7 * back - Math.sin(a) * jx, c.y + .82 + jy, c.z + Math.sin(a) * 7 * back); cam.rotateZ(clamp(-c.r * .028, -.04, .04)); fov = 60 + sp * sp * 15 + (c.boost ? 3 : 0);
    }
    cam.fov += (fov - cam.fov) * (t < -4.5 || c.finished || c.pit?.st === 'stop' ? 1 : 1 - Math.exp(-dt * 6)); cam.near = near; cam.updateProjectionMatrix();
    this.grade.uniforms.blur.value = (this.tv || c.finished || t < 0) ? 0 : clamp(sp * sp * .055 + (c.boost ? .025 : 0), 0, .1); this.hitFlash = Math.max(0, this.hitFlash - dt * 1.6); this.grade.uniforms.hit.value = this.hitFlash;
  }
  frame(dt) {
    this.t += dt; this.placeCars(dt); this.camera(dt); this.emit(dt); const w = this.world; w.update(dt, this.models.get(this.target || this.me).group.position); if (this.rainM) { const u = this.rainM.material.uniforms, c = this.target || this.me; u.t.value = this.t; u.c.value.copy(this.cam.position); u.v.value.set(c.vx, 0, c.vz).multiplyScalar(this.tv || c.finished ? 0 : 1); }
    this.rp.scene = w.scene; this.r.toneMappingExposure = w.theme.exp; this.bloom.strength = w.theme.bloom; this.comp.render(dt);
    if (!this.pin && dt > 0) { this.ft += (Math.min(dt, .2) * 1000 - this.ft) * .03; this.slow = this.ft > 24 ? this.slow + dt : 0; if (this.slow > 2.2 && this.level < 3) { this.setLevel(this.level + 1); this.slow = 0; this.ft = 16; } }
  }
}
