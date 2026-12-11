// ============================================================
// BATTLE — شەپۆلەکان، تیر و بەرد، زیان، تواناکانی پاشا، ناردنی سەرباز،
// تیرهاوێژانی بورج، کیسەی زێڕ، زنجیرەی کوشتن، فەرمانەکان، ئاهەنگی سەرکەوتن
// ============================================================
import * as THREE from 'three';
import { Unit } from './unit.js';
import { makeProjectile, makeModel, Tex } from './assets.js';
import { WORLD, UNITS, ENEMIES, KING, ABILITIES, BASE_CAP, num, endlessWave } from './config.js';

const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const PROJ = { arrow: { v: 24, arc: 0.12, homing: true }, bolt: { v: 32, arc: 0.04, homing: true }, magic: { v: 15, arc: 0.05, homing: true },
               stone: { v: 14, arc: 0.3 }, boulder: { v: 12, arc: 0.36 } };

// کیسەی زێڕ (هاوبەش)
const bagGeo = { sack: new THREE.IcosahedronGeometry(0.38, 1), tie: new THREE.ConeGeometry(0.16, 0.28, 8), coin: new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14) };
const bagMat = { sack: new THREE.MeshLambertMaterial({ color: 0x9a6a32, flatShading: true }), coin: new THREE.MeshLambertMaterial({ color: 0xffcf3a, emissive: 0x7a5200 }) };
const FIREWORK = [[0xff5a6e, 0xffd0d8], [0x6ad0ff, 0xe0f6ff], [0xffd84a, 0xfff4c0], [0x8aff9a, 0xe0ffe6], [0xc08aff, 0xf0e0ff]];

export class Battle {
  constructor(game, level, placements, gold) {
    this.g = game; this.scene = game.scene; this.fx = game.fx; this.snd = game.sound; this.cam = game.camera;
    this.level = level;
    const S = game.save, up = S.upgrades;
    this.ranks = S.ranks || {};
    this.mods = { hp: 1 + 0.06 * (up.armyHp || 0), dmg: 1 + 0.06 * (up.armyDmg || 0), crit: 0.03 * (up.crit || 0), regen: 0.004 * (up.regen || 0) };
    this.emods = { hp: level.hpScale, dmg: level.dmgScale };
    this.bounty = 1 + 0.1 * (up.bounty || 0);
    this.spellK = 1 + 0.15 * (up.spell || 0); this.cdK = Math.pow(0.94, up.spell || 0);
    this.cap = BASE_CAP + 2 * (up.unitCap || 0);
    this.units = []; this.players = []; this.enemies = []; this.proj = []; this.rains = []; this.bags = []; this.stuck = [];
    this.gold = gold; this.kills = 0; this.lost = 0; this.goldEarned = 0; this.bestStreak = 0;
    this.speed = 1; this.paused = false; this.result = null; this.time = 0; this.stance = 'hold';
    this.streak = { n: 0, t: -9 }; this.fwT = 0;
    this.king = new Unit(KING, 'p', WORLD.KING_X, 0, { hp: 1 + 0.15 * (up.kingHp || 0), dmg: (1 + 0.15 * (up.kingDmg || 0)) * this.mods.dmg, regen: this.mods.regen }, { king: true });
    this.add(this.king);
    placements.forEach(p => { const def = UNITS.find(u => u.id === p.id); if (def) this.add(new Unit(def, 'p', p.x, p.z, this.mods, { wall: p.wall, rank: this.ranks[def.id] })); });
    this.waveIdx = -1; this.state = 'break'; this.timer = 4; this.queue = []; this.waveT = 0; this.boss = null;
    const lvl = Math.max(S.unlocked, level.id);
    this.abil = ABILITIES.map(a => ({ ...a, cd: 0, max: a.cd * this.cdK, ready: lvl >= a.unlock }));
    this.buildTowers(up.towers || 0);
  }

  get waves() { return this.level.waves.length; }
  armyCount() { return this.players.filter(u => u.alive && !u.king).length; }

  add(u) {
    this.units.push(u); (u.team === 'p' ? this.players : this.enemies).push(u);
    this.scene.add(u.root); this.scene.add(u.bar);
    return u;
  }

  // ----------- تیرهاوێژانی سەر دەروازە -----------
  buildTowers(lvl) {
    this.towers = [];
    if (!lvl) return;
    const n = lvl >= 5 ? 4 : lvl >= 3 ? 3 : 2;
    const zs = { 2: [-1.3, 1.3], 3: [-1.8, 0, 1.8], 4: [-1.9, -0.65, 0.65, 1.9] }[n];
    const def = UNITS.find(u => u.id === 'archer');
    zs.forEach(z => {
      const m = makeModel(def, 'p');
      m.root.position.set(WORLD.GATE_X - 0.2, 4.9, z); m.root.rotation.y = -Math.PI / 2;
      m.parts.armL.rotation.x = -1.5; m.parts.armR.rotation.x = -1.45; m.parts.armR.rotation.z = -0.35;
      this.scene.add(m.root);
      this.towers.push({ m, cool: Math.random(), dmg: (8 + 5 * lvl) * this.mods.dmg, rate: Math.max(0.9, 1.8 - 0.12 * lvl) });
    });
  }

  updateTowers(dt) {
    for (const t of this.towers) {
      t.cool -= dt;
      if (t.cool > 0) continue;
      const p = t.m.root.position;
      let best = null, bd = 26;
      for (const e of this.enemies) { if (!e.alive) continue; const d = d2(p, e.pos); if (d < bd) { bd = d; best = e; } }
      if (!best) continue;
      t.cool = t.rate;
      t.m.root.rotation.y = Math.atan2(best.pos.x - p.x, best.pos.z - p.z);
      this.launch('arrow', new THREE.Vector3(p.x, p.y + 1.9, p.z), best, t.dmg, 'p', null);
    }
  }

  // ----------- شەپۆلەکان -----------
  startWave() {
    this.waveIdx++; this.state = 'wave'; this.waveT = 0; this.queue = [];
    const endless = this.level.endless, w = this.waveIdx;
    if (endless) this.emods = { hp: 1 + w * 0.05, dmg: 1 + w * 0.025 };
    let t = 0;
    this.level.waves[w].forEach(gr => {
      const lane = (Math.random() * 2 - 1) * WORLD.SPAWN_HALF_Z * 0.7;
      const def = ENEMIES.find(e => e.id === gr.type);
      for (let i = 0; i < gr.count; i++) {
        this.queue.push({ def, t, z: Math.max(-WORLD.HALF_Z, Math.min(WORLD.HALF_Z, lane + (Math.random() - 0.5) * 5)) });
        t += def.speed > 5 ? 0.45 : 0.75 + Math.random() * 0.4;
      }
      t += 1.6;
    });
    const hasBoss = this.level.waves[w].some(g => ENEMIES.find(e => e.id === g.type).boss);
    const title = endless ? `شەپۆلی ${num(w + 1)}` : `شەپۆلی ${num(w + 1)} لە ${num(this.waves)}`;
    this.g.ui.banner(title, hasBoss ? '☠ سەرکردەی دوژمن دێت!' : !endless && w === this.waves - 1 ? 'دوایین شەپۆل!' : 'دوژمن دێت!');
    this.snd.play('wave');
  }

  callEarly() {
    if (this.state !== 'break') return 0;
    if (this.waveIdx < 0) { this.timer = 0; return 0; }
    const bonus = Math.round(this.timer * 4);
    this.gold += bonus; this.timer = 0;
    return bonus;
  }

  setStance(s) {
    this.stance = s;
    if (s === 'retreat') {
      for (const u of this.players) {
        if (u.king || u.wall || !u.speed) continue;
        u.retreatHome = { x: WORLD.KING_X - 2.5 - Math.random() * 5, z: Math.max(-9, Math.min(9, u.home.z * 0.45 + (Math.random() - 0.5) * 2)) };
      }
    }
    for (const u of this.players) u.retarget = 0;
    this.snd.play(s === 'charge' ? 'charge' : 'click');
  }

  update(dt) {
    if (this.paused || this.result) return;
    const total = dt * this.speed, n = Math.ceil(total / 0.035), h = total / n;
    for (let i = 0; i < n && !this.result; i++) this.tick(h);
  }

  tick(dt) {
    this.time += dt;
    if (this.state === 'break') { this.timer -= dt; if (this.timer <= 0) this.startWave(); }
    else {
      this.waveT += dt;
      while (this.queue.length && this.queue[0].t <= this.waveT) {
        const q = this.queue.shift();
        const u = this.add(new Unit(q.def, 'e', WORLD.SPAWN_X + Math.random() * 3, q.z, this.emods));
        if (q.def.boss) { this.boss = u; this.fx.shake(0.4); }
      }
      if (!this.queue.length && !this.enemies.some(e => e.alive)) {
        if (!this.level.endless && this.waveIdx >= this.waves - 1) return this.finish('win');
        if (this.level.endless) this.level.waves.push(endlessWave(this.level.waves.length));
        this.state = 'break'; this.timer = 9;
        const bonus = 25 + this.level.id * 3 + (this.level.endless ? this.waveIdx * 4 : 0); this.gold += bonus;
        this.g.ui.banner('شەپۆل تێکشکا!', `+${num(bonus)} زێڕ`);
        this.snd.play('coin');
      }
    }
    for (const u of this.units) u.update(dt, this);
    this.separate();
    this.updateTowers(dt);
    this.updateProj(dt);
    this.updateRains(dt);
    for (const a of this.abil) if (a.cd > 0) a.cd = Math.max(0, a.cd - dt);
    for (let i = this.stuck.length - 1; i >= 0; i--) { const s = this.stuck[i]; s.t -= dt; if (s.t <= 0) { this.scene.remove(s.mesh); this.stuck.splice(i, 1); } }
    // لابردنی مردووەکان
    if (this.units.some(u => u.gone)) {
      for (const u of this.units) if (u.gone) { this.scene.remove(u.root); this.scene.remove(u.bar); }
      this.units = this.units.filter(u => !u.gone); this.players = this.players.filter(u => !u.gone); this.enemies = this.enemies.filter(u => !u.gone);
    }
    if (!this.king.alive) this.finish('lose');
  }

  separate() {
    const list = this.units;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]; if (!a.alive || a.wall || a.drop > 0) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]; if (!b.alive || b.wall || b.drop > 0) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, min = (a.model.r + b.model.r) * 0.8;
        if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < min) {
          const push = (min - d) * 0.5, wa = b.model.r / (a.model.r + b.model.r), wb = 1 - wa;
          const sa = a.speed === 0 || a.king && !a.moving ? 0 : wa, sb = b.speed === 0 || b.king && !b.moving ? 0 : wb;
          a.pos.x -= dx / d * push * sa * 2; a.pos.z -= dz / d * push * sa * 2;
          b.pos.x += dx / d * push * sb * 2; b.pos.z += dz / d * push * sb * 2;
        }
      }
      a.pos.x = Math.min(a.pos.x, WORLD.GATE_X - 1.3);
      a.pos.z = Math.max(-WORLD.HALF_Z - 5, Math.min(WORLD.HALF_Z + 5, a.pos.z));
    }
  }

  // ----------- تیر و بەرد -----------
  launch(kind, from, t, dmg, team, owner, splash) {
    const P = PROJ[kind];
    const to = t.pos.clone(); to.y += t.model.h * 0.5;
    const mesh = makeProjectile(kind, team); mesh.position.copy(from); this.scene.add(mesh);
    const dist = from.distanceTo(to);
    this.proj.push({ mesh, from, to, target: t, t: 0, dur: Math.max(0.15, dist / P.v), arc: dist * P.arc, dmg, splash, team, kind, homing: P.homing, owner, prev: from.clone() });
    this.snd.play(kind === 'bolt' ? 'bolt' : kind === 'magic' ? 'magic' : 'arrow');
  }

  shoot(u, t) {
    const from = u.pos.clone(); from.y += u.model.kind === 'catapult' || u.model.kind === 'trebuchet' ? u.model.h * 0.9 : u.model.h * 0.62;
    this.launch(u.def.proj, from, t, u.dmg, u.team, u, u.def.splash);
  }

  updateProj(dt) {
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i];
      p.t += dt;
      if (p.homing && p.target && p.target.alive) { p.to.copy(p.target.pos); p.to.y += p.target.model.h * 0.5; }
      const k = Math.min(1, p.t / p.dur);
      p.prev.copy(p.mesh.position);
      p.mesh.position.lerpVectors(p.from, p.to, k); p.mesh.position.y += p.arc * 4 * k * (1 - k);
      if (p.kind === 'stone' || p.kind === 'boulder') p.mesh.rotation.x += dt * 6;
      else { const dir = p.mesh.position.clone().sub(p.prev); if (dir.lengthSq() > 1e-6) p.mesh.lookAt(p.mesh.position.clone().add(dir)); }
      if (k >= 1) {
        const stick = this.impact(p);
        if (stick) {
          this.stuck.push({ mesh: p.mesh, t: 4 });
          if (this.stuck.length > 80) this.scene.remove(this.stuck.shift().mesh);
        } else this.scene.remove(p.mesh);
        this.proj.splice(i, 1);
      }
    }
  }

  // دەگەڕێتەوە true ئەگەر تیرەکە لە زەوی بچەقێت
  impact(p) {
    const at = p.mesh.position;
    if (p.splash) {
      this.splash(p.team, at, p.splash, p.dmg, p.owner, null, p.kind === 'magic');
      if (p.kind === 'magic') { this.fx.burst(p.team === 'p' ? 'magic' : 'magicE', at); this.snd.play('magic'); }
      else { this.fx.burst('boom', { x: at.x, y: 0.3, z: at.z }); this.snd.play('boom'); }
      return false;
    }
    if (p.target && p.target.alive && d2(p.target.pos, at) < p.target.model.r + 1.2) {
      this.hit(p.owner, p.target, p.dmg, p.kind === 'bolt' && p.owner && p.owner.def.pierce);
      return false;
    }
    if (p.rain) {
      this.splash('p', at, 1.4, p.dmg, null, null);
      this.fx.burst('dust', { x: at.x, y: 0.1, z: at.z });
      return true;
    }
    return (p.kind === 'arrow' || p.kind === 'bolt') && at.y < 0.8;
  }

  splash(team, at, radius, dmg, owner, exclude, pierce) {
    const foes = team === 'p' ? this.enemies : this.players;
    for (const f of foes) {
      if (!f.alive || f === exclude || f.drop > 0) continue;
      const d = d2(f.pos, at);
      if (d < radius + f.model.r * 0.5) this.hit(owner, f, dmg * (1 - Math.min(0.5, d / radius * 0.5)), pierce, true);
    }
  }

  hit(att, t, base, pierce, quiet, charge) {
    if (!t.alive) return;
    let dmg = base, crit = false;
    if (att) {
      const b = att.def.bonus;
      if (b) { for (const tag of t.def.tags) if (b[tag]) dmg *= b[tag]; if (b.all) dmg *= b.all; }
      if (att.def.rage) dmg *= 1 + (1 - att.hp / att.maxHp) * 0.9;
      if (att.crit && Math.random() < att.crit) { dmg *= 2; crit = true; }
      if (att.def.pierce) pierce = true;
    }
    if (!pierce) dmg *= 1 - t.armor;
    t.hp -= dmg; t.hitT = 0.12;
    const chest = { x: t.pos.x, y: t.pos.y + t.model.h * 0.55, z: t.pos.z };
    if (!quiet) { this.fx.burst('hit', chest); this.snd.play(att && !att.def.proj ? (Math.random() < 0.5 ? 'clang' : 'hit') : 'hit'); }
    if (charge) this.fx.text(chest, '⚡' + num(Math.round(dmg)), 'crit');
    else if (dmg >= 3) this.fx.text(chest, num(Math.round(dmg)) + (crit ? '!' : ''), t.team === 'e' ? (crit ? 'crit' : '') : 'hurt');
    if (t.hp <= 0) this.kill(t);
  }

  // پاڵنان بە هێرشی سوارە
  knock(att, t) {
    this.fx.burst('dust', t.pos); this.fx.shake(0.12); this.snd.play('boom');
    if (!t.alive || t.def.boss || t.wall || t.model.r > 1.3) return;
    const dx = t.pos.x - att.pos.x, dz = t.pos.z - att.pos.z, d = Math.hypot(dx, dz) || 1;
    t.kb = { vx: dx / d * 7, vz: dz / d * 7, t: 0.22 };
  }

  kill(u) {
    u.alive = false; u.hp = 0; u.deathT = 0; u.target = null;
    this.fx.burst('death', { x: u.pos.x, y: u.pos.y + 0.5, z: u.pos.z });
    this.snd.play('death');
    if (u.team === 'e') {
      const r = Math.round(u.def.reward * this.bounty);
      this.gold += r; this.goldEarned += r; this.kills++;
      this.fx.text({ x: u.pos.x, y: u.pos.y + u.model.h + 0.6, z: u.pos.z }, '+' + num(r), 'gold');
      this.fx.burst('gold', { x: u.pos.x, y: u.pos.y + u.model.h, z: u.pos.z });
      // زنجیرەی کوشتن
      if (this.time - this.streak.t < 2.5) this.streak.n++; else this.streak.n = 1;
      this.streak.t = this.time; this.bestStreak = Math.max(this.bestStreak, this.streak.n);
      if (this.streak.n >= 5 && this.streak.n % 5 === 0) {
        const b = this.streak.n * 3; this.gold += b; this.goldEarned += b;
        this.g.ui.toast(`🔥 زنجیرەی کوشتن ×${num(this.streak.n)}  +${num(b)}💰`, 'ok'); this.snd.play('unlock');
      }
      // کیسەی زێڕ
      const big = u.def.boss, n = big ? 5 : Math.random() < (u.def.pts >= 12 ? 0.25 : 0.12) ? 1 : 0;
      for (let i = 0; i < n; i++) this.dropBag(u.pos.x + (big ? (Math.random() - 0.5) * 4 : 0), u.pos.z + (big ? (Math.random() - 0.5) * 4 : 0), Math.round(Math.max(8, u.def.reward * (big ? 0.4 : 1.5)) * this.bounty));
      if (u === this.boss) { this.fx.shake(0.6); this.g.ui.banner('سەرکردە کوژرا!', `+${num(r)} زێڕ`); this.g.slowmo(0.25, 1.1); }
    } else if (!u.king) this.lost++;
  }

  // ----------- کیسەی زێڕ -----------
  dropBag(x, z, value) {
    const g = new THREE.Group();
    const sack = new THREE.Mesh(bagGeo.sack, bagMat.sack); sack.scale.set(1, 0.85, 1); g.add(sack);
    const tie = new THREE.Mesh(bagGeo.tie, bagMat.sack); tie.position.y = 0.38; g.add(tie);
    const coin = new THREE.Mesh(bagGeo.coin, bagMat.coin); coin.position.set(0, 0.06, 0.36); coin.rotation.x = Math.PI / 2; g.add(coin);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: Tex.bag(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.set(2.2, 2.2, 1); g.add(halo);
    g.position.set(Math.max(-60, Math.min(WORLD.GATE_X - 2, x)), 0.5, z);
    this.scene.add(g);
    this.bags.push({ g, halo, value, life: 8, t: Math.random() * 6 });
  }

  updateBags(dt) {
    for (let i = this.bags.length - 1; i >= 0; i--) {
      const b = this.bags[i]; b.life -= dt; b.t += dt;
      b.g.position.y = 0.55 + Math.sin(b.t * 4) * 0.12; b.g.rotation.y += dt * 2;
      b.g.visible = b.life > 2 || Math.sin(b.t * 18) > 0;
      if (b.life <= 0) this.removeBag(i);
    }
  }

  removeBag(i) { const b = this.bags[i]; this.scene.remove(b.g); b.halo.material.dispose(); this.bags.splice(i, 1); }

  collectBag(i) {
    const b = this.bags[i], p = b.g.position;
    this.gold += b.value; this.goldEarned += b.value;
    this.fx.text({ x: p.x, y: p.y + 1, z: p.z }, '+' + num(b.value) + '💰', 'gold');
    this.fx.burst('gold', p); this.fx.ring(p, 1.6, 0xffd24a, 0.4); this.snd.play('coin');
    this.removeBag(i);
  }

  // دەستلێدان لەسەر کیسە: ئەگەر نزیک بێت کۆی دەکاتەوە
  collectAt(sx, sy, cam) {
    const v = new THREE.Vector3(); let hit = false;
    for (let i = this.bags.length - 1; i >= 0; i--) {
      v.copy(this.bags[i].g.position).project(cam);
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      if (Math.hypot(x - sx, y - sy) < 60) { this.collectBag(i); hit = true; }
    }
    return hit;
  }

  // ----------- ناردنی سەرباز لە کاتی شەڕ -----------
  canDeploy(def) {
    if (this.gold < def.cost) return 'زێڕی پێویستت نییە';
    if (this.armyCount() >= this.cap) return 'سنووری سوپا پڕە';
    return null;
  }
  deploy(def, x, z, wall) {
    const err = this.canDeploy(def); if (err) return err;
    this.gold -= def.cost;
    this.add(new Unit(def, 'p', x, z, this.mods, { wall, drop: !wall, rank: this.ranks[def.id] }));
    if (wall) this.fx.burst('spawn', { x, y: WORLD.WALL_Y, z });
    this.snd.play('place');
    return null;
  }

  // ----------- تواناکانی پاشا -----------
  cast(id, point) {
    const a = this.abil.find(x => x.id === id);
    if (!a || !a.ready || a.cd > 0) return false;
    a.cd = a.max;
    if (id === 'rain') {
      this.rains.push({ x: point.x, z: point.z, t: 0, n: 0, r: a.radius });
      this.fx.ring({ x: point.x, z: point.z }, a.radius, 0xffe08a, 0.9);
      this.snd.play('rain');
    } else if (id === 'heal') {
      for (const u of this.players) if (u.alive) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.4 * this.spellK); this.fx.burst('heal', { x: u.pos.x, y: u.pos.y + 1, z: u.pos.z }); }
      this.fx.ring(this.king.pos, 12, 0x8aff9a, 0.8); this.snd.play('heal');
    } else if (id === 'freeze') {
      const t = Math.min(7, 4 * this.spellK);
      for (const u of this.enemies) if (u.alive) { u.freeze(u.def.boss ? t * 0.5 : t); this.fx.burst('ice', { x: u.pos.x, y: u.pos.y + 1, z: u.pos.z }); }
      this.snd.play('freeze');
    }
    return true;
  }

  updateRains(dt) {
    for (let i = this.rains.length - 1; i >= 0; i--) {
      const r = this.rains[i]; r.t += dt;
      while (r.n < 28 && r.t > 0.25 + r.n * 0.045) {
        r.n++;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r.r;
        const to = new THREE.Vector3(r.x + Math.cos(a) * d, 0.1, r.z + Math.sin(a) * d);
        const from = to.clone().add(new THREE.Vector3(6, 22, 0));
        const mesh = makeProjectile('arrow', 'p'); mesh.position.copy(from); this.scene.add(mesh);
        this.proj.push({ mesh, from, to, target: null, t: 0, dur: 0.55, arc: 0, dmg: 16 * this.spellK * (1 + this.level.id * 0.04), team: 'p', kind: 'arrow', rain: true, owner: null, prev: from.clone() });
      }
      if (r.n >= 28) this.rains.splice(i, 1);
    }
  }

  stars() { const r = this.king.hp / this.king.maxHp; return r >= 0.7 ? 3 : r >= 0.35 ? 2 : 1; }
  wavesCleared() { return Math.max(0, this.state === 'break' ? this.waveIdx + 1 : this.waveIdx); }

  finish(res) {
    if (this.result) return;
    this.result = res;
    if (res === 'win') {
      for (let i = this.bags.length - 1; i >= 0; i--) this.collectBag(i);
      this.g.slowmo(0.3, 1.0);
    }
    this.g.onBattleEnd(res);
  }

  // دوای کۆتایی شەڕ: ئەنیمەیشنی مردن، ئاهەنگ و ئاگرەبازی
  after(dt) {
    const win = this.result === 'win';
    for (const u of this.units) {
      if (win && u.team === 'p') u.cheer(dt);
      else if (!u.alive) u.dying(dt);
    }
    if (!win) return;
    this.fwT -= dt;
    if (this.fwT <= 0) {
      this.fwT = 0.28 + Math.random() * 0.3;
      const c = FIREWORK[Math.floor(Math.random() * FIREWORK.length)];
      const p = { x: WORLD.GATE_X - 24 + Math.random() * 20, y: 6 + Math.random() * 5, z: -9 + Math.random() * 16 };
      this.fx.emit('glow', p, 60, { color: [c[0], c[0], c[1]], speed: 8, up: 1.5, size: 0.2, life: 1.3, gravity: 2.5, spread: 0.2 });
      this.fx.emit('glow', p, 1, { color: [0xffffff], speed: 0, up: 0, size: 1.6, life: 0.25, gravity: 0, spread: 0 });
      this.snd.play('pop');
    }
  }

  updateBars() { for (const u of this.units) u.updateBar(this.cam); }

  dispose() {
    for (const u of this.units) { this.scene.remove(u.root); this.scene.remove(u.bar); }
    for (const p of this.proj) this.scene.remove(p.mesh);
    for (const s of this.stuck) this.scene.remove(s.mesh);
    for (const t of this.towers) this.scene.remove(t.m.root);
    while (this.bags.length) this.removeBag(0);
    this.units = []; this.players = []; this.enemies = []; this.proj = []; this.stuck = []; this.towers = [];
  }
}
