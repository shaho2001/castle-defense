// ============================================================
// AUDIO — هەموو دەنگەکان بە Web Audio دروست دەکرێن (بێ فایل)
// ============================================================
const GAPS = { arrow: 0.06, bolt: 0.06, hit: 0.045, clang: 0.06, death: 0.08, magic: 0.08, boom: 0.09, coin: 0.05, pop: 0.12 };

export class Sound {
  constructor() { this.ctx = null; this.sfx = true; this.music = true; this.last = {}; this.musicTimer = null; this.drone = []; }

  // دەبێت لە ناو کلیکێکدا بانگ بکرێت (یاسای وێبگەڕ)
  unlock() {
    if (!this.ctx) {
      try {
        const C = window.AudioContext || window.webkitAudioContext;
        this.ctx = new C();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(this.ctx.destination);
        this.fx = this.ctx.createGain(); this.fx.gain.value = 0.9; this.fx.connect(this.master);
        this.mus = this.ctx.createGain(); this.mus.gain.value = 0.32; this.mus.connect(this.master);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.music) this.startMusic();
  }

  setSfx(v) { this.sfx = v; }
  setMusic(v) { this.music = v; if (v) this.startMusic(); else this.stopMusic(); }

  tone(f, dur, { type = 'sine', vol = 0.1, to = null, delay = 0, bus = null, attack = 0.005 } = {}) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.fx); o.start(t); o.stop(t + dur + 0.05);
  }

  noise(dur, { vol = 0.1, filter = 'lowpass', f = 1000, to = null, q = 1, delay = 0, bus = null } = {}) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = filter; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(bus || this.fx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  play(name) {
    if (!this.sfx || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < (GAPS[name] || 0.03)) return;
    this.last[name] = now;
    try {
      switch (name) {
        case 'arrow': this.noise(0.14, { vol: 0.12, filter: 'bandpass', f: 3200, to: 900, q: 2 }); break;
        case 'bolt': this.noise(0.1, { vol: 0.14, filter: 'bandpass', f: 1800, q: 3 }); this.tone(260, 0.1, { type: 'triangle', vol: 0.06, to: 110 }); break;
        case 'hit': this.noise(0.08, { vol: 0.18, f: 900 }); this.tone(150, 0.09, { vol: 0.12, to: 60 }); break;
        case 'clang': this.tone(1850 + Math.random() * 300, 0.12, { type: 'square', vol: 0.025 }); this.tone(2700, 0.16, { type: 'triangle', vol: 0.04 }); this.noise(0.05, { vol: 0.06, filter: 'highpass', f: 3000 }); break;
        case 'boom': this.noise(0.8, { vol: 0.45, f: 700, to: 60 }); this.tone(95, 0.55, { vol: 0.35, to: 32 }); break;
        case 'magic': this.tone(520, 0.3, { vol: 0.07, to: 1250 }); this.tone(780, 0.25, { type: 'triangle', vol: 0.04, to: 1600, delay: 0.03 }); break;
        case 'death': this.noise(0.28, { vol: 0.09, f: 600, to: 150 }); break;
        case 'coin': this.tone(1320, 0.08, { type: 'square', vol: 0.035 }); this.tone(1760, 0.16, { type: 'square', vol: 0.035, delay: 0.07 }); break;
        case 'place': this.tone(220, 0.1, { type: 'triangle', vol: 0.14, to: 330 }); this.noise(0.06, { vol: 0.08, f: 1400 }); break;
        case 'sell': this.tone(500, 0.12, { type: 'triangle', vol: 0.1, to: 260 }); break;
        case 'click': this.tone(760, 0.05, { vol: 0.07 }); break;
        case 'error': this.tone(160, 0.15, { type: 'square', vol: 0.05 }); break;
        case 'wave': [146.8, 220, 293.6].forEach((f, i) => this.tone(f, 1.1, { type: 'sawtooth', vol: 0.05 - i * 0.012, attack: 0.15 })); this.noise(1.0, { vol: 0.05, f: 500 }); break;
        case 'win': [293.7, 370, 440, 587.3, 740].forEach((f, i) => this.tone(f, 0.45, { type: 'triangle', vol: 0.1, delay: i * 0.13 })); break;
        case 'lose': [392, 349, 311, 262, 196].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', vol: 0.1, delay: i * 0.18 })); break;
        case 'heal': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, { vol: 0.06, delay: i * 0.06 })); break;
        case 'freeze': this.noise(0.9, { vol: 0.12, filter: 'highpass', f: 4000 }); this.tone(1800, 0.6, { type: 'triangle', vol: 0.05, to: 3200 }); break;
        case 'rain': for (let i = 0; i < 6; i++) this.noise(0.25, { vol: 0.07, filter: 'bandpass', f: 2600, to: 700, q: 2, delay: i * 0.12 }); break;
        case 'star': this.tone(1046, 0.3, { type: 'triangle', vol: 0.1 }); this.tone(1568, 0.4, { type: 'triangle', vol: 0.07, delay: 0.08 }); break;
        case 'charge': [196, 247, 294, 392].forEach((f, i) => this.tone(f, 0.22, { type: 'sawtooth', vol: 0.05, delay: i * 0.09, attack: 0.02 })); break;
        case 'pop': this.noise(0.5, { vol: 0.12, f: 1800, to: 200 }); this.tone(900 + Math.random() * 600, 0.3, { type: 'triangle', vol: 0.03, to: 300 }); break;
        case 'unlock': [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.08, delay: i * 0.09 })); break;
      }
    } catch (e) {}
  }

  // میوزیکی پاشبنەما: درۆن + دەف + ئاوازی مەقامی حیجاز
  startMusic() {
    if (!this.ctx || !this.music || this.musicTimer) return;
    const c = this.ctx;
    [73.4, 110].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = i ? 4 : -4;
      fl.type = 'lowpass'; fl.frequency.value = 380; g.gain.value = 0.05;
      o.connect(fl); fl.connect(g); g.connect(this.mus); o.start();
      this.drone.push(o, g);
    });
    const scale = [293.7, 311.1, 370, 392, 440, 466.2, 523.3, 587.3]; // D حیجاز
    const step = 60 / 92 / 2;
    let next = c.currentTime + 0.1, i = 0, note = 0;
    this.musicTimer = setInterval(() => {
      while (next < c.currentTime + 0.3) {
        const d = next - c.currentTime;
        const pos = i % 16;
        if (pos === 0 || pos === 6 || pos === 8 || pos === 11) { this.tone(80, 0.25, { vol: 0.22, to: 45, delay: d, bus: this.mus }); }
        else if (pos % 2 === 0) { this.noise(0.06, { vol: 0.06, filter: 'highpass', f: 2500, delay: d, bus: this.mus }); }
        if (Math.random() < 0.42) {
          note = Math.max(0, Math.min(scale.length - 1, note + Math.floor(Math.random() * 5) - 2));
          this.tone(scale[note] * (i % 64 < 32 ? 1 : 0.5), step * 1.8, { type: 'triangle', vol: 0.05, delay: d, bus: this.mus, attack: 0.01 });
        }
        next += step; i++;
      }
    }, 100);
  }

  stopMusic() {
    clearInterval(this.musicTimer); this.musicTimer = null;
    this.drone.forEach(n => { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} });
    this.drone = [];
  }
}
