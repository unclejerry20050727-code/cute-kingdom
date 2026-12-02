/* 46 快速驗證：新儀表布局像素（46-3b 碰撞修正：flower 輪盤/提示牌、coffee 提示牌/標籤、cook 火候計） */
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

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
});

const PX = (x, y) => page.evaluate(([x, y]) => {
  const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
  const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
  return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
}, [x, y]);
const NEAR = (a, b, tol = 18) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;

/* cook：火候計在爐子右側牆上（826..860 × 190..390） */
await $(() => { startCooking(); cookPick('rice'); });
await page.waitForTimeout(250);
const cookBody = await PX(830, 300);
ok(NEAR(cookBody, [90, 62, 43]), `cook 火候計外框（實際 [${cookBody}] 期望 #5A3E2B）`);
const cookWall = await PX(900, 250);
ok(NEAR(cookWall, [251, 234, 211], 12), `cook 火候計右側仍是牆（實際 [${cookWall}]）`);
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

/* coffee：提示牌上移（320..620 × 120..160）＋% 標籤底（656..744 × 386..408） */
await $(() => { startCoffee(); coffeePick('americano'); });
await page.waitForTimeout(250);
const cofBoard = await PX(340, 128);
ok(NEAR(cofBoard, [138, 90, 59]), `coffee 提示牌（實際 [${cofBoard}] 期望 #8A5A3B）`);
const cofChip = await PX(660, 390);
ok(NEAR(cofChip, [255, 246, 232]), `coffee 填充% 標籤底（實際 [${cofChip}] 期望 #FFF6E8）`);
const cofCup = await PX(684, 326);
ok(NEAR(cofCup, [255, 248, 240]), `coffee 大杯杯身（實際 [${cofCup}] 期望 #FFF8F0）`);
await $(() => exitCoffee());

/* flower：輪盤在牆右上（770,190 r88）＋提示牌 (470..850 × 42..78)＋置物架未蓋到 */
await $(() => { startBouquet(); bouquetPick('mixed'); });
await page.waitForTimeout(250);
const flBoard = await PX(490, 50);
ok(NEAR(flBoard, [138, 90, 59]), `flower 提示牌文字區（實際 [${flBoard}] 期望 #8A5A3B，非輪盤框 #5A3E2B）`);
const flShelf = await PX(385, 242);
ok(NEAR(flShelf, [200, 122, 90]), `flower 置物架盆栽未蓋到（實際 [${flShelf}] 期望 #C87A5A）`);
const flTarget = await PX(770, 190);
ok(NEAR(flTarget, [232, 90, 106]), `flower 輪盤中心目標色=紅（實際 [${flTarget}] 期望 #E85A6A）`);
const flSector = await PX(840, 190);
ok(!NEAR(flSector, [249, 236, 236], 12) && !NEAR(flSector, [138, 90, 59]), `flower 輪盤扇區已繪製（實際 [${flSector}] 非背景/非提示牌）`);
const flBench = await PX(600, 340);
ok(NEAR(flBench, [185, 138, 92]), `flower 工作台未被輪盤蓋（實際 [${flBench}] 期望 #B98A5C）`);
await $(() => exitBouquet());

ok(errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? '：' + errs[0] : ''}`);
console.log(fails === 0 && errs.length === 0 ? '✅ QUICK46c 全過' : '❌ QUICK46c 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
