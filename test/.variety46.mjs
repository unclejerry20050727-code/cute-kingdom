/* 46-6：五小遊戲機制回歸（取代舊 .cook35/.coffee37/.flower38/.sport39/.dance40）
 * 涵蓋：cook 火候控制 / coffee 萃取停杯 / flower 選花轉盤 / sport 實時跨欄 / dance 節奏踩點
 * 每遊戲＝行為（狀態機/判定/計分/失敗）＋像素（新儀表真的畫出來）
 */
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
const PX = (x, y) => page.evaluate(([x, y]) => {
  const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
  const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
  return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
}, [x, y]);
const NEAR = (a, b, tol = 18) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
});

/* ═══ 1. cook 火候控制（垂直火焰計 ping-pong，鎖金帶 2 段）═══ */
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

const cookMove = await $(async () => {
  cookPick('rice');
  const a = Cook.flame;
  await window.__waitGame(0.5);
  const b = Cook.flame;
  return { a, b, moved: Math.abs(b - a) > 0.05 };
});
ok(cookMove.moved, `cook 火焰擺動（${cookMove.a.toFixed(2)}→${cookMove.b.toFixed(2)}）`);
await $(() => exitCooking());

/* cook 像素：火候計（826..860 × 190..390）+ 金帶 */
await $(() => { startCooking(); cookPick('rice'); });
await page.waitForTimeout(250);
const cookBody = await PX(830, 300);
ok(NEAR(cookBody, [90, 62, 43]), `cook 火候計外框（[${cookBody}] 期望 #5A3E2B）`);
const cookWall = await PX(900, 250);
ok(NEAR(cookWall, [251, 234, 211], 12), `cook 火候計右側仍是牆（[${cookWall}]）`);
const cookBand = await page.evaluate(() => {
  let n = 0;
  for (let yy = 200; yy <= 380; yy += 4) {
    const px = Math.round(Game.dpr * (Game.ws * 843 + Game.offX));
    const py = Math.round(Game.dpr * (Game.ws * yy + Game.offY));
    const d = [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
    if (Math.abs(d[0] - 255) <= 20 && Math.abs(d[1] - 217) <= 20 && Math.abs(d[2] - 138) <= 20) n++;
  }
  return n;
});
ok(cookBand >= 3, `cook 金黃「剛好」帶存在（${cookBand} 點）`);
await $(() => exitCooking());

/* ═══ 2. coffee 萃取停杯（大杯單調填充，金帶內停流）═══ */
const coffee = await $(async () => {
  startCoffee(); coffeePick('latte');
  const s0 = { state: Coffee.state, btn: $('#coffee-act').textContent };
  coffeeAction(); /* 47-1：ready→開始倒 */
  await window.__waitGame(0.4);
  const fillUp = Coffee.fill > 0.05;
  Coffee.fill = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
  const s1 = { state: Coffee.state, n: Game.coffee.n };
  return { s0, fillUp, s1 };
});
ok(coffee.s0.state === 'ready' && coffee.s0.btn === '🫗 開始倒！', `coffee 選完等玩家第一下（btn=${coffee.s0.btn}）`);
ok(coffee.fillUp, `coffee 填充隨遊戲時間上升`);
ok(coffee.s1.state === 'result' && coffee.s1.n === 1, `coffee 停流成功→result（n=1）`);
await waitGame(1.8);

const coffeeOver = await $(() => {
  coffeePick('americano'); coffeeAction(); /* 47-1：ready→cook */
  Coffee.fill = 1.04; updateCoffee(0.016);
  const r1 = { back: Coffee.state === 'menu', msg: $('#coffee-msg').textContent };
  coffeePick('americano'); coffeeAction();
  Coffee.fill = Math.max(0, Coffee.zone.z0 - 0.2); coffeeAction();
  const r2 = { back: Coffee.state === 'menu', msg: $('#coffee-msg').textContent };
  return { r1, r2 };
});
ok(coffeeOver.r1.back && coffeeOver.r1.msg.includes('溢杯'), `coffee 溢杯自動失敗（${coffeeOver.r1.msg}）`);
ok(coffeeOver.r2.back && coffeeOver.r2.msg.includes('太淡'), `coffee 太淡失敗（${coffeeOver.r2.msg}）`);
await $(() => exitCoffee());

/* coffee 像素：提示牌（320..620 × 120..160）+ % 標籤底 + 杯身 */
await $(() => { startCoffee(); coffeePick('americano'); coffeeAction(); /* 47-1：ready→cook 才有填充%標籤 */ });
await page.waitForTimeout(250);
const cofBoard = await PX(340, 128);
ok(NEAR(cofBoard, [138, 90, 59]), `coffee 提示牌（[${cofBoard}] 期望 #8A5A3B）`);
const cofChip = await PX(660, 390);
ok(NEAR(cofChip, [255, 246, 232]), `coffee 填充% 標籤底（[${cofChip}] 期望 #FFF6E8）`);
const cofCup = await PX(684, 326);
ok(NEAR(cofCup, [255, 248, 240]), `coffee 大杯杯身（[${cofCup}] 期望 #FFF8F0）`);
await $(() => exitCoffee());

/* ═══ 3. flower 選花轉盤（8 色輪盤，指針對目標色）═══ */
const fl = await $(async () => {
  const out = {};
  startBouquet();
  bouquetPick('mixed');
  Bouquet.spin = 0;
  out.s0 = { state: Bouquet.state, btn: $('#flower-act').textContent, sector: bouquetWheelSector(Bouquet.spin) };
  bouquetAction();
  out.s1 = { state: Bouquet.state, stage: Bouquet.stage, doneN: Bouquet.doneN, speed: Bouquet.spinSpeed };
  Bouquet.spin = -Math.PI / 3; /* 米白（idx 1） */
  out.sector2 = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.s2 = { stage: Bouquet.stage, doneN: Bouquet.doneN, speed: Bouquet.spinSpeed };
  Bouquet.spin = -110 * Math.PI / 180; /* 黃（idx 2） */
  out.sector3 = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.s3 = { state: Bouquet.state, n: Game.flower.n };
  await window.__waitGame(1.8);
  bouquetPick('rose');
  Bouquet.spin = Math.PI; /* 橘（idx 4） */
  out.failSector = bouquetWheelSector(Bouquet.spin);
  bouquetAction();
  out.fail = { state: Bouquet.state, msg: $('#flower-msg').textContent };
  bouquetPick('rose');
  const a = Bouquet.spin;
  await window.__waitGame(0.5);
  out.spinMove = { a, b: Bouquet.spin, d: Bouquet.spin - a };
  return out;
});
ok(fl.s0.state === 'make' && fl.s0.btn === '🎯 停輪！' && fl.s0.sector === 0, `flower make 狀態（btn=${fl.s0.btn}, sector0=${fl.s0.sector}）`);
ok(fl.s1.state === 'make' && fl.s1.stage === 1 && fl.s1.doneN === 1 && fl.s1.speed > 2.3, `flower 第 1 朵成功→stage1（speed=${fl.s1.speed.toFixed(2)}）`);
ok(fl.sector2 === 1, `flower sector(-60°)=1（米白）`);
ok(fl.s2.stage === 2 && fl.s2.doneN === 2 && fl.s2.speed > 3.3, `flower 第 2 朵成功→stage2（speed=${fl.s2.speed.toFixed(2)}）`);
ok(fl.sector3 === 2, `flower sector(-110°)=2（黃）`);
ok(fl.s3.state === 'result' && fl.s3.n === 1, `flower 第 3 朵→result（n=1）`);
ok(fl.fail.state === 'menu' && fl.fail.msg.includes('橘'), `flower 選錯（對到橘）→回 menu（${fl.fail.msg}）`);
ok(fl.spinMove.d > 0.3 && fl.spinMove.d < 2.1, `flower 轉盤旋轉（Δ=${fl.spinMove.d.toFixed(2)} rad）`);

/* flower 像素：提示牌 + 置物架 + 輪盤中心/扇區 + 工作台 */
await $(() => { startBouquet(); bouquetPick('mixed'); });
await page.waitForTimeout(250);
const flBoard = await PX(490, 50);
ok(NEAR(flBoard, [138, 90, 59]), `flower 提示牌（[${flBoard}] 期望 #8A5A3B）`);
const flShelf = await PX(385, 242);
ok(NEAR(flShelf, [200, 122, 90]), `flower 置物架盆栽未蓋到（[${flShelf}] 期望 #C87A5A）`);
const flTarget = await PX(770, 190);
ok(NEAR(flTarget, [232, 90, 106]), `flower 輪盤中心目標色=紅（[${flTarget}] 期望 #E85A6A）`);
const flSector = await PX(840, 190);
ok(!NEAR(flSector, [249, 236, 236], 12) && !NEAR(flSector, [138, 90, 59]), `flower 輪盤扇區已繪製（[${flSector}] 非背景/非牌）`);
const flBench = await PX(600, 340);
ok(NEAR(flBench, [185, 138, 92]), `flower 工作台未被輪盤蓋（[${flBench}] 期望 #B98A5C）`);
await $(() => exitBouquet());

/* ═══ 4. sport 實時跨欄（自動跑+跳+接力棒）═══ */
const r1 = await $(() => {
  startSport(); sportPick('dash');
  const s0 = { st: Runner.state, x0: Runner.x, btn: $('#sport-act').textContent };
  sportAction(); /* 47-2：ready→起跑 */
  const s1 = { st: Runner.state };
  return { s0, s1, h: Runner.hurdles.length };
});
ok(r1.s0.st === 'ready' && r1.s0.x0 === 120 && r1.s0.btn === '🏃 起跑！', `dash 選完站起點等發令（btn=${r1.s0.btn}）`);
ok(r1.s1.st === 'run' && r1.h === 3, `第一下才開跑（state=${r1.s1.st} 欄=${r1.h}）`);
const r2a = await $(() => Runner.x);
await page.waitForTimeout(300);
const r2b = await $(() => Runner.x);
ok(r2b - r2a > 20, `自動跑中（300ms 內 x ${r2a.toFixed(0)} → ${r2b.toFixed(0)}）`);
await $(() => exitSport());

const r3 = await $(() => {
  startSport(); sportPick('dash'); sportAction();
  Runner.x = 329; Runner.jt = null;
  updateSport(0.016);
  const st = Runner.state, msg = $('#sport-msg').textContent;
  exitSport();
  return { st, msg };
});
ok(r3.st === 'menu' && r3.msg.includes('絆到'), `地面過欄＝絆倒（${r3.msg}）`);

const r4 = await $(() => {
  startSport(); sportPick('dash'); sportAction();
  Runner.x = 329; Runner.jt = 0.22;
  updateSport(0.016);
  const out = { st: Runner.state, cl: Runner.cleared.length, x: Runner.x };
  exitSport();
  return out;
});
ok(r4.st === 'run' && r4.cl === 1, `空中過欄＝跨過（state=${r4.st} cleared=${r4.cl}）`);

const money0 = await $(() => Game.money);
const r5 = await $(() => {
  startSport(); sportPick('dash'); sportAction();
  Runner.hurdles.forEach((h, i) => Runner.cleared.push(i));
  Runner.x = 889;
  updateSport(0.016);
  const out = { st: Runner.state, coins: Runner.ev.coins, n: Game.sport && Game.sport.n };
  exitSport();
  return out;
});
ok(r5.st === 'result' && r5.n === 1, `終點＝result+計分（state=${r5.st} n=${r5.n} +${r5.coins}）`);
ok(money0 + 15 === await $(() => Game.money), `錢 +15（${money0} → ${money0 + 15}）`);

const r6 = await $(() => { startSport(); sportPick('hurdle'); sportAction(); const h = Runner.hurdles; exitSport(); return h; });
ok(r6.length === 4, `hurdle 4 欄（${r6.join(',')}）`);

const r7 = await $(() => {
  startSport(); sportPick('relay'); sportAction();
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
  return { btn1, relayDone, st };
});
ok(r7.btn1.includes('交接'), `進入交接區按鈕＝交接（${r7.btn1}）`);
ok(r7.relayDone === true && r7.st === 'result', `接棒後衝線＝result（relayDone=${r7.relayDone} state=${r7.st}）`);

const r8 = await $(() => {
  startSport(); sportPick('relay'); sportAction();
  Runner.x = 580;
  updateSport(0.3);
  const st = Runner.state, msg = $('#sport-msg').textContent;
  exitSport();
  return { st, msg };
});
ok(r8.st === 'menu' && r8.msg.includes('漏接'), `漏接棒＝失敗（${r8.msg}）`);

const r9 = await $(() => {
  startSport(); sportPick('dash');
  sportAction(); /* 47-2：ready→run */
  sportAction(); /* 起跳 */
  const jt = Runner.jt;
  exitSport();
  return { jt };
});
ok(r9.jt === 0, `點按起跳（jt=${r9.jt}）`);

/* sport 像素：進度棒 + 接力區 */
await $(() => { startSport(); sportPick('dash'); sportAction(); });
await page.waitForTimeout(300);
const spBar = await PX(320, 161);
ok(!(spBar[0] === 207 && spBar[1] === 232 && spBar[2] === 245), `run 狀態有進度棒（(320,161)=[${spBar}] 非天空色）`);
await $(() => exitSport());
await $(() => { startSport(); sportPick('relay'); sportAction(); });
await page.waitForTimeout(300);
const spZone = await PX(615, 500);
ok(spZone[1] > 130, `接力交接區綠色可見（(615,500)=[${spZone}] G=153>106 裸跑道）`);
await $(() => exitSport());

/* ═══ 5. dance 節奏踩點（♪ 音符落點道，8 拍）═══ */
const d1 = await $(() => {
  startDance();
  dancePick('waltz');
  return { st: Dancer.state, n: Dancer.notes.length, t0: Dancer.notes[0].hitTime, gap: Dancer.notes[1].hitTime - Dancer.notes[0].hitTime };
});
ok(d1.st === 'beat' && d1.n === 8, `選曲開跳（state=${d1.st} 音符=${d1.n}）`);
ok(Math.abs(d1.t0 - (170 / 140)) < 0.01, `leadIn ≈ 1.214（${d1.t0.toFixed(3)}）`);
ok(Math.abs(d1.gap - 0.9) < 0.001, `waltz 拍間距 0.9s（${d1.gap.toFixed(2)}）`);

const d2 = await $(() => {
  exitDance(); startDance(); dancePick('salsa');
  const g1 = Dancer.notes[1].hitTime - Dancer.notes[0].hitTime;
  exitDance(); startDance(); dancePick('break');
  const g2 = Dancer.notes[1].hitTime - Dancer.notes[0].hitTime;
  return { g1, g2 };
});
ok(Math.abs(d2.g1 - 0.7) < 0.001 && Math.abs(d2.g2 - 0.45) < 0.001, `salsa 0.7 / break 0.45（${d2.g1}, ${d2.g2}）`); /* 48-5：break 加難 0.55→0.45 */

const d3 = await $(() => {
  exitDance(); startDance(); dancePick('waltz');
  Dancer.t = 3.3;
  updateDance(0.016);
  const st = Dancer.state, msg = $('#dance-msg').textContent, misses = Dancer.misses;
  exitDance();
  return { st, msg, misses };
});
ok(d3.st === 'menu' && d3.misses >= 3 && d3.msg.includes('錯過拍子'), `漏 3 拍＝失敗（misses=${d3.misses}）`);

const d4 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime;
  danceAction();
  const out = { st: Dancer.state, perf: Dancer.perfects, st0: Dancer.notes[0].status };
  exitDance();
  return out;
});
ok(d4.st0 === 'hit' && d4.perf === 1 && d4.st === 'beat', `拍線上踩＝PERFECT（perfects=${d4.perf}）`);

const d5 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 34 / 140;
  danceAction();
  const out = { perf: Dancer.perfects, st0: Dancer.notes[0].status };
  exitDance();
  return out;
});
ok(d5.st0 === 'hit' && d5.perf === 0, `偏移 34px＝GOOD 非 PERFECT（perfects=${d5.perf}）`);

const d6 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 0.45;
  danceAction();
  const out = { pending: Dancer.notes.filter(n => n.status === 'pending').length, miss: Dancer.misses, perf: Dancer.perfects };
  exitDance();
  return out;
});
ok(d6.pending === 8 && d6.miss === 0 && d6.perf === 0, `空點不罰（pending=8 miss=0 perf=0）`);

const dMoney0 = await $(() => Game.money);
const d7 = await $(() => {
  startDance(); dancePick('waltz');
  for (const n of Dancer.notes) { Dancer.t = n.hitTime; danceAction(); }
  const out = { st: Dancer.state, perf: Dancer.perfects, money: Game.money, n: Game.dance && Game.dance.n };
  exitDance();
  return out;
});
ok(d7.st === 'result' && d7.perf === 8, `全中＝result（perfects=${d7.perf}）`);
ok(d7.money === dMoney0 + 15, `錢 +15（${dMoney0}→${d7.money}）`);

const d8 = await $(() => {
  startDance(); dancePick('waltz');
  Dancer.t = Dancer.notes[0].hitTime + 1.0; updateDance(0.016);
  Dancer.t = Dancer.notes[1].hitTime + 1.0; updateDance(0.016);
  const miss = Dancer.misses;
  for (let i = 2; i < 8; i++) { Dancer.t = Dancer.notes[i].hitTime; danceAction(); }
  const out = { st: Dancer.state, miss };
  exitDance();
  return out;
});
ok(d8.miss === 2 && d8.st === 'result', `漏 2 拍仍過（misses=2 → result）`);

/* dance 像素：落點道軌道 + 拍線 + 生命點 */
await $(() => { startDance(); dancePick('waltz'); });
await page.waitForTimeout(200);
const p1 = await PX(432, 380);
ok(Math.abs(p1[0] - 232) < 12 && Math.abs(p1[1] - 216) < 12 && Math.abs(p1[2] - 244) < 12, `落點道軌道可見（(432,380)=[${p1}] ≈[232,216,244]，避音符圓 x437..463）`);
const p2 = await PX(450, 470);
ok(p2[0] >= 245 && p2[1] <= 190, `拍線粉紅可見（(450,470)=[${p2}]）`);
const p3 = await PX(382, 428);
ok(p3[0] > 240 && p3[1] < 140, `生命點粉紅（(382,428)=[${p3}]）`);
await $(() => exitDance());

ok(errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? '：' + errs[0] : ''}`);
console.log(fails === 0 && errs.length === 0 ? '✅ VARIETY46 全過' : '❌ VARIETY46 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
