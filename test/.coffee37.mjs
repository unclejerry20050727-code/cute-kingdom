/* 37 測試：咖啡課——點咖啡機→3飲品→兩段 timing（磨豆/停萃取）→杯+錢（R1-R8） */
import { chromium } from 'playwright';
import http from 'http';
import { readFile } from 'fs/promises';
import path from 'path';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startCoffee === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺咖啡機(6,4) */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['coffee'];
  Game.furniture.push({ id: 'coffee', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課不能用咖啡機 */
let r1 = await $(() => {
  Game.school.selected = [];
  startCoffee();
  return { coffee: !!Coffee, sub: Game.sub };
});
ok(!r1.coffee && r1.sub === 'free', 'R1 無咖啡課→startCoffee 不進入（sub=' + r1.sub + '）');
await $(() => { Game.school.selected = ['coffee']; });

/* R2：點咖啡機→進咖啡場景 */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(6.5, 4.5); /* 格子中心（P 回角落座標，中心 +0.5） */
  const cx = nx * Game.ws + Game.offX, cy = ny * Game.ws + Game.offY;
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  return { coffee: !!Coffee, sub: Game.sub, screen: !$('#screen-coffee').classList.contains('hidden'), state: Coffee && Coffee.state };
});
ok(r2.coffee && r2.sub === 'coffee' && r2.screen && r2.state === 'menu', 'R2 點咖啡機→coffee 場景+menu（sub=' + r2.sub + '）');

/* R3：menu 飲品鈕顯示 */
let r3 = await $(() => ({ recs: !$('#coffee-recipes').classList.contains('hidden'), n: document.querySelectorAll('#coffee-recipes .coffee-r').length }));
ok(r3.recs && r3.n === 3, 'R3 menu 顯示 3 飲品鈕（n=' + r3.n + '）');

/* R4：選飲品→cook 狀態+zone 合法 */
let r4 = await $(() => {
  coffeePick('latte');
  return { state: Coffee.state, id: Coffee.recipe.id, z0: +Coffee.zone.z0.toFixed(2), z1: +Coffee.zone.z1.toFixed(2), w: +(Coffee.zone.z1 - Coffee.zone.z0).toFixed(2) };
});
ok(r4.state === 'cook' && r4.id === 'latte' && r4.z0 >= 0.05 && r4.z1 <= 0.95 && Math.abs(r4.w - 0.22) < 0.01, 'R4 coffeePick(latte)→cook+zone 0.22（z=' + r4.z0 + '~' + r4.z1 + '）');

/* R5：標記會移動＋兩下命中→result+加錢 */
let r5 = await $(async () => {
  const m0 = Coffee.mark;
  await new Promise(r => setTimeout(r, 150));
  const moved = Math.abs(Coffee.mark - m0) > 0.02;
  Coffee.mark = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
  const round1 = Coffee.round === 1 && Coffee.state === 'cook';
  const money0 = Game.money, n0 = Game.coffee ? Game.coffee.n : 0;
  Coffee.mark = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
  return { moved, round1, state: Coffee.state, dMoney: Game.money - money0, dn: (Game.coffee ? Game.coffee.n : 0) - n0, speedUp: +Coffee.speed.toFixed(2) };
});
ok(r5.moved, 'R5 標記會移動（updateCoffee 跑）');
ok(r5.round1, 'R5 第一下磨豆命中→round 1（還再萃取）');
ok(r5.state === 'result' && r5.dMoney === 30 && r5.dn === 1, 'R5 第二下停萃取命中→result+30元+1杯（money+' + r5.dMoney + '）');
ok(Math.abs(r5.speedUp - 2.7) < 0.05, 'R5 第二下加速 2.0*1.35=2.7（speed=' + r5.speedUp + '）');

/* R6：result 自動回 menu；失手→溢出回 menu */
let r6 = await $(async () => {
  await new Promise(r => setTimeout(r, 1700)); /* result 1.6s 自動回 menu */
  const auto = Coffee.state === 'menu';
  coffeePick('americano');
  Coffee.mark = 0.01; /* zone z0>=0.06，必然區外 */
  coffeeAction();
  return { auto, state: Coffee.state, msg: $('#coffee-msg').textContent };
});
ok(r6.auto && r6.state === 'menu' && /溢出/.test(r6.msg), 'R6 result 自動回 menu；失手→溢出（' + r6.msg + '）');

/* R7：存檔有做杯數 */
let r7 = await $(() => {
  const sv = fullSave(Game.stage);
  return { coffee: sv.coffee };
});
ok(r7.coffee && r7.coffee.n === 1, 'R7 fullSave.coffee.n=1（' + JSON.stringify(r7.coffee) + '）');

/* R8：Esc 離開→free */
await page.keyboard.press('Escape');
let r8 = await $(() => ({ sub: Game.sub, coffee: !!Coffee, screen: $('#screen-coffee').classList.contains('hidden') }));
ok(r8.sub === 'free' && !r8.coffee && r8.screen, 'R8 Esc→回 free+Coffee 清空');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ COFFEE37 全過' : '❌ COFFEE37 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
