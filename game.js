// game.js — 3D tuk-tuk runner. Cairo at night, one thumb.
import * as THREE from './three.module.min.js';
import {
  LANES, ROAD_W, lightAtlas, setGlowMap, makeCar, makeTukTuk, buildStreet,
  noteTexture, UV,
} from './scene.js';

/* ------------------------------------------------------------------ basics */
const app = document.getElementById('app');
const canvas = document.createElement('canvas');
app.insertBefore(canvas, app.firstChild);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
let PR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(PR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080b14);
scene.fog = new THREE.Fog(0x0a1222, 30, 130);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 260);
const CAM_BASE = new THREE.Vector3(0, 4.4, 11.4);
const CAM_MENU = new THREE.Vector3(0, 3.85, 9.4);
camera.position.copy(CAM_BASE);
camera.lookAt(0, 1.45, -4.2);

const hemi = new THREE.HemisphereLight(0x4a5f8a, 0x14161f, 2.0);
const dir = new THREE.DirectionalLight(0xbcd0f2, 1.15);
dir.position.set(-9, 17, 7);
dir.castShadow = true;
dir.shadow.mapSize.set(1024, 1024);
dir.shadow.camera.left = -13; dir.shadow.camera.right = 13;
dir.shadow.camera.top = 26; dir.shadow.camera.bottom = -26;
dir.shadow.camera.near = 1; dir.shadow.camera.far = 70;
dir.shadow.bias = -0.0016;
dir.shadow.normalBias = 0.03;
dir.target.position.set(0, 0, -6);
scene.add(hemi, dir, dir.target);

// warm hero light so the tuk-tuk always reads
const heroLight = new THREE.PointLight(0xffd7a3, 26, 22, 2);
heroLight.position.set(0, 5.2, 3.2);
scene.add(heroLight);

const atlas = lightAtlas();
setGlowMap(atlas);
const street = buildStreet(scene, atlas);

/* ------------------------------------------------------------- save & tuning */
const SAVE_KEY = 'tuktuk3d.save';
const DIFFS = {
  easy:   { name: 'سهل',  base: 12, rampDist: 2200, rampAdd: 12, two: 0.10, twoRamp: 0.22, rel: [4, 8],  gap: [22, 8], note: [30, 20] },
  normal: { name: 'عادي', base: 15, rampDist: 1400, rampAdd: 20, two: 0.18, twoRamp: 0.50, rel: [6, 13], gap: [17, 7], note: [34, 22] },
  hard:   { name: 'صعب',  base: 19, rampDist: 900,  rampAdd: 26, two: 0.30, twoRamp: 0.55, rel: [8, 16], gap: [13, 6], note: [38, 24] },
};
const LOOKS = [
  { name: 'أحمر',   body: '#cf3b2c', body2: '#e04b30', canopy: '#8f2a1f', trim: '#f2c14e', price: 0 },
  { name: 'أزرق',   body: '#2f6fbf', body2: '#3a82d8', canopy: '#1c4a86', trim: '#e8e3d0', price: 120 },
  { name: 'أخضر',   body: '#2f8f5b', body2: '#39a86a', canopy: '#1f6340', trim: '#f2c14e', price: 150 },
  { name: 'بنفسجي', body: '#7a4bb5', body2: '#8f5cd0', canopy: '#54308a', trim: '#f0d9a0', price: 200 },
  { name: 'تاكسي',  body: '#e8a11c', body2: '#f4b32e', canopy: '#c07f10', trim: '#20222a', price: 260 },
  { name: 'فضي',    body: '#c9d2e0', body2: '#dde5f0', canopy: '#8e99ab', trim: '#2f6fbf', price: 340 },
];
const UPGRADES = {
  heart:    { name: 'قلب زيادة', desc: 'تبدأ المشوار بقلب إضافي', max: 2, costs: [150, 400] },
  handling: { name: 'تحكم أسرع', desc: 'نقل أسرع بين الحارات', max: 3, costs: [80, 220, 480] },
  magnet:   { name: 'مغناطيس',  desc: 'يلمّ الجنيهات من بعيد', max: 3, costs: [120, 320, 700] },
};

function loadSave() {
  const base = { v: 2, coins: 0, diff: 'normal', best: { easy: 0, normal: 0, hard: 0 },
    upg: { heart: 0, handling: 0, magnet: 0 }, look: 0, ownedLooks: [0] };
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
  if (!raw || typeof raw !== 'object') {
    const legacy = +(localStorage.getItem('tuktuk3d.best') || 0);
    if (legacy > 0) base.best.normal = legacy;
    return base;
  }
  const s = Object.assign(base, raw);
  s.best = Object.assign({ easy: 0, normal: 0, hard: 0 }, raw.best || {});
  s.upg = Object.assign({ heart: 0, handling: 0, magnet: 0 }, raw.upg || {});
  if (!DIFFS[s.diff]) s.diff = 'normal';
  s.ownedLooks = Array.isArray(raw.ownedLooks) && raw.ownedLooks.length ? raw.ownedLooks.slice() : [0];
  if (!s.ownedLooks.includes(0)) s.ownedLooks.push(0);
  if (!s.ownedLooks.includes(s.look)) s.look = 0;
  s.coins = Math.max(0, Math.floor(+s.coins || 0));
  for (const k of Object.keys(UPGRADES)) s.upg[k] = Math.max(0, Math.min(UPGRADES[k].max, Math.floor(+s.upg[k] || 0)));
  return s;
}
const save = loadSave();
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

/* ------------------------------------------------------------------- actors */
let tuk = makeTukTuk(LOOKS[save.look]);
tuk.group.position.set(LANES[1], 0, 0);
scene.add(tuk.group);

function applyLook() {
  const pos = tuk.group.position.clone();
  const rot = tuk.group.rotation.clone();
  const vis = tuk.group.visible;
  scene.remove(tuk.group);
  tuk = makeTukTuk(LOOKS[save.look]);
  tuk.group.position.copy(pos);
  tuk.group.rotation.copy(rot);
  tuk.group.visible = vis;
  scene.add(tuk.group);
}

const KINDS = ['taxi', 'sedan', 'microbus', 'truck'];
const traffic = [];
for (let i = 0; i < 30; i++) {
  const c = makeCar(KINDS[i % KINDS.length]);
  c.group.visible = false;
  scene.add(c.group);
  traffic.push({ ...c, active: false, z: 0, x: 0, rel: 10, lane: 1, sway: 0 });
}

const NOTE_VALS = [
  { v: 5, bg: '#5f7f9c' }, { v: 10, bg: '#b0463f' },
  { v: 20, bg: '#3f7d52' }, { v: 50, bg: '#6d4a86' },
];
const noteMats = NOTE_VALS.map(({ v, bg }) =>
  new THREE.MeshBasicMaterial({ map: noteTexture(String(v), bg), transparent: true, side: THREE.DoubleSide }));
const noteGeo = new THREE.PlaneGeometry(1.35, 0.81);
const notes = [];
for (let i = 0; i < 14; i++) {
  const m = new THREE.Mesh(noteGeo, noteMats[i % 4]);
  m.visible = false;
  scene.add(m);
  notes.push({ mesh: m, active: false, z: 0, x: 0, val: 5, spin: Math.random() * 6 });
}

// particles
const PCOUNT = 260;
const pPos = new Float32Array(PCOUNT * 3);
const pCol = new Float32Array(PCOUNT * 3);
const pVel = new Float32Array(PCOUNT * 3);
const pLife = new Float32Array(PCOUNT);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const pMat = new THREE.PointsMaterial({
  size: 0.34, map: dotTexture(), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, vertexColors: true, sizeAttenuation: true,
});
const points = new THREE.Points(pGeo, pMat);
points.frustumCulled = false;
scene.add(points);
let pHead = 0;
for (let i = 0; i < PCOUNT; i++) pPos[i * 3 + 1] = -999;

function burst(x, y, z, n, color, spread = 3.4, up = 3.2) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    const k = pHead = (pHead + 1) % PCOUNT;
    pPos[k * 3] = x + (Math.random() - 0.5) * 0.4;
    pPos[k * 3 + 1] = y + (Math.random() - 0.5) * 0.3;
    pPos[k * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
    pVel[k * 3] = (Math.random() - 0.5) * spread;
    pVel[k * 3 + 1] = Math.random() * up + 0.6;
    pVel[k * 3 + 2] = (Math.random() - 0.5) * spread + 2;
    pCol[k * 3] = c.r; pCol[k * 3 + 1] = c.g; pCol[k * 3 + 2] = c.b;
    pLife[k] = 0.75 + Math.random() * 0.5;
  }
  pGeo.attributes.color.needsUpdate = true;
}

/* -------------------------------------------------------------------- audio */
const Sfx = {
  ctx: null, master: null, muted: false, engine: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  },
  tone(freq, dur, type = 'triangle', gain = 0.16, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, gain = 0.3, freq = 900, q = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(120, t + dur);
    f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master); src.start(t);
  },
  startEngine() {
    if (!this.ctx || this.engine) return;
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.value = 46; o2.frequency.value = 69;
    f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 3;
    g.gain.value = 0.055;
    o1.connect(f); o2.connect(f); f.connect(g).connect(this.master);
    o1.start(); o2.start();
    this.engine = { o1, o2, f, g };
  },
  stopEngine() {
    if (!this.engine) return;
    const { o1, o2, g } = this.engine;
    g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    try { o1.stop(this.ctx.currentTime + 0.4); o2.stop(this.ctx.currentTime + 0.4); } catch (e) {}
    this.engine = null;
  },
  engineSpeed(k) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.o1.frequency.setTargetAtTime(42 + k * 26, t, 0.15);
    this.engine.o2.frequency.setTargetAtTime(63 + k * 38, t, 0.15);
    this.engine.f.frequency.setTargetAtTime(260 + k * 420, t, 0.15);
  },
  pickup(v) {
    const base = v >= 20 ? 660 : 520;
    this.tone(base, 0.09, 'triangle', 0.13);
    this.tone(base * 1.5, 0.13, 'triangle', 0.11, 0, 0.06);
  },
  crash() {
    this.noise(0.42, 0.42, 1400, 0.8);
    this.tone(90, 0.32, 'sine', 0.22, -55);
  },
  horn() {
    const f = 300 + Math.random() * 160;
    this.tone(f, 0.16, 'square', 0.045);
    this.tone(f * 1.25, 0.16, 'square', 0.035);
  },
  jingle() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.12, 0, i * 0.09)); },
  over() { [440, 349, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.09, 0, i * 0.12)); },
  charge() {
    this.tone(720 + Math.random() * 120, 0.06, 'triangle', 0.05);
  },
  ready() {
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.11, 0, i * 0.07));
  },
  flyStart() {
    this.noise(0.5, 0.18, 2200, 0.7);
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.1, 0, i * 0.07));
  },
  land() {
    this.noise(0.3, 0.3, 700, 0.9);
    this.tone(120, 0.22, 'sine', 0.16, -40);
  },
};

/* -------------------------------------------------------------------- state */
const S = {
  mode: 'menu', distance: 0, tips: 0, lives: 3, speed: 15, time: 0,
  lane: 1, x: LANES[1], targetX: LANES[1], invuln: 0, slow: 1,
  best: 0,
  hits: 0, shake: 0, spawnZ: -95, noteZ: -95, paused: false,
  fly: 0, flyMeter: 0, alt: 0, _flying: false, nearMisses: 0,
  bannerT: 0, lastHorn: 0, spin: 0,
};

const FLY_TIME = 30; // seconds of flight per charge

const el = (id) => document.getElementById(id);
const toAr = (n) => String(Math.round(n)).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
const fmt = (n) => toAr(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');

function show(id) { el(id).classList.remove('hidden'); }
function hide(id) { el(id).classList.add('hidden'); }

function resetWorld() {
  for (const c of traffic) { c.active = false; c.group.visible = false; }
  for (const n of notes) { n.active = false; n.mesh.visible = false; }
  for (let i = 0; i < PCOUNT; i++) { pPos[i * 3 + 1] = -999; pLife[i] = 0; }
  pGeo.attributes.position.needsUpdate = true;
  S.distance = 0; S.tips = 0; S.time = 0; S.hits = 0;
  S.lives = 3 + (save.upg.heart || 0);
  S.speed = DIFFS[save.diff].base;
  S.best = save.best[save.diff] || 0;
  S.lane = 1; S.x = LANES[1]; S.targetX = LANES[1]; S.invuln = 0; S.slow = 1;
  S.spawnZ = -70; S.noteZ = -90; S.shake = 0; S.spin = 0;
  S.fly = 0; S.flyMeter = 0; S.alt = 0; S._flying = false; S.nearMisses = 0;
  tuk.group.rotation.set(0, 0, 0);
  tuk.group.position.set(S.x, 0, 0);
  tuk.group.visible = true;
  if (tuk.group.userData.wings) tuk.group.userData.wings.visible = false;
  el('fly').classList.remove('hidden', 'flying', 'gone', 'ready');
  el('flyLbl').textContent = 'طيران';
  el('fly').style.setProperty('--p', '0deg');
  const livesEl = el('lives');
  livesEl.innerHTML = '';
  for (let i = 0; i < S.lives; i++) { const d = document.createElement('i'); d.className = 'life'; livesEl.appendChild(d); }
  el('score').querySelector('.val').textContent = '٠';
  el('tips').querySelector('.val').textContent = '٠';
  el('flash').style.opacity = 0;
}

function startGame() {
  Sfx.init();
  hide('start'); hide('over');
  el('hud').classList.add('on');
  resetWorld();
  S.mode = 'play';
  for (let i = 0; i < 4; i++) {
    const c = traffic.find((t) => !t.active);
    if (!c) break;
    c.active = true;
    c.lane = i % 3;
    c.x = LANES[c.lane];
    c.z = -34 - i * 19;
    c.rel = 7 + Math.random() * 4;
    c.group.position.set(c.x, 0, c.z);
    c.group.visible = true;
  }
  for (let i = 0; i < 2; i++) { spawnNote(); }
  Sfx.startEngine();
  Sfx.jingle();
}

function gameOver() {
  S.mode = 'over';
  Sfx.stopEngine(); Sfx.over();
  const score = Math.floor(S.distance) + S.tips * 5;
  const rec = score > S.best;
  if (rec) S.best = score;
  save.best[save.diff] = Math.max(save.best[save.diff] || 0, S.best);
  save.coins += S.tips;
  persist();
  el('finalScore').textContent = fmt(score);
  el('finalBest').textContent = fmt(S.best);
  el('finalTips').textContent = fmt(S.tips);
  el('finalDist').textContent = fmt(Math.floor(S.distance)) + ' م';
  el('finalHits').textContent = toAr(S.hits);
  el('bestStart').textContent = fmt(S.best);
  el('coinsStart').textContent = fmt(save.coins);
  el('earn').innerHTML = '+' + fmt(S.tips) + ' جنيه في الخزنة · رصيدك <b>' + fmt(save.coins) + '</b>';
  el('record').classList.toggle('hidden', !rec);
  el('overTitle').textContent = rec ? 'شغل عالي!' : 'خبطة!';
  el('overWhy').textContent = rec ? 'رقم قياسي جديد، يا معلم' : 'التوك توك تعب… جرب تاني';
  el('hud').classList.remove('on');
  el('fly').classList.add('hidden');
  show('over');
}

/* -------------------------------------------------------------- difficulty */
function spawnRow() {
  const D = DIFFS[save.diff];
  const hard = Math.min(1, S.distance / D.rampDist);
  const two = Math.random() < D.two + hard * D.twoRamp;
  const free = Math.floor(Math.random() * 3);
  const lanes = [0, 1, 2].filter((l) => l !== free);
  const picks = two ? lanes : [lanes[Math.random() < 0.5 ? 0 : 1]];
  for (const lane of picks) {
    const c = traffic.find((t) => !t.active);
    if (!c) continue;
    c.active = true;
    c.lane = lane;
    c.x = LANES[lane] + (Math.random() - 0.5) * 0.25;
    c.z = -102 - Math.random() * 8;
    c.rel = D.rel[0] + Math.random() * D.rel[1] + hard * 4;
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = 0;
    c.group.visible = true;
  }
}

function spawnNote() {
  const n = notes.find((t) => !t.active);
  if (!n) return;
  const k = Math.random() < 0.55 ? 0 : Math.random() < 0.7 ? 1 : Math.random() < 0.85 ? 2 : 3;
  n.active = true;
  n.val = NOTE_VALS[k].v;
  n.mesh.material = noteMats[k];
  n.x = LANES[Math.floor(Math.random() * 3)];
  n.z = -100;
  n.mesh.position.set(n.x, 0.85, n.z);
  n.mesh.visible = true;
}

function addCharge(amount) {
  if (S.fly > 0) return;
  const was = S.flyMeter;
  S.flyMeter = Math.min(1, S.flyMeter + amount);
  el('fly').style.setProperty('--p', (S.flyMeter * 360).toFixed(1) + 'deg');
  if (was < 1 && S.flyMeter >= 1) {
    el('fly').classList.add('ready');
    el('flyLbl').textContent = 'جاهز!';
    Sfx.ready();
    banner('الطيران جاهز!', 1500);
  } else {
    Sfx.charge();
  }
}

function hitCar(c) {
  c.active = false; c.group.visible = false;
  burst(c.x, 0.9, c.z, 16, '#ff6a2a', 4.2, 4);
}

function crash() {
  if (S.invuln > 0 || S.god) return;
  S.lives--; S.hits++;
  S.invuln = 1.9; S.shake = 0.9; S.slow = 0.42;
  Sfx.crash();
  burst(S.x, 0.9, 0.4, 26, '#ffb347', 5.5, 5);
  const f = el('flash');
  f.style.opacity = 0.85;
  setTimeout(() => { f.style.opacity = 0; }, 120);
  if (navigator.vibrate) navigator.vibrate([28, 40, 60]);
  const lives = el('lives').querySelectorAll('.life');
  if (lives[S.lives]) lives[S.lives].classList.add('gone');
  if (S.lives <= 0) {
    S.spin = 1;
    setTimeout(() => { if (S.mode === 'play') gameOver(); }, 900);
  }
}

function banner(text, ms = 1600) {
  const b = el('banner');
  b.textContent = text;
  b.classList.add('on');
  S.bannerT = ms / 1000;
}

/* -------------------------------------------------------------------- input */
let drag = null;
function laneTo(x) { return Math.max(0, Math.min(2, x)); }

function pointerDown(e) {
  if (S.mode !== 'play') return;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), lane: S.lane, moved: 0 };
}
function pointerMove(e) {
  if (!drag || S.mode !== 'play') return;
  const dx = e.clientX - drag.x;
  drag.moved = Math.max(drag.moved, Math.abs(dx));
  const step = Math.round(dx / 62);
  const target = laneTo(drag.lane + step);
  if (target !== S.lane) S.lane = target;
  S.targetX = LANES[S.lane];
}
function pointerUp(e) {
  if (!drag || S.mode !== 'play') { drag = null; return; }
  const dx = e.clientX - drag.x, dt = performance.now() - drag.t;
  if (Math.abs(dx) < 14 && dt < 420) {
    const dirn = e.clientX < window.innerWidth / 2 ? -1 : 1;
    S.lane = laneTo(S.lane + dirn);
    S.targetX = LANES[S.lane];
    Sfx.tone(240, 0.05, 'sine', 0.05);
  }
  drag = null;
}
canvas.addEventListener('pointerdown', pointerDown);
window.addEventListener('pointermove', pointerMove);
window.addEventListener('pointerup', pointerUp);
window.addEventListener('pointercancel', () => { drag = null; });

window.addEventListener('keydown', (e) => {
  if (S.mode !== 'play') return;
  if (e.key === 'ArrowLeft' || e.key === 'a') { S.lane = laneTo(S.lane - 1); S.targetX = LANES[S.lane]; }
  if (e.key === 'ArrowRight' || e.key === 'd') { S.lane = laneTo(S.lane + 1); S.targetX = LANES[S.lane]; }
});

/* ------------------------------------------------------------------- resize */
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(PR);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = h > w ? 62 : 52;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    S.paused = true;
    if (Sfx.ctx) Sfx.ctx.suspend();
  } else {
    S.paused = false;
    last = performance.now();
    if (Sfx.ctx) Sfx.ctx.resume();
  }
});

/* --------------------------------------------------------------------- loop */
const camPos = CAM_BASE.clone();
let last = performance.now();
let acc = 0, frames = 0, qStep = 0;

function tick(now) {
  requestAnimationFrame(tick);
  let dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (S.paused) return;

  // adaptive quality
  fpsFrames++;
  acc += dt; frames++;
  if (acc > 1.6) {
    const avg = acc / frames;
    if (avg > 0.021 && qStep < 2) {
      qStep++;
      if (qStep === 1) { PR = Math.min(PR, 1.35); }
      if (qStep === 2) { renderer.shadowMap.enabled = false; PR = Math.min(PR, 1); scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
      resize();
    }
    acc = 0; frames = 0;
  }

  if (S.mode === 'play') update(dt);
  else idle(dt);

  // camera: menu beauty shot vs play chase cam
  const want = S.mode === 'menu' ? CAM_MENU : CAM_BASE;
  camPos.lerp(want, S.mode === 'menu' ? 1 : 0.25);
  const sh = S.shake;
  camera.position.set(
    camPos.x + (Math.random() - 0.5) * sh * 0.5,
    camPos.y + S.alt * 0.9 + (Math.random() - 0.5) * sh * 0.5,
    camPos.z + (Math.random() - 0.5) * sh * 0.3
  );
  if (S.spin > 0) camera.rotation.z = Math.sin(S.time * 8) * 0.05;
  else camera.rotation.z = 0;
  camera.lookAt(0, 1.45 + S.alt * 3.1, -4.2);

  renderer.render(scene, camera);
}

function idle(dt) {
  // menu: keep the street alive
  const sp = 7;
  scrollWorld(sp * dt);
  for (const c of traffic) {
    if (!c.active) continue;
    c.z += (sp + 8) * dt;
    if (c.z > 18) { c.active = false; c.group.visible = false; }
    else c.group.position.z = c.z;
  }
  if (Math.random() < dt * 0.8) menuCar();
}

function menuCar() {
  const c = traffic.find((t) => !t.active);
  if (!c) return;
  c.active = true;
  c.lane = Math.floor(Math.random() * 3);
  c.x = LANES[c.lane];
  c.z = -100;
  c.rel = 10;
  c.group.position.set(c.x, 0, c.z);
  c.group.visible = true;
}

function scrollWorld(d) {
  street.roadMat.map.offset.y -= d / (230 / 12);
  for (const b of street.buildings) {
    b.position.z += d;
    if (b.position.z > 22) {
      b.position.z -= 150;
      b.position.x = b.userData.side * (ROAD_W / 2 + 3.4 + Math.random() * 2.2);
    }
  }
  for (const l of street.lamps) {
    l.position.z += d;
    if (l.position.z > 22) l.position.z -= 8 * 17;
  }
  for (const c of street.cables) {
    c.position.z += d;
    if (c.position.z > 22) c.position.z -= 5 * 26;
  }
}

function update(dt) {
  S.time += dt;
  const D = DIFFS[save.diff];
  const ramp = Math.min(1, S.distance / D.rampDist);
  S.speed = D.base + ramp * D.rampAdd;
  S.slow += (1 - S.slow) * Math.min(1, dt * 2.2);
  const v = S.speed * S.slow;
  S.distance += v * dt;

  Sfx.engineSpeed(ramp);

  scrollWorld(v * dt);

  // flight power-up
  if (S.fly > 0) {
    S.fly = Math.max(0, S.fly - dt);
    if (S.fly === 0) {
      S._flying = false;
      Sfx.land();
      banner('هبوط!', 1100);
      el('fly').classList.remove('flying');
      el('flyLbl').textContent = 'طيران';
      el('fly').style.setProperty('--p', '0deg');
    } else {
      const secs = Math.ceil(S.fly);
      if (secs !== S._flySec) { S._flySec = secs; el('flyLbl').textContent = toAr(secs); }
      el('fly').style.setProperty('--p', (S.fly / FLY_TIME * 360).toFixed(1) + 'deg');
    }
  }
  const altTarget = S.fly > 0 ? 1 : 0;
  S.alt += (altTarget - S.alt) * Math.min(1, dt * (altTarget ? 2.4 : 1.7));
  if (S.alt < 0.003) S.alt = 0;
  const wings = tuk.group.userData.wings;
  if (wings) { wings.visible = S.alt > 0.04; wings.rotation.z = Math.sin(S.time * 11) * 0.09 * S.alt; }

  // lateral move
  const dx = S.targetX - S.x;
  S.x += dx * Math.min(1, dt * (12 + (save.upg.handling || 0) * 4));
  tuk.group.position.x = S.x;
  tuk.group.position.y = S.alt * 4.2 + Math.sin(S.time * 5) * 0.07 * S.alt;
  tuk.group.rotation.x = -0.1 * S.alt;
  tuk.group.rotation.z = -dx * 0.13;
  tuk.group.rotation.y = dx * 0.05;

  // blink while invulnerable
  S.invuln = Math.max(0, S.invuln - dt);
  tuk.group.visible = S.invuln > 0 ? Math.floor(S.time * 12) % 2 === 0 : true;

  if (S.spin > 0) {
    S.spin = Math.max(0, S.spin - dt * 0.9);
    tuk.group.rotation.y += dt * 9 * S.spin;
  }

  // traffic
  for (const c of traffic) {
    if (!c.active) continue;
    const zPrev = c.z;
    c.z += (v + c.rel) * dt;
    c.group.position.z = c.z;
    c.group.position.x = c.x;
    if (c.z > 16) { c.active = false; c.group.visible = false; continue; }
    if (S.invuln <= 0 && S.alt < 0.3 && Math.abs(c.z) < c.l / 2 + 1.15 && Math.abs(c.x - S.x) < c.w / 2 + 0.62) {
      crash(); hitCar(c); continue;
    }
    // close pass: squeeze past a car and the flight meter charges
    if (zPrev < 0 && c.z >= 0 && S.alt < 0.3 && S.invuln <= 0) {
      const gap = Math.abs(c.x - S.x) - (c.w / 2 + 0.62);
      if (gap > 0 && gap < 1.25) {
        addCharge(0.16 + (1.25 - gap) * 0.3);
        burst(c.x, 0.8, c.z, 4, '#ffd76a', 1.1, 1.3);
        S.nearMisses++;
      }
    }
  }

  // notes
  for (const n of notes) {
    if (!n.active) continue;
    n.z += (v + 2) * dt;
    n.spin += dt * 3;
    const mag = save.upg.magnet || 0;
    if (mag > 0 && n.z > -16 && n.z < 12 && Math.abs(n.x - S.x) < 2.8) {
      n.x += (S.x - n.x) * Math.min(1, dt * 1.5 * mag);
    }
    n.mesh.position.set(n.x, 0.85 + S.alt * 4.2 + Math.sin(S.time * 3 + n.spin) * 0.12, n.z);
    n.mesh.rotation.y = n.spin;
    if (n.z > 14) { n.active = false; n.mesh.visible = false; continue; }
    if (Math.abs(n.z) < 1.5 && Math.abs(n.x - S.x) < 1.05 + mag * 0.4) {
      n.active = false; n.mesh.visible = false;
      S.tips += n.val;
      Sfx.pickup(n.val);
      burst(n.x, 1.0, n.z, 8, '#ffd76a', 2.2, 2.4);
      el('tips').querySelector('.val').textContent = fmt(S.tips);
    }
  }

  // spawning by distance travelled
  if (S.distance > Math.abs(S.spawnZ)) { spawnRow(); S.spawnZ -= D.gap[0] + Math.random() * D.gap[1] - ramp * 4; }
  if (S.distance > Math.abs(S.noteZ)) { spawnNote(); S.noteZ -= D.note[0] + Math.random() * D.note[1]; }

  // score + banner
  el('score').querySelector('.val').textContent = fmt(Math.floor(S.distance) + S.tips * 5);
  S.shake = Math.max(0, S.shake - dt * 3.2);
  if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) el('banner').classList.remove('on'); }
  if (S.time - S.lastHorn > 4.5 && Math.random() < dt * 0.5) { Sfx.horn(); S.lastHorn = S.time; }
  const mark = Math.floor(S.time / 15);
  if (mark > 0 && mark !== S._mark && S.time > 14) {
    S._mark = mark;
    banner(mark % 2 ? 'الزحمة بتزيد!' : 'خد بالك من الميكروباص', 1500);
  }

  // particles
  for (let i = 0; i < PCOUNT; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    pVel[i * 3 + 1] -= 9 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    if (pLife[i] <= 0) pPos[i * 3 + 1] = -999;
  }
  pGeo.attributes.position.needsUpdate = true;
}

/* ---------------------------------------------------------------------- UI */
function refreshStart() {
  el('bestStart').textContent = fmt(save.best[save.diff] || 0);
  el('coinsStart').textContent = fmt(save.coins);
  el('diff').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.k === save.diff));
}

function renderGarage() {
  el('gcoins').textContent = fmt(save.coins);
  const up = el('upgrades');
  up.innerHTML = '';
  for (const key of Object.keys(UPGRADES)) {
    const u = UPGRADES[key], lvl = save.upg[key] || 0, maxed = lvl >= u.max;
    const cost = maxed ? 0 : u.costs[lvl];
    const card = document.createElement('div');
    card.className = 'upg';
    card.innerHTML =
      '<div class="uinfo"><div class="uname">' + u.name + '</div>' +
      '<div class="udesc">' + u.desc + '</div>' +
      '<div class="dots">' + Array.from({ length: u.max }, (_, i) => '<i class="' + (i < lvl ? 'on' : '') + '"></i>').join('') + '</div></div>' +
      '<button class="ubuy ' + (maxed ? 'done' : save.coins >= cost ? '' : 'poor') + '">' +
      (maxed ? 'خلص' : fmt(cost)) + '</button>';
    card.querySelector('button').addEventListener('click', () => {
      Sfx.init();
      if (maxed) return;
      if (save.coins < cost) { Sfx.tone(170, 0.12, 'square', 0.07, -50); return; }
      save.coins -= cost; save.upg[key] = lvl + 1; persist();
      Sfx.jingle(); renderGarage(); refreshStart();
    });
    up.appendChild(card);
  }
  const looks = el('looks');
  looks.innerHTML = '';
  LOOKS.forEach((l, i) => {
    const owned = save.ownedLooks.includes(i), sel = save.look === i;
    const b = document.createElement('button');
    b.className = 'look' + (sel ? ' sel' : '') + (owned ? '' : ' locked');
    b.innerHTML = '<span class="sw" style="background:' + l.body + '"><i style="background:' + l.canopy + '"></i></span>' +
      '<span class="lname">' + l.name + '</span>' +
      '<span class="lstate">' + (sel ? 'مختار' : owned ? 'متاح' : fmt(l.price)) + '</span>';
    b.addEventListener('click', () => {
      Sfx.init();
      if (owned) {
        save.look = i; persist(); applyLook(); Sfx.tone(540, 0.08, 'triangle', 0.09); renderGarage();
        return;
      }
      if (save.coins < l.price) { Sfx.tone(170, 0.12, 'square', 0.07, -50); return; }
      save.coins -= l.price; save.ownedLooks.push(i); save.look = i; persist();
      applyLook(); Sfx.jingle(); renderGarage(); refreshStart();
    });
    looks.appendChild(b);
  });
}

function openGarage() {
  Sfx.init();
  hide('start'); hide('over');
  S.mode = 'garage';
  renderGarage();
  show('garage');
}

function closeGarage() {
  hide('garage');
  show('start');
  S.mode = 'menu';
  refreshStart();
}

el('diff').querySelectorAll('button').forEach((b) => {
  b.addEventListener('click', () => {
    save.diff = b.dataset.k; persist();
    Sfx.init(); Sfx.tone(420, 0.07, 'triangle', 0.07);
    refreshStart();
  });
});
el('go').addEventListener('click', () => startGame());
el('fly').addEventListener('click', () => {
  if (S.mode !== 'play' || S.fly > 0 || S.flyMeter < 1) return;
  Sfx.init();
  S.fly = FLY_TIME;
  S._flying = true;
  S._flySec = FLY_TIME;
  S.flyMeter = 0;
  el('fly').classList.remove('ready');
  el('fly').classList.add('flying');
  el('flyLbl').textContent = toAr(FLY_TIME);
  el('fly').style.setProperty('--p', '360deg');
  Sfx.flyStart();
  banner('طيران!', 1300);
});
el('garageBtn').addEventListener('click', () => openGarage());
el('gclose').addEventListener('click', () => closeGarage());
el('gplay').addEventListener('click', () => { hide('garage'); startGame(); });
el('again').addEventListener('click', () => startGame());
el('home').addEventListener('click', () => { hide('over'); show('start'); S.mode = 'menu'; refreshStart(); });
el('mute').addEventListener('click', () => {
  Sfx.init();
  const m = !Sfx.muted;
  Sfx.setMuted(m);
  el('mute').classList.toggle('off', m);
});
refreshStart();
el('load').style.opacity = 0;
setTimeout(() => hide('load'), 320);

resize();
resetWorld();
requestAnimationFrame(tick);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // when a new build takes over, reload once so the fresh version shows immediately
  let swapped = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swapped) return;
    swapped = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// dev hook: ?auto=1 starts a run straight away (used for automated screenshots)
const qs = new URLSearchParams(location.search);
if (qs.get('coins')) { save.coins = +qs.get('coins') || 0; persist(); refreshStart(); }
if (qs.get('garage')) setTimeout(() => openGarage(), 400);
if (qs.get('fly')) setTimeout(() => { window.__tuk.charge(1); el('fly').click(); }, 1200);
if (qs.get('spend')) setTimeout(() => {
  save.coins = 500; persist(); openGarage();
  setTimeout(() => {
    const b = document.querySelector('#upgrades .ubuy'); if (b) b.click();
    const lk = document.querySelectorAll('#looks .look'); if (lk[1]) lk[1].click();
    save.diff = 'hard'; persist();
  }, 250);
}, 600);
if (qs.get('state')) setInterval(() => { document.title = JSON.stringify(save); }, 300);
if (qs.get('meter')) setInterval(() => { document.title = 'M=' + S.flyMeter.toFixed(2) + ' near=' + S.nearMisses + ' mode=' + S.mode; }, 400);
if (qs.get('stats')) setInterval(() => {
  const i = renderer.info.render;
  console.log('STATS ' + JSON.stringify({ calls: i.calls, tris: i.triangles, pr: PR, shadows: renderer.shadowMap.enabled, fps: window.__tuk.fps }));
}, 2500);
if (qs.get('auto')) setTimeout(() => {
  if (qs.get('god')) S.god = true;
  startGame();
  if (qs.get('god')) S.god = true;
  const ff = +(qs.get('ff') || 0);
  for (let i = 0; i < ff * 60; i++) update(1 / 60);
}, 250);

// test hooks (harmless in production)
window.__tuk = {
  start: () => startGame(),
  state: () => ({ mode: S.mode, dist: S.distance, tips: S.tips, lives: S.lives, lane: S.lane }),
  save: () => save,
  coins: (n) => { save.coins = n; persist(); refreshStart(); renderGarage(); },
  garage: () => openGarage(),
  diff: (k) => { save.diff = k; persist(); refreshStart(); },
  fly: () => el('fly').click(),
  charge: (x) => addCharge(x == null ? 1 : x),
  meter: () => S.flyMeter,
  fps: 0,
  quality: () => ({ pr: PR, shadows: renderer.shadowMap.enabled }),
};
let fpsFrames = 0;
setInterval(() => { window.__tuk.fps = fpsFrames; fpsFrames = 0; }, 1000);
