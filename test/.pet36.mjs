/* 36 測試：寵物課——點貓→摸摸/餵料理+親密度+料理庫存（R1-R10） */
import { chromium } from 'playwright';
import http from 'http';
import { readFile } from 'fs/promises';
import path from 'path';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
await page.waitForFunction(() => typeof beginGame === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+寵物課+貓在玩家身邊(7,7) */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['pet', 'cooking'];
  Game.player.x = 7; Game.player.y = 7; Game.moveTarget = null;
  Game.pet = { x: 7, y: 7, walking: false, happy: 60, petN: 0, feedN: 0 };
});

/* R1：初始親密 60 */
let r1 = await $(() => ({ happy: Game.pet.happy, petN: Game.pet.petN, feedN: Game.pet.feedN }));
ok(r1.happy <= 60 && r1.happy > 59.5 && r1.petN === 0 && r1.feedN === 0, 'R1 小貓初始 happy≈60/petN=0/feedN=0（' + JSON.stringify(r1) + '）');

/* R2：點貓→#pet-menu 彈出 */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(7.5, 7.5);
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
  return {
    menu: !document.getElementById('pet-menu').classList.contains('hidden'),
    main: !document.getElementById('pet-main').classList.contains('hidden'),
    sub: Game.sub,
  };
});
ok(r2.menu && r2.main && r2.sub === 'free', 'R2 點貓→#pet-menu 彈出（menu=' + r2.menu + '）');

/* R3：摸摸→happy+8、petN+1、愛心x3、選單收合 */
await page.click('#pet-pet');
let r3 = await $(() => ({ happy: Game.pet.happy, petN: Game.pet.petN, hearts: PetFx.hearts.length, menu: document.getElementById('pet-menu').classList.contains('hidden') }));
ok(r3.happy > 67 && r3.happy <= 68 && r3.petN === 1 && r3.hearts === 3 && r3.menu, 'R3 摸摸→happy≈68/petN 1/愛心x3/收合（' + JSON.stringify(r3) + '）');

/* R4：無菜餵→toast+收合（不崩） */
await $(() => openPetMenu());
await page.click('#pet-feed');
let r4 = await $(() => ({ menu: document.getElementById('pet-menu').classList.contains('hidden') }));
ok(r4.menu, 'R4 無菜餵→收合不崩');

/* R5：有菜餵→選單顯示菜鈕、餵 rice→庫存-1/feedN+1/happy+20/eat fx */
await $(() => { Game.cook = { n: 1, dishes: { rice: 2, soup: 0, grill: 1 } }; openPetMenu(); });
await page.click('#pet-feed');
let r5a = await $(() => ({ dishes: !document.getElementById('pet-dishes').classList.contains('hidden'), n: document.querySelectorAll('#pet-dishes .pet-d').length }));
ok(r5a.dishes && r5a.n === 2, 'R5 餵料理→顯示 2 道菜鈕（' + JSON.stringify(r5a) + '）');
await page.click('#pet-dishes .pet-d');
let r5b = await $(() => ({
  rice: Game.cook.dishes.rice, feedN: Game.pet.feedN, happy: Game.pet.happy,
  eat: PetFx.eat ? PetFx.eat.id : null, menu: document.getElementById('pet-menu').classList.contains('hidden'),
}));
ok(r5b.rice === 1 && r5b.feedN === 1 && r5b.happy > 87 && r5b.happy <= 88 && r5b.eat === 'rice' && r5b.menu, 'R5 餵 rice→庫存1/feedN1/happy≈88/eat fx（' + JSON.stringify(r5b) + '）');

/* R6：親密衰減（90→等 400ms 應 <90） */
await $(() => { Game.pet.happy = 90; });
await new Promise(r => setTimeout(r, 400));
let r6 = await $(() => Game.pet.happy);
ok(r6 < 90 && r6 >= 89, 'R6 親密衰減（90→' + r6.toFixed(2) + '）');

/* R7：drawCat 三種親密+愛心/進食 不崩 */
let r7 = await $(() => {
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 200;
  const c2 = cv.getContext('2d');
  try {
    drawCat(c2, 7, 7, 1, false, { hearts: [{ x: 7, y: 7, t: 0.3 }], eat: null }, 90);
    drawCat(c2, 7, 7, 1, false, { hearts: [], eat: null }, 45);
    drawCat(c2, 7, 7, 1, false, { hearts: [], eat: { id: 'soup', t: 0.5 } }, 10);
    return 'ok';
  } catch (e) { return String(e); }
});
ok(r7 === 'ok', 'R7 drawCat 親密表情/愛心/進食 不崩（' + r7 + '）');

/* R8：存檔含親密/次數/庫存 */
let r8 = await $(() => {
  const sv = fullSave('done');
  return { happy: sv.pet.happy, petN: sv.pet.petN, feedN: sv.pet.feedN, rice: sv.cook.dishes.rice };
});
ok(typeof r8.happy === 'number' && r8.petN === 1 && r8.feedN === 1 && r8.rice === 1, 'R8 fullSave 含 happy/petN/feedN/dishes（' + JSON.stringify(r8) + '）');

/* R9：Esc 收合選單 */
await $(() => openPetMenu());
await page.keyboard.press('Escape');
let r9 = await $(() => document.getElementById('pet-menu').classList.contains('hidden'));
ok(r9, 'R9 Esc→收合選單');

ok(errs.length === 0, 'pageErr 0（' + errs.length + (errs.length ? '：' + errs[0] : '') + '）');
console.log(fails === 0 ? '✅ PET36 全過' : '❌ PET36 FAIL x' + fails);
await browser.close(); server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
