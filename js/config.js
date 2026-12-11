// ============================================================
// CONFIG — هەموو داتای یاری: جیهان، سەرباز، دوژمن، ئاست، بازاڕ، ژینگە
// ============================================================

// قەڵا لە لای ڕاستە (x گەورە)، دوژمن لە لای چەپەوە دێت (x بچووک)
export const WORLD = {
  GATE_X: 20,          // دیواری پێشەوەی قەڵا
  KING_X: 16.5,        // شوێنی پاشا (لەبەردەم دەروازە)
  WALL_Y: 3.6,         // بەرزی سەر دیوار
  WALL_MIN_Z: 5.4,     // سەر دیوار: |z| لە نێوان ئەم دوانەدا
  WALL_MAX_Z: 13,
  DEPLOY_MIN_X: -8,    // ناوچەی دانانی سەرباز
  DEPLOY_MAX_X: 18,
  HALF_Z: 13,
  SPAWN_X: -42,
  SPAWN_HALF_Z: 10,
  ALERT_R: 10          // دوژمن لەم دووریەی پاشا بێت، هەموو پیادەکان دێنە پێشەوە
};

export const BIOMES = {
  grass:  { name:'دەشتە سەوزەکان', icon:'🌿', skyTop:0x3f7fd0, skyHor:0xcfe5f0, fog:0xbfd8e6, fogNear:70, fogFar:230,
            gA:0x5b9a3a, gB:0x86b84c, road:0xa48660, hill:0x4a7a30, hemiSky:0xd6e8ff, hemiGround:0x5a6b3a, hemi:1.1,
            sun:0xfff0d4, sunI:2.6, sunPos:[-30,60,40], stone:0xb9b2a5, roof:0x2a4f9e, tree:'oak', weather:'pollen', night:false, grass:0x5f9e3c },
  desert: { name:'بیابانی زێڕین', icon:'🏜️', skyTop:0x4b8fd6, skyHor:0xf2dcae, fog:0xe9d2a5, fogNear:70, fogFar:220,
            gA:0xd8b274, gB:0xe8c98e, road:0xbd9258, hill:0xcf9f5f, hemiSky:0xffefd2, hemiGround:0xb08a50, hemi:1.15,
            sun:0xffe2b0, sunI:2.9, sunPos:[-20,55,30], stone:0xd6b98a, roof:0x9e3a2a, tree:'palm', weather:'dust', night:false, grass:0xb59a52 },
  snow:   { name:'چیا بەفراوییەکان', icon:'❄️', skyTop:0x6d8fbf, skyHor:0xe4ecf5, fog:0xd9e3ee, fogNear:55, fogFar:190,
            gA:0xe9eff6, gB:0xd6e0ec, road:0xa9b2bd, hill:0xf4f7fb, hemiSky:0xe6f0ff, hemiGround:0x8a98a8, hemi:1.2,
            sun:0xe9f1ff, sunI:2.1, sunPos:[-35,45,30], stone:0xa7b1bd, roof:0x3a4a66, tree:'pine', weather:'snow', night:false, grass:0x8fa38a },
  night:  { name:'شەوی تاریک', icon:'🌙', skyTop:0x070b22, skyHor:0x26336a, fog:0x1a2448, fogNear:50, fogFar:170,
            gA:0x34502c, gB:0x42603a, road:0x6a5a42, hill:0x26381f, hemiSky:0x7d8fe0, hemiGround:0x2a3a28, hemi:1.5,
            sun:0xaabdff, sunI:1.7, sunPos:[30,50,-20], stone:0x6b6e7e, roof:0x3a2a5e, tree:'dead', weather:'fireflies', night:true, grass:0x2e4a26 }
};

// tags: infantry, ranged, cavalry, beast, siege, support, armored
export const UNITS = [
  { id:'swordsman', name:'شمشێرزەن', icon:'🗡️', role:'پیادە', tags:['infantry'], cost:60, hp:120, dmg:14, range:1.7, speed:3.0, rate:1.0, unlock:1,
    look:{kind:'human', tunic:0x2f6fd6, helm:'cap', weapon:'sword', shield:'round'}, desc:'بەرگریکاری هاوسەنگ. لە پێشەوە دایبنێ بۆ ڕاگرتنی دوژمن.' },
  { id:'archer', name:'تیرهاوێژ', icon:'🏹', role:'دوورهاوێژ', tags:['ranged'], cost:50, hp:50, dmg:11, range:12, speed:2.8, rate:1.2, unlock:1, proj:'arrow',
    look:{kind:'human', tunic:0x3b8f4a, helm:'hood', weapon:'bow'}, desc:'لە دوورەوە تیر دەهاوێژێت. لە پشت پیادەکان باشترە.' },
  { id:'spearman', name:'ڕمهەڵگر', icon:'🔱', role:'دژە-سوار', tags:['infantry'], cost:70, hp:105, dmg:13, range:2.5, speed:2.8, rate:1.1, unlock:2, bonus:{cavalry:2.4, beast:1.8},
    look:{kind:'human', tunic:0x1f8f8a, helm:'cap', weapon:'spear', shield:'tall'}, desc:'زیانی زۆر لە ئەسپ سوار و فیل دەدات.' },
  { id:'ballista', name:'بەلیستای دیوار', icon:'🏰', role:'دیوار', tags:['siege'], cost:85, hp:90, dmg:22, range:18, speed:0, rate:1.7, unlock:3, proj:'bolt', wall:true, pierce:true,
    look:{kind:'ballista'}, desc:'تەنها لەسەر دیواری قەڵا دادەنرێت. تیری قورس، زرێ دەبڕێت.' },
  { id:'cavalry', name:'ئەسپ سوار', icon:'🐎', role:'سوار', tags:['cavalry'], cost:130, hp:170, dmg:20, range:2.2, speed:6.5, rate:1.0, unlock:4, charge:true, bonus:{ranged:2.2, siege:2},
    look:{kind:'rider', tunic:0xd9822b, helm:'plume', weapon:'lance', mount:0x7a4a2a}, desc:'زۆر خێرا. تیرهاوێژ و مەنجەنیقی دوژمن لەناو دەبات.' },
  { id:'crossbow', name:'کرۆسبۆ', icon:'🎯', role:'دوورهاوێژ', tags:['ranged'], cost:100, hp:60, dmg:26, range:14, speed:2.6, rate:2.0, unlock:5, proj:'bolt', pierce:true,
    look:{kind:'human', tunic:0x7d4b2a, helm:'cap', weapon:'crossbow'}, desc:'لێدانی بەهێز کە زرێ دەبڕێت. باش دژی زرێپۆشەکان.' },
  { id:'priest', name:'کاهین', icon:'✨', role:'پاڵپشت', tags:['support'], cost:120, hp:60, dmg:0, heal:16, range:7, speed:2.6, rate:1.8, unlock:6,
    look:{kind:'human', tunic:0xeeeadf, helm:'mitre', weapon:'staff', orb:0xffd76a}, desc:'سەربازە بریندارەکانی دەوروبەری چاک دەکاتەوە.' },
  { id:'catapult', name:'مەنجەنیق', icon:'🪨', role:'گەمارۆ', tags:['siege'], cost:170, hp:90, dmg:46, range:22, minRange:5, speed:1.2, rate:4.0, splash:3, unlock:7, proj:'stone',
    look:{kind:'catapult'}, desc:'بەردی گەورە دەهاوێژێت و کۆمەڵی دوژمن پێکەوە دەپێکێت.' },
  { id:'berserker', name:'بێرسێرک', icon:'🪓', role:'پیادە', tags:['infantry'], cost:120, hp:150, dmg:22, range:1.8, speed:4.0, rate:0.8, unlock:8, rage:true,
    look:{kind:'human', tunic:0x8a3b12, helm:'horned', weapon:'greataxe'}, desc:'هەتا بریندارتر بێت، توندتر لێدەدات.' },
  { id:'paladin', name:'پاڵەوان', icon:'⚜️', role:'زرێپۆش', tags:['infantry','armored'], cost:180, hp:280, dmg:18, range:1.8, speed:2.6, rate:1.1, armor:0.35, unlock:10,
    look:{kind:'human', tunic:0xc9ced6, helm:'great', weapon:'mace', shield:'kite', metal:true}, desc:'زرێی قورس، ٣٥٪ی زیان کەم دەکاتەوە.' },
  { id:'mage', name:'جادووگەر', icon:'🔮', role:'جادوو', tags:['ranged'], cost:190, hp:55, dmg:34, range:14, speed:2.4, rate:2.6, splash:2.4, pierce:true, unlock:12, proj:'magic',
    look:{kind:'human', tunic:0x5b3fa8, helm:'wizard', weapon:'staff', orb:0xb784ff}, desc:'گۆی جادوویی دەتەقێنێتەوە لەناو ڕیزی دوژمن.' },
  { id:'ninja', name:'نینجا', icon:'🥷', role:'کوشەر', tags:['infantry'], cost:150, hp:90, dmg:32, range:1.6, speed:7.5, rate:0.7, prefer:'ranged', unlock:14,
    look:{kind:'human', tunic:0x23252e, helm:'mask', weapon:'dagger'}, desc:'یەکسەر بەرەو تیرهاوێژ و جادووگەری دوژمن دەچێت.' },
  { id:'elephant', name:'فیلی جەنگی', icon:'🐘', role:'دڕندە', tags:['beast'], cost:280, hp:560, dmg:34, range:2.8, speed:2.0, rate:1.8, cleave:2.6, charge:true, unlock:16,
    look:{kind:'elephant', tunic:0x2f6fd6}, desc:'کۆمەڵی دوژمن پێکەوە دەپلیشێنێتەوە.' },
  { id:'trebuchet', name:'تربوشێت', icon:'☄️', role:'گەمارۆ', tags:['siege'], cost:300, hp:100, dmg:95, range:28, minRange:7, speed:0.9, rate:6.0, splash:4.5, unlock:19, proj:'boulder',
    look:{kind:'trebuchet'}, desc:'دوورترین و بەهێزترین چەکی گەمارۆ.' },
  { id:'golem', name:'گۆلێمی بەرد', icon:'🗿', role:'زرێپۆش', tags:['armored'], cost:360, hp:900, dmg:30, range:2.0, speed:1.4, rate:1.6, armor:0.4, cleave:1.8, unlock:23,
    look:{kind:'golem', glow:0x5ec8ff}, desc:'دیوارێکی زیندوو. زۆر بەهێز بەڵام هێواش.' },
  { id:'dragonKnight', name:'ئەژدیها سوار', icon:'🐉', role:'سوار', tags:['cavalry'], cost:450, hp:420, dmg:42, range:2.6, speed:6.0, rate:0.9, cleave:1.8, charge:true, unlock:27, bonus:{all:1.2},
    look:{kind:'rider', tunic:0x6a1b9a, helm:'crown', weapon:'lance', mount:0x1e1e24, wings:true}, desc:'باشترین سواری ئیمپراتۆریەت.' }
];

export const KING = { id:'king', name:'پاشا', icon:'👑', tags:['infantry'], hp:600, dmg:28, range:2.0, speed:3.0, rate:0.9, cleave:1.6,
  look:{kind:'human', tunic:0x6b1f8f, helm:'crown', weapon:'sword', shield:'kite', scale:1.25} };

export const ENEMIES = [
  { id:'e_grunt', name:'چەتە', tags:['infantry'], hp:55, dmg:8, range:1.6, speed:2.7, rate:1.0, reward:5, pts:4, from:1,
    look:{kind:'human', tunic:0x6b4a2b, helm:'none', weapon:'club'} },
  { id:'e_sword', name:'جەنگاوەر', tags:['infantry'], hp:95, dmg:12, range:1.7, speed:2.6, rate:1.0, reward:8, pts:7, from:1,
    look:{kind:'human', tunic:0x7a1c1c, helm:'cap', weapon:'sword', shield:'round'} },
  { id:'e_archer', name:'تیرهاوێژ', tags:['ranged'], hp:42, dmg:9, range:11, speed:2.6, rate:1.3, reward:8, pts:6, from:2, proj:'arrow',
    look:{kind:'human', tunic:0x4a2a1a, helm:'hood', weapon:'bow'} },
  { id:'e_raider', name:'سواری تاڵانچی', tags:['cavalry'], hp:130, dmg:15, range:2.1, speed:6.0, rate:1.0, charge:true, reward:14, pts:11, from:4,
    look:{kind:'rider', tunic:0x5a1010, helm:'cap', weapon:'sword', mount:0x3b2a22} },
  { id:'e_shield', name:'قەڵغانبەند', tags:['infantry','armored'], hp:180, dmg:10, range:1.7, speed:2.1, rate:1.1, armor:0.4, reward:15, pts:12, from:5,
    look:{kind:'human', tunic:0x3d3d44, helm:'great', weapon:'sword', shield:'tower', metal:true} },
  { id:'e_berserk', name:'دڕندە', tags:['infantry'], hp:150, dmg:20, range:1.8, speed:3.7, rate:0.8, reward:15, pts:12, from:7, rage:true,
    look:{kind:'human', tunic:0x5e2a0a, helm:'horned', weapon:'greataxe'} },
  { id:'e_catapult', name:'مەنجەنیقی دوژمن', tags:['siege'], hp:110, dmg:36, range:20, minRange:4, speed:1.3, rate:4.5, splash:2.6, reward:22, pts:16, from:9, proj:'stone',
    look:{kind:'catapult'} },
  { id:'e_mage', name:'جادووگەری ڕەش', tags:['ranged'], hp:60, dmg:24, range:13, speed:2.3, rate:2.6, splash:2, pierce:true, reward:20, pts:15, from:11, proj:'magic',
    look:{kind:'human', tunic:0x2a0a3a, helm:'wizard', weapon:'staff', orb:0x7dff6a} },
  { id:'e_assassin', name:'سێبەر', tags:['infantry'], hp:75, dmg:28, range:1.6, speed:7.0, rate:0.7, prefer:'ranged', reward:18, pts:13, from:13,
    look:{kind:'human', tunic:0x15151c, helm:'mask', weapon:'dagger'} },
  { id:'e_elephant', name:'فیلی دوژمن', tags:['beast'], hp:620, dmg:30, range:2.8, speed:1.8, rate:1.8, cleave:2.6, charge:true, reward:40, pts:38, from:15,
    look:{kind:'elephant', tunic:0x8a1a1a} },
  { id:'e_golem', name:'گۆلێمی تاریک', tags:['armored'], hp:980, dmg:32, range:2.0, speed:1.3, rate:1.7, armor:0.35, cleave:1.8, reward:60, pts:60, from:20,
    look:{kind:'golem', glow:0xff5533} },
  { id:'e_warlord', name:'سەرکردەی جەنگ', tags:['infantry','armored'], hp:2400, dmg:48, range:2.2, speed:2.0, rate:1.1, armor:0.2, cleave:2.2, reward:220, pts:0, boss:true,
    look:{kind:'human', tunic:0x3a0606, helm:'horned', weapon:'greataxe', scale:1.7, metal:true} },
  { id:'e_titan', name:'تایتانی تاریکی', tags:['armored'], hp:4200, dmg:60, range:2.8, speed:1.5, rate:1.4, armor:0.3, cleave:3.2, reward:400, pts:0, boss:true,
    look:{kind:'golem', glow:0xb84bff, scale:1.9} }
];

export const UPGRADES = [
  { id:'kingHp',   name:'خوێنی پاشا',     icon:'❤️', desc:'+١٥٪ خوێنی پاشا بۆ هەر ئاستێک',          base:120, max:10 },
  { id:'kingDmg',  name:'هێزی پاشا',      icon:'👑', desc:'+١٥٪ زیانی پاشا بۆ هەر ئاستێک',          base:120, max:10 },
  { id:'armyHp',   name:'زرێی سوپا',      icon:'🛡️', desc:'+٦٪ خوێنی هەموو سەربازەکان',             base:150, max:10 },
  { id:'armyDmg',  name:'تیژکردنی چەک',   icon:'⚔️', desc:'+٦٪ زیانی هەموو سەربازەکان',             base:150, max:10 },
  { id:'warChest', name:'گەنجینەی جەنگ',  icon:'💰', desc:'+٦٠ زێڕ بۆ ئامادەکاری لە هەموو ئاستێک',   base:180, max:10 },
  { id:'bounty',   name:'خەڵاتی کوشتن',   icon:'🪙', desc:'+١٠٪ زێڕ لە هەر دوژمنێک لە شەڕدا',        base:160, max:8 },
  { id:'unitCap',  name:'سوپای گەورەتر',  icon:'👥', desc:'+٢ سنووری ژمارەی سەرباز',                 base:220, max:6 },
  { id:'spell',    name:'جادووی پاشا',    icon:'🔥', desc:'+١٥٪ هێزی تواناکان و -٦٪ کاتی چاوەڕوانی', base:200, max:8 },
  { id:'crit',     name:'لێدانی کوشندە',  icon:'💥', desc:'+٣٪ دەرفەتی لێدانی دووقات',               base:170, max:8 },
  { id:'regen',    name:'چاکبوونەوە',     icon:'💚', desc:'سەربازەکان لە کاتی شەڕدا هێدی هێدی چاک دەبنەوە', base:240, max:5 },
  { id:'towers',   name:'تیرهاوێژانی بورج', icon:'🗼', desc:'بورجەکانی قەڵا خۆیان تیر دەهاوێژن. ئاستی ٣ بە دواوە: ٤ بورج', base:200, max:6 }
];

// پلەی یەکەکان: ★ → ★★ → ★★★ (هەر پلەیەک +٢٥٪ خوێن و زیان)
export const MAX_RANK = 3;
export const rankCost = (u, r) => u.cost * (r === 1 ? 4 : 10);
export const rankMul = r => 1 + 0.25 * ((r || 1) - 1);

export const COMMANDS = [
  { id:'hold',    name:'ڕاوەستان', icon:'🛡', key:'Z', desc:'هەر سەربازێک لە شوێنی خۆی بەرگری دەکات' },
  { id:'charge',  name:'هێرش',     icon:'⚔️', key:'X', desc:'هەمووان بەرەو دوژمن هێرش دەبەن' },
  { id:'retreat', name:'کشانەوە',  icon:'🏰', key:'C', desc:'هەمووان دەگەڕێنەوە بۆ لای پاشا' }
];
export const upgradeCost = (u, lvl) => Math.round(u.base * Math.pow(1.55, lvl));

export const ABILITIES = [
  { id:'rain',   name:'بارانی تیر',   icon:'🏹', key:'Q', cd:22, unlock:1, targeted:true, radius:5.5, desc:'شوێنێک هەڵبژێرە، تیر لە ئاسمانەوە دەبارێت' },
  { id:'heal',   name:'نوێژی چاکبوونەوە', icon:'💚', key:'W', cd:34, unlock:4, desc:'هەموو سەربازەکانت ٤٠٪ چاک دەبنەوە' },
  { id:'freeze', name:'سەهۆڵبەندان',   icon:'❄️', key:'E', cd:42, unlock:8, desc:'هەموو دوژمنەکان ٤ چرکە دەیبەستێت' }
];

export const BASE_CAP = 12;

// ژمارەی کوردی (٠١٢٣...)
export const num = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

const LEVEL_NAMES = ['یەکەم هێرش','تیرهاوێژانی دارستان','دیوارەکان بپارێزە','سوارانی تۆز','سەرکردەی چەتەکان','دۆڵی گوڵ','پردی کۆن','کۆتایی دەشت',
  'لمی سوور','خانی کاروان','جادووی بیابان','باگەردەلوول','سێبەرەکان','دوایین کانی','فیلەکانی ڕۆژهەڵات','دەروازەی لم',
  'یەکەم بەفر','چیای سپی','ڕێگای سەهۆڵ','گۆلێمەکان دێن','زریانی بەفر','قەڵای سەهۆڵ','گەردەنەی گورگ','کۆتایی زستان',
  'شەوی ڕەش','مانگی سوور','سوپای سێبەر','دوایین چرا','بەرەبەیان نزیکە','تایتانی تاریکی'];

export const CHAPTERS = [
  { biome:'grass', from:1, to:8 }, { biome:'desert', from:9, to:16 },
  { biome:'snow', from:17, to:24 }, { biome:'night', from:25, to:30 }
];

function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeLevel(n){
  const r = rng(n * 7919 + 13);
  const biome = CHAPTERS.find(c => n >= c.from && n <= c.to).biome;
  const waveCount = Math.min(3 + Math.floor((n - 1) / 5), 6);
  const allPool = ENEMIES.filter(e => !e.boss && e.from <= n);
  const total = 50 + n * 30 + Math.pow(n, 1.3) * 4;
  const waves = [];
  for (let w = 0; w < waveCount; w++) {
    // شەپۆلی یەکەم دوژمنی قورسی تێدا نییە
    const pool = w === 0 ? allPool.filter(e => e.pts <= 16) : allPool;
    const share = (0.6 + 0.8 * (waveCount > 1 ? w / (waveCount - 1) : 1)) / waveCount;
    let left = total * share;
    const groups = [];
    let guard = 0;
    while (left > 2 && guard++ < 40) {
      // جۆرە نوێکان زیاتر دەردەکەون، چەتە کەمتر
      const weights = pool.map(e => e.id === 'e_grunt' ? Math.max(0.25, 1.6 - n * 0.08) : (n - e.from < 3 ? 1.8 : 1));
      let pick = r() * weights.reduce((a, b) => a + b, 0), type = pool[0];
      for (let i = 0; i < pool.length; i++) { pick -= weights[i]; if (pick <= 0) { type = pool[i]; break; } }
      const count = Math.max(1, Math.min(Math.floor(left / type.pts), 1 + Math.floor(r() * 4)));
      groups.push({ type: type.id, count });
      left -= count * type.pts;
    }
    if (n % 5 === 0 && w === waveCount - 1) groups.push({ type: n >= 25 ? 'e_titan' : 'e_warlord', count: 1 });
    waves.push(groups);
  }
  return {
    id: n, name: LEVEL_NAMES[n - 1] || `ئاستی ${n}`, biome, waves,
    budget: 260 + n * 60, reward: 120 + n * 40,
    hpScale: 1 + (n - 1) * 0.02, dmgScale: 1 + (n - 1) * 0.012,
    boss: n % 5 === 0
  };
}

export const LEVELS = Array.from({ length: 30 }, (_, i) => makeLevel(i + 1));

// ---------------- بەرگری بێکۆتایی ----------------
export const ENDLESS_UNLOCK = 6;
export function endlessWave(w) {
  const L = LEVELS[Math.min(29, 1 + Math.floor(w * 1.2))];
  const base = L.waves[L.waves.length - 1].filter(g => !ENEMIES.find(e => e.id === g.type).boss);
  const mul = w >= 20 ? 1 + (w - 20) * 0.1 : 1;
  const groups = base.map(g => ({ type: g.type, count: Math.ceil(g.count * mul) }));
  if (w % 5 === 4) groups.push({ type: w >= 19 ? 'e_titan' : 'e_warlord', count: 1 + Math.floor(w / 25) });
  return groups;
}
export function makeEndless(unlocked, biome) {
  const keys = Object.keys(BIOMES);
  return { id: unlocked, endless: true, fkey: 'endless', name: 'بەرگری بێکۆتایی', biome: biome || keys[Math.floor(Math.random() * keys.length)],
    waves: [endlessWave(0), endlessWave(1)], budget: 500 + unlocked * 45, reward: 0, hpScale: 1, dmgScale: 1, boss: false };
}
