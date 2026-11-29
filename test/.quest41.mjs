/* 41 測試：任務看板——無課門檻進出/9 張任務卡（45 輪加 rain1）/領獎加錢/重複領無效/家具任務/存檔/Esc（R1-R8） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startQuests === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺任務看板(6,4) 2×1，沒上任何課 */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = [];
  Game.furniture.push({ id: 'questBoard', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課程門檻——startQuests 直接進 */
let r1 = await $(() => {
  startQuests();
  const in1 = Game.sub === 'quest' && !$('#screen-quest').classList.contains('hidden');
  exitQuests();
  return { in1, back: Game.sub === 'free' };
});
ok(r1.in1 && r1.back, 'R1 無課程門檻→startQuests 進出（sub=' + r1.back + '）');

/* R2：點看板→quest 畫面（2×1 中心 (7,4.5)） */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(7, 4.5);
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
  return { sub: Game.sub, screen: !$('#screen-quest').classList.contains('hidden') };
});
ok(r2.sub === 'quest' && r2.screen, 'R2 點看板→quest 畫面（sub=' + r2.sub + '）');

/* R3：9 張任務卡（45 輪加 rain1）；初始沒有可領鈕（家具 1<3、其他 0） */
let r3 = await $(() => ({ n: document.querySelectorAll('#quest-list .quest-card').length, claims: document.querySelectorAll('#quest-list .quest-claim').length }));
ok(r3.n === 9 && r3.claims === 0, 'R3 顯示 9 張任務卡+初始無可領鈕（n=' + r3.n + ', claims=' + r3.claims + '）');

/* R4：釣魚達成→setQuestUI 出現領獎鈕→claimQuest(fish1)+20 */
let r4 = await $(() => {
  Game.fish = { caught: 1 };
  setQuestUI();
  const card = document.querySelector('#quest-list .quest-card.ready');
  const hasBtn = !!card && card.querySelector('.quest-claim') !== null;
  const money0 = Game.money;
  claimQuest('fish1');
  return { hasBtn, dMoney: Game.money - money0, claimed: Game.quest ? Game.quest.claimed : null };
});
ok(r4.hasBtn && r4.dMoney === 20 && JSON.stringify(r4.claimed) === '["fish1"]', 'R4 釣魚達成→領 fish1 +20（money+' + r4.dMoney + ', claimed=' + JSON.stringify(r4.claimed) + '）');

/* R5：重複領無效 */
let r5 = await $(() => {
  const money0 = Game.money, n0 = Game.quest.claimed.length;
  claimQuest('fish1');
  return { dMoney: Game.money - money0, n: Game.quest.claimed.length - n0, card: document.querySelector('#quest-list .quest-card').className.includes('claimed') };
});
ok(r5.dMoney === 0 && r5.n === 0, 'R5 重複領魚任務→無效（money+' + r5.dMoney + '）');

/* R6：家具 3 件→build3 可領 +50 */
let r6 = await $(() => {
  Game.furniture.push({ id: 'plant', tx: 2, ty: 6, rot: 0 }, { id: 'vase', tx: 8, ty: 6, rot: 0 });
  setQuestUI();
  const money0 = Game.money;
  claimQuest('build3');
  return { dMoney: Game.money - money0, len: Game.quest.claimed.length };
});
ok(r6.dMoney === 50 && r6.len === 2, 'R6 家具滿 3 件→領 build3 +50（money+' + r6.dMoney + ', claimed n=' + r6.len + '）');

/* R7：存檔有已領任務清單 */
let r7 = await $(() => { const sv = fullSave(Game.stage); return { quest: sv.quest }; });
ok(r7.quest && JSON.stringify([...r7.quest.claimed].sort()) === '["build3","fish1"]', 'R7 fullSave.quest.claimed（' + JSON.stringify(r7.quest) + '）');

/* R8：Esc 離開→free */
await page.keyboard.press('Escape');
let r8 = await $(() => ({ sub: Game.sub, screen: $('#screen-quest').classList.contains('hidden') }));
ok(r8.sub === 'free' && r8.screen, 'R8 Esc→回 free+畫面收掉');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ QUEST41 全過' : '❌ QUEST41 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
