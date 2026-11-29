/** 42-3：麥當勞家具角（3件商店家具 needsShop/購買解鎖/購買流程/存檔） */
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
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load', timeout: 30000 });
await p.evaluate(() => { Game.playerCfg = defaultConfig('female'); beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true); });
const R = await p.evaluate(() => {
  const out = {};
  setSub('free');
  /* R1 初始：無商店存檔、三件皆未購買 */
  out.r1_init = !Game.shop && !shopBought('armchair') && !shopBought('bookshelf') && !shopBought('loveseat');
  /* R2 定義：SHOP_FURN 價格 + BUILD_ITEMS needsShop/decor */
  out.r2_defs = SHOP_FURN.armchair === 60 && SHOP_FURN.bookshelf === 80 && SHOP_FURN.loveseat === 150
    && BUILD_ITEMS.armchair.needsShop === 'armchair' && BUILD_ITEMS.bookshelf.needsShop === 'bookshelf' && BUILD_ITEMS.loveseat.needsShop === 'loveseat'
    && BUILD_ITEMS.armchair.tab === 'decor' && BUILD_ITEMS.bookshelf.tab === 'decor' && BUILD_ITEMS.loveseat.tab === 'decor' && BUILD_ITEMS.loveseat.w === 2;
  /* R3 建造面板：未購買→3 張「麥當勞購買解鎖」灰卡 */
  if ($('#build-panel').classList.contains('hidden')) toggleBuildPanel();
  selectBuildTab('decor');
  const shopLocks = () => [...document.querySelectorAll('#build-panel .bi-lock')].filter(x => x.textContent === '麥當勞購買解鎖').length;
  out.r3_locked = shopLocks() === 3 && document.querySelectorAll('#build-panel .build-item.locked').length >= 3;
  closeBuildPanel();
  /* R4 商店 UI：家具角 3 項 + 價格鈕 */
  openShop();
  const btnTxt = [...document.querySelectorAll('#shop-furn .shop-buy')].map(x => x.textContent.trim());
  out.r4_ui = document.querySelectorAll('#shop-furn .shop-furn-item').length === 3
    && btnTxt.includes('購買 60') && btnTxt.includes('購買 80') && btnTxt.includes('購買 150');
  /* R5 買不起：錢不變、沒買 */
  Game.money = 30;
  buyShopFurn('armchair');
  out.r5_poor = Game.money === 30 && !shopBought('armchair');
  /* R6 買扶手椅：-60、存檔含 bought */
  Game.money = 500;
  buyShopFurn('armchair');
  out.r6_buy = Game.money === 440 && shopBought('armchair') && fullSave(Game.stage).shop.bought.includes('armchair');
  /* R7 重複買無效 */
  buyShopFurn('armchair');
  out.r7_dup = Game.money === 440 && Game.shop.bought.length === 1;
  /* R8 買齊三件：500-60-80-150=210 */
  buyShopFurn('bookshelf');
  buyShopFurn('loveseat');
  out.r8_all = Game.money === 210 && Game.shop.bought.length === 3 && Game.shop.bought.includes('loveseat');
  /* R9 購買後：建造面板解鎖（0 張商店鎖）+ 可進入扶手椅擺放 */
  if ($('#build-panel').classList.contains('hidden')) toggleBuildPanel();
  selectBuildTab('decor');
  const unlocked = shopLocks() === 0;
  closeBuildPanel();
  startPlacement('armchair');
  const place = Game.placement && Game.placement.item === 'armchair' && Game.sub === 'placing';
  setSub('free'); Game.placement = null;
  out.r9_unlock = unlocked && place;
  /* R10 商店鈕變 ✅ 已購買 + 關店回地圖 */
  const btns = [...document.querySelectorAll('#shop-furn .shop-buy')];
  out.r10_owned = btns.length === 3 && btns.every(x => x.disabled && x.textContent.includes('已購買'));
  closeShop();
  out.r10b_exit = Game.sub === 'map' && document.getElementById('screen-shop').classList.contains('hidden');
  return out;
});
console.log('SHOP42', JSON.stringify(R), 'pageErr:', errs.length, errs.slice(0, 2));
await b.close();
server.close();
const pass = Object.values(R).every(Boolean) && errs.length === 0;
console.log(pass ? 'PASS: shop42' : 'FAIL: shop42');
process.exit(pass ? 0 : 1);
