// ============================================================
// MAIN — دەستپێکردنی یاری
// ============================================================
import { Game } from './game.js';

const msg = document.getElementById('load-msg');
try {
  window.game = new Game();
  setTimeout(() => document.getElementById('loading').classList.add('out'), 250);
} catch (e) {
  console.error(e);
  msg.textContent = 'هەڵەیەک ڕوویدا: ' + (e && e.message ? e.message : e) + ' — وێبگەڕەکەت WebGL پشتگیری دەکات؟';
}
