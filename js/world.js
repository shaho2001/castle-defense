// ============================================================
// WORLD — ژینگە: ئاسمان، زەوی، قەڵا، دار، کەشوهەوا، ڕووناکی
// ============================================================
import * as THREE from 'three';
import { WORLD, BIOMES } from './config.js';
import { Tex } from './assets.js';

const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z) => vnoise(x, z) * 0.5 + vnoise(x * 2.1, z * 2.1) * 0.25 + vnoise(x * 4.3, z * 4.3) * 0.125;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const SKY_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SKY_FS = `uniform vec3 top; uniform vec3 hor; uniform vec3 sunC; uniform vec3 sunDir; uniform float stars; varying vec3 vW;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
void main(){
  vec3 d = normalize(vW - cameraPosition);
  float y = d.y;
  vec3 col = y > 0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0), 0.55)) : hor * 0.92;
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunC * (pow(s, 700.0) * 3.0 + pow(s, 10.0) * 0.22);
  if (stars > 0.0 && y > 0.02) { float r = h(floor(d * 260.0)); col += vec3(step(0.9975, r)) * stars * smoothstep(0.02, 0.3, y); }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class World {
  constructor(scene, quality = 'high') {
    this.scene = scene; this.quality = quality;
    this.group = null; this.flags = []; this.flames = []; this.clouds = []; this.weather = null; this.t = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.target.position.set(-10, 0, 0); scene.add(this.sun, this.sun.target);
    const sc = this.sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 260;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.setQuality(quality);
    this.skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false }));
    this.sky.renderOrder = -1; scene.add(this.sky);
  }

  setQuality(q) {
    this.quality = q;
    this.sun.castShadow = q === 'high';
    const s = q === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== s) { this.sun.shadow.mapSize.set(s, s); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
  }

  height(x, z) {
    const dx = x < -66 ? -66 - x : x > 46 ? x - 46 : 0;
    const dz = Math.max(0, Math.abs(z) - 24);
    const d = Math.hypot(dx, dz);
    let h = fbm(x * 0.05 + 10, z * 0.05) * 0.2;
    if (d > 0) h += Math.pow(d, 1.2) * 0.2 * (0.5 + fbm(x * 0.03, z * 0.03));
    return h;
  }

  build(key) {
    this.dispose();
    const b = this.b = BIOMES[key] || BIOMES.grass;
    this.key = key;
    this.group = new THREE.Group(); this.flags = []; this.flames = []; this.clouds = [];
    this.scene.fog = new THREE.Fog(b.fog, b.fogNear, b.fogFar);
    this.hemi.color.setHex(b.hemiSky); this.hemi.groundColor.setHex(b.hemiGround); this.hemi.intensity = b.hemi;
    this.sun.color.setHex(b.sun); this.sun.intensity = b.sunI;
    const sp = new THREE.Vector3(...b.sunPos).normalize();
    this.sun.position.copy(this.sun.target.position).addScaledVector(sp, 120);
    this.skyU.top.value.setHex(b.skyTop); this.skyU.hor.value.setHex(b.skyHor);
    this.skyU.sunC.value.setHex(b.night ? 0xc8d4ff : 0xfff2d0); this.skyU.sunDir.value.copy(sp); this.skyU.stars.value = b.night ? 1 : 0;
    this.buildGround(b); this.buildCastle(b); this.buildNature(b); this.buildCamp(b);
    if (!b.night) this.buildClouds(b);
    this.buildWeather(b); this.buildZones();
    this.scene.add(this.group);
  }

  buildGround(b) {
    const S = 340, N = this.quality === 'high' ? 170 : 110;
    const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(b.gA), cB = new THREE.Color(b.gB), cR = new THREE.Color(b.road), cH = new THREE.Color(b.hill), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) - 10, z = pos.getZ(i);
      const h = this.height(x, z);
      pos.setX(i, x); pos.setY(i, h);
      c.copy(cA).lerp(cB, fbm(x * 0.06, z * 0.06));
      c.lerp(cH, smooth(0.5, 8, h) * 0.7);
      if (x < WORLD.GATE_X) {
        const amp = smooth(0, 25, WORLD.GATE_X - x) * 1.6;
        const rz = Math.sin(x * 0.07) * amp, w = 2.8 + vnoise(x * 0.15, 3) * 1.4;
        c.lerp(cR, smooth(w + 1.4, w, Math.abs(z - rz)) * 0.92);
      }
      if (x > 20 && x < 38 && Math.abs(z) < 15) c.lerp(cR, 0.6);
      const sh = 0.9 + hash(x * 3.1, z * 2.7) * 0.12; c.multiplyScalar(sh);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
    m.receiveShadow = true; this.group.add(m);
  }

  buildCastle(b) {
    const G = this.group, X = WORLD.GATE_X;
    const tex = (rx, ry) => { const t = Tex.brick().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
    const wallM = new THREE.MeshStandardMaterial({ color: b.stone, map: tex(5, 1.2), roughness: 0.95 });
    const sideM = new THREE.MeshStandardMaterial({ color: b.stone, map: tex(7, 1.2), roughness: 0.95 });
    const towM = new THREE.MeshStandardMaterial({ color: new THREE.Color(b.stone).multiplyScalar(0.9), map: tex(4, 2.5), roughness: 0.95 });
    const plain = new THREE.MeshStandardMaterial({ color: b.stone, roughness: 0.95 });
    const roofM = new THREE.MeshStandardMaterial({ color: b.roof, roughness: 0.7, flatShading: true });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.5, metalness: 0.7 });
    const add = (geo, mt, x, y, z) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; G.add(o); return o; };
    const H = WORLD.WALL_Y;
    [-1, 1].forEach(s => add(new THREE.BoxGeometry(1.8, H, 12.6), wallM, X, H / 2, s * 8.7));
    [-1, 1].forEach(s => add(new THREE.BoxGeometry(18, H, 1.8), sideM, X + 9, H / 2, s * 15));
    add(new THREE.BoxGeometry(1.8, H, 30), sideM, X + 18, H / 2, 0);
    add(new THREE.BoxGeometry(2.4, 1.9, 5.2), plain, X, 3.95, 0);
    add(new THREE.BoxGeometry(0.3, 3.0, 4.8), wood, X - 0.6, 1.5, 0);
    for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.12, 3.0, 0.12), iron, X - 0.8, 1.5, i * 0.9);
    for (let j = 0; j < 3; j++) add(new THREE.BoxGeometry(0.12, 0.12, 4.8), iron, X - 0.8, 0.6 + j * 1, 0);
    // بورجەکان
    const tower = (x, z, r, h) => {
      add(new THREE.CylinderGeometry(r, r * 1.1, h, 12), towM, x, h / 2, z);
      add(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.5, 12), plain, x, h, z);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.BoxGeometry(0.5, 0.6, 0.5), plain, x + Math.cos(a) * r, h + 0.5, z + Math.sin(a) * r); }
      const roof = add(new THREE.ConeGeometry(r * 1.25, r * 1.6, 12), roofM, x, h + 0.25 + r * 0.8, z);
      this.addFlag(x, h + 0.25 + r * 1.6, z);
      return roof;
    };
    [-1, 1].forEach(s => tower(X, s * 3.6, 1.6, 6.2));
    [[X, -15], [X, 15], [X + 18, -15], [X + 18, 15]].forEach(([x, z]) => tower(x, z, 2.0, 7.2));
    // کۆشکی ناوەڕاست
    add(new THREE.BoxGeometry(8, 9, 8), towM, X + 10, 4.5, 0);
    for (let i = 0; i < 6; i++) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, c]) => add(new THREE.BoxGeometry(0.6, 0.7, 0.6), plain, X + 10 + (a ? a * 3.8 : -3 + i * 1.2), 9.3, c ? c * 3.8 : -3 + i * 1.2));
    tower(X + 12, 2.5, 1.7, 14);
    // کەنگرەکانی سەر دیوار (instanced)
    const pts = [];
    for (let z = 2.9; z <= 14; z += 0.95) [-1, 1].forEach(s => pts.push([X - 0.65, s * z]));
    for (let x = X + 1.5; x < X + 17; x += 0.95) [-1, 1].forEach(s => pts.push([x, s * 15.65]));
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.6, 0.55), plain, pts.length);
    const mm = new THREE.Matrix4();
    pts.forEach(([x, z], i) => { mm.makeTranslation(x, H + 0.3, z); im.setMatrixAt(i, mm); });
    im.castShadow = true; G.add(im);
    // مەشخەڵ لای دەروازە
    [-1, 1].forEach(s => this.addFlame(X - 1.05, 3.1, s * 2.85, 0xffa040, true));
  }

  addFlag(x, y, z) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2), new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
    pole.position.set(x, y + 0.9, z); this.group.add(pole);
    const g = new THREE.PlaneGeometry(1.5, 0.9, 10, 3);
    const f = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: Tex.flag(), side: THREE.DoubleSide }));
    const holder = new THREE.Group(); holder.position.set(x, y + 1.45, z); holder.rotation.y = 0.25;
    f.position.x = 0.77; f.castShadow = true; holder.add(f); this.group.add(holder);
    this.flags.push({ g, base: g.attributes.position.array.slice(), ph: Math.random() * 6 });
  }

  addFlame(x, y, z, color, light) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.dot(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.set(x, y, z); s.scale.set(0.9, 1.2, 1); this.group.add(s);
    let l = null;
    if (light && this.b.night) { l = new THREE.PointLight(color, 30, 22, 1.6); l.position.set(x - 0.6, y + 0.3, z); this.group.add(l); }
    this.flames.push({ s, l, ph: Math.random() * 10 });
  }

  buildNature(b) {
    const hi = this.quality === 'high';
    const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
    const lam = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    let parts;
    if (b.tree === 'oak') parts = [
      [new THREE.CylinderGeometry(0.2, 0.3, 1.8, 6), 0x6b4a2b, M4(0, 0.9, 0)],
      [new THREE.IcosahedronGeometry(1.4, 0), 0x3f7f2f, M4(0, 2.6, 0)],
      [new THREE.IcosahedronGeometry(1.0, 0), 0x5c9a3a, M4(0.55, 3.2, 0.3)]];
    else if (b.tree === 'pine') parts = [
      [new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6), 0x5a3f2a, M4(0, 0.6, 0)],
      [new THREE.ConeGeometry(1.4, 2.0, 7), 0x3d6650, M4(0, 1.9, 0)],
      [new THREE.ConeGeometry(1.05, 1.7, 7), 0x4a7660, M4(0, 2.9, 0)],
      [new THREE.ConeGeometry(0.6, 1.0, 7), 0xf2f6fa, M4(0, 3.8, 0)]];
    else if (b.tree === 'palm') parts = [
      [new THREE.CylinderGeometry(0.13, 0.22, 3.6, 6), 0x8a6a42, M4(0, 1.8, 0, 0, 0, 0.08)],
      ...[0, 1, 2, 3, 4, 5].map(i => [new THREE.BoxGeometry(0.4, 0.05, 2.2), 0x4f8a3a, M4(Math.sin(i * 1.05) * 0.9, 3.5, Math.cos(i * 1.05) * 0.9, 0.35, i * 1.05, 0)])];
    else parts = [
      [new THREE.CylinderGeometry(0.1, 0.24, 2.8, 5), 0x2d2622, M4(0, 1.4, 0)],
      [new THREE.CylinderGeometry(0.04, 0.08, 1.4, 4), 0x2d2622, M4(0.45, 2.2, 0, 0, 0, -0.9)],
      [new THREE.CylinderGeometry(0.04, 0.07, 1.2, 4), 0x2d2622, M4(-0.4, 2.6, 0.1, 0.2, 0, 0.8)]];
    const count = hi ? 280 : 130, trees = [];
    for (let i = 0; i < count * 3 && trees.length < count; i++) {
      const near = i % 2 === 0;
      const x = near ? -80 + Math.random() * 140 : -150 + Math.random() * 280;
      const z = near ? (Math.random() < 0.5 ? -1 : 1) * (21 + Math.random() * 30) : -140 + Math.random() * 280;
      if (x > -74 && x < 48 && Math.abs(z) < 21) continue;
      if (x > 14 && x < 46 && Math.abs(z) < 22) continue;
      trees.push(M4(x, this.height(x, z) - 0.1, z, 0, Math.random() * 6.28, 0, 0.7 + Math.random() * 0.9));
    }
    if (b.tree === 'palm') { // کاکتوس بۆ بیابان
      const cact = [[new THREE.CylinderGeometry(0.25, 0.28, 2.2, 7), 0x4a7f3f, M4(0, 1.1, 0)], [new THREE.CylinderGeometry(0.15, 0.15, 0.9, 6), 0x4a7f3f, M4(0.45, 1.3, 0, 0, 0, -0.2)]];
      this.instParts(cact, trees.filter((_, i) => i % 3 === 0), lam, true);
      this.instParts(parts, trees.filter((_, i) => i % 3 !== 0), lam, true);
    } else this.instParts(parts, trees, lam, true);
    // بەرد
    const rocks = [];
    for (let i = 0; i < (hi ? 110 : 60); i++) {
      const edge = i % 3 === 0;
      const x = edge ? -60 + Math.random() * 75 : -120 + Math.random() * 230;
      const z = edge ? (Math.random() < 0.5 ? -1 : 1) * (15.5 + Math.random() * 6) : (Math.random() < 0.5 ? -1 : 1) * (22 + Math.random() * 90);
      if (x > 14 && x < 46 && Math.abs(z) < 22) continue;
      rocks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, this.height(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, 0)), new THREE.Vector3(1, 0.6 + Math.random() * 0.4, 1).multiplyScalar(edge ? 0.3 + Math.random() * 0.5 : 0.6 + Math.random() * 1.6)));
    }
    this.instParts([[new THREE.DodecahedronGeometry(1, 0), this.key === 'snow' ? 0xc5ced8 : new THREE.Color(b.stone).multiplyScalar(0.75).getHex(), new THREE.Matrix4()]], rocks, lam, true);
    // گیا و گوڵ
    if (b.tree !== 'pine') {
      const tufts = [], n = hi ? 2600 : 900;
      for (let i = 0; i < n; i++) {
        const x = -75 + Math.random() * 125, z = (Math.random() - 0.5) * 80;
        if (x > 18 && x < 40 && Math.abs(z) < 16) continue;
        if (x < 19 && Math.abs(z - Math.sin(x * 0.07) * 1.6) < 3.8) continue;
        tufts.push(new THREE.Matrix4().compose(new THREE.Vector3(x, this.height(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4)), new THREE.Vector3(1, 0.6 + Math.random() * 0.9, 1)));
      }
      const im = this.instParts([[new THREE.ConeGeometry(0.08, 0.55, 3), 0xffffff, M4(0, 0.27, 0)]], tufts, c => new THREE.MeshLambertMaterial({ color: c }), false)[0];
      const c = new THREE.Color();
      for (let i = 0; i < tufts.length; i++) { c.setHex(b.grass).multiplyScalar(0.75 + Math.random() * 0.5); im.setColorAt(i, c); }
      if (this.key === 'grass') {
        const fl = tufts.filter((_, i) => i % 9 === 0);
        const fm = this.instParts([[new THREE.IcosahedronGeometry(0.09, 0), 0xffffff, M4(0, 0.55, 0)]], fl, c2 => new THREE.MeshBasicMaterial({ color: c2 }), false)[0];
        const cols = [0xff5a6e, 0xffd84a, 0xffffff, 0xb08cff];
        fl.forEach((_, i) => fm.setColorAt(i, c.setHex(cols[i % 4])));
      }
    }
  }

  instParts(parts, mats, matFn, shadow) {
    const out = [], tmp = new THREE.Matrix4();
    if (!mats.length) return out;
    parts.forEach(([g, color, local]) => {
      const im = new THREE.InstancedMesh(g, matFn(color), mats.length);
      mats.forEach((m, i) => { tmp.multiplyMatrices(m, local); im.setMatrixAt(i, tmp); });
      im.castShadow = shadow && this.quality === 'high'; im.receiveShadow = false;
      this.group.add(im); out.push(im);
    });
    return out;
  }

  buildCamp(b) {
    const red = new THREE.MeshLambertMaterial({ color: 0x8a1f1a, flatShading: true }), dk = new THREE.MeshLambertMaterial({ color: 0x2a1a14, flatShading: true });
    [[-52, 8], [-56, -1], [-51, -9]].forEach(([x, z], i) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.8, 6), i % 2 ? dk : red); t.position.set(x, this.height(x, z) + 1.4, z); t.castShadow = true; this.group.add(t);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.5), dk); p.position.set(x, this.height(x, z) + 2.2, z); this.group.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), new THREE.MeshLambertMaterial({ color: 0xb3261e, side: THREE.DoubleSide })); f.position.set(x + 0.5, this.height(x, z) + 4.1, z); this.group.add(f);
    });
    const fx = -49, fz = 4;
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2, 5), dk); l.position.set(fx, this.height(fx, fz) + 0.15, fz); l.rotation.set(Math.PI / 2, i * 1.2, 0); this.group.add(l); }
    this.addFlame(fx, this.height(fx, fz) + 0.6, fz, 0xff7a2a, true);
  }

  buildClouds(b) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, flatShading: true });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + Math.random() * 3, 0), m); s.position.set(j * 3.5 - 7, Math.random() * 2, Math.random() * 4 - 2); s.scale.y = 0.6; c.add(s); }
      c.position.set(-200 + Math.random() * 400, 55 + Math.random() * 25, -160 + Math.random() * 180);
      this.group.add(c); this.clouds.push(c);
    }
  }

  buildWeather(b) {
    const hi = this.quality === 'high';
    const type = b.weather, n = type === 'snow' ? (hi ? 2200 : 900) : (hi ? 900 : 400);
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = -75 + Math.random() * 130; pos[i * 3 + 1] = type === 'fireflies' ? 0.3 + Math.random() * 4 : Math.random() * 35; pos[i * 3 + 2] = -45 + Math.random() * 90;
      vel[i * 3] = type === 'dust' ? 3 + Math.random() * 3 : (Math.random() - 0.5) * 0.6;
      vel[i * 3 + 1] = type === 'snow' ? -(1.5 + Math.random() * 1.5) : (Math.random() - 0.5) * 0.4;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cfg = { snow: [0xffffff, 0.35, 0.95], dust: [0xf0d9a6, 0.6, 0.35], pollen: [0xfff6c4, 0.22, 0.8], fireflies: [0xd4ff6a, 0.5, 1] }[type];
    const m = new THREE.PointsMaterial({ color: cfg[0], size: cfg[1], opacity: cfg[2], map: Tex.dot(), transparent: true, depthWrite: false, blending: type === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending });
    const p = new THREE.Points(g, m); p.frustumCulled = false; this.group.add(p);
    this.weather = { p, pos, vel, type, n };
  }

  buildZones() {
    const w = WORLD.DEPLOY_MAX_X - WORLD.DEPLOY_MIN_X, d = WORLD.HALF_Z * 2;
    const t = Tex.zone().clone(); t.repeat.set(w / 2, d / 2); t.needsUpdate = true;
    this.zone = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    this.zone.rotation.x = -Math.PI / 2; this.zone.position.set(WORLD.DEPLOY_MIN_X + w / 2, 0.06, 0); this.zone.visible = false;
    this.group.add(this.zone);
    const wm = new THREE.MeshBasicMaterial({ color: 0x7ec8ff, transparent: true, opacity: 0.35, depthWrite: false });
    const len = WORLD.WALL_MAX_Z - WORLD.WALL_MIN_Z;
    this.wallZone = new THREE.Group();
    [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, len), wm); m.position.set(WORLD.GATE_X, WORLD.WALL_Y + 0.06, s * (WORLD.WALL_MIN_Z + len / 2)); this.wallZone.add(m); });
    this.wallZone.visible = false; this.group.add(this.wallZone);
  }

  showZones(ground, wall) { if (this.zone) { this.zone.visible = ground; this.wallZone.visible = wall; } }

  update(dt) {
    this.t += dt; const t = this.t;
    for (const f of this.flags) {
      const a = f.g.attributes.position.array, base = f.base;
      for (let i = 0; i < a.length; i += 3) { const u = (base[i] + 0.75) / 1.5; a[i + 2] = Math.sin(base[i] * 4 - t * 6 + f.ph) * 0.14 * u; }
      f.g.attributes.position.needsUpdate = true;
    }
    for (const f of this.flames) {
      const k = 0.85 + Math.sin(t * 13 + f.ph) * 0.08 + Math.sin(t * 7.3 + f.ph * 2) * 0.07;
      f.s.scale.set(0.9 * k, 1.25 * k, 1); if (f.l) f.l.intensity = 30 * k;
    }
    for (const c of this.clouds) { c.position.x += dt * 1.5; if (c.position.x > 220) c.position.x = -220; }
    const w = this.weather;
    if (w) {
      const { pos, vel, n, type } = w;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        pos[k] += (vel[k] + (type === 'snow' ? Math.sin(t + i) * 0.5 : 0)) * dt;
        pos[k + 1] += vel[k + 1] * dt + (type === 'fireflies' ? Math.sin(t * 1.3 + i) * 0.006 : 0);
        pos[k + 2] += vel[k + 2] * dt;
        if (type === 'fireflies' && (pos[k + 1] < 0.2 || pos[k + 1] > 5)) vel[k + 1] *= -1;
        if (pos[k + 1] < 0) pos[k + 1] = 35;
        if (pos[k + 1] > 36) pos[k + 1] = 0;
        if (pos[k] > 55) pos[k] = -75;
        if (pos[k] < -75) pos[k] = 55;
      }
      w.p.geometry.attributes.position.needsUpdate = true;
      if (type === 'fireflies') w.p.material.opacity = 0.75 + Math.sin(t * 2) * 0.25;
    }
  }

  dispose() {
    if (!this.group) return;
    this.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (m.map && m.map !== Tex.flag() && m.map !== Tex.dot()) m.map.dispose(); m.dispose(); }); }
      if (o.isInstancedMesh) o.dispose();
    });
    this.scene.remove(this.group); this.group = null; this.weather = null;
  }
}
