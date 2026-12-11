// ============================================================
// UNIT — هەر سەرباز/دوژمنێک: هەڵبژاردنی ئامانج، جوڵە، هێرش، ئەنیمەیشن
// ============================================================
import * as THREE from 'three';
import { makeModel, Tex } from './assets.js';
import { WORLD } from './config.js';

const blobGeo = new THREE.PlaneGeometry(1, 1);
let blobMat = null;
const barGeo = new THREE.PlaneGeometry(1, 1);
const fillGeo = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
const barBg = new THREE.MeshBasicMaterial({ color: 0x0b0b12, transparent: true, opacity: 0.8, depthTest: false });
const fills = { p: new THREE.MeshBasicMaterial({ color: 0x4aa8ff, depthTest: false }), e: new THREE.MeshBasicMaterial({ color: 0xff4a3a, depthTest: false }), k: new THREE.MeshBasicMaterial({ color: 0xffd24a, depthTest: false }) };
const iceMat = new THREE.MeshLambertMaterial({ color: 0xa8e4ff, transparent: true, opacity: 0.55, emissive: 0x3a8ac0 });
const iceGeo = new THREE.IcosahedronGeometry(1, 0);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lerp = (a, b, t) => a + (b - a) * t;

export class Unit {
  constructor(def, team, x, z, mods = {}, o = {}) {
    this.def = def; this.team = team;
    this.model = makeModel(def, team);
    this.root = new THREE.Group(); this.root.add(this.model.root);
    this.baseScale = this.model.root.scale.x;
    this.wall = !!o.wall; this.king = !!o.king;
    this.root.position.set(x, this.wall ? WORLD.WALL_Y : 0, z);
    blobMat = blobMat || new THREE.MeshBasicMaterial({ map: Tex.blob(), transparent: true, depthWrite: false });
    const blob = new THREE.Mesh(blobGeo, blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.03; blob.scale.setScalar(this.model.r * 2.8); this.root.add(blob);
    const rk = 1 + 0.25 * ((o.rank || 1) - 1);
    this.rank = o.rank || 1;
    this.maxHp = this.hp = def.hp * (mods.hp || 1) * rk;
    this.dmg = def.dmg * (mods.dmg || 1) * rk;
    this.heal = (def.heal || 0) * (mods.dmg || 1) * rk;
    if (this.rank >= 2) {
      this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.rank(this.rank), depthWrite: false, transparent: true }));
      this.badge.scale.set(0.9, 0.36, 1); this.badge.position.y = this.model.h + 0.15; this.root.add(this.badge);
    }
    this.runDist = 0; this.kb = null; this.dustT = 0; this.B = null;
    this.range = def.range; this.speed = def.speed; this.rate = def.rate;
    this.armor = def.armor || 0; this.crit = mods.crit || 0; this.regen = mods.regen || 0;
    this.melee = !def.proj && !def.heal;
    this.home = { x, z };
    this.cool = Math.random() * 0.6; this.retarget = 0; this.target = null;
    this.alive = true; this.gone = false; this.deathT = 0; this.frozen = 0; this.hitT = 0;
    this.face = team === 'e' ? Math.PI / 2 : -Math.PI / 2; this.root.rotation.y = this.face;
    this.anim = { walk: Math.random() * 6, atk: 0, atkDur: 0.35, fire: 9, t: Math.random() * 10 };
    this.pending = null; this.moving = false;
    this.drop = o.drop ? 1 : 0;
    // شریتی خوێن
    this.bar = new THREE.Group();
    const w = this.king ? 1.8 : def.boss ? 2.6 : Math.max(0.8, this.model.r * 1.6);
    const bg = new THREE.Mesh(barGeo, barBg); bg.scale.set(w + 0.08, this.king || def.boss ? 0.2 : 0.14, 1);
    this.fill = new THREE.Mesh(fillGeo, this.king ? fills.k : fills[team]); this.fill.scale.set(w, this.king || def.boss ? 0.14 : 0.09, 1); this.fill.position.set(-w / 2, 0, 0.001);
    bg.renderOrder = 10; this.fill.renderOrder = 11;
    this.bar.add(bg, this.fill); this.barW = w;
  }

  get pos() { return this.root.position; }
  get h() { return this.model.h; }

  // ----------- هەڵبژاردنی ئامانج -----------
  pickTarget(B) {
    const foes = this.team === 'p' ? B.enemies : B.players;
    const p = this.pos, def = this.def;
    let best = null, bd = Infinity;
    for (const f of foes) {
      if (!f.alive || f.drop > 0) continue;
      if (this.melee && f.wall) continue;
      let d = d2(p, f.pos);
      if (def.minRange && d < def.minRange) continue;
      if (def.prefer === 'ranged' && f.def.proj) d *= 0.35;
      if (d < bd) { bd = d; best = f; }
    }
    if (this.team === 'e') {
      if (best && bd <= this.range + 6) return best;
      if (B.king && B.king.alive) return B.king;
      return best;
    }
    if (!best) return null;
    if (this.wall || this.speed === 0) return bd <= this.range ? best : null;
    const real = d2(p, best.pos);
    if (B.stance === 'charge') return best;
    if (B.stance === 'retreat') return real <= this.range + 1.5 ? best : null;
    if (!this.melee) {
      if (real <= this.range + 3) return best;
    } else if (d2(this.home, best.pos) <= this.range + 8) return best;
    // هەڕەشە لە پاشا: هەمووان یارمەتی دەدەن
    if (B.king && B.king.alive && this.melee) {
      let tk = null, td = WORLD.ALERT_R;
      for (const f of foes) { if (!f.alive) continue; const d = d2(f.pos, B.king.pos); if (d < td) { td = d; tk = f; } }
      if (tk) return tk;
    }
    return null;
  }

  update(dt, B) {
    const a = this.anim; a.t += dt; this.B = B;
    if (!this.alive) { this.dying(dt); return; }
    if (this.kb) {
      this.pos.x += this.kb.vx * dt; this.pos.z += this.kb.vz * dt; this.kb.t -= dt;
      if (this.kb.t <= 0) this.kb = null;
    }
    if (this.drop > 0) {
      this.drop = Math.max(0, this.drop - dt * 2.4);
      this.model.root.position.y = this.drop * this.drop * 9;
      if (this.drop === 0) { B.fx.burst('dust', this.pos); B.fx.burst('spawn', this.pos); B.snd.play('hit'); }
      return;
    }
    if (this.regen && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.regen * dt);
    if (this.hitT > 0) this.hitT -= dt;
    if (this.frozen > 0) {
      this.frozen -= dt;
      if (this.ice) this.ice.visible = this.frozen > 0;
      return;
    }
    this.cool -= dt; this.retarget -= dt;
    if (this.retarget <= 0 || !this.target || !this.target.alive) { this.retarget = 0.25 + Math.random() * 0.15; this.target = this.def.heal ? null : this.pickTarget(B); }
    this.moving = false;

    if (this.pending) {
      this.pending.t -= dt;
      if (this.pending.t <= 0) {
        const t = this.pending.target, charge = this.pending.charge; this.pending = null;
        if (t.alive && d2(t.pos, this.pos) <= this.range + t.model.r + this.model.r + 1) {
          const dmg = this.dmg * (charge ? 2 : 1);
          B.hit(this, t, dmg, false, false, charge);
          if (this.def.cleave) B.splash(this.team, t.pos, this.def.cleave, dmg * 0.6, this, t);
          if (charge) B.knock(this, t);
        }
      }
    }

    if (this.def.heal) this.healerAI(dt, B);
    else if (this.target) {
      const t = this.target, dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      const reach = this.range + (this.melee ? t.model.r * 0.7 + this.model.r * 0.5 : 0);
      if (d <= reach) {
        this.face = Math.atan2(dx, dz);
        if (this.cool <= 0 && Math.abs(this.angleDiff()) < 0.6) this.attack(t, B);
      } else if (this.speed > 0 && this.mayChase(t, B)) this.moveTo(t.pos.x, t.pos.z, dt);
      else this.goHome(dt);
    } else if (this.team === 'e') {
      if (this.speed > 0) this.moveTo(WORLD.KING_X, this.pos.z * 0.98, dt);
    } else this.goHome(dt);

    // تۆزی پاش سوارە خێراکان
    if (this.moving && this.speed >= 5) {
      this.dustT -= dt;
      if (this.dustT <= 0) { this.dustT = 0.08; B.fx.emit('solid', this.pos, 1, { color: [0xa89878, 0x8a7a60], speed: 0.6, up: 0.9, size: 0.28, life: 0.7, gravity: 0.4, drag: 2 }); }
    }
    if (!this.moving) this.runDist = Math.max(0, this.runDist - dt * 10);
    this.animate(dt);
  }

  mayChase(t, B) {
    if (this.team === 'e') return true;
    if (B.stance === 'charge') return true;
    if (B.stance === 'retreat') return false;
    if (B.king && d2(t.pos, B.king.pos) < WORLD.ALERT_R) return true;
    return d2(this.home, t.pos) <= (this.melee ? this.range + 9 : this.range + 4);
  }

  healerAI(dt, B) {
    let best = null, worst = 0.98;
    for (const u of B.players) {
      if (!u.alive || u === this || u.drop > 0) continue;
      const r = u.hp / u.maxHp, d = d2(u.pos, this.pos);
      if (r < worst && d < this.range + 7) { worst = r; best = u; }
    }
    if (!best) { this.goHome(dt); return; }
    const dx = best.pos.x - this.pos.x, dz = best.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d <= this.range) {
      this.face = Math.atan2(dx, dz);
      if (this.cool <= 0) {
        this.cool = this.rate; this.anim.atk = this.anim.atkDur = 0.5;
        for (const u of B.players) if (u.alive && d2(u.pos, best.pos) < 3.5 && u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + this.heal); B.fx.burst('heal', { x: u.pos.x, y: u.pos.y + 1, z: u.pos.z }); }
        B.snd.play('magic');
      }
    } else if (d2(this.home, best.pos) < 14) this.moveTo(best.pos.x, best.pos.z, this.speed > 0 ? dt : 0);
  }

  attack(t, B) {
    this.cool = this.rate * (0.9 + Math.random() * 0.2);
    this.anim.atkDur = Math.min(0.5, this.rate * 0.55); this.anim.atk = this.anim.atkDur;
    if (this.def.proj) { this.anim.fire = 0; B.shoot(this, t); }
    else this.pending = { target: t, t: this.anim.atkDur * 0.5, charge: !!this.def.charge && this.runDist >= 4 };
    this.runDist = 0;
  }

  moveTo(x, z, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const s = Math.min(d, this.speed * dt);
    this.pos.x += dx / d * s; this.pos.z += dz / d * s;
    this.face = Math.atan2(dx, dz); this.moving = true; this.runDist += s;
  }

  goHome(dt) {
    if (this.speed === 0 || this.team === 'e') return;
    const h = this.B && this.B.stance === 'retreat' && this.retreatHome ? this.retreatHome : this.home;
    const d = d2(h, this.pos);
    if (d > 0.3) this.moveTo(h.x, h.z, dt);
    else this.face = -Math.PI / 2;
  }

  // دەستبەرزکردنەوە و بازدان کاتی سەرکەوتن
  cheer(dt) {
    const a = this.anim; a.t += dt;
    if (!this.alive) { this.dying(dt); return; }
    if (this.model.parts.siegeArm || this.frozen > 0) return;
    const j = Math.abs(Math.sin(a.t * 7 + this.home.z));
    this.model.root.position.y = j * (this.model.r > 1 ? 0.2 : 0.45);
    const P = this.model.parts;
    if (P.armR && this.model.kind !== 'elephant') P.armR.rotation.x = -2.7 + Math.sin(a.t * 14) * 0.25;
    if (P.armL && this.model.kind === 'human') P.armL.rotation.x = -2.5;
    this.face = 0; this.root.rotation.y += this.angleDiff() * Math.min(1, dt * 6);
  }

  angleDiff() { let d = this.face - this.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

  freeze(t) {
    if (!this.alive) return;
    this.frozen = Math.max(this.frozen, t);
    if (!this.ice) {
      this.ice = new THREE.Mesh(iceGeo, iceMat);
      this.ice.scale.set(this.model.r * 1.5, this.model.h * 0.6, this.model.r * 1.5); this.ice.position.y = this.model.h * 0.45;
      this.root.add(this.ice);
    }
    this.ice.visible = true;
  }

  dying(dt) {
    this.deathT += dt;
    const k = Math.min(1, this.deathT / 0.5), big = this.model.r > 0.9;
    this.model.root.rotation.x = -k * (big ? 0.5 : 1.45);
    if (this.deathT > 0.9) this.root.position.y -= dt * (big ? 1.4 : 1.0);
    if (this.ice) this.ice.visible = false;
    if (this.badge) this.badge.visible = false;
    if (this.deathT > 2.4) this.gone = true;
  }

  // ----------- ئەنیمەیشن -----------
  animate(dt) {
    const a = this.anim, P = this.model.parts, kind = this.model.kind, w = this.def.look.weapon;
    // سوڕانەوە بەرەو ئاراستە
    this.root.rotation.y += this.angleDiff() * Math.min(1, dt * 10);
    if (this.moving) a.walk += dt * (4 + this.speed * 1.3);
    if (a.atk > 0) a.atk = Math.max(0, a.atk - dt);
    a.fire += dt;
    const sw = this.moving ? Math.sin(a.walk) : 0;
    const k = a.atk > 0 ? 1 - a.atk / a.atkDur : 0, hitting = a.atk > 0;
    const body = this.model.body;
    if (body) body.position.y = this.moving ? Math.abs(Math.cos(a.walk)) * 0.07 : Math.sin(a.t * 2) * 0.012;
    if (kind === 'human' || kind === 'golem') {
      P.legL.rotation.x = sw * 0.75; P.legR.rotation.x = -sw * 0.75;
    }
    if (P.hlegs) {
      const g = a.walk * (kind === 'elephant' ? 0.8 : 1.2);
      P.hlegs.forEach((l, i) => { l.rotation.x = this.moving ? Math.sin(g + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.8 : 0)) * (kind === 'elephant' ? 0.35 : 0.65) : 0; });
    }
    if (P.wings) { const f = Math.sin(a.t * (this.moving ? 9 : 3)) * (this.moving ? 0.5 : 0.15); P.wings[0].rotation.z = 0.2 + f; P.wings[1].rotation.z = -0.2 - f; }
    if (kind === 'elephant' && body) body.rotation.x = hitting ? -Math.sin(k * Math.PI) * 0.18 : 0;
    if (kind === 'golem') {
      const s = hitting ? -Math.sin(k * Math.PI) * 2.0 : -sw * 0.5;
      P.armR.rotation.x = s; P.armL.rotation.x = hitting ? s : sw * 0.5;
    }
    if (P.siegeArm) {
      if (kind === 'ballista') { P.siegeArm.position.z = a.fire < 0.25 ? -Math.sin(a.fire / 0.25 * Math.PI) * 0.18 : 0; }
      else {
        const rest = P.siegeArm.userData.rest, amt = kind === 'trebuchet' ? 3.0 : 2.3, rec = this.rate * 0.6;
        const f = a.fire < 0.22 ? a.fire / 0.22 : Math.max(0, 1 - (a.fire - 0.22) / rec);
        P.siegeArm.rotation.x = rest + Math.sin(f * Math.PI / 2) * amt;
      }
    }
    if ((kind === 'human' || kind === 'rider' || kind === 'elephant') && P.armR) {
      const R = P.armR, L = P.armL, aiming = this.target && this.target.alive;
      if (w === 'bow') {
        L && (L.rotation.x = aiming ? -1.5 : -0.35 + sw * 0.3);
        R.rotation.x = aiming ? -1.45 + (hitting ? Math.sin(k * Math.PI) * 0.25 : 0) : -0.4 - sw * 0.3;
        R.rotation.z = aiming ? -0.35 : 0;
      } else if (w === 'crossbow') {
        R.rotation.x = aiming ? -1.5 : -0.9; L && (L.rotation.x = aiming ? -1.25 : -0.7);
      } else if (w === 'staff') {
        R.rotation.x = -0.35 - (hitting ? Math.sin(k * Math.PI) * 1.7 : 0) - sw * 0.2; L && (L.rotation.x = sw * 0.4);
      } else if (w === 'spear' || w === 'lance') {
        R.rotation.x = -0.75 - (hitting ? Math.sin(k * Math.PI) * 0.7 : 0);
        if (kind !== 'elephant') R.position.z = hitting ? Math.sin(k * Math.PI) * 0.25 : 0;
        L && (L.rotation.x = -0.5 + sw * 0.3);
      } else {
        R.rotation.x = hitting ? (k < 0.4 ? lerp(-0.5, -2.7, k / 0.4) : lerp(-2.7, -0.1, (k - 0.4) / 0.6)) : -0.5 + sw * 0.45;
        if (L) L.rotation.x = w === 'dagger' && hitting ? (k < 0.5 ? lerp(-0.4, -2.4, k / 0.5) : lerp(-2.4, -0.3, (k - 0.5) / 0.5)) : -0.6 - sw * 0.4;
      }
    }
    // لەرینەوە کاتی لێدان
    const s = this.hitT > 0 ? 1 + this.hitT * 0.6 : 1;
    this.model.root.scale.setScalar(this.baseScale * s);
  }

  // ئەنیمەیشنی ئارام بۆ پێشبینینی ئامادەکاری
  idle(dt) { this.anim.t += dt; if (this.model.body) this.model.body.position.y = Math.sin(this.anim.t * 2) * 0.012; }

  updateBar(cam) {
    const show = this.alive && this.drop === 0 && (this.king || this.def.boss || this.hp < this.maxHp - 0.5);
    this.bar.visible = show;
    if (!show) return;
    this.bar.position.set(this.pos.x, this.pos.y + this.model.h + 0.45, this.pos.z);
    this.bar.quaternion.copy(cam.quaternion);
    const r = Math.max(0, this.hp / this.maxHp);
    this.fill.scale.x = Math.max(0.001, this.barW * r);
  }
}
