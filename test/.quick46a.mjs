/* 46 快速驗證：cook 火候 + coffee 停杯（丟棄式） */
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

/* cook：成功 2 段 */
const cook = await $(() => {
  startCooking(); cookPick('rice');
  const s0 = { state: Cook.state, btn: $('#cook-act').textContent };
  Cook.flame = (Cook.zone.z0 + Cook.zone.z1) / 2; cookAction();
  const s1 = { state: Cook.state, stage: Cook.stage };
  Cook.flame = (Cook.zone.z0 + Cook.zone.z1) / 2; cookAction();
  const s2 = { state: Cook.state, n: Game.cook.n, dish: Game.cook.dishes.rice };
  return { s0, s1, s2 };
});
ok(cook.s0.state === 'cook' && cook.s0.btn === '🔥 鎖火候！', `cook 進入 cook 狀態（btn=${cook.s0.btn}）`);
ok(cook.s1.state === 'cook' && cook.s1.stage === 1, `cook 第 1 段成功→stage 1`);
ok(cook.s2.state === 'result' && cook.s2.n === 1 && cook.s2.dish === 1, `cook 第 2 段成功→result（n=1, rice=1）`);
await waitGame(1.8);

/* cook：失敗（fire 太低/太高） */
const cookFail = await $(() => {
  cookPick('soup');
  const m0 = Game.money;
  Cook.flame = Math.max(0, Cook.zone.z0 - 0.15); cookAction();
  const r1 = { back: Cook.state === 'menu', msg: $('#cook-msg').textContent, kept: Game.money === m0 };
  cookPick('soup');
  Cook.flame = Math.min(1, Cook.zone.z1 + 0.15); cookAction();
  const r2 = { back: Cook.state === 'menu', msg: $('#cook-msg').textContent };
  return { r1, r2 };
});
ok(cookFail.r1.back && cookFail.r1.kept && cookFail.r1.msg.includes('不足'), `cook 火候不足→回 menu（${cookFail.r1.msg}）`);
ok(cookFail.r2.back && cookFail.r2.msg.includes('燒焦'), `cook 燒焦→回 menu（${cookFail.r2.msg}）`);

/* cook：flame 會隨遊戲時間擺動 */
const cookMove = await $(async () => {
  cookPick('rice');
  const a = Cook.flame;
  await window.__waitGame(0.5);
  const b = Cook.flame;
  return { a, b, moved: Math.abs(b - a) > 0.05 };
});
ok(cookMove.moved, `cook 火焰擺動（${cookMove.a.toFixed(2)}→${cookMove.b.toFixed(2)}）`);
await exitSafe();
async function exitSafe() { await $(() => exitCooking()); }

/* coffee：成功 */
const coffee = await $(async () => {
  startCoffee(); coffeePick('latte');
  const s0 = { state: Coffee.state, btn: $('#coffee-act').textContent };
  await window.__waitGame(0.4);
  const fillUp = Coffee.fill > 0.05;
  Coffee.fill = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
  const s1 = { state: Coffee.state, n: Game.coffee.n };
  return { s0, fillUp, s1 };
});
ok(coffee.s0.btn === '🫗 停流！', `coffee 進入 cook 狀態（btn=${coffee.s0.btn}）`);
ok(coffee.fillUp, `coffee 填充隨遊戲時間上升`);
ok(coffee.s1.state === 'result' && coffee.s1.n === 1, `coffee 停流成功→result（n=1）`);
await waitGame(1.8);

/* coffee：溢杯自動失敗 + 太淡失敗 */
const coffeeOver = await $(() => {
  coffeePick('americano');
  Coffee.fill = 1.04; updateCoffee(0.016);
  const r1 = { back: Coffee.state === 'menu', msg: $('#coffee-msg').textContent };
  coffeePick('americano');
  Coffee.fill = Math.max(0, Coffee.zone.z0 - 0.2); coffeeAction();
  const r2 = { back: Coffee.state === 'menu', msg: $('#coffee-msg').textContent };
  return { r1, r2 };
});
ok(coffeeOver.r1.back && coffeeOver.r1.msg.includes('溢杯'), `coffee 溢杯自動失敗（${coffeeOver.r1.msg}）`);
ok(coffeeOver.r2.back && coffeeOver.r2.msg.includes('太淡'), `coffee 太淡失敗（${coffeeOver.r2.msg}）`);

console.log('pageErr:', errs.length, errs.slice(0, 3));
await browser.close();
console.log(fails === 0 ? '✅ QUICK46a 全過' : `❌ ${fails} FAIL`);
process.exit(fails === 0 ? 0 : 1);
