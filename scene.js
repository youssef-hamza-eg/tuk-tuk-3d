// scene.js — textures, materials, street, vehicles. Low-poly, night, phone-first.
import * as THREE from './three.module.min.js';

export const LANE_W = 2.7;
export const LANES = [-LANE_W, 0, LANE_W];
export const ROAD_W = 9.6;

/* ---------------------------------------------------------------- textures */
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function tex(canvas, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

// asphalt with lane dashes: u across the road (3 lanes), v along it
export function roadTexture() {
  const W = 192, H = 512, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#14161d'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 5200; i++) {
    const g = 16 + Math.random() * 26;
    x.fillStyle = `rgba(${g + 6},${g + 7},${g + 12},${0.25 + Math.random() * 0.5})`;
    x.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  // damp patches (cheap wet look)
  for (let i = 0; i < 12; i++) {
    const px = Math.random() * W, py = Math.random() * H, r = 18 + Math.random() * 44;
    const gr = x.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(70,86,120,.16)');
    gr.addColorStop(1, 'rgba(70,86,120,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  }
  // edge lines
  x.fillStyle = 'rgba(228,226,214,.5)';
  x.fillRect(3, 0, 4, H); x.fillRect(W - 7, 0, 4, H);
  // dashed lane dividers at 1/3 and 2/3
  x.fillStyle = 'rgba(240,236,220,.78)';
  for (const u of [W * 0.359, W * 0.641]) {
    for (let y = 0; y < H; y += 128) x.fillRect(u - 3, y, 6, 76);
  }
  return tex(c, 1, 1);
}

// atlas: glow (top-left), streak (top-right), pool (bottom-left), spark (bottom-right)
export function lightAtlas() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.clearRect(0, 0, S, S);
  const radial = (cx, cy, r, stops) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g;
  };
  // glow
  x.fillStyle = radial(64, 64, 62, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.72)'], [0.6, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(0, 0, 128, 128);
  // streak: bright at bottom edge, fading upward
  const sg = x.createLinearGradient(0, 0, 0, 128);
  sg.addColorStop(0, 'rgba(255,255,255,0)');
  sg.addColorStop(0.55, 'rgba(255,255,255,.28)');
  sg.addColorStop(1, 'rgba(255,255,255,.85)');
  x.save(); x.beginPath(); x.rect(128, 0, 128, 128); x.clip();
  x.fillStyle = sg; x.fillRect(128, 0, 128, 128);
  const hg = x.createLinearGradient(128, 0, 256, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = hg; x.fillRect(128, 0, 128, 128);
  x.restore();
  // pool (wide soft ellipse)
  x.save(); x.beginPath(); x.rect(0, 128, 128, 128); x.clip();
  x.fillStyle = radial(64, 192, 62, [[0, 'rgba(255,255,255,.85)'], [0.45, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(0, 128, 128, 128);
  x.restore();
  // spark
  x.fillStyle = radial(192, 192, 60, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
  x.fillRect(128, 128, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export const UV = {
  glow: [0, 0, 0.5, 0.5],
  streak: [0.5, 0, 1, 0.5],
  pool: [0, 0.5, 0.5, 1],
  spark: [0.5, 0.5, 1, 1],
};

// facade with lit windows
export function facadeTexture(tint = '#1a1f2b') {
  const W = 128, H = 256, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = tint; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const g = 14 + Math.random() * 22;
    x.fillStyle = `rgba(${g},${g + 2},${g + 8},${0.3 + Math.random() * 0.4})`;
    x.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  const cols = 4, rows = 8, pad = 9;
  const cw = (W - pad * (cols + 1)) / cols, ch = (H - pad * (rows + 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const on = Math.random() < 0.42;
      const wx = pad + k * (cw + pad), wy = pad + r * (ch + pad);
      if (on) {
        const warm = Math.random() < 0.75;
        const a = 0.5 + Math.random() * 0.5;
        x.fillStyle = warm ? `rgba(255,208,138,${a})` : `rgba(178,214,255,${a * 0.8})`;
      } else {
        x.fillStyle = 'rgba(10,13,20,.9)';
      }
      x.fillRect(wx, wy, cw, ch * 0.62);
    }
  }
  return tex(c, 1, 1);
}

export function noteTexture(text, bg) {
  const W = 160, H = 96, c = cv(W, H), x = c.getContext('2d');
  const halo = x.createRadialGradient(80, 48, 6, 80, 48, 74);
  halo.addColorStop(0, 'rgba(255,224,150,.55)');
  halo.addColorStop(0.5, 'rgba(255,200,90,.18)');
  halo.addColorStop(1, 'rgba(255,190,80,0)');
  x.fillStyle = halo; x.fillRect(0, 0, W, H);
  x.save(); x.translate(8, 16); x.scale(1, 1);
  x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, 144, 64, 9); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.stroke();
  x.fillStyle = 'rgba(0,0,0,.6)'; x.font = 'bold 32px system-ui,sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 72, 28);
  x.fillStyle = 'rgba(255,255,255,.8)'; x.font = 'bold 12px system-ui,sans-serif';
  x.fillText('جنيه', 72, 52);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------ geometry kit */
class Geo {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; }
  get count() { return this.pos.length / 3; }
  _push(nx, ny, nz, u, v, c) {
    this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(c.r, c.g, c.b);
  }
  // box centred at (x,y,z)
  box(w, h, d, x, y, z, color, ry = 0) {
    let g = new THREE.BoxGeometry(w, h, d);
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array;
    const m = new THREE.Matrix4().makeRotationY(ry);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v3 = new THREE.Vector3(), n3 = new THREE.Vector3();
    const cnt = g.attributes.position.count;
    for (let i = 0; i < cnt; i++) {
      v3.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(m);
      this.pos.push(v3.x + x, v3.y + y, v3.z + z);
      n3.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).applyMatrix3(nm).normalize();
      this._push(n3.x, n3.y, n3.z, u[i * 2], u[i * 2 + 1], color);
    }
    g.dispose();
    return this;
  }
  // flat quad, local x = width, local y = height; rotated by rx about X then ry about Y
  quad(w, h, x, y, z, uv, color, rx = 0, ry = 0) {
    const [u0, v0, u1, v1] = uv;
    // corners: bottom-left, bottom-right, top-right, top-left (local)
    const cs = [[-w / 2, -h / 2, u0, v1], [w / 2, -h / 2, u1, v1], [w / 2, h / 2, u1, v0], [-w / 2, h / 2, u0, v0]];
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ'));
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const p = cs.map(([lx, ly]) => {
      const v = new THREE.Vector3(lx, ly, 0).applyMatrix4(m);
      return [v.x + x, v.y + y, v.z + z];
    });
    const n = new THREE.Vector3(0, 0, 1).applyMatrix3(nm).normalize();
    const order = [0, 1, 2, 0, 2, 3];
    for (const i of order) {
      this.pos.push(...p[i]);
      this._push(n.x, n.y, n.z, cs[i][2], cs[i][3], color);
    }
    return this;
  }
  build(uvs = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}

const C = (hex) => new THREE.Color(hex);

/* --------------------------------------------------------------- vehicles */
const MAT = {
  body: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, map: null,
  }),
};

export function setGlowMap(t) { MAT.glow.map = t; MAT.glow.needsUpdate = true; }

const GLASS = C('#2a3a52'), TYRE = C('#0b0c10'), CHROME = C('#6b7280');

function wheels(g, w, l, r = 0.33) {
  const y = r;
  g.box(0.22, r * 2, r * 2, -w / 2 + 0.02, y, l * 0.30, TYRE);
  g.box(0.22, r * 2, r * 2, w / 2 - 0.02, y, l * 0.30, TYRE);
  g.box(0.22, r * 2, r * 2, -w / 2 + 0.02, y, -l * 0.30, TYRE);
  g.box(0.22, r * 2, r * 2, w / 2 - 0.02, y, -l * 0.30, TYRE);
}

function rearKit(b, g, w, l, y, glassY, glassH) {
  b.quad(w * 0.78, glassH, 0, glassY, l / 2 + 0.02, UV.glow, C('#1b2432'));
  b.box(w * 0.94, 0.16, 0.1, 0, y - 0.3, l / 2 + 0.02, C('#15171d'));
  b.box(0.34, 0.1, 0.04, 0, y - 0.3, l / 2 + 0.08, C('#cfcabc'));
}

function tailLights(g, w, l, y, spread = 0.72) {
  for (const sx of [-1, 1]) {
    const x = sx * w * spread * 0.5;
    g.quad(0.3, 0.2, x, y, l / 2 + 0.03, UV.glow, C('#ff3a22'), 0, 0);
    g.quad(0.8, 0.7, x, y, l / 2 + 0.05, UV.glow, C('#7a1509'), 0, 0);
  }
  // wet-road streak behind the car
  g.quad(w * 0.92, 4.6, 0, 0.03, l / 2 + 2.4, UV.streak, C('#3a0b06'), -Math.PI / 2, 0);
}

function buildCar(kind) {
  const body = new Geo(), glow = new Geo();
  let w = 1.85, l = 4.2, roofY = 1.45;
  if (kind === 'taxi') {
    const paint = C('#c9c6bd');
    wheels(body, w, l, 0.31);
    body.box(w, 0.62, l, 0, 0.62, 0, paint);
    body.box(w * 0.94, 0.58, l * 0.52, 0, 1.18, -0.06, paint);
    body.box(w * 0.86, 0.34, l * 0.5, 0, 1.28, -0.06, GLASS);
    body.box(0.62, 0.2, 0.3, 0, 1.62, 0.1, C('#15171d'));
    rearKit(body, glow, w, l, 0.72, 1.2, 0.3);
    body.box(0.56, 0.09, 0.24, 0, 1.66, 0.1, C('#f5e6b0'));
    tailLights(glow, w, l, 0.72);
    roofY = 1.55;
  } else if (kind === 'sedan') {
    const paint = C('#3b4a63');
    wheels(body, w, l, 0.31);
    body.box(w, 0.58, l, 0, 0.6, 0, paint);
    body.box(w * 0.92, 0.5, l * 0.46, 0, 1.1, -0.12, paint);
    body.box(w * 0.84, 0.3, l * 0.44, 0, 1.16, -0.12, GLASS);
    rearKit(body, glow, w, l, 0.68, 1.12, 0.28);
    tailLights(glow, w, l, 0.68);
    roofY = 1.35;
  } else if (kind === 'microbus') {
    w = 2.0; l = 5.0;
    const paint = C('#c2c7cb');
    wheels(body, w, l, 0.34);
    body.box(w, 1.5, l, 0, 1.05, 0, paint);
    body.box(w * 0.98, 0.42, l * 0.9, 0, 1.5, 0, GLASS);
    body.box(w * 0.9, 0.1, l * 0.88, 0, 1.76, 0, C('#8a939c'));
    body.box(0.5, 0.16, l * 0.6, 0, 1.86, 0, C('#5c6672'));   // roof rack
    body.box(w * 0.99, 0.22, l * 0.98, 0, 0.55, 0, C('#2f6ea8'));
    rearKit(body, glow, w, l, 0.85, 1.45, 0.36);
    tailLights(glow, w, l, 0.85);
    roofY = 1.95;
  } else { // truck
    w = 2.15; l = 6.4;
    wheels(body, w, l * 0.8, 0.38);
    body.box(w, 1.5, 1.7, 0, 1.15, -l / 2 + 0.85, C('#c0552f'));
    body.box(w * 0.9, 0.5, 0.12, 0, 1.55, -l / 2 + 0.05, GLASS);
    body.box(w, 2.3, l - 1.9, 0, 1.55, 0.85, C('#b9bcc0'));
    body.box(w * 1.02, 0.14, l - 1.8, 0, 2.7, 0.85, C('#7d8288'));
    rearKit(body, glow, w, l, 0.8, 1.9, 0.5);
    tailLights(glow, w, l, 0.8);
    roofY = 2.9;
  }
  const grp = new THREE.Group();
  const bm = new THREE.Mesh(body.build(), MAT.body);
  bm.castShadow = true;
  const lm = new THREE.Mesh(glow.build(), MAT.glow);
  lm.frustumCulled = false;
  grp.add(bm, lm);
  return { group: grp, w, l, h: roofY, body: bm, lights: lm };
}

const carCache = {};
export function makeCar(kind) {
  if (!carCache[kind]) carCache[kind] = buildCar(kind);
  const src = carCache[kind];
  const grp = new THREE.Group();
  const bm = new THREE.Mesh(src.body.geometry, MAT.body);
  bm.castShadow = true;
  const lm = new THREE.Mesh(src.lights.geometry, MAT.glow);
  lm.frustumCulled = false;
  grp.add(bm, lm);
  return { group: grp, w: src.w, l: src.l, h: src.h };
}

/* tuk-tuk: the hero */
export function makeTukTuk(pal) {
  const p = pal || {};
  const body = new Geo(), glow = new Geo();
  const RED = C(p.body || '#cf3b2c'), RED2 = C(p.body2 || '#e04b30'), CANOPY = C(p.canopy || '#8f2a1f');
  const DARK = C('#20222a'), TRIM = C(p.trim || '#f2c14e'), GLASS2 = C('#33465f');
  const w = 1.44, l = 2.62, hz = l / 2;
  // chassis
  body.box(w, 0.46, l, 0, 0.6, 0, RED);
  // passenger cabin: side walls only, open at the back
  body.box(w * 0.99, 0.56, l * 0.86, 0, 1.1, 0, RED2);
  body.box(w * 0.8, 0.5, 0.06, 0, 1.1, hz * 0.86, C('#0a0a0e'));      // interior back wall
  body.box(w * 0.66, 0.13, 0.34, 0, 0.88, hz * 0.66, C('#3a3b45'));    // bench
  body.box(w * 0.66, 0.2, 0.07, 0, 1.06, hz * 0.62, C('#4a4c58'));     // bench back
  // front: hood + windscreen
  body.box(w * 0.94, 0.32, 0.6, 0, 0.92, -hz + 0.3, RED);
  body.box(w * 0.78, 0.36, 0.06, 0, 1.16, -hz + 0.06, GLASS2);
  // canopy roof (red, gold trim)
  body.box(w * 1.06, 0.1, l * 1.0, 0, 1.44, 0, CANOPY);
    for (const sx of [-1, 1]) {
    body.box(0.06, 0.07, l * 1.0, sx * w * 0.53, 1.4, 0, TRIM);
    body.box(0.07, 0.5, 0.07, sx * w * 0.5, 1.12, hz * 0.9, DARK);
    body.box(0.05, 0.13, l * 0.88, sx * w * 0.5, 0.72, 0, TRIM);
  }
  body.box(w * 1.08, 0.07, 0.1, 0, 1.4, hz * 0.99, TRIM);
  body.box(w * 1.08, 0.07, 0.1, 0, 1.4, -hz * 0.99, TRIM);
  // hanging fringe under the canopy at the back
  for (let i = 0; i < 5; i++) {
    body.box(0.1, 0.12, 0.03, -0.48 + i * 0.24, 1.33, hz * 0.97, i % 2 ? TRIM : C('#e2e0d4'));
  }
  // bumper, plate, lights
  body.box(w * 0.99, 0.13, 0.14, 0, 0.38, hz - 0.01, DARK);
  body.box(0.34, 0.12, 0.05, 0, 0.55, hz + 0.01, C('#d9d3c3'));
  body.box(0.38, 0.16, 0.03, 0, 0.55, hz - 0.005, C('#20222a'));
  for (const sx of [-1, 1]) {
    body.box(0.16, 0.34, 0.06, sx * 0.58, 0.78, hz - 0.01, C('#7d1a12'));
    glow.quad(0.2, 0.4, sx * 0.58, 0.78, hz + 0.02, UV.glow, C('#ff4a28'));
    glow.quad(0.62, 0.78, sx * 0.58, 0.78, hz + 0.03, UV.glow, C('#5e1108'));
  }
  // wheels
  body.box(0.26, 0.72, 0.72, -w * 0.5, 0.36, 0.8, TYRE);
  body.box(0.26, 0.72, 0.72, w * 0.5, 0.36, 0.8, TYRE);
  body.box(0.24, 0.62, 0.62, 0, 0.31, -0.92, TYRE);
  for (const sx of [-1, 1]) body.box(0.3, 0.14, 0.8, sx * w * 0.52, 0.68, 0.8, C('#7d1a12'));
  // headlight pool ahead + wet reflection behind
  glow.quad(3.8, 8.0, 0, 0.04, -hz - 3.6, UV.pool, C('#8a7748'), -Math.PI / 2, 0);
  glow.quad(1.5, 1.4, 0, 0.05, -hz - 0.7, UV.glow, C('#9a8551'), -Math.PI / 2, 0);
  glow.quad(w * 0.95, 3.0, 0, 0.03, hz + 1.4, UV.streak, C('#420e07'), -Math.PI / 2, 0);

  const grp = new THREE.Group();
  const bm = new THREE.Mesh(body.build(), MAT.body);
  bm.castShadow = true;
  const lm = new THREE.Mesh(glow.build(), MAT.glow);
  lm.frustumCulled = false;

  // wings + tail fin: hidden until the flight power-up is used
  const wingGeo = new Geo();
  for (const sx of [-1, 1]) {
    wingGeo.box(0.95, 0.07, 0.68, sx * 1.0, 1.3, 0.02, TRIM);      // inner panel
    wingGeo.box(0.92, 0.06, 0.46, sx * 1.88, 1.37, 0.12, CANOPY);  // outer panel, swept back + dihedral
    wingGeo.box(0.55, 0.05, 0.18, sx * 1.55, 1.34, -0.32, TRIM);   // trailing flap
    wingGeo.box(0.1, 0.22, 0.12, sx * 2.3, 1.4, 0.16, TRIM);       // wingtip light
  }
  wingGeo.box(0.09, 0.54, 0.46, 0, 1.62, -1.18, TRIM);             // tail fin
  wingGeo.box(0.07, 0.2, 0.66, 0, 1.56, -1.3, CANOPY);
  const wm = new THREE.Mesh(wingGeo.build(), MAT.body);
  wm.visible = false;

  grp.add(bm, lm, wm);
  grp.userData.wings = wm;
  return { group: grp, w, l, h: 1.5 };
}

/* ------------------------------------------------------------------ street */
export function buildStreet(scene, atlas) {
  const out = {};
  const roadMap = roadTexture();
  roadMap.repeat.set(1, 12);
  out.roadMat = new THREE.MeshLambertMaterial({ map: roadMap, color: 0xb6bccb });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 230), out.roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, -100);
  road.receiveShadow = true;
  scene.add(road);

  // kerbs + pavements
  const kerbMat = new THREE.MeshLambertMaterial({ color: 0x2b3040 });
  const paveMat = new THREE.MeshLambertMaterial({ color: 0x1b2030 });
  for (const sx of [-1, 1]) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 230), kerbMat);
    kerb.position.set(sx * (ROAD_W / 2 + 0.17), 0.13, -100);
    kerb.receiveShadow = true;
    const pave = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 230), paveMat);
    pave.position.set(sx * (ROAD_W / 2 + 1.65), 0.11, -100);
    pave.receiveShadow = true;
    scene.add(kerb, pave);
  }

  // facades
  const buildings = [];
  const tints = ['#151a25', '#1b1f2c', '#121722', '#20242f'];
  const facadeCache = tints.map((t) => facadeTexture(t));
  for (let i = 0; i < 14; i++) {
    const map = facadeCache[i % facadeCache.length].clone();
    map.needsUpdate = true;
    map.repeat.set(1.6 + Math.random(), 1.4 + Math.random());
    const w = 4.4 + Math.random() * 3.6, h = 7 + Math.random() * 13, d = 5.5 + Math.random() * 4;
    const m = new THREE.MeshLambertMaterial({ map, color: 0x8891a6 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    const side = i % 2 ? 1 : -1;
    b.position.set(side * (ROAD_W / 2 + 1.5 + w / 2 + Math.random() * 1.4), h / 2, -Math.random() * 150);
    b.userData.side = side;
    scene.add(b);
    buildings.push(b);
  }
  out.buildings = buildings;

  // street lamps
  const lamps = [];
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x232833 });
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.2, 0.16), poleMat);
    pole.position.y = 3.1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), poleMat);
    arm.position.set(-side * 0.75, 6.1, 0);
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.3), new THREE.MeshBasicMaterial({ color: 0xffd79a }));
    head.position.set(-side * 1.5, 6.02, 0);
    const lg = new Geo();
    lg.quad(2.4, 2.4, -side * 1.5, 6.0, 0.1, UV.glow, C('#4a3a1c'), Math.PI, 0);
    lg.quad(6.5, 6.5, -side * 1.5, 0.05, 0.4, UV.pool, C('#2e2513'), -Math.PI / 2, 0);
    const lmesh = new THREE.Mesh(lg.build(), MAT.glow);
    lmesh.frustumCulled = false;
    g.add(pole, arm, head, lmesh);
    g.position.set(side * (ROAD_W / 2 + 0.9), 0, -i * 17 - 6);
    g.userData.side = side;
    scene.add(g);
    lamps.push(g);
  }
  out.lamps = lamps;
  out.lampLights = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffc98a, 22, 20, 2);
    pl.position.set(0, 6, -10);
    scene.add(pl);
    out.lampLights.push(pl);
  }

  // overhead cables
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x0a0c12 });
  const cables = [];
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 7, 0.05, 0.05), cableMat);
    c.position.set(0, 6.6 + Math.random() * 0.6, -i * 26 - 10);
    scene.add(c); cables.push(c);
  }
  out.cables = cables;

  const sky = cv(4, 256);
  const sx2 = sky.getContext('2d');
  const sg = sx2.createLinearGradient(0, 0, 0, 256);
  sg.addColorStop(0, '#05070d');
  sg.addColorStop(0.55, '#0a1120');
  sg.addColorStop(0.78, '#182a44');
  sg.addColorStop(1, '#2a3b52');
  sx2.fillStyle = sg; sx2.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(240, 16, 10),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  skyMesh.position.set(0, 0, -40);
  skyMesh.renderOrder = -1;
  scene.add(skyMesh);

  const hazeCv = cv(128, 64);
  const hx = hazeCv.getContext('2d');
  const hg = hx.createRadialGradient(64, 64, 2, 64, 64, 64);
  hg.addColorStop(0, 'rgba(255,176,96,.5)');
  hg.addColorStop(0.45, 'rgba(210,130,80,.18)');
  hg.addColorStop(1, 'rgba(120,90,70,0)');
  hx.fillStyle = hg; hx.fillRect(0, 0, 128, 64);
  const hazeTex = new THREE.CanvasTexture(hazeCv);
  hazeTex.colorSpace = THREE.SRGBColorSpace;
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 26),
    new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  haze.position.set(0, 7, -120);
  scene.add(haze);

  return out;
}
