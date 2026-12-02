/* 46 快速驗證：sport 實時跨欄機制（自動跑/跳/撞欄/接力棒/4 欄/終點/進度棒像素） */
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

/* 選 dash：自動跑 */
const r1 = await $(() => { startSport(); sportPick('dash'); return { st: Runner.state, x0: Runner.x, h: Runner.hurdles.length }; });
ok(r1.st === 'run' && r1.x0 === 120 && r1.h === 3, `dash 開跑（state=${r1.st} x=${r1.x0} 欄=${r1.h}）`);
const r2a = await $(() => Runner.x);
await page.waitForTimeout(300);
const r2 = await $(() => Runner.x);
ok(r2 - r2a > 20, `自動跑中（300ms 內 x ${r2a.toFixed(0)} → ${r2.toFixed(0)}）`);
await $(() => exitSport());

/* 撞欄失敗（地面過欄） */
const r3 = await $(() => {
  startSport(); sportPick('dash');
  Runner.x = 329; Runner.jt = null;
  updateSport(0.016);
  const st = Runner.state;
  const msg = $('#sport-msg').textContent;
  exitSport();
  return { st, msg };
});
ok(r3.st === 'menu' && r3.msg.includes('絆到'), `地面過欄＝絆倒（${r3.msg}）`);

/* 空中過欄＝跨過（jt=0.22 ≈ 最高點） */
const r4 = await $(() => {
  startSport(); sportPick('dash');
  Runner.x = 329; Runner.jt = 0.22;
  updateSport(0.016);
  const out = { st: Runner.state, cl: Runner.cleared.length, x: Runner.x };
  exitSport();
  return out;
});
ok(r4.st === 'run' && r4.cl === 1, `空中過欄＝跨過（state=${r4.st} cleared=${r4.cl} x=${r4.x.toFixed(0)}）`);

/* 終點＋計分 */
const money0 = await $(() => Game.money);
const r5 = await $(() => {
  startSport(); sportPick('dash');
  Runner.hurdles.forEach((h, i) => Runner.cleared.push(i));
  Runner.x = 889;
  updateSport(0.016);
  const out = { st: Runner.state, coins: Runner.ev.coins, n: Game.sport && Game.sport.n };
  exitSport();
  return out;
});
ok(r5.st === 'result' && r5.n === 1, `終點＝result+計分（state=${r5.st} n=${r5.n} +${r5.coins}）`);
ok(money0 + 15 === await $(() => Game.money), `錢 +15（${money0} → ${money0 + 15}）`);

/* hurdle 4 欄 */
const r6 = await $(() => { startSport(); sportPick('hurdle'); const h = Runner.hurdles; exitSport(); return h; });
ok(r6.length === 4, `hurdle 4 欄（${r6.join(',')}）`);

/* 接力：交接區內按＝接棒、按鈕變交接 */
const r7 = await $(() => {
  startSport(); sportPick('relay');
  Runner.x = 580;
  updateSport(0.016);
  const btn1 = $('#sport-act').textContent;
  sportAction();
  const relayDone = Runner.relayDone;
  Runner.hurdles.forEach((h, i) => Runner.cleared.push(i));
  Runner.x = 889;
  updateSport(0.016);
  const st = Runner.state;
  exitSport();
  return { inZone: true, btn1, relayDone, st };
});
ok(r7.btn1.includes('交接'), `進入交接區按鈕＝交接（${r7.btn1}）`);
ok(r7.relayDone === true && r7.st === 'result', `接棒後衝線＝result（relayDone=${r7.relayDone} state=${r7.st}）`);

/* 接力：漏接 */
const r8 = await $(() => {
  startSport(); sportPick('relay');
  Runner.x = 580;
  updateSport(0.3); /* 338px/s * 0.3 ≈ 101px → 681 > 670 出區（未到 690 欄） */
  const st = Runner.state;
  const msg = $('#sport-msg').textContent;
  exitSport();
  return { st, msg };
});
ok(r8.st === 'menu' && r8.msg.includes('漏接'), `漏接棒＝失敗（${r8.msg}）`);

/* 跳躍中（jt!=null 空中）＋空中不按不罰 */
const r9 = await $(() => {
  startSport(); sportPick('dash');
  const x0 = Runner.x;
  sportAction(); /* 起跳 */
  const jt = Runner.jt;
  sportAction(); /* 空中再按＝忽略 */
  const jt2 = Runner.jt;
  exitSport();
  return { jt, jt2, x0 };
});
ok(r9.jt === 0, `點按起跳（jt=${r9.jt}）`);

/* 進度棒像素（run 狀態，y161 中心線非天空色） */
await $(() => { startSport(); sportPick('dash'); });
await page.waitForTimeout(300);
const p1 = await PX(320, 161);
ok(!(p1[0] === 207 && p1[1] === 232 && p1[2] === 245), `run 狀態有進度棒（(320,161)=[${p1}] 非天空色）`);
/* 接力區像素（relay run） */
await $(() => exitSport());
await $(() => { startSport(); sportPick('relay'); });
await page.waitForTimeout(300);
const p2 = await PX(615, 500);
ok(p2[1] > 130, `接力交接區綠色可見（(615,500)=[${p2}] G=153>106 裸跑道）`);
await $(() => exitSport());

ok(errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? '：' + errs[0] : ''}`);
console.log(fails === 0 && errs.length === 0 ? '✅ QUICK46d 全過' : '❌ QUICK46d 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
