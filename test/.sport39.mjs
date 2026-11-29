/* 39 測試：體育課——點跑道→3賽事→三段 timing（起跑/過關/衝線）→次數+錢（R1-R8） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startSport === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺跑道(6,4) 2×1 */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['sport'];
  Game.furniture.push({ id: 'track', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課不能比賽 */
let r1 = await $(() => {
  Game.school.selected = [];
  startSport();
  return { rn: !!Runner, sub: Game.sub };
});
ok(!r1.rn && r1.sub === 'free', 'R1 無體育課→startSport 不進入（sub=' + r1.sub + '）');
await $(() => { Game.school.selected = ['sport']; });

/* R2：點跑道→進體育場景（2×1 中心 (7,4.5)） */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(7, 4.5);
  const cx = nx * Game.ws + Game.offX, cy = ny * Game.ws + Game.offY;
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  return { rn: !!Runner, sub: Game.sub, screen: !$('#screen-sport').classList.contains('hidden'), state: Runner && Runner.state };
});
ok(r2.rn && r2.sub === 'sport' && r2.screen && r2.state === 'menu', 'R2 點跑道→sport 場景+menu（sub=' + r2.sub + '）');

/* R3：menu 賽事鈕顯示 */
let r3 = await $(() => ({ recs: !$('#sport-events').classList.contains('hidden'), n: document.querySelectorAll('#sport-events .sport-e').length }));
ok(r3.recs && r3.n === 3, 'R3 menu 顯示 3 賽事鈕（n=' + r3.n + '）');

/* R4：選賽事→make 狀態+zone 合法 */
let r4 = await $(() => {
  sportPick('hurdle');
  return { state: Runner.state, id: Runner.ev.id, z0: +Runner.zone.z0.toFixed(2), z1: +Runner.zone.z1.toFixed(2), w: +(Runner.zone.z1 - Runner.zone.z0).toFixed(2) };
});
ok(r4.state === 'make' && r4.id === 'hurdle' && r4.z0 >= 0.05 && r4.z1 <= 0.95 && Math.abs(r4.w - 0.22) < 0.01, 'R4 sportPick(hurdle)→make+zone 0.22（z=' + r4.z0 + '~' + r4.z1 + '）');

/* R5：標記會移動＋三下命中→result+加錢（每段加速） */
let r5 = await $(async () => {
  const m0 = Runner.mark;
  await new Promise(r => setTimeout(r, 150));
  const moved = Math.abs(Runner.mark - m0) > 0.02;
  Runner.mark = (Runner.zone.z0 + Runner.zone.z1) / 2; sportAction();
  const s1 = Runner.stage === 1 && Runner.state === 'make';
  const sp1 = +Runner.speed.toFixed(2);
  Runner.mark = (Runner.zone.z0 + Runner.zone.z1) / 2; sportAction();
  const s2 = Runner.stage === 2;
  const sp2 = +Runner.speed.toFixed(2);
  const money0 = Game.money, n0 = Game.sport ? Game.sport.n : 0;
  Runner.mark = (Runner.zone.z0 + Runner.zone.z1) / 2; sportAction();
  return { moved, s1, s2, sp1, sp2, state: Runner.state, dMoney: Game.money - money0, dn: (Game.sport ? Game.sport.n : 0) - n0 };
});
ok(r5.moved, 'R5 標記會移動（updateSport 跑）');
ok(r5.s1 && Math.abs(r5.sp1 - 2.4) < 0.05, 'R5 第一下起跑命中→stage 1+加速 2.0*1.2（speed=' + r5.sp1 + '）');
ok(r5.s2 && Math.abs(r5.sp2 - 2.88) < 0.05, 'R5 第二下過關命中→stage 2+加速（speed=' + r5.sp2 + '）');
ok(r5.state === 'result' && r5.dMoney === 30 && r5.dn === 1, 'R5 第三下衝線命中→result+30元+1次（money+' + r5.dMoney + '）');

/* R6：result 自動回 menu；失手→喘氣回 menu */
let r6 = await $(async () => {
  await new Promise(r => setTimeout(r, 1700)); /* result 1.6s 自動回 menu */
  const auto = Runner.state === 'menu';
  sportPick('dash');
  Runner.mark = 0.01; /* zone z0>=0.06，必然區外 */
  sportAction();
  return { auto, state: Runner.state, msg: $('#sport-msg').textContent };
});
ok(r6.auto && r6.state === 'menu' && /喘氣/.test(r6.msg), 'R6 result 自動回 menu；失手→喘氣（' + r6.msg + '）');

/* R7：存檔有跑次數 */
let r7 = await $(() => {
  const sv = fullSave(Game.stage);
  return { sport: sv.sport };
});
ok(r7.sport && r7.sport.n === 1, 'R7 fullSave.sport.n=1（' + JSON.stringify(r7.sport) + '）');

/* R8：Esc 離開→free */
await page.keyboard.press('Escape');
let r8 = await $(() => ({ sub: Game.sub, rn: !!Runner, screen: $('#screen-sport').classList.contains('hidden') }));
ok(r8.sub === 'free' && !r8.rn && r8.screen, 'R8 Esc→回 free+Runner 清空');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ SPORT39 全過' : '❌ SPORT39 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
