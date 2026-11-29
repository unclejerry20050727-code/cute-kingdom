/* 44 測試：小遊戲場景渲染（44-1 補 renderGame 4 分支）——canvas 像素驗證：
   5 遊戲 menu 狀態場景背景色（ cook 對照 + coffee/flower/sport/dance 修復組）＋ make 狀態 timing 棒子區 9 點取樣非背景色
   ＋房間對照（free 像素≠場景背景）＋pageErr（R1-R12） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof renderCoffee === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：5 門課全選（直接寫陣列，bypass SCHOOL_MAX；hasCourse 只查 includes） */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
});
await page.waitForTimeout(400);

/* 像素工具（頁內）：世界坐標(980×660 場景空間)→device 像素 */
const SAMPLE = (p) => {
  const px = Math.round(Game.dpr * (Game.ws * p.x + Game.offX));
  const py = Math.round(Game.dpr * (Game.ws * p.y + Game.offY));
  return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
};
const NEAR = (a, b, tol) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
const BAR_HITS = (bg) => { /* timing 棒子區（300..680, y161 中心線）9 點，數「非背景色」點 */
  const S = (x, y) => {
    const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
    const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
    return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
  };
  const BG = bg;
  let n = 0;
  for (const x of [310, 355, 400, 445, 490, 535, 580, 625, 670]) {
    const p = S(x, 161);
    if (Math.abs(p[0] - BG[0]) > 25 || Math.abs(p[1] - BG[1]) > 25 || Math.abs(p[2] - BG[2]) > 25) n++;
  }
  return n;
};

/* 房間對照色（free 狀態世界 (10,20)） */
const roomPx = await page.evaluate(SAMPLE, { x: 10, y: 20 });

/* 每個遊戲：menu 背景色＋make 棒子區 */
const GAMES = [
  { name: 'cook（對照，原本正常）', start: 'startCooking()', pick: `cookPick('rice')`, exit: 'exitCooking()', bg: [251, 234, 211] },
  { name: 'coffee（44-1 修）', start: 'startCoffee()', pick: `coffeePick('americano')`, exit: 'exitCoffee()', bg: [243, 233, 215] },
  { name: 'flower（44-1 修）', start: 'startBouquet()', pick: `bouquetPick('rose')`, exit: 'exitBouquet()', bg: [249, 236, 236] },
  { name: 'sport（44-1 修）', start: 'startSport()', pick: `sportPick('dash')`, exit: 'exitSport()', bg: [207, 232, 245] },
  { name: 'dance（44-1 修）', start: 'startDance()', pick: `dancePick('waltz')`, exit: 'exitDance()', bg: [227, 207, 242] },
];
for (const g of GAMES) {
  await page.evaluate((g) => { setSub('free'); eval(g.start); }, g);
  await page.waitForTimeout(150);
  const menuPx = await page.evaluate(SAMPLE, { x: 10, y: 20 });
  const menuOk = NEAR(menuPx, g.bg, 12);
  ok(menuOk, `R-menu ${g.name}：場景背景色（實際 [${menuPx}] 期望 [${g.bg}]）`);
  await page.evaluate((g) => eval(g.pick), g);
  await page.waitForTimeout(150);
  const hits = await page.evaluate(BAR_HITS, g.bg);
  ok(hits >= 8, `R-bar ${g.name}：make 狀態 timing 棒子區 9 點中 ${hits} 點非背景（≥8）`);
  await page.evaluate((g) => eval(g.exit), g);
  await page.waitForTimeout(50);
}

/* 房間對照：free 像素≠任一場景背景（證明測試分得開「房間」與「場景」） */
let roomDistinct = true;
for (const g of GAMES) if (NEAR(roomPx, g.bg, 25)) roomDistinct = false;
ok(roomDistinct, `R-room free 像素 [${roomPx}] ≠ 任一場景背景（測試靈敏度對照）`);

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ SCENE44 全過' : '❌ SCENE44 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
