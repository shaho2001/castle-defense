// ============================================================
// ASSETS — مۆدێلە سێڕەهەندییەکان (بە جوڵەی دەست و قاچ) و تێکستچەرەکان
// هەموو geometry و material یەکجار دروست دەکرێن و هاوبەش بەکاردێن
// ============================================================
import * as THREE from 'three';

const G = new Map(), M = new Map();
const geo = (k, make) => { let g = G.get(k); if (!g) { g = make(); G.set(k, g); } return g; };
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (a, b, h, s = 8) => geo(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
const cone = (r, h, s = 8) => geo(`k${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s));
const sph = (r, d = 1) => geo(`s${r},${d}`, () => new THREE.IcosahedronGeometry(r, d));
const dod = r => geo(`d${r}`, () => new THREE.DodecahedronGeometry(r, 0));
const half = r => geo(`h${r}`, () => new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
const plane = (w, h) => geo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h));

export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  let m = M.get(k);
  if (!m) {
    const { basic, ...rest } = o;
    m = basic ? new THREE.MeshBasicMaterial({ color, ...rest })
              : new THREE.MeshLambertMaterial({ color, flatShading: true, ...rest });
    M.set(k, m);
  }
  return m;
}
function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }
const glow = c => mat(c, { basic: true });

export const TEAM = {
  p: { cape: 0x2a5bd7, trim: 0xe8c547, skin: 0xf1c27d, dark: 0x2b2f3a, metal: 0xc8ccd4, leather: 0x6b4423, stone: 0x8d929c },
  e: { cape: 0xb3261e, trim: 0x2a2020, skin: 0xb48468, dark: 0x1f1a1a, metal: 0x77716e, leather: 0x3d2817, stone: 0x4a4048 }
};

// ---------------- چەک ----------------
function addWeapon(kind, hand, offHand, T, look) {
  const wood = mat(0x7a5230), metal = mat(T.metal), trim = mat(T.trim);
  const along = (m, len, z) => { m.rotation.x = Math.PI / 2; m.position.z = z; return m; };
  if (kind === 'sword') {
    hand.add(mesh(box(0.07, 0.07, 0.2), mat(T.leather), 0, 0, 0.02));
    hand.add(mesh(box(0.32, 0.05, 0.06), trim, 0, 0, 0.13));
    hand.add(mesh(box(0.08, 0.03, 0.85), metal, 0, 0, 0.58));
  } else if (kind === 'club') {
    hand.add(along(mesh(cyl(0.05, 0.08, 0.8, 6), wood), 0.8, 0.32));
    hand.add(mesh(dod(0.13), wood, 0, 0, 0.72));
  } else if (kind === 'mace') {
    hand.add(along(mesh(cyl(0.04, 0.04, 0.75, 6), mat(T.leather)), 0.75, 0.3));
    hand.add(mesh(dod(0.15), metal, 0, 0, 0.7));
  } else if (kind === 'greataxe') {
    hand.add(along(mesh(cyl(0.04, 0.04, 1.5, 6), wood), 1.5, 0.45));
    const head = mesh(box(0.05, 0.5, 0.36), metal, 0, 0.12, 1.05); hand.add(head);
  } else if (kind === 'dagger') {
    hand.add(mesh(box(0.06, 0.03, 0.45), metal, 0, 0, 0.25));
    offHand.add(mesh(box(0.06, 0.03, 0.4), metal, 0, 0, 0.22));
  } else if (kind === 'spear' || kind === 'lance') {
    const l = kind === 'lance';
    hand.add(along(mesh(cyl(l ? 0.05 : 0.035, l ? 0.05 : 0.035, 2.6, 6), wood), 2.6, 0.7));
    const tip = mesh(cone(l ? 0.09 : 0.07, l ? 0.5 : 0.3, 6), metal, 0, 0, 2.15); tip.rotation.x = Math.PI / 2; hand.add(tip);
    if (l) { const v = mesh(cone(0.14, 0.3, 8), trim, 0, 0, 0.35); v.rotation.x = -Math.PI / 2; hand.add(v); }
  } else if (kind === 'staff') {
    hand.add(mesh(cyl(0.035, 0.045, 1.8, 6), wood, 0, 0.35, 0.02));
    hand.add(mesh(sph(0.13, 1), glow(look.orb || 0xffffff), 0, 1.3, 0.02));
    hand.add(mesh(box(0.3, 0.04, 0.04), trim, 0, 1.15, 0.02));
  } else if (kind === 'bow') {
    // کەوان لە دەستی چەپ؛ کاتی نیشانەگرتن: z بەرەو سەرە، -y بەرەو پێشەوە
    const pts = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI; pts.push(new THREE.Vector3(0, 0.2 - 0.2 * Math.sin(t), 0.55 * Math.cos(t))); }
    const bg = geo('bow', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.03, 4));
    offHand.add(mesh(bg, wood));
    offHand.add(mesh(box(0.012, 0.012, 1.1), mat(0xeeeeee), 0, 0.2, 0));
    hand.add(mesh(box(0.025, 0.6, 0.025), wood, 0, -0.2, 0)); // تیر لە دەست
  } else if (kind === 'crossbow') {
    hand.add(mesh(box(0.1, 0.75, 0.1), wood, 0, -0.25, 0));
    hand.add(mesh(box(0.75, 0.05, 0.06), metal, 0, -0.55, 0));
  }
  if (look.shield) {
    const cape = mat(T.cape);
    if (look.shield === 'round') {
      const s = mesh(cyl(0.34, 0.34, 0.06, 12), cape, 0, 0.05, 0.14); s.rotation.x = Math.PI / 2; offHand.add(s);
      offHand.add(mesh(sph(0.08, 0), trim, 0, 0.05, 0.2));
    } else if (look.shield === 'kite' || look.shield === 'tall') {
      offHand.add(mesh(box(0.46, 0.72, 0.06), cape, 0, 0.05, 0.14));
      offHand.add(mesh(box(0.5, 0.08, 0.07), trim, 0, 0.3, 0.15));
    } else if (look.shield === 'tower') {
      offHand.add(mesh(box(0.62, 1.0, 0.07), cape, 0, 0.12, 0.15));
      offHand.add(mesh(box(0.08, 1.0, 0.08), mat(T.metal), 0, 0.12, 0.17));
    }
  }
}

// ---------------- کڵاو ----------------
function addHelm(kind, head, T, look) {
  const metal = mat(T.metal), trim = mat(T.trim), cloth = mat(look.tunic);
  const eye = mat(0x111111);
  head.add(mesh(box(0.05, 0.05, 0.02), eye, -0.07, 0.03, 0.19), mesh(box(0.05, 0.05, 0.02), eye, 0.07, 0.03, 0.19));
  if (kind === 'none') head.add(mesh(box(0.42, 0.14, 0.42), mat(0x3b2716), 0, 0.14, -0.02));
  if (kind === 'cap' || kind === 'plume' || kind === 'horned') {
    head.add(mesh(half(0.235), metal, 0, 0.02, 0));
    head.add(mesh(box(0.04, 0.16, 0.04), metal, 0, 0, 0.22));
    if (kind === 'plume') { const p = mesh(cone(0.07, 0.4, 6), mat(T.cape), 0, 0.38, -0.04); p.rotation.x = -0.4; head.add(p); }
    if (kind === 'horned') [-1, 1].forEach(s => { const h = mesh(cone(0.06, 0.38, 6), mat(0xeee6cf), s * 0.25, 0.18, 0); h.rotation.z = -s * 1.0; head.add(h); });
  } else if (kind === 'hood') {
    head.add(mesh(cone(0.29, 0.55, 8), cloth, 0, 0.12, -0.03));
  } else if (kind === 'great') {
    head.add(mesh(cyl(0.245, 0.25, 0.46, 8), metal, 0, 0.04, 0));
    head.add(mesh(box(0.32, 0.035, 0.03), eye, 0, 0.05, 0.245));
    head.add(mesh(box(0.06, 0.12, 0.3), trim, 0, 0.3, 0));
  } else if (kind === 'wizard') {
    head.add(mesh(cyl(0.38, 0.38, 0.03, 10), cloth, 0, 0.14, 0));
    const c = mesh(cone(0.24, 0.65, 8), cloth, 0, 0.47, -0.03); c.rotation.x = -0.15; head.add(c);
  } else if (kind === 'mitre') {
    head.add(mesh(box(0.28, 0.42, 0.2), mat(0xf4efe2), 0, 0.3, 0));
    head.add(mesh(box(0.06, 0.42, 0.21), trim, 0, 0.3, 0));
  } else if (kind === 'mask') {
    head.add(mesh(sph(0.235, 1), cloth, 0, 0.02, -0.02));
    head.add(mesh(box(0.36, 0.06, 0.03), mat(0xe8e0d0), 0, 0.03, 0.215));
  } else if (kind === 'crown') {
    head.add(mesh(cyl(0.22, 0.2, 0.12, 8), mat(0xf2c230), 0, 0.2, 0));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; head.add(mesh(cone(0.045, 0.14, 4), mat(0xf2c230), Math.sin(a) * 0.2, 0.32, Math.cos(a) * 0.2)); }
    head.add(mesh(sph(0.04, 0), glow(0xff3355), 0, 0.22, 0.21));
  }
}

// ---------------- مرۆڤ ----------------
function human(look, T) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tunic = mat(look.tunic), skin = mat(T.skin), cape = mat(T.cape);
  const lower = look.metal ? mat(T.metal) : mat(T.dark);
  const legs = [-0.14, 0.14].map(x => {
    const p = new THREE.Group(); p.position.set(x, 0.86, 0);
    p.add(mesh(box(0.2, 0.62, 0.22), lower, 0, -0.3, 0), mesh(box(0.22, 0.24, 0.3), mat(T.leather), 0, -0.74, 0.03));
    body.add(p); return p;
  });
  body.add(mesh(box(0.6, 0.24, 0.38), tunic, 0, 0.8, 0));
  body.add(mesh(box(0.58, 0.68, 0.36), look.metal ? mat(T.metal) : tunic, 0, 1.2, 0));
  body.add(mesh(box(0.62, 0.09, 0.4), mat(T.leather), 0, 0.92, 0));
  body.add(mesh(box(0.34, 0.48, 0.03), cape, 0, 1.2, 0.19));
  body.add(mesh(box(0.08, 0.48, 0.035), mat(T.trim), 0, 1.2, 0.2));
  const back = mesh(plane(0.56, 1.0), mat(T.cape, { side: THREE.DoubleSide }), 0, 1.05, -0.21); back.rotation.x = 0.12; body.add(back);
  const head = new THREE.Group(); head.position.set(0, 1.76, 0); body.add(head);
  head.add(mesh(sph(0.21, 1), skin));
  addHelm(look.helm || 'none', head, T, look);
  const arms = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(0.39 * s, 1.47, 0);
    p.add(mesh(box(0.17, 0.6, 0.19), look.metal ? mat(T.metal) : tunic, 0, -0.27, 0), mesh(sph(0.09, 0), skin, 0, -0.6, 0));
    const hand = new THREE.Group(); hand.position.set(0, -0.6, 0.02); p.add(hand); p.userData.hand = hand;
    body.add(p); return p;
  });
  // دەستی ڕاست (x-) چەک، دەستی چەپ (x+) قەڵغان/کەوان
  const armR = arms[0], armL = arms[1];
  addWeapon(look.weapon, armR.userData.hand, armL.userData.hand, T, look);
  const s = look.scale || 1; root.scale.setScalar(s);
  return { root, body, parts: { armL, armR, legL: legs[0], legR: legs[1], head }, h: 2.25 * s, r: 0.45 * s };
}

// ---------------- ئەسپ و سوار ----------------
function horse(look, T) {
  const g = new THREE.Group(), c = mat(look.mount || 0x7a4a2a), dark = mat(0x2a1d14), cape = mat(T.cape);
  g.add(mesh(box(0.62, 0.62, 1.5), c, 0, 1.2, 0));
  const neck = mesh(box(0.32, 0.72, 0.38), c, 0, 1.68, 0.72); neck.rotation.x = 0.55; g.add(neck);
  g.add(mesh(box(0.3, 0.32, 0.62), c, 0, 2.0, 1.06));
  g.add(mesh(box(0.08, 0.5, 0.6), dark, 0, 1.85, 0.62));
  const tail = mesh(box(0.1, 0.7, 0.1), dark, 0, 1.05, -0.82); tail.rotation.x = 0.4; g.add(tail);
  g.add(mesh(box(0.68, 0.36, 0.76), cape, 0, 1.36, -0.02));
  g.add(mesh(box(0.7, 0.06, 0.78), mat(T.trim), 0, 1.2, -0.02));
  const legs = [[-0.2, 0.55], [0.2, 0.55], [-0.2, -0.55], [0.2, -0.55]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, 0.95, z);
    p.add(mesh(box(0.15, 0.82, 0.17), c, 0, -0.42, 0), mesh(box(0.17, 0.14, 0.2), dark, 0, -0.88, 0));
    g.add(p); return p;
  });
  let wings = null;
  if (look.wings) {
    wings = [-1, 1].map(s => {
      const p = new THREE.Group(); p.position.set(0.3 * s, 1.55, 0.1);
      const w = mesh(plane(1.6, 0.8), mat(0x2b1640, { side: THREE.DoubleSide }), 0.8 * s, 0.1, 0);
      w.rotation.x = -Math.PI / 2; p.add(w); g.add(p); return p;
    });
  }
  return { g, legs, wings };
}
function rider(look, T) {
  const h = horse(look, T), man = human({ ...look, scale: 1 }, T);
  man.root.position.y = 0.62; man.root.position.z = -0.08;
  man.parts.legL.rotation.set(-1.0, 0, -0.45); man.parts.legR.rotation.set(-1.0, 0, 0.45);
  const root = new THREE.Group(); root.add(h.g, man.root);
  return { root, body: man.body, parts: { ...man.parts, hlegs: h.legs, wings: h.wings }, h: 2.9, r: 0.8 };
}

// ---------------- فیل ----------------
function elephant(look, T, team) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = mat(0x7d7c84), dark = mat(0x5b5a62), ivory = mat(0xf3ecd8), cape = mat(T.cape), trim = mat(T.trim);
  const b = mesh(sph(1, 1), skin, 0, 2.0, 0); b.scale.set(1.05, 0.95, 1.45); body.add(b);
  body.add(mesh(sph(0.68, 1), skin, 0, 2.4, 1.5));
  [-1, 1].forEach(s => { const e = mesh(box(0.08, 0.95, 0.75), dark, 0.62 * s, 2.42, 1.3); e.rotation.y = 0.45 * s; body.add(e); });
  [[0, 2.05, 2.05, 0.2, 0.17, 0.7, 0.3], [0, 1.55, 2.25, 0.17, 0.13, 0.6, 0.1], [0, 1.15, 2.33, 0.13, 0.1, 0.45, -0.2]]
    .forEach(([x, y, z, a, bb, h, r]) => { const t = mesh(cyl(bb, a, h, 6), skin, x, y, z); t.rotation.x = r; body.add(t); });
  [-1, 1].forEach(s => { const t = mesh(cone(0.08, 0.85, 6), ivory, 0.32 * s, 1.85, 2.2); t.rotation.x = 1.25; body.add(t); });
  body.add(mesh(box(0.7, 0.1, 0.6), trim, 0, 2.95, 1.45));
  body.add(mesh(box(2.15, 0.9, 1.5), cape, 0, 2.35, -0.1));
  body.add(mesh(box(2.18, 0.1, 1.52), trim, 0, 1.92, -0.1));
  body.add(mesh(box(1.1, 0.55, 1.1), mat(0x7a5230), 0, 3.05, -0.2));
  body.add(mesh(box(1.16, 0.08, 1.16), trim, 0, 3.35, -0.2));
  const canopy = mesh(cone(0.85, 0.7, 4), cape, 0, 4.3, -0.2); canopy.rotation.y = Math.PI / 4; body.add(canopy);
  [[-0.45, -0.65], [0.45, -0.65], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z]) => body.add(mesh(box(0.06, 0.8, 0.06), mat(0x7a5230), x, 3.7, z)));
  const crew = human({ tunic: look.tunic, helm: 'cap', weapon: 'spear' }, T);
  crew.root.scale.setScalar(0.62); crew.root.position.set(0, 2.85, -0.2); body.add(crew.root);
  const legs = [[-0.6, 0.85], [0.6, 0.85], [-0.6, -0.85], [0.6, -0.85]].map(([x, z]) => {
    const p = new THREE.Group(); p.position.set(x, 1.35, z);
    p.add(mesh(cyl(0.3, 0.27, 1.35, 8), skin, 0, -0.67, 0)); body.add(p); return p;
  });
  return { root, body, parts: { hlegs: legs, armR: crew.parts.armR }, h: 4.6, r: 1.5 };
}

// ---------------- گۆلێم ----------------
function golem(look, T) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const st = mat(T.stone), dk = mat(new THREE.Color(T.stone).multiplyScalar(0.7).getHex()), g = glow(look.glow);
  const t = mesh(dod(0.8), st, 0, 2.05, 0); t.scale.set(1.05, 1.1, 0.8); body.add(t);
  body.add(mesh(dod(0.2), g, 0, 2.15, 0.6));
  body.add(mesh(box(1.3, 0.2, 0.95), mat(T.cape), 0, 1.55, 0));
  const head = new THREE.Group(); head.position.set(0, 3.0, 0.1); body.add(head);
  head.add(mesh(box(0.55, 0.48, 0.52), dk), mesh(box(0.1, 0.07, 0.03), g, -0.13, 0.04, 0.27), mesh(box(0.1, 0.07, 0.03), g, 0.13, 0.04, 0.27));
  const arms = [-1, 1].map(s => {
    body.add(mesh(dod(0.42), dk, 0.95 * s, 2.55, 0));
    const p = new THREE.Group(); p.position.set(1.05 * s, 2.5, 0);
    p.add(mesh(box(0.5, 1.15, 0.5), st, 0, -0.62, 0), mesh(dod(0.4), dk, 0, -1.3, 0.05)); body.add(p); return p;
  });
  const legs = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(0.42 * s, 1.25, 0);
    p.add(mesh(box(0.58, 1.2, 0.6), dk, 0, -0.62, 0)); body.add(p); return p;
  });
  const s = look.scale || 1; root.scale.setScalar(s);
  return { root, body, parts: { armR: arms[0], armL: arms[1], legL: legs[0], legR: legs[1], head }, h: 3.7 * s, r: 1.0 * s };
}

// ---------------- چەکی گەمارۆ ----------------
function siege(kind, T) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const wood = mat(0x8a5a32), dark = mat(0x4f3420), cape = mat(T.cape), metal = mat(T.metal);
  let arm = null, h = 2, r = 1.1;
  if (kind === 'ballista') {
    body.add(mesh(cyl(0.12, 0.3, 0.9, 6), dark, 0, 0.45, 0));
    body.add(mesh(box(0.28, 0.22, 1.5), wood, 0, 1.0, 0));
    [-1, 1].forEach(s => { const a = mesh(box(0.9, 0.08, 0.08), wood, 0.45 * s, 1.05, 0.55); a.rotation.y = 0.35 * s; body.add(a); });
    body.add(mesh(box(0.04, 0.04, 1.3), metal, 0, 1.16, 0.2));
    body.add(mesh(box(0.7, 0.45, 0.06), cape, 0, 0.65, 0.4));
    arm = body; h = 1.8; r = 0.8;
  } else {
    const big = kind === 'trebuchet';
    [-1, 1].forEach(s => body.add(mesh(box(0.16, 0.16, big ? 2.8 : 2.2), wood, (big ? 0.7 : 0.55) * s, 0.45, 0)));
    [-1, 1].forEach(s => body.add(mesh(box(big ? 1.55 : 1.25, 0.15, 0.15), wood, 0, 0.45, s * (big ? 1.2 : 0.9))));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const w = mesh(cyl(0.38, 0.38, 0.12, 10), dark, sx * (big ? 0.85 : 0.68), 0.38, sz * (big ? 1.0 : 0.75)); w.rotation.z = Math.PI / 2; body.add(w);
    });
    const ph = big ? 3.0 : 1.35;
    [-1, 1].forEach(s => { const u = mesh(box(0.14, ph, 0.14), wood, 0.45 * s, ph / 2 + 0.3, -0.1); body.add(u); });
    body.add(mesh(box(1.0, 0.1, 0.1), metal, 0, ph + 0.3, -0.1));
    arm = new THREE.Group(); arm.position.set(0, ph + 0.3, -0.1); body.add(arm);
    const len = big ? 4.2 : 1.9;
    arm.add(mesh(box(0.13, 0.13, len), wood, 0, 0, big ? -len / 2 + 1.1 : -len / 2 + 0.2));
    if (big) arm.add(mesh(box(0.75, 0.75, 0.75), cape, 0, -0.35, 1.1));
    arm.add(mesh(box(0.42, 0.16, 0.42), dark, 0, 0.08, big ? -len + 1.1 : -len + 0.2));
    arm.add(mesh(dod(big ? 0.3 : 0.18), mat(0x8a8a8a), 0, 0.25, big ? -len + 1.1 : -len + 0.2));
    arm.rotation.x = big ? -0.75 : -0.35; arm.userData.rest = arm.rotation.x;
    body.add(mesh(box(0.03, 1.1, 0.03), dark, 0.6, 1.0, 0.8));
    body.add(mesh(plane(0.5, 0.32), mat(T.cape, { side: THREE.DoubleSide }), 0.85, 1.38, 0.8));
    h = big ? 4.4 : 2.4; r = big ? 1.4 : 1.1;
  }
  return { root, body, parts: { siegeArm: arm }, h, r };
}

export const UNIT_SCALE = 1.3;
export function makeModel(def, team) {
  const T = TEAM[team], L = def.look;
  let m;
  if (L.kind === 'rider') m = rider(L, T);
  else if (L.kind === 'elephant') m = elephant(L, T, team);
  else if (L.kind === 'golem') m = golem(L, T);
  else if (L.kind === 'ballista' || L.kind === 'catapult' || L.kind === 'trebuchet') m = siege(L.kind, T);
  else m = human(L, T);
  m.kind = L.kind;
  m.root.scale.multiplyScalar(UNIT_SCALE); m.h *= UNIT_SCALE; m.r *= UNIT_SCALE;
  m.root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return m;
}

// ---------------- تێکستچەرەکان ----------------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
let _blob, _dot, _brick, _flag, _zone, _bag;
const _rank = {};
export const Tex = {
  rank(r) {
    return _rank[r] || (_rank[r] = canvasTex(128, 48, x => {
      x.font = 'bold 38px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const s = '★'.repeat(r); x.lineWidth = 7; x.strokeStyle = 'rgba(40,25,0,0.9)'; x.strokeText(s, 64, 26);
      x.fillStyle = '#ffd54a'; x.fillText(s, 64, 26);
    }));
  },
  bag() {
    return _bag || (_bag = canvasTex(64, 64, x => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(0.5, 'rgba(255,190,40,0.35)'); g.addColorStop(1, 'rgba(255,190,40,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    }));
  },
  blob() { return _blob || (_blob = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); })); },
  dot() { return _dot || (_dot = canvasTex(32, 32, x => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); })); },
  brick() {
    return _brick || (_brick = canvasTex(256, 256, (x) => {
      x.fillStyle = '#8f8f8f'; x.fillRect(0, 0, 256, 256);
      const rows = 8, bh = 256 / rows;
      for (let r = 0; r < rows; r++) {
        const bw = 64, off = (r % 2) * 32;
        for (let c = -1; c < 5; c++) {
          const v = 200 + Math.floor(Math.random() * 45);
          x.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
          x.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
          x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(c * bw + off + 2, r * bh + bh - 8, bw - 4, 6);
        }
      }
    }, true));
  },
  flag() {
    return _flag || (_flag = canvasTex(128, 80, (x) => {
      x.fillStyle = '#2a5bd7'; x.fillRect(0, 0, 128, 80);
      x.fillStyle = '#e8c547'; x.fillRect(0, 0, 128, 8); x.fillRect(0, 72, 128, 8);
      x.beginPath(); x.moveTo(44, 54); x.lineTo(44, 30); x.lineTo(54, 40); x.lineTo(64, 24); x.lineTo(74, 40); x.lineTo(84, 30); x.lineTo(84, 54); x.closePath(); x.fill();
    }));
  },
  zone() {
    return _zone || (_zone = canvasTex(64, 64, (x) => {
      x.fillStyle = 'rgba(120,190,255,0.18)'; x.fillRect(0, 0, 64, 64);
      x.strokeStyle = 'rgba(200,230,255,0.45)'; x.lineWidth = 2; x.strokeRect(0, 0, 64, 64);
    }, true));
  }
};

// ---------------- تیر و بەرد ----------------
export function makeProjectile(kind, team) {
  const g = new THREE.Group();
  if (kind === 'arrow' || kind === 'bolt') {
    const b = kind === 'bolt';
    const s = mesh(cyl(b ? 0.035 : 0.02, b ? 0.035 : 0.02, b ? 0.7 : 0.85, 4), mat(0x7a5230)); s.rotation.x = Math.PI / 2; g.add(s);
    const t = mesh(cone(b ? 0.07 : 0.045, 0.16, 4), mat(0xcccccc), 0, 0, b ? 0.42 : 0.48); t.rotation.x = Math.PI / 2; g.add(t);
    g.add(mesh(box(0.12, 0.01, 0.14), mat(team === 'p' ? 0xffffff : 0x222222), 0, 0, b ? -0.3 : -0.38));
  } else if (kind === 'stone') g.add(mesh(dod(0.26), mat(0x8a8580)));
  else if (kind === 'boulder') g.add(mesh(dod(0.46), mat(0x77726c)));
  else if (kind === 'magic') {
    const c = team === 'p' ? 0xb784ff : 0x7dff6a;
    g.add(mesh(sph(0.16, 1), glow(0xffffff)));
    g.add(mesh(sph(0.3, 1), mat(c, { basic: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  return g;
}

// ---------------- وێنەی بچووکی یەکەکان (بۆ کارتەکان) ----------------
export function makePortraits(defs, team) {
  const out = {};
  try {
    const size = 128;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size); r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 5, 6); sc.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    defs.forEach(def => {
      const m = makeModel(def, team);
      m.root.rotation.y = -0.6;
      sc.add(m.root);
      const bb = new THREE.Box3().setFromObject(m.root), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
      const dist = Math.max(s.y, s.x, s.z) * 1.55 + 0.8;
      cam.position.set(c.x, c.y + s.y * 0.12, c.z + dist); cam.lookAt(c.x, c.y, c.z);
      r.render(sc, cam);
      out[def.id] = r.domElement.toDataURL('image/png');
      sc.remove(m.root);
    });
    r.dispose(); r.forceContextLoss();
  } catch (e) { console.warn('portraits', e); }
  return out;
}
