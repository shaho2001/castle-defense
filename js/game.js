// ============================================================
// GAME — کۆنترۆڵی گشتی: شاشەکان، ئامادەکاری، شەڕ، HUD، دەستلێدان
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WORLD, BIOMES, UNITS, ENEMIES, KING, UPGRADES, upgradeCost, ABILITIES, LEVELS, CHAPTERS, BASE_CAP, num, MAX_RANK, rankCost, rankMul, COMMANDS, ENDLESS_UNLOCK, makeEndless } from './config.js';
import { Save } from './save.js';
import { Sound } from './audio.js';
import { World } from './world.js';
import { FX } from './fx.js';
import { Unit } from './unit.js';
import { Battle } from './battle.js';
import { makePortraits, makeModel, UNIT_SCALE } from './assets.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAGS = { infantry: 'پیادە', ranged: 'دوورهاوێژ', cavalry: 'سوار', beast: 'دڕندە', siege: 'گەمارۆ', support: 'پاڵپشت', armored: 'زرێپۆش', all: 'هەمووان' };
const MENU_MODES = ['menu', 'map', 'shop', 'settings'];

export class Game {
  constructor() {
    this.save = Save.load();
    this.sound = new Sound(); this.sound.sfx = this.save.settings.sfx; this.sound.music = this.save.settings.music;
    const canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 1200);
    this.world = new World(this.scene, this.save.settings.quality);
    this.fx = new FX(this.scene, this.camera, $('fx-layer'));
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 14, maxDistance: 100, maxPolarAngle: 1.32, minPolarAngle: 0.3, enabled: false, screenSpacePanning: false, panSpeed: 1.2 });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.pics = { ...makePortraits(UNITS, 'p'), ...makePortraits([KING], 'p'), ...makePortraits(ENEMIES, 'e') };
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.mode = 'menu'; this.battle = null; this.placed = []; this.sel = null; this.ghost = null; this.armed = null;
    this.tipQueue = []; this.hudT = 0; this.menuT = 0; this.shopTab = 'up'; this.shopFrom = 'menu';
    this.ui = { banner: (a, b) => this.banner(a, b), toast: (m, t) => this.toast(m, t) };
    this.abRing = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.5, 64), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.7, depthWrite: false }));
    this.abRing.rotation.x = -Math.PI / 2; this.abRing.position.y = 0.1; this.abRing.visible = false; this.scene.add(this.abRing);
    this.world.build('grass');
    this.clock = new THREE.Clock();
    this.bindInput(); this.bindKeys(); this.bindDom();
    addEventListener('resize', () => this.resize()); this.resize();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.battle && !this.battle.paused && !this.battle.result) this.pause(); });
    this.showMenu();
    this.loop();
  }

  // ==================== بنەڕەت ====================
  resize() {
    const hi = this.save.settings.quality === 'high';
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, hi ? 2 : 1));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.world.update(dt);
    if (MENU_MODES.includes(this.mode)) {
      this.menuT += dt;
      const a = Math.sin(this.menuT * 0.07) * 0.45 - 0.25, R = 46;
      this.camera.position.set(WORLD.GATE_X + 8 - Math.cos(a) * R, 14 + Math.sin(this.menuT * 0.05) * 2, 10 + Math.sin(a) * R);
      this.camera.lookAt(WORLD.GATE_X + 6, 5, 9);
    } else {
      this.controls.update();
      const t = this.controls.target; t.x = clamp(t.x, -50, 30); t.z = clamp(t.z, -24, 24); t.y = 0;
    }
    if (this.mode === 'prep') { this.placed.forEach(p => p.unit.idle(dt)); if (this.kingPrev) this.kingPrev.idle(dt); }
    let fdt = dt, k = 1;
    if (this.slow) {
      this.slow.t -= dt;
      if (this.slow.t <= 0) this.slow = null;
      else k = this.slow.t > 0.35 ? this.slow.k : this.slow.k + (1 - this.slow.k) * (1 - this.slow.t / 0.35);
    }
    const bdt = dt * k;
    if (this.battle) {
      const B = this.battle;
      if (B.result) { B.after(bdt); fdt = bdt; }
      else {
        B.update(bdt);
        if (!B.paused) B.updateBags(dt);
        fdt = B.paused ? 0 : bdt * (B.result ? 1 : B.speed);
      }
      B.updateBars(this.camera);
      this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.1; this.updateBattleHud(); }
    }
    this.fx.update(fdt);
    const s = this.fx.shakeAmt; let off = null;
    if (s > 0.01) { off = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(s * 1.4); this.camera.position.add(off); }
    this.renderer.render(this.scene, this.camera);
    if (off) this.camera.position.sub(off);
  }

  slowmo(k, dur) { this.slow = { k, t: dur }; }

  screen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    $('hud').classList.toggle('hidden', !!id);
  }

  // ==================== مێنیو ====================
  showMenu() {
    this.leaveField(); this.mode = 'menu'; this.screen('s-menu');
    const stars = Object.values(this.save.stars).reduce((a, b) => a + b, 0);
    $('menu-stats').innerHTML = `<span class="pill gold">💰 ${num(this.save.gold)}</span><span class="pill">⭐ ${num(stars)} / ${num(LEVELS.length * 3)}</span><span class="pill">🏰 ئاستی ${num(this.save.unlocked)} / ${num(LEVELS.length)}</span>`;
    const eb = $('btn-endless'), open = this.save.unlocked >= ENDLESS_UNLOCK;
    eb.classList.toggle('locked', !open);
    eb.innerHTML = open ? `♾️ بەرگری بێکۆتایی <small>باشترین: ${num(this.save.endlessBest || 0)} شەپۆل</small>` : `🔒 بەرگری بێکۆتایی <small>لە ئاستی ${num(ENDLESS_UNLOCK)} دەکرێتەوە</small>`;
  }

  startEndless() {
    if (this.save.unlocked < ENDLESS_UNLOCK) { this.toast(`بەرگری بێکۆتایی لە ئاستی ${num(ENDLESS_UNLOCK)} دەکرێتەوە`, 'err'); this.sound.play('error'); return; }
    this.startPrep(makeEndless(this.save.unlocked), true);
  }

  showMap() {
    this.leaveField(); this.mode = 'map'; this.screen('s-map');
    const S = this.save, stars = Object.values(S.stars).reduce((a, b) => a + b, 0);
    $('map-gold').textContent = '💰 ' + num(S.gold);
    $('map-stars').textContent = `⭐ ${num(stars)} / ${num(LEVELS.length * 3)}`;
    $('chapters').innerHTML = CHAPTERS.map(ch => {
      const b = BIOMES[ch.biome], lv = LEVELS.slice(ch.from - 1, ch.to);
      const st = lv.reduce((a, l) => a + (S.stars[l.id] || 0), 0);
      const nodes = lv.map((l, i) => {
        const s = S.stars[l.id] || 0, open = l.id <= S.unlocked;
        const cls = s ? 'done' : open ? 'open' : 'locked';
        const nu = l.id > 1 && UNITS.find(u => u.unlock === l.id);
        return `${i ? '<i class="link"></i>' : ''}<div class="node-wrap"><button class="node ${cls} ${l.boss ? 'boss' : ''}" data-lv="${l.id}" ${open ? '' : 'disabled'} aria-label="ئاستی ${num(l.id)}">
          <span class="n">${num(l.id)}</span><span class="s">${s ? '★'.repeat(s) + '☆'.repeat(3 - s) : ''}</span>
          ${nu ? `<i class="new" style="background-image:url(${this.pics[nu.id]})" title="${nu.name}"></i>` : ''}
          <span class="nm">${l.name}</span></button></div>`;
      }).join('');
      return `<section class="chapter ${ch.biome}"><header><i class="dot"></i><h3>${b.icon} ${b.name}</h3><span class="cstars">⭐ ${num(st)} / ${num(lv.length * 3)}</span></header><div class="path">${nodes}</div></section>`;
    }).join('');
    const cur = $('chapters').querySelector('.node.open');
    if (cur) setTimeout(() => cur.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  }

  showShop() {
    if (MENU_MODES.includes(this.mode) && this.mode !== 'shop') this.shopFrom = this.mode;
    this.leaveField(); this.mode = 'shop'; this.screen('s-shop'); this.renderShop();
  }

  renderShop() {
    const S = this.save;
    $('shop-gold').textContent = '💰 ' + num(S.gold);
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === this.shopTab));
    if (this.shopTab === 'up') {
      $('shop-list').innerHTML = UPGRADES.map(u => {
        const l = S.upgrades[u.id] || 0, max = l >= u.max, cost = upgradeCost(u, l);
        return `<div class="card"><div class="top"><div class="ic">${u.icon}</div><div><h4>${u.name}</h4><p>${u.desc}</p></div></div>
          <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
          <button class="btn ${max ? '' : 'gold'} small" data-buy="${u.id}" ${max || S.gold < cost ? 'disabled' : ''}>${max ? '✓ تەواو' : '💰 ' + num(cost)}</button></div>`;
      }).join('');
    } else {
      $('shop-list').innerHTML = UNITS.map(u => {
        const locked = u.unlock > S.unlocked, r = S.ranks[u.id] || 1, max = r >= MAX_RANK, cost = rankCost(u, r);
        const rank = locked ? `<div class="tagline">🔒 لە ئاستی ${num(u.unlock)} دەکرێتەوە</div>`
          : `<div class="rankrow"><span class="rstars">${'★'.repeat(r)}<i>${'☆'.repeat(MAX_RANK - r)}</i></span><span class="rmul">❤️⚔️ ×${num(rankMul(r))}</span>
             <button class="btn ${max ? '' : 'gold'} small" data-rank="${u.id}" ${max || S.gold < cost ? 'disabled' : ''}>${max ? '✓ بەرزترین پلە' : `⬆ پلەی ${num(r + 1)} · 💰 ${num(cost)}`}</button></div>`;
        return `<div class="card ${locked ? 'locked' : ''}"><div class="top"><img class="ic" src="${this.pics[u.id]}" alt=""><div><h4>${u.name}</h4><p>${u.role} · 💰 ${num(u.cost)}</p></div></div>
          ${this.statsHtml(u, r)}<p>${u.desc}</p>${this.bonusLine(u)}${rank}</div>`;
      }).join('');
    }
  }

  statsHtml(u, r = 1) {
    const m = rankMul(r), f = v => num(Math.round(v * m));
    return `<div class="stats"><span>❤️ ${f(u.hp)}</span><span>${u.heal ? '💚 ' + f(u.heal) : '⚔️ ' + f(u.dmg)}</span><span>🎯 ${num(u.range)}</span><span>👟 ${u.speed ? num(u.speed) : '—'}</span></div>`;
  }
  bonusLine(u) {
    const parts = [];
    if (u.bonus) parts.push('بەهێز دژی: ' + Object.entries(u.bonus).map(([k, v]) => `${TAGS[k]} ×${num(v)}`).join('، '));
    if (u.armor) parts.push(`🛡 زرێ ${num(Math.round(u.armor * 100))}٪`);
    if (u.splash) parts.push('💥 زیانی دەوروبەر');
    if (u.pierce) parts.push('🗡 زرێ دەبڕێت');
    if (u.minRange) parts.push(`⚠️ نزیکتر لە ${num(u.minRange)} ناپێکێت`);
    return parts.length ? `<div class="tagline">${parts.join(' · ')}</div>` : '';
  }

  buy(id) {
    const u = UPGRADES.find(x => x.id === id), S = this.save, l = S.upgrades[id] || 0, cost = upgradeCost(u, l);
    if (l >= u.max || S.gold < cost) { this.sound.play('error'); return; }
    S.gold -= cost; S.upgrades[id] = l + 1; Save.save(S);
    this.sound.play('coin'); this.toast(`${u.icon} ${u.name} ← ئاستی ${num(l + 1)}`, 'ok');
    this.renderShop();
  }

  rankUp(id) {
    const u = UNITS.find(x => x.id === id), S = this.save, r = S.ranks[id] || 1, cost = rankCost(u, r);
    if (r >= MAX_RANK || u.unlock > S.unlocked || S.gold < cost) { this.sound.play('error'); return; }
    S.gold -= cost; S.ranks[id] = r + 1; Save.save(S);
    this.sound.play('unlock'); this.toast(`${u.name} ← پلەی ${'★'.repeat(r + 1)}`, 'ok');
    this.renderShop();
  }

  showSettings() {
    this.leaveField(); this.mode = 'settings'; this.screen('s-settings');
    $('set-sfx').checked = this.save.settings.sfx; $('set-music').checked = this.save.settings.music;
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.q === this.save.settings.quality));
  }

  setQuality(q) {
    this.save.settings.quality = q; Save.save(this.save);
    this.world.setQuality(q); this.renderer.shadowMap.enabled = true;
    this.world.build(this.world.key || 'grass'); this.resize();
    document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  }

  // ==================== ئامادەکاری ====================
  startPrep(level, autoRestore = false) {
    this.leaveField(); this.closeModal();
    this.level = level; this.mode = 'prep'; this.screen(null);
    if (level.endless) level = this.level = makeEndless(this.save.unlocked, level.biome);
    const fk = level.fkey ?? level.id;
    if (this.world.key !== level.biome) this.world.build(level.biome);
    const up = this.save.upgrades;
    this.prepGold = level.budget + 60 * (up.warChest || 0);
    this.cap = BASE_CAP + 2 * (up.unitCap || 0);
    this.placed = [];
    this.kingPrev = new Unit(KING, 'p', WORLD.KING_X, 0, {}, { king: true }); this.scene.add(this.kingPrev.root);
    this.resetCam(); this.controls.enabled = true;
    $('prep-actions').classList.remove('hidden'); $('abilities').classList.add('hidden'); $('king-bar').classList.add('hidden');
    $('boss-bar').classList.add('hidden'); $('break-box').classList.add('hidden'); $('enemy-preview').classList.remove('hidden');
    $('commands').classList.add('hidden');
    $('btn-restore').disabled = !this.save.formations[fk];
    $('btn-back').textContent = '→';
    this.renderDeck(); this.renderEnemyPreview(); this.updatePrepHud();
    if (autoRestore && this.save.formations[fk]) this.restoreFormation(true);
    if (level.endless) this.tips([['en1', 'بەرگری بێکۆتایی: شەپۆلەکان کۆتاییان نییە و هەر جارێک بەهێزتر دەبن. چەند شەپۆل خۆت ڕادەگریت؟']]);
    if (level.id === 1) this.tips([['p1', 'سەربازێک لە خوارەوە هەڵبژێرە، پاشان لەسەر ناوچە شینەکەی بەردەم قەڵا دایبنێ.'], ['p2', 'پیادەکان لە پێشەوە و تیرهاوێژەکان لە پشتیان دابنێ. بۆ لابردنی سەرباز کلیکی لەسەر بکە.'], ['p3', 'کاتێک ئامادە بوویت «دەستپێکردنی شەڕ» دابگرە. زێڕی ماوە لە شەڕدا بۆ ناردنی سەربازی نوێ بەکاردێت!']]);
  }

  updatePrepHud() {
    const L = this.level;
    $('hud-title').textContent = L.endless ? '♾️ ' + L.name : `${num(L.id)} · ${L.name}`;
    $('hud-sub').textContent = L.endless ? `${BIOMES[L.biome].name} · باشترین: ${num(this.save.endlessBest || 0)} شەپۆل` : `${BIOMES[L.biome].name} · ${num(L.waves.length)} شەپۆل`;
    $('hud-gold').textContent = '💰 ' + num(Math.floor(this.prepGold));
    $('hud-cap').textContent = `👥 ${num(this.placed.length)}/${num(this.cap)}`;
    $('hud-cap').classList.toggle('warn', this.placed.length >= this.cap);
    $('btn-speed').classList.add('hidden');
    this.refreshDeck();
  }

  renderEnemyPreview() {
    const counts = {};
    this.level.waves.flat().forEach(g => counts[g.type] = (counts[g.type] || 0) + g.count);
    $('enemy-preview').innerHTML = `<h5>دوژمنەکان</h5><div class="row">` + Object.entries(counts).map(([id, c]) => {
      const e = ENEMIES.find(x => x.id === id);
      return `<div class="echip ${e.boss ? 'boss' : ''}" title="${e.name}"><img src="${this.pics[id]}" alt="${e.name}"><b>${num(c)}</b></div>`;
    }).join('') + '</div>';
  }

  renderDeck() {
    const lvl = Math.max(this.save.unlocked, this.level.id);
    const list = UNITS.filter(u => u.unlock <= lvl), next = UNITS.find(u => u.unlock > lvl);
    const rk = id => { const r = this.save.ranks[id] || 1; return r > 1 ? `<span class="rk">${'★'.repeat(r)}</span>` : ''; };
    $('deck').innerHTML = list.map(u => `<button class="ucard" data-u="${u.id}"><img src="${this.pics[u.id]}" alt="">${rk(u.id)}<span class="role">${u.role}</span><span class="nm">${u.name}</span><span class="cost">💰${num(u.cost)}</span></button>`).join('')
      + (next ? `<div class="ucard lock"><img src="${this.pics[next.id]}" alt=""><span class="lk">🔒<br>ئاستی ${num(next.unlock)}</span><span class="nm">${next.name}</span><span class="cost">💰${num(next.cost)}</span></div>` : '');
    this.refreshDeck();
  }

  gold() { return this.battle ? this.battle.gold : this.prepGold; }
  count() { return this.battle ? this.battle.armyCount() : this.placed.length; }
  capNow() { return this.battle ? this.battle.cap : this.cap; }

  refreshDeck() {
    const g = this.gold(), full = this.count() >= this.capNow();
    document.querySelectorAll('#deck .ucard[data-u]').forEach(c => {
      const u = UNITS.find(x => x.id === c.dataset.u);
      c.classList.toggle('off', g < u.cost || full);
      c.classList.toggle('sel', !!this.sel && this.sel.id === u.id);
    });
  }

  select(def) {
    if (this.sel && this.sel.id === def.id) return this.deselect();
    if (this.count() >= this.capNow()) { this.toast('سنووری سوپا پڕە — لە بازاڕ زیادی بکە', 'err'); this.sound.play('error'); return; }
    if (this.gold() < def.cost) { this.toast('زێڕی پێویستت نییە', 'err'); this.sound.play('error'); return; }
    this.disarm();
    this.sel = def; this.makeGhost(def); this.showInfo(def);
    this.world.showZones(!def.wall, !!def.wall);
    this.sound.play('click'); this.refreshDeck();
  }

  deselect() {
    this.sel = null; this.removeGhost(); this.world.showZones(false, false);
    $('unit-info').classList.add('hidden'); this.refreshDeck();
  }

  showInfo(def) {
    if (!def) { $('unit-info').classList.add('hidden'); return; }
    $('unit-info').innerHTML = `<h4>${def.icon} ${def.name}<small>${def.role} · 💰 ${num(def.cost)}</small></h4>${this.statsHtml(def)}<p>${def.desc}</p>${this.bonusLine(def)}`;
    $('unit-info').classList.remove('hidden');
  }

  makeGhost(def) {
    this.removeGhost();
    const m = makeModel(def, 'p'), g = new THREE.Group(), mats = [];
    m.root.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.material.depthWrite = false; mats.push(o.material); } });
    m.root.rotation.y = -Math.PI / 2; g.add(m.root);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(m.r * 1.2, 28), new THREE.MeshBasicMaterial({ color: 0x5cff8a, transparent: true, opacity: 0.35, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.07; g.add(disc);
    if (def.range > 3) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(def.range - 0.15, def.range, 72), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
      if (def.minRange) { const r2 = new THREE.Mesh(new THREE.RingGeometry(def.minRange - 0.1, def.minRange, 48), new THREE.MeshBasicMaterial({ color: 0xff6a6a, transparent: true, opacity: 0.5, depthWrite: false })); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.08; g.add(r2); }
    }
    g.visible = false; this.scene.add(g);
    this.ghost = { g, disc, mats, def };
  }

  removeGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost.g);
    this.ghost.mats.forEach(m => m.dispose());
    this.ghost.g.children.forEach(c => { if (c.isMesh) { c.geometry.dispose(); c.material.dispose(); } });
    this.ghost = null;
  }

  // خاڵی سەر زەوی یان سەر دیوار لە ژێر پەنجە
  pointAt(cx, cy, y = 0) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(this.ndc, this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }
  spotFor(def, cx, cy) {
    const p = this.pointAt(cx, cy, def.wall ? WORLD.WALL_Y : 0);
    if (p && def.wall) p.x = WORLD.GATE_X;
    return p;
  }

  others() { return this.battle ? this.battle.players.filter(u => u.alive) : [this.kingPrev, ...this.placed.map(p => p.unit)]; }

  checkSpot(def, x, z) {
    const others = this.others();
    if (def.wall) {
      const az = Math.abs(z);
      if (az < WORLD.WALL_MIN_Z || az > WORLD.WALL_MAX_Z) return 'بەلیستا تەنها لەسەر دیواری قەڵا دادەنرێت';
      if (others.some(o => o.wall && Math.abs(o.pos.z - z) < 1.4)) return 'ئەم شوێنە پڕە';
      return null;
    }
    if (x < WORLD.DEPLOY_MIN_X || x > WORLD.DEPLOY_MAX_X || Math.abs(z) > WORLD.HALF_Z) return 'تەنها لە ناوچە شینەکەدا دابنێ';
    const r = makeR(def);
    if (others.some(o => !o.wall && Math.hypot(o.pos.x - x, o.pos.z - z) < (o.model.r + r) * 0.85)) return 'ئەم شوێنە پڕە';
    return null;
  }

  placeAt(def, x, z) {
    const err = this.placed.length >= this.cap ? 'سنووری سوپا پڕە' : this.prepGold < def.cost ? 'زێڕی پێویستت نییە' : this.checkSpot(def, x, z);
    if (err) { this.toast(err, 'err'); this.sound.play('error'); return false; }
    this.prepGold -= def.cost;
    const unit = new Unit(def, 'p', x, z, {}, { wall: !!def.wall, rank: this.save.ranks[def.id] });
    this.scene.add(unit.root);
    this.placed.push({ id: def.id, x, z, wall: !!def.wall, unit });
    this.fx.burst('dust', unit.pos); this.sound.play('place');
    this.updatePrepHud();
    if (this.prepGold < def.cost || this.placed.length >= this.cap) this.deselect();
    return true;
  }

  sellAt(x, z) {
    let best = -1, bd = Infinity;
    this.placed.forEach((p, i) => { const d = Math.hypot(p.unit.pos.x - x, p.unit.pos.z - z); if (d < p.unit.model.r + 0.7 && d < bd) { bd = d; best = i; } });
    if (best < 0) return;
    const p = this.placed.splice(best, 1)[0], def = UNITS.find(u => u.id === p.id);
    this.scene.remove(p.unit.root); this.prepGold += def.cost;
    this.fx.burst('spawn', p.unit.pos); this.sound.play('sell');
    this.toast(`${def.name} لابرا +${num(def.cost)} 💰`);
    this.updatePrepHud();
  }

  clearAll(quiet) {
    this.placed.forEach(p => { this.scene.remove(p.unit.root); this.prepGold += UNITS.find(u => u.id === p.id).cost; });
    this.placed = []; this.updatePrepHud();
    if (!quiet) this.sound.play('sell');
  }

  restoreFormation(quiet) {
    const f = this.save.formations[this.level.fkey ?? this.level.id]; if (!f) return;
    this.clearAll(true);
    const lvl = Math.max(this.save.unlocked, this.level.id);
    let ok = 0;
    for (const p of f) {
      const def = UNITS.find(u => u.id === p.id);
      if (!def || def.unlock > lvl || this.prepGold < def.cost || this.placed.length >= this.cap || this.checkSpot(def, p.x, p.z)) continue;
      this.prepGold -= def.cost;
      const unit = new Unit(def, 'p', p.x, p.z, {}, { wall: !!p.wall, rank: this.save.ranks[def.id] }); this.scene.add(unit.root);
      this.placed.push({ id: def.id, x: p.x, z: p.z, wall: !!p.wall, unit }); ok++;
    }
    this.updatePrepHud(); this.sound.play('place');
    if (!quiet || ok < f.length) this.toast(ok < f.length ? `${num(ok)} لە ${num(f.length)} سەرباز گەڕێندرانەوە` : 'ڕیزبەندی پێشوو گەڕێندرایەوە', 'ok');
  }

  resetCam() {
    const narrow = innerWidth / innerHeight < 1.5;
    this.camera.position.set(-6, narrow ? 34 : 27, narrow ? 43 : 34);
    this.controls.target.set(-5, 0, 1); this.controls.update();
  }

  // ==================== شەڕ ====================
  startBattle() {
    if (!this.placed.length) { this.toast('لانیکەم یەک سەرباز دابنێ', 'err'); this.sound.play('error'); return; }
    const form = this.placed.map(({ id, x, z, wall }) => ({ id, x, z, wall }));
    this.save.formations[this.level.fkey ?? this.level.id] = form; Save.save(this.save);
    this.battleArgs = { form, gold: this.prepGold };
    this.beginBattle();
  }

  beginBattle() {
    this.clearPrepUnits(); this.deselect(); this.closeModal();
    if (this.battle) { this.battle.dispose(); this.fx.clear(); }
    if (this.level.endless) this.level = makeEndless(this.save.unlocked, this.level.biome);
    this.slow = null;
    this.battle = new Battle(this, this.level, this.battleArgs.form, this.battleArgs.gold);
    this.mode = 'battle'; this.ending = false;
    $('prep-actions').classList.add('hidden'); $('enemy-preview').classList.add('hidden');
    $('abilities').classList.remove('hidden'); $('king-bar').classList.remove('hidden'); $('btn-speed').classList.remove('hidden');
    $('commands').classList.remove('hidden');
    $('btn-back').textContent = '⏸'; $('btn-speed').textContent = '1×';
    this.renderAbilities(); this.renderCommands(); this.renderDeck(); this.updateBattleHud();
    if (this.level.id <= 3) this.tips([['b1', 'لە کاتی شەڕدا دەتوانیت بە زێڕی کوشتن سەربازی نوێ لە کارتەکانی خوارەوە بنێریت.'], ['b2', 'تواناکانی پاشا لە لای چەپن: بارانی تیر (Q) هەڵبژێرە و شوێنێک دیاری بکە.'],
      ['b3', 'فەرمانەکانی سوپا: 🛡 ڕاوەستان (Z)، ⚔️ هێرش (X) و 🏰 کشانەوە بۆ لای پاشا (C).'], ['b4', 'هەندێک دوژمن کیسەی زێڕ فڕێدەدەن 💰 — پێش ئەوەی ون بێت دەستی لێبدە!']]);
  }

  renderCommands() {
    $('commands').innerHTML = COMMANDS.map(c => `<button class="cmd ${this.battle.stance === c.id ? 'on' : ''}" data-cmd="${c.id}" title="${c.name} — ${c.desc}"><span>${c.icon}</span><b>${c.name}</b><kbd>${c.key}</kbd></button>`).join('');
  }

  command(id) {
    const B = this.battle; if (!B || B.result || B.stance === id) return;
    B.setStance(id); this.renderCommands();
    const c = COMMANDS.find(x => x.id === id); this.toast(`${c.icon} ${c.name}!`, 'ok');
  }

  renderAbilities() {
    $('abilities').innerHTML = this.battle.abil.map(a => `<button class="abil ${a.ready ? '' : 'locked'}" data-ab="${a.id}" title="${a.name} — ${a.ready ? a.desc : 'لە ئاستی ' + num(a.unlock) + ' دەکرێتەوە'}"><span>${a.icon}</span><kbd>${a.key}</kbd></button>`).join('');
  }

  useAbility(id) {
    const B = this.battle; if (!B || B.result) return;
    const a = B.abil.find(x => x.id === id);
    if (!a.ready) { this.toast(`${a.name} لە ئاستی ${num(a.unlock)} دەکرێتەوە`, 'err'); return; }
    if (a.cd > 0) { this.toast(`${a.name} ئامادە نییە (${num(Math.ceil(a.cd))} چرکە)`, 'err'); this.sound.play('error'); return; }
    if (a.targeted) {
      if (this.armed === id) return this.disarm();
      this.deselect(); this.armed = id; this.abRing.visible = false;
      this.toast(`شوێنێک لەسەر مەیدان هەڵبژێرە بۆ ${a.name}`);
    } else if (B.cast(id)) this.toast(`${a.icon} ${a.name}!`, 'ok');
    this.updateBattleHud();
  }
  disarm() { this.armed = null; this.abRing.visible = false; }

  updateBattleHud() {
    const B = this.battle; if (!B) return;
    const L = this.level, alive = B.enemies.filter(e => e.alive).length + B.queue.length;
    $('hud-title').textContent = L.endless ? '♾️ ' + L.name : `${num(L.id)} · ${L.name}`;
    $('hud-sub').textContent = B.waveIdx < 0 ? 'ئامادە بە…' : L.endless ? `شەپۆل ${num(B.waveIdx + 1)} · 👹 ${num(alive)} · 🏆 ${num(this.save.endlessBest || 0)}` : `شەپۆل ${num(B.waveIdx + 1)}/${num(B.waves)} · 👹 ${num(alive)}`;
    $('hud-gold').textContent = '💰 ' + num(Math.floor(B.gold));
    $('hud-cap').textContent = `👥 ${num(B.armyCount())}/${num(B.cap)}`;
    $('hud-cap').classList.toggle('warn', B.armyCount() >= B.cap);
    const kr = Math.max(0, B.king.hp / B.king.maxHp);
    $('king-fill').style.width = (kr * 100) + '%'; $('king-bar').classList.toggle('low', kr < 0.35);
    const boss = B.boss && B.boss.alive ? B.boss : null;
    $('boss-bar').classList.toggle('hidden', !boss);
    if (boss) { $('boss-name').textContent = '☠ ' + boss.def.name; $('boss-fill').style.width = (boss.hp / boss.maxHp * 100) + '%'; }
    const brk = B.state === 'break' && !B.result;
    $('break-box').classList.toggle('hidden', !brk);
    if (brk) {
      $('break-txt').textContent = B.waveIdx < 0 ? `دوژمن دێت لە ${num(Math.ceil(B.timer))} چرکەدا` : `شەپۆلی داهاتوو لە ${num(Math.ceil(B.timer))} چرکەدا`;
      $('btn-early').textContent = B.waveIdx < 0 ? '⚔️ ئێستا' : `⚔️ ئێستا +${num(Math.round(B.timer * 4))}💰`;
    }
    document.querySelectorAll('.abil').forEach(el => {
      const a = B.abil.find(x => x.id === el.dataset.ab);
      el.style.setProperty('--cd', a.cd > 0 ? a.cd / a.max : 0);
      el.classList.toggle('ready', a.ready && a.cd <= 0); el.classList.toggle('armed', this.armed === a.id);
    });
    this.refreshDeck();
  }

  togglePause() { if (!this.battle || this.battle.result) return; this.battle.paused ? this.resume() : this.pause(); }
  pause() {
    if (!this.battle || this.battle.result) return;
    this.battle.paused = true;
    this.modal(`<h2>⏸ وەستان</h2><p>${this.level.name}</p><div class="acts">
      <button class="btn gold" data-m="resume">▶ بەردەوامبوون</button>
      <button class="btn" data-m="restart">↺ دەستپێکردنەوە</button>
      <button class="btn" data-m="prep">🛠 گۆڕینی ڕیزبەندی</button>
      <button class="btn danger" data-m="map">🏳️ وازهێنان</button></div>`, {
      resume: () => this.resume(), restart: () => this.beginBattle(), prep: () => this.startPrep(this.level, true), map: () => this.showMap()
    }, () => this.resume());
  }
  resume() { this.closeModal(); if (this.battle) this.battle.paused = false; }

  setSpeed(s) { if (!this.battle) return; this.battle.speed = s; $('btn-speed').textContent = num(s) + '×'; }

  onBattleEnd(res) {
    if (this.ending) return; this.ending = true;
    this.disarm(); this.deselect();
    const B = this.battle;
    setTimeout(() => { if (this.battle === B) this.showResults(res); }, res === 'win' ? 2600 : 1500);
  }

  showResults(res) {
    const B = this.battle, L = this.level, S = this.save;
    if (!B) return;
    if (L.endless) return this.showEndlessResults(B);
    const win = res === 'win', first = !S.stars[L.id];
    let stars = 0, reward, unlockedUnits = [], unlockedAb = [];
    if (win) {
      stars = B.stars();
      reward = Math.round(L.reward * (first ? 1 : 0.5)) + 30 * stars + Math.floor(B.gold * 0.25);
      S.stars[L.id] = Math.max(S.stars[L.id] || 0, stars);
      const before = S.unlocked; S.unlocked = Math.max(S.unlocked, Math.min(LEVELS.length, L.id + 1));
      unlockedUnits = UNITS.filter(u => u.unlock > before && u.unlock <= S.unlocked);
      unlockedAb = ABILITIES.filter(a => a.unlock > before && a.unlock <= S.unlocked);
      this.sound.play('win'); for (let i = 0; i < stars; i++) setTimeout(() => this.sound.play('star'), 500 + i * 300);
      if (unlockedUnits.length) setTimeout(() => this.sound.play('unlock'), 1500);
    } else { reward = Math.floor(B.goldEarned * 0.2); this.sound.play('lose'); }
    S.gold += reward; Save.save(S);
    const next = LEVELS[L.id];
    const final = win && L.id === LEVELS.length;
    const unlockHtml = unlockedUnits.map(u => `<div class="unlock"><img src="${this.pics[u.id]}" alt=""><div><b>یەکەی نوێ: ${u.name}</b><p>${u.desc}</p></div></div>`).join('')
      + unlockedAb.map(a => `<div class="unlock"><div class="ic" style="font-size:34px;width:56px;text-align:center">${a.icon}</div><div><b>توانای نوێ: ${a.name}</b><p>${a.desc}</p></div></div>`).join('');
    this.modal(`<h2 class="${win ? 'win' : 'lose'}">${final ? '👑 ئیمپراتۆریەت پارێزرا!' : win ? '🎉 سەرکەوتن!' : '💀 شکست'}</h2>
      ${win ? `<div class="stars">${[0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${0.4 + i * 0.3}s">★</i>`).join('')}</div>` : `<p>پاشا کەوت… سوپاکەت بەهێزتر بکە و هەوڵبدەرەوە.</p>`}
      <div class="rows">
        <div><span>💀 دوژمنی کوژراو</span><b>${num(B.kills)}</b></div>
        <div><span>🛡 سەربازی لەدەستچوو</span><b>${num(B.lost)}</b></div>
        ${win ? `<div><span>❤️ خوێنی پاشا</span><b>${num(Math.round(B.king.hp / B.king.maxHp * 100))}٪</b></div>` : ''}
        ${B.bestStreak >= 5 ? `<div><span>🔥 باشترین زنجیرە</span><b>×${num(B.bestStreak)}</b></div>` : ''}
        <div><span>💰 خەڵات</span><b>+${num(reward)}</b></div>
      </div>${unlockHtml}
      <div class="acts">
        ${win && next ? `<button class="btn gold" data-m="next">ئاستی داهاتوو ⟵</button>` : ''}
        <button class="btn ${win ? '' : 'gold'}" data-m="retry">↺ ${win ? 'دووبارە' : 'هەوڵبدەرەوە'}</button>
        ${win ? '' : `<button class="btn" data-m="shop">🛡️ بەهێزکردنی سوپا</button>`}
        <button class="btn" data-m="map">🗺 نەخشە</button></div>`, {
      next: () => this.startPrep(next), retry: () => this.startPrep(L, true), shop: () => { this.shopFrom = 'map'; this.showShop(); }, map: () => this.showMap()
    });
  }

  showEndlessResults(B) {
    const S = this.save, L = this.level, waves = B.wavesCleared();
    const reward = waves * 30 + Math.floor(B.goldEarned * 0.25);
    const record = waves > (S.endlessBest || 0);
    if (record) S.endlessBest = waves;
    S.gold += reward; Save.save(S);
    this.sound.play(record && waves ? 'win' : 'lose');
    this.modal(`<h2 class="${record ? 'win' : 'lose'}">${record && waves ? '🏆 ڕیکۆردی نوێ!' : '💀 قەڵا کەوت'}</h2>
      <p>${num(waves)} شەپۆلت ڕاگرت${record ? '' : ` · باشترین: ${num(S.endlessBest)}`}</p>
      <div class="rows">
        <div><span>🌊 شەپۆلی تێپەڕێندراو</span><b>${num(waves)}</b></div>
        <div><span>💀 دوژمنی کوژراو</span><b>${num(B.kills)}</b></div>
        <div><span>🛡 سەربازی لەدەستچوو</span><b>${num(B.lost)}</b></div>
        ${B.bestStreak >= 5 ? `<div><span>🔥 باشترین زنجیرە</span><b>×${num(B.bestStreak)}</b></div>` : ''}
        <div><span>💰 خەڵات</span><b>+${num(reward)}</b></div>
      </div>
      <div class="acts">
        <button class="btn gold" data-m="retry">↺ هەوڵبدەرەوە</button>
        <button class="btn" data-m="shop">🛡️ بازاڕ</button>
        <button class="btn" data-m="menu">🏠 مێنیو</button></div>`, {
      retry: () => this.startPrep(L, true), shop: () => { this.shopFrom = 'menu'; this.showShop(); }, menu: () => this.showMenu()
    });
  }

  clearPrepUnits() {
    this.placed.forEach(p => this.scene.remove(p.unit.root)); this.placed = [];
    if (this.kingPrev) { this.scene.remove(this.kingPrev.root); this.kingPrev = null; }
  }

  // دەرچوون لە مەیدان (ئامادەکاری یان شەڕ)
  leaveField() {
    this.clearPrepUnits(); this.deselect(); this.disarm(); this.closeModal(); this.tipQueue = []; $('tip').classList.add('hidden'); this.slow = null;
    if (this.battle) { this.battle.dispose(); this.battle = null; }
    this.fx.clear(); this.controls.enabled = false;
  }

  // ==================== دەستلێدان ====================
  bindInput() {
    const c = $('c');
    c.addEventListener('pointerdown', e => { this.down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button }; });
    c.addEventListener('pointermove', e => this.hover(e.clientX, e.clientY));
    c.addEventListener('pointerup', e => {
      const d = this.down; this.down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9 || performance.now() - d.t > 600) return;
      if (d.b === 2) { if (this.mode === 'prep') { const p = this.pointAt(e.clientX, e.clientY); if (p) this.sellAt(p.x, p.z); } else { this.deselect(); this.disarm(); } }
      else if (d.b === 0) { this.hover(e.clientX, e.clientY); this.tap(e.clientX, e.clientY); }
    });
    c.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerdown', () => this.sound.unlock());
  }

  hover(x, y) {
    if (this.ghost) {
      const p = this.spotFor(this.ghost.def, x, y);
      if (p) {
        this.ghost.g.position.copy(p); this.ghost.g.visible = true;
        this.ghost.disc.material.color.setHex(this.checkSpot(this.ghost.def, p.x, p.z) ? 0xff5a5a : 0x5cff8a);
      }
    }
    if (this.armed) {
      const p = this.pointAt(x, y);
      if (p) { this.abRing.position.set(p.x, 0.1, p.z); this.abRing.visible = true; }
    }
  }

  tap(x, y) {
    if (this.mode === 'prep') {
      if (this.sel) { const p = this.spotFor(this.sel, x, y); if (p) this.placeAt(this.sel, p.x, p.z); }
      else { const p = this.pointAt(x, y); if (p) this.sellAt(p.x, p.z); }
    } else if (this.mode === 'battle' && this.battle && !this.battle.result && !this.battle.paused) {
      if (!this.armed && this.battle.collectAt(x, y, this.camera)) { this.updateBattleHud(); return; }
      if (this.armed) {
        const p = this.pointAt(x, y);
        if (p && this.battle.cast(this.armed, p)) this.disarm();
        this.updateBattleHud();
      } else if (this.sel) {
        const p = this.spotFor(this.sel, x, y); if (!p) return;
        const err = this.checkSpot(this.sel, p.x, p.z) || this.battle.deploy(this.sel, p.x, p.z, !!this.sel.wall);
        if (err) { this.toast(err, 'err'); this.sound.play('error'); }
        else if (this.battle.gold < this.sel.cost || this.battle.armyCount() >= this.battle.cap) this.deselect();
        this.updateBattleHud();
      }
    }
  }

  bindKeys() {
    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (this.mode === 'battle') {
        if (e.code === 'Space') { e.preventDefault(); this.togglePause(); }
        else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') this.setSpeed(+e.code.slice(-1));
        else if (e.code === 'KeyQ') this.useAbility('rain');
        else if (e.code === 'KeyW') this.useAbility('heal');
        else if (e.code === 'KeyE') this.useAbility('freeze');
        else if (e.code === 'KeyZ') this.command('hold');
        else if (e.code === 'KeyX') this.command('charge');
        else if (e.code === 'KeyC') this.command('retreat');
        else if (e.code === 'Escape') { if (this.armed || this.sel) { this.disarm(); this.deselect(); } else this.togglePause(); }
      } else if (this.mode === 'prep') {
        if (e.code === 'Escape') this.deselect();
        else if (e.code === 'Enter') this.startBattle();
      }
    });
  }

  bindDom() {
    const acts = { endless: () => this.startEndless(), map: () => this.showMap(), shop: () => this.showShop(), settings: () => this.showSettings(), menu: () => this.showMenu(), back: () => this.shopFrom === 'map' ? this.showMap() : this.showMenu() };
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { this.sound.play('click'); acts[b.dataset.act](); }));
    $('chapters').addEventListener('click', e => { const n = e.target.closest('[data-lv]'); if (n && !n.disabled) { this.sound.play('click'); this.startPrep(LEVELS[+n.dataset.lv - 1], true); } });
    document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { this.shopTab = t.dataset.tab; this.sound.play('click'); this.renderShop(); }));
    $('shop-list').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (b) this.buy(b.dataset.buy); const r = e.target.closest('[data-rank]'); if (r) this.rankUp(r.dataset.rank); });
    $('commands').addEventListener('click', e => { const b = e.target.closest('[data-cmd]'); if (b) this.command(b.dataset.cmd); });
    $('set-sfx').addEventListener('change', e => { this.save.settings.sfx = e.target.checked; this.sound.setSfx(e.target.checked); Save.save(this.save); });
    $('set-music').addEventListener('change', e => { this.save.settings.music = e.target.checked; this.sound.setMusic(e.target.checked); Save.save(this.save); });
    document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => this.setQuality(b.dataset.q)));
    $('btn-reset').addEventListener('click', () => this.modal(`<h2 class="lose">سڕینەوەی پێشکەوتن؟</h2><p>هەموو ئاست، ئەستێرە، زێڕ و بەهێزکردنەکان دەسڕێنەوە. ئەمە ناگەڕێتەوە.</p><div class="acts"><button class="btn danger" data-m="yes">بەڵێ، بیسڕەوە</button><button class="btn" data-m="no">نەخێر</button></div>`,
      { yes: () => { Save.reset(); this.save = Save.def(); Save.save(this.save); this.closeModal(); this.toast('پێشکەوتن سڕایەوە', 'ok'); this.showMenu(); }, no: () => this.closeModal() }));
    $('btn-back').addEventListener('click', () => { this.sound.play('click'); this.mode === 'battle' ? this.pause() : this.showMap(); });
    $('btn-cam').addEventListener('click', () => this.resetCam());
    $('btn-speed').addEventListener('click', () => { if (this.battle) this.setSpeed(this.battle.speed % 3 + 1); });
    $('btn-fight').addEventListener('click', () => this.startBattle());
    $('btn-restore').addEventListener('click', () => this.restoreFormation());
    $('btn-clear').addEventListener('click', () => this.clearAll());
    $('btn-early').addEventListener('click', () => { const b = this.battle && this.battle.callEarly(); if (b) this.toast(`+${num(b)} 💰 بۆ ئازایەتی`, 'ok'); this.updateBattleHud(); });
    const deck = $('deck');
    deck.addEventListener('click', e => { const c = e.target.closest('[data-u]'); if (c) this.select(UNITS.find(u => u.id === c.dataset.u)); });
    deck.addEventListener('mouseover', e => { const c = e.target.closest('[data-u]'); if (c) this.showInfo(UNITS.find(u => u.id === c.dataset.u)); });
    deck.addEventListener('mouseleave', () => this.showInfo(this.sel));
    $('abilities').addEventListener('click', e => { const b = e.target.closest('[data-ab]'); if (b) this.useAbility(b.dataset.ab); });
    $('tip-ok').addEventListener('click', () => this.nextTip());
    $('modal').addEventListener('click', e => {
      const b = e.target.closest('[data-m]');
      if (b && this.modalActs && this.modalActs[b.dataset.m]) { this.sound.play('click'); this.modalActs[b.dataset.m](); }
      else if (e.target.id === 'modal' && this.modalDismiss) this.modalDismiss();
    });
  }

  // ==================== ڕووکاری گشتی ====================
  modal(html, acts, dismiss) { $('modal-card').innerHTML = html; this.modalActs = acts; this.modalDismiss = dismiss; $('modal').classList.remove('hidden'); }
  closeModal() { $('modal').classList.add('hidden'); this.modalActs = null; this.modalDismiss = null; }

  toast(msg, type = '') {
    const box = $('toasts');
    while (box.children.length > 2) box.firstChild.remove();
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
    setTimeout(() => t.remove(), 2300);
  }

  banner(a, b) {
    const el = $('banner'); el.querySelector('b').textContent = a; el.querySelector('span').textContent = b || '';
    el.querySelector('span').style.display = b ? '' : 'none';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  tips(list) { this.tipQueue = list.filter(([k]) => !this.save.tips[k]); this.nextTip(true); }
  nextTip(first) {
    if (!first && this.curTip) { this.save.tips[this.curTip] = true; Save.save(this.save); }
    const t = this.tipQueue.shift();
    if (!t) { this.curTip = null; $('tip').classList.add('hidden'); return; }
    this.curTip = t[0]; $('tip-txt').textContent = t[1]; $('tip').classList.remove('hidden');
  }
}

function makeR(def) { const k = def.look.kind; return UNIT_SCALE * (k === 'elephant' ? 1.5 : k === 'golem' ? 1.0 : k === 'rider' ? 0.8 : k === 'trebuchet' ? 1.4 : k === 'catapult' ? 1.1 : k === 'ballista' ? 0.8 : 0.45); }
