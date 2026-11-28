/* 38 測試：花藝課——點花架→3花束→三段 timing（剪枝/綁束/裝飾）→束+錢（R1-R8） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startBouquet === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺花架(6,4) */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['flower'];
  Game.furniture.push({ id: 'flowerStand', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課不能插花 */
let r1 = await $(() => {
  Game.school.selected = [];
  startBouquet();
  return { bq: !!Bouquet, sub: Game.sub };
});
ok(!r1.bq && r1.sub === 'free', 'R1 無花藝課→startBouquet 不進入（sub=' + r1.sub + '）');
await $(() => { Game.school.selected = ['flower']; });

/* R2：點花架→進花藝場景 */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(6.5, 4.5); /* 格子中心（P 回角落座標，中心 +0.5） */
  const cx = nx * Game.ws + Game.offX, cy = ny * Game.ws + Game.offY;
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  return { bq: !!Bouquet, sub: Game.sub, screen: !$('#screen-flower').classList.contains('hidden'), state: Bouquet && Bouquet.state };
});
ok(r2.bq && r2.sub === 'flower' && r2.screen && r2.state === 'menu', 'R2 點花架→flower 場景+menu（sub=' + r2.sub + '）');

/* R3：menu 花束鈕顯示 */
let r3 = await $(() => ({ recs: !$('#flower-recipes').classList.contains('hidden'), n: document.querySelectorAll('#flower-recipes .flower-r').length }));
ok(r3.recs && r3.n === 3, 'R3 menu 顯示 3 花束鈕（n=' + r3.n + '）');

/* R4：選花束→make 狀態+zone 合法 */
let r4 = await $(() => {
  bouquetPick('mixed');
  return { state: Bouquet.state, id: Bouquet.recipe.id, z0: +Bouquet.zone.z0.toFixed(2), z1: +Bouquet.zone.z1.toFixed(2), w: +(Bouquet.zone.z1 - Bouquet.zone.z0).toFixed(2) };
});
ok(r4.state === 'make' && r4.id === 'mixed' && r4.z0 >= 0.05 && r4.z1 <= 0.95 && Math.abs(r4.w - 0.22) < 0.01, 'R4 bouquetPick(mixed)→make+zone 0.22（z=' + r4.z0 + '~' + r4.z1 + '）');

/* R5：標記會移動＋三下命中→result+加錢（每段加速） */
let r5 = await $(async () => {
  const m0 = Bouquet.mark;
  await new Promise(r => setTimeout(r, 150));
  const moved = Math.abs(Bouquet.mark - m0) > 0.02;
  Bouquet.mark = (Bouquet.zone.z0 + Bouquet.zone.z1) / 2; bouquetAction();
  const s1 = Bouquet.stage === 1 && Bouquet.state === 'make';
  const sp1 = +Bouquet.speed.toFixed(2);
  Bouquet.mark = (Bouquet.zone.z0 + Bouquet.zone.z1) / 2; bouquetAction();
  const s2 = Bouquet.stage === 2;
  const sp2 = +Bouquet.speed.toFixed(2);
  const money0 = Game.money, n0 = Game.flower ? Game.flower.n : 0;
  Bouquet.mark = (Bouquet.zone.z0 + Bouquet.zone.z1) / 2; bouquetAction();
  return { moved, s1, s2, sp1, sp2, state: Bouquet.state, dMoney: Game.money - money0, dn: (Game.flower ? Game.flower.n : 0) - n0 };
});
ok(r5.moved, 'R5 標記會移動（updateBouquet 跑）');
ok(r5.s1 && Math.abs(r5.sp1 - 2.4) < 0.05, 'R5 第一下剪枝命中→stage 1+加速 2.0*1.2（speed=' + r5.sp1 + '）');
ok(r5.s2 && Math.abs(r5.sp2 - 2.88) < 0.05, 'R5 第二下綁束命中→stage 2+加速（speed=' + r5.sp2 + '）');
ok(r5.state === 'result' && r5.dMoney === 30 && r5.dn === 1, 'R5 第三下裝飾命中→result+30元+1束（money+' + r5.dMoney + '）');

/* R6：result 自動回 menu；失手→折斷回 menu */
let r6 = await $(async () => {
  await new Promise(r => setTimeout(r, 1700)); /* result 1.6s 自動回 menu */
  const auto = Bouquet.state === 'menu';
  bouquetPick('rose');
  Bouquet.mark = 0.01; /* zone z0>=0.06，必然區外 */
  bouquetAction();
  return { auto, state: Bouquet.state, msg: $('#flower-msg').textContent };
});
ok(r6.auto && r6.state === 'menu' && /折斷/.test(r6.msg), 'R6 result 自動回 menu；失手→折斷（' + r6.msg + '）');

/* R7：存檔有做束數 */
let r7 = await $(() => {
  const sv = fullSave(Game.stage);
  return { flower: sv.flower };
});
ok(r7.flower && r7.flower.n === 1, 'R7 fullSave.flower.n=1（' + JSON.stringify(r7.flower) + '）');

/* R8：Esc 離開→free */
await page.keyboard.press('Escape');
let r8 = await $(() => ({ sub: Game.sub, bq: !!Bouquet, screen: $('#screen-flower').classList.contains('hidden') }));
ok(r8.sub === 'free' && !r8.bq && r8.screen, 'R8 Esc→回 free+Bouquet 清空');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ FLOWER38 全過' : '❌ FLOWER38 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
