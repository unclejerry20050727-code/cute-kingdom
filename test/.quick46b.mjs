/* 46 快速驗證：flower 轉盤（丟棄式） */
import { chromium } from 'playwright';
import http from 'http';
import { readFile } from 'fs/promises';
import path from 'path';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  try { const d = await readFile(path.join(ROOT, p)); res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(d); }
  catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction(() => typeof beginGame === 'function', null, { timeout: 20000 });
await page.addScriptTag({ content: `window.__waitGame = async (sec) => { const t0 = Game.t; while (Game.t < t0 + sec) await new Promise(r => requestAnimationFrame(r)); };` });
const $ = (f) => page.evaluate(f);
const waitGame = (sec) => page.evaluate((s2) => window.__waitGame(s2), sec);
let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
});

const r = await $(async () => {
  const out = {};
  startBouquet();
  /* spin=0 → sector 0 = 紅（mixed 目標 1/3=紅） */
  bouquetPick('mixed');
  Bouquet.spin = 0;
  out.s0 = { state: Bouquet.state, btn: $('#flower-act').textContent, sector: bouquetWheelSector(Bouquet.spin) };
  bouquetAction();
  out.s1 = { state: Bouquet.state, stage: Bouquet.stage, doneN: Bouquet.doneN, speed: Bouquet.spinSpeed };
  /* 目標 2/3=米白（wheel idx 1）：-spin mod 360 ∈ [45,90) → spin=-60° */
  Bouquet.spin = -Math.PI / 3;
  out.sector2 = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.s2 = { stage: Bouquet.stage, doneN: Bouquet.doneN, speed: Bouquet.spinSpeed };
  /* 目標 3/3=黃（wheel idx 2）：spin=-110° */
  Bouquet.spin = -110 * Math.PI / 180;
  out.sector3 = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.s3 = { state: Bouquet.state, n: Game.flower.n, money: Game.money };
  await window.__waitGame(1.8);
  /* 失敗：rose 目標紅，spin=π → sector 4=橘 */
  bouquetPick('rose');
  Bouquet.spin = Math.PI;
  out.failSector = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.fail = { state: Bouquet.state, msg: $('#flower-msg').textContent };
  /* spin 會旋轉 */
  bouquetPick('rose');
  const a = Bouquet.spin;
  await window.__waitGame(0.5);
  out.spinMove = { a, b: Bouquet.spin, d: Bouquet.spin - a };
  return out;
});
ok(r.s0.state === 'make' && r.s0.btn === '🎯 停輪！' && r.s0.sector === 0, `flower make 狀態（btn=${r.s0.btn}, sector0=${r.s0.sector}）`);
ok(r.s1.state === 'make' && r.s1.stage === 1 && r.s1.doneN === 1 && r.s1.speed > 1.6, `flower 第 1 朵成功→stage1（speed=${r.s1.speed.toFixed(2)}）`);
ok(r.sector2 === 1, `flower sector(-60°)=1（米白）`);
ok(r.s2.stage === 2 && r.s2.doneN === 2 && r.s2.speed > 2.2, `flower 第 2 朵成功→stage2（speed=${r.s2.speed.toFixed(2)}）`);
ok(r.sector3 === 2, `flower sector(-110°)=2（黃）`);
ok(r.s3.state === 'result' && r.s3.n === 1, `flower 第 3 朵→result（n=1）`);
ok(r.fail.state === 'menu' && r.fail.msg.includes('橘'), `flower 選錯（對到橘）→回 menu（${r.fail.msg}）`);
ok(r.spinMove.d > 0.5 && r.spinMove.d < 1.3, `flower 轉盤旋轉（Δ=${r.spinMove.d.toFixed(2)} rad）`);
console.log('pageErr:', errs.length, errs.slice(0, 3));
await browser.close();
console.log(fails === 0 ? '✅ QUICK46b 全過' : `❌ ${fails} FAIL`);
process.exit(fails === 0 ? 0 : 1);
