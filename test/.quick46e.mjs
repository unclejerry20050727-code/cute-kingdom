/* 46 快速驗證：dance 節奏踩點（8 拍音符/PERFECT/GOOD/空點/漏拍失敗/全中/拍間距/像素） */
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
const $ = (f) => page.evaluate(f);
let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };
const PX = (x, y) => page.evaluate(([x, y]) => {
  const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
  const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
  return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
}, [x, y]);

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
});

/* 選曲：state=beat、8 音符、leadIn ≈ 1.214 */
const r1 = await $(() => {
  startDance();
  dancePick('waltz');
  const out = { st: Dancer.state, n: Dancer.notes.length, t0: Dancer.notes[0].hitTime, gap: Dancer.notes[1].hitTime - Dancer.notes[0].hitTime };
  return out;
});
ok(r1.st === 'beat' && r1.n === 8, `選曲開跳（state=${r1.st} 音符=${r1.n}）`);
ok(Math.abs(r1.t0 - (170 / 140)) < 0.01, `leadIn ≈ 1.214（${r1.t0.toFixed(3)}）`);
ok(Math.abs(r1.gap - 0.9) < 0.001, `waltz 拍間距 0.9s（${r1.gap.toFixed(2)}）`);

/* 拍間距隨歌曲 */
const r2 = await $(() => {
  exitDance(); startDance(); dancePick('salsa');
  const g1 = Dancer.notes[1].hitTime - Dancer.notes[0].hitTime;
  exitDance(); startDance(); dancePick('break');
  const g2 = Dancer.notes[1].hitTime - Dancer.notes[0].hitTime;
  return { g1, g2 };
});
ok(Math.abs(r2.g1 - 0.7) < 0.001 && Math.abs(r2.g2 - 0.55) < 0.001, `salsa 0.7 / break 0.55（${r2.g1}, ${r2.g2}）`);

/* 漏拍 3 次＝失敗 */
const r3 = await $(() => {
  exitDance(); startDance(); dancePick('waltz');
  Dancer.t = 3.3; /* 前 3 拍都過拍線（3.3 > hitTime2+34/140 ≈ 3.26） */
  updateDance(0.016);
  const st = Dancer.state, msg = $('#dance-msg').textContent, misses = Dancer.misses;
  exitDance();
  return { st, msg, misses };
});
ok(r3.st === 'menu' && r3.misses >= 3 && r3.msg.includes('錯過拍子'), `漏 3 拍＝失敗（misses=${r3.misses} ${r3.msg}）`);

/* PERFECT 踩點（正好在拍線上） */
const r4 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime;
  danceAction();
  const out = { st: Dancer.state, perf: Dancer.perfects, st0: Dancer.notes[0].status };
  exitDance();
  return out;
});
ok(r4.st0 === 'hit' && r4.perf === 1 && r4.st === 'beat', `拍線上踩＝PERFECT（perfects=${r4.perf} note0=${r4.st0}）`);

/* GOOD 踩點（偏移 34px，±16 外） */
const r5 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 34 / 140;
  danceAction();
  const out = { perf: Dancer.perfects, st0: Dancer.notes[0].status };
  exitDance();
  return out;
});
ok(r5.st0 === 'hit' && r5.perf === 0, `偏移 34px＝GOOD 非 PERFECT（perfects=${r5.perf}）`);

/* 空點不罰 */
const r6 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 0.45; /* 兩拍中間（偏移 63px） */
  danceAction();
  const out = { pending: Dancer.notes.filter(n => n.status === 'pending').length, miss: Dancer.misses, perf: Dancer.perfects };
  exitDance();
  return out;
});
ok(r6.pending === 8 && r6.miss === 0 && r6.perf === 0, `空點不罰（pending=8 miss=0 perf=0）`);

/* 全中＝result＋計分 */
const money0 = await $(() => Game.money);
const r7 = await $(() => {
  startDance(); dancePick('waltz');
  for (const n of Dancer.notes) { Dancer.t = n.hitTime; danceAction(); }
  const out = { st: Dancer.state, perf: Dancer.perfects, money: Game.money, n: Game.dance && Game.dance.n };
  exitDance();
  return out;
});
ok(r7.st === 'result' && r7.perf === 8, `全中＝result（perfects=${r7.perf}）`);
ok(r7.money === money0 + 15 && r7.n === 1, `錢 +15、跳舞 +1（${money0}→${r7.money} n=${r7.n}）`);

/* 2 miss 仍過（寬容） */
const r8 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 1.0; updateDance(0.016); /* 漏第 1 拍 */
  Dancer.t = Dancer.notes[1].hitTime + 1.0; updateDance(0.016); /* 漏第 2 拍（第 3 拍還沒到） */
  const miss = Dancer.misses;
  for (let i = 2; i < 8; i++) { Dancer.t = Dancer.notes[i].hitTime; danceAction(); }
  const out = { st: Dancer.state, miss };
  exitDance();
  return out;
});
ok(r8.miss === 2 && r8.st === 'result', `漏 2 拍仍過（misses=2 → result）`);

/* 像素：落點道背景（牆色+白 0.18） */
await $(() => { startDance(); dancePick('waltz'); });
await page.waitForTimeout(200);
const p1 = await PX(450, 350);
ok(Math.abs(p1[0] - 232) < 12 && Math.abs(p1[1] - 216) < 12 && Math.abs(p1[2] - 244) < 12, `落點道軌道可見（(450,350)=[${p1}] ≈[232,216,244]）`);
/* 拍線（粉紅） */
const p2 = await PX(450, 470);
ok(p2[0] >= 245 && p2[1] <= 190, `拍線粉紅可見（(450,470)=[${p2}] R≥245 G≤190）`);
/* 生命點（未錯＝粉紅實心） */
const p3 = await PX(382, 428);
ok(p3[0] > 240 && p3[1] < 140, `生命點粉紅（(382,428)=[${p3}]）`);
await $(() => exitDance());

ok(errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? '：' + errs[0] : ''}`);
console.log(fails === 0 && errs.length === 0 ? '✅ QUICK46e 全過' : '❌ QUICK46e 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
