// ============================================================
// FX — پارتیکڵ، ژمارەی زیان، بازنەی تەقینەوە، لەرینەوەی کامێرا
// ============================================================
import * as THREE from 'three';

const MAX = 900;

class Pool {
  constructor(scene, material) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material, MAX);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
    this.p = [];
  }
}

export class FX {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.solid = new Pool(scene, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
    this.glow = new Pool(scene, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.rings = []; this.texts = []; this.shakeAmt = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    this.ringGeo = new THREE.RingGeometry(0.85, 1, 40);
  }

  emit(kind, pos, n, o = {}) {
    const pool = kind === 'glow' ? this.glow : this.solid;
    for (let i = 0; i < n && pool.p.length < MAX; i++) {
      const sp = o.speed ?? 3, up = o.up ?? 2;
      const a = Math.random() * Math.PI * 2, r = Math.random();
      pool.p.push({
        x: pos.x + (Math.random() - 0.5) * (o.spread ?? 0.3), y: pos.y + (Math.random() - 0.5) * (o.spread ?? 0.3), z: pos.z + (Math.random() - 0.5) * (o.spread ?? 0.3),
        vx: Math.cos(a) * sp * r, vy: up * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * sp * r,
        life: (o.life ?? 0.6) * (0.6 + Math.random() * 0.6), max: 0, size: (o.size ?? 0.1) * (0.6 + Math.random() * 0.8),
        g: o.gravity ?? 9, color: Array.isArray(o.color) ? o.color[i % o.color.length] : (o.color ?? 0xffffff), drag: o.drag ?? 0
      });
      pool.p[pool.p.length - 1].max = pool.p[pool.p.length - 1].life;
    }
  }

  // دەستەی ئامادەکراو
  burst(type, pos) {
    const p = pos.clone ? pos : new THREE.Vector3(pos.x, pos.y, pos.z);
    switch (type) {
      case 'hit': this.emit('glow', p, 6, { color: [0xffffff, 0xffe28a], speed: 4, up: 2, size: 0.07, life: 0.25, gravity: 6 }); break;
      case 'blood': this.emit('solid', p, 5, { color: [0x7a1010, 0x5a0a0a], speed: 2.5, up: 2.5, size: 0.06, life: 0.45 }); break;
      case 'dust': this.emit('solid', p, 10, { color: [0x9b8a6e, 0x7a6a52, 0xb8a888], speed: 2.5, up: 1.6, size: 0.18, life: 0.7, gravity: 1, drag: 2 }); break;
      case 'boom':
        this.emit('glow', p, 26, { color: [0xffd27a, 0xff8a2a, 0xff5a1a], speed: 7, up: 5, size: 0.2, life: 0.5, gravity: 4 });
        this.emit('solid', p, 22, { color: [0x5a5048, 0x3a3430, 0x7a6a5a], speed: 4, up: 4, size: 0.3, life: 1.1, gravity: 1.5, drag: 1.5 });
        this.ring(p, 3.5, 0xffb060); this.shake(0.35); break;
      case 'magic': this.emit('glow', p, 18, { color: [0xd6b4ff, 0x9b6bff, 0xffffff], speed: 5, up: 3, size: 0.13, life: 0.5, gravity: 2 }); this.ring(p, 2.4, 0xb784ff); break;
      case 'magicE': this.emit('glow', p, 18, { color: [0xc8ff9a, 0x6aff4a, 0xffffff], speed: 5, up: 3, size: 0.13, life: 0.5, gravity: 2 }); this.ring(p, 2.2, 0x7dff6a); break;
      case 'heal': this.emit('glow', p, 8, { color: [0x8aff9a, 0xd8ffd8], speed: 0.8, up: 2.5, size: 0.09, life: 0.9, gravity: -1, spread: 0.8 }); break;
      case 'ice': this.emit('glow', p, 12, { color: [0xbfefff, 0x7fd4ff, 0xffffff], speed: 2, up: 2, size: 0.1, life: 0.8, gravity: 1, spread: 0.8 }); break;
      case 'gold': this.emit('glow', p, 6, { color: [0xffe27a, 0xffc83a], speed: 1.5, up: 3.5, size: 0.08, life: 0.6, gravity: 6 }); break;
      case 'spawn': this.emit('glow', p, 20, { color: [0x9fd0ff, 0xffffff], speed: 3, up: 3, size: 0.09, life: 0.6, gravity: 2, spread: 0.6 }); this.ring(p, 2, 0x7ec8ff); break;
      case 'death': this.emit('solid', p, 8, { color: [0x8a8070, 0x6a6458], speed: 2, up: 1, size: 0.2, life: 0.8, gravity: 0.5, drag: 2 }); break;
    }
  }

  ring(pos, radius, color, life = 0.5) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.12, pos.z); m.scale.setScalar(0.2);
    this.scene.add(m); this.rings.push({ m, life, max: life, r: radius });
  }

  text(pos, str, cls = '') {
    if (this.texts.length > 45) { const old = this.texts.shift(); old.el.remove(); }
    const el = document.createElement('div'); el.className = 'ftext ' + cls; el.textContent = str;
    this.layer.appendChild(el);
    this.texts.push({ el, x: pos.x + (Math.random() - 0.5) * 0.4, y: pos.y, z: pos.z, life: 0.9, max: 0.9 });
  }

  shake(a) { this.shakeAmt = Math.min(1, this.shakeAmt + a); }

  update(dt) {
    for (const pool of [this.solid, this.glow]) {
      const arr = pool.p; let n = 0;
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        p.life -= dt; if (p.life <= 0) continue;
        p.vy -= p.g * dt;
        if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vz *= k; if (p.g < 3) p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
        arr[n] = p;
        const k = p.life / p.max, s = p.size * (pool === this.glow ? k : Math.min(1, k * 2.5));
        this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(s, s, s));
        pool.mesh.setMatrixAt(n, this.m);
        pool.mesh.setColorAt(n, this.c.setHex(p.color));
        n++;
      }
      arr.length = n; pool.mesh.count = n;
      pool.mesh.instanceMatrix.needsUpdate = true;
      if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.life -= dt;
      const k = 1 - r.life / r.max;
      r.m.scale.setScalar(0.2 + k * r.r); r.m.material.opacity = 0.9 * (1 - k);
      if (r.life <= 0) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); }
    }
    const w = innerWidth, h = innerHeight;
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; t.life -= dt; t.y += dt * 1.6;
      if (t.life <= 0) { t.el.remove(); this.texts.splice(i, 1); continue; }
      this.v.set(t.x, t.y, t.z).project(this.camera);
      if (this.v.z > 1) { t.el.style.opacity = 0; continue; }
      const x = (this.v.x * 0.5 + 0.5) * w, y = (-this.v.y * 0.5 + 0.5) * h;
      t.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${0.8 + (1 - t.life / t.max) * 0.3})`;
      t.el.style.opacity = Math.min(1, t.life / t.max * 2.5);
    }
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.8);
  }

  clear() {
    this.solid.p.length = 0; this.glow.p.length = 0; this.solid.mesh.count = 0; this.glow.mesh.count = 0;
    this.rings.forEach(r => { this.scene.remove(r.m); r.m.material.dispose(); }); this.rings = [];
    this.texts.forEach(t => t.el.remove()); this.texts = [];
  }
}
