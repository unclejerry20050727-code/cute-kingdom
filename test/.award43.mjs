/* 43 測試：成就牆——無課門檻進出/點牆/8課行初始未選/選課+計數/領任務入段/買家具入段/總數/furniture 存檔/Esc/建造 tab 卡/非 free 不進/pageErr（R1-R12） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startAward === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺成就牆(6,4) 2×1，沒上任何課 */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = [];
  Game.furniture.push({ id: 'awardWall', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課程門檻——startAward 進出 */
let r1 = await $(() => {
  startAward();
  const in1 = Game.sub === 'award' && !$('#screen-award').classList.contains('hidden');
  exitAward();
  return { in1, back: Game.sub === 'free' };
});
ok(r1.in1 && r1.back, 'R1 無課程門檻→startAward 進出（back=' + r1.back + '）');

/* R2：點牆→award 畫面（2×1 中心 (7,4.5)） */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(7, 4.5);
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
  return { sub: Game.sub, screen: !$('#screen-award').classList.contains('hidden') };
});
ok(r2.sub === 'award' && r2.screen, 'R2 點成就牆→award 畫面（sub=' + r2.sub + '）');

/* R3：初始——8 課行全未選、任務/商店段顯示空提示 */
let r3 = await $(() => ({
  nRows: document.querySelectorAll('#award-list .award-section')[0].querySelectorAll('.award-row').length,
  nOff: document.querySelectorAll('#award-list .award-row.off').length,
  nOn: document.querySelectorAll('#award-list .award-row:not(.off)').length,
  questEmpty: document.querySelectorAll('#award-list .award-empty').length === 2,
  t1: document.querySelectorAll('#award-list .award-title')[0].textContent,
}));
ok(r3.nRows === 8 && r3.nOff === 8 && r3.nOn === 0 && r3.questEmpty && r3.t1.includes('0/8'), 'R3 初始 8 課行全未選+任務/商店空提示（rows=' + r3.nRows + ', off=' + r3.nOff + '）');

/* R4：選 2 課（coffee/fishing）+計數→setAwardUI 顯示 ✅+數值 */
let r4 = await $(() => {
  Game.school.selected = ['coffee', 'fishing'];
  Game.coffee = { n: 2 };
  Game.fish = { caught: 3 };
  setAwardUI();
  const rows = [...document.querySelectorAll('#award-list .award-section')[0].querySelectorAll('.award-row')];
  const coffeeRow = rows.find(r => r.textContent.includes('咖啡課'));
  const fishRow = rows.find(r => r.textContent.includes('釣魚課'));
  return {
    off: document.querySelectorAll('#award-list .award-row.off').length,
    coffee: coffeeRow && coffeeRow.classList.contains('off') === false && coffeeRow.textContent.includes('2 杯咖啡'),
    fish: fishRow && fishRow.classList.contains('off') === false && fishRow.textContent.includes('3 條魚'),
    t1: document.querySelectorAll('#award-list .award-title')[0].textContent,
  };
});
ok(r4.off === 6 && r4.coffee && r4.fish && r4.t1.includes('2/8'), 'R4 選 2 課+計數→✅ 行顯示 2 杯咖啡/3 條魚（off=' + r4.off + '）');

/* R5：釣魚達成→claimQuest(fish1)→setAwardUI 任務段有「初出茅廬」 */
let r5 = await $(() => {
  claimQuest('fish1');
  setAwardUI();
  const sec2 = document.querySelectorAll('#award-list .award-section')[1];
  const row = sec2.querySelector('.award-row');
  return { row: !!row, name: row && row.textContent.includes('初出茅廬'), reward: row && row.textContent.includes('+20 元'), title: sec2.querySelector('.award-title').textContent };
});
ok(r5.row && r5.name && r5.reward && r5.title.includes('1/9'), 'R5 領 fish1→任務段出現初出茅廬+20 元（' + (r5.title || '') + '）');

/* R6：買書架→商店段有「書架 80 元」、錢 -80 */
let r6 = await $(() => {
  Game.money = 500;
  buyShopFurn('bookshelf');
  setAwardUI();
  const sec3 = document.querySelectorAll('#award-list .award-section')[2];
  const row = sec3.querySelector('.award-row');
  return { row: !!row, name: row && row.textContent.includes('書架'), price: row && row.textContent.includes('80 元'), money: Game.money };
});
ok(r6.row && r6.name && r6.price && r6.money === 420, 'R6 買書架→商店段出現書架 80 元（money=' + r6.money + '）');

/* R7：msg 總數=選課 2+領獎 1+購買 1=4 */
let r7 = await $(() => $('#award-msg').textContent);
ok(r7.includes('總榮譽 4 項'), 'R7 msg 總榮譽 4 項（' + r7 + '）');

/* R8：存檔 furniture 有 awardWall */
let r8 = await $(() => JSON.stringify(fullSave(Game.stage).furniture));
ok(r8.includes('awardWall'), 'R8 fullSave.furniture 含 awardWall');

/* R9：Esc 離開→free */
await page.keyboard.press('Escape');
let r9 = await $(() => ({ sub: Game.sub, hidden: $('#screen-award').classList.contains('hidden') }));
ok(r9.sub === 'free' && r9.hidden, 'R9 Esc→回 free+畫面收掉');

/* R10：建造 decor tab 有成就牆卡（共 15 張） */
let r10 = await $(() => {
  if ($('#build-panel').classList.contains('hidden')) toggleBuildPanel();
  selectBuildTab('decor');
  const cards = [...document.querySelectorAll('#build-items .build-item')];
  return { n: cards.length, has: cards.some(c => c.textContent.includes('成就牆')) };
});
ok(r10.n === 15 && r10.has, 'R10 建造 decor tab 15 卡含成就牆（n=' + r10.n + '）');

/* R11：非 free 不可進（map 下 startAward 無效） */
let r11 = await $(() => {
  setSub('map');
  startAward();
  const stayed = Game.sub === 'map' && $('#screen-award').classList.contains('hidden');
  setSub('free');
  return stayed;
});
ok(r11, 'R11 非 free（map）下 startAward 不進');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ AWARD43 全過' : '❌ AWARD43 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
