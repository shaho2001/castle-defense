// ============================================================
// SAVE — پاشەکەوتکردنی پێشکەوتن لە localStorage
// ============================================================
const KEY = 'castle_defense_v3';
// مۆبایل: کوالیتی نزم بە شێوەی بنەڕەت بۆ ئەوەی یاری نەرم بێت
const isPhone = () => { try { return matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820; } catch (e) { return false; } };

export const Save = {
  def() {
    return { gold: 200, unlocked: 1, stars: {}, upgrades: {}, formations: {}, ranks: {}, endlessBest: 0,
      settings: { sfx: true, music: true, quality: isPhone() ? 'low' : 'high' }, tips: {} };
  },
  load() {
    const d = this.def();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return { ...d, ...p,
          stars: { ...(p.stars || {}) }, upgrades: { ...(p.upgrades || {}) },
          formations: { ...(p.formations || {}) }, tips: { ...(p.tips || {}) }, ranks: { ...(p.ranks || {}) },
          settings: { ...d.settings, ...(p.settings || {}) } };
      }
    } catch (e) {}
    return d;
  },
  save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} },
  reset() { try { localStorage.removeItem(KEY); } catch (e) {} }
};
