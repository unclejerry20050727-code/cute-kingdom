/* 40 測試：跳舞課——點舞池地板→3首歌→三段 timing（拍點/舞步/收尾）→次數+錢（R1-R8） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof startDance === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
let fails = 0;

/* 設定：完成存檔+擺舞池地板(6,4) 2×2 */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['dance'];
  Game.furniture.push({ id: 'danceFloor', tx: 6, ty: 4, rot: 0 });
  rebuildBlocked();
});

/* R1：無課不能跳 */
let r1 = await $(() => {
  Game.school.selected = [];
  startDance();
  return { rn: !!Dancer, sub: Game.sub };
});
ok(!r1.rn && r1.sub === 'free', 'R1 無跳舞課→startDance 不進入（sub=' + r1.sub + '）');
await $(() => { Game.school.selected = ['dance']; });

/* R2：點地板→進舞池場景（2×2 中心 (7,5)） */
let r2 = await $(() => {
  const [nx, ny] = tileScreen(7, 5);
  const cx = nx * Game.ws + Game.offX, cy = ny * Game.ws + Game.offY;
  Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
  return { rn: !!Dancer, sub: Game.sub, screen: !$('#screen-dance').classList.contains('hidden'), state: Dancer && Dancer.state };
});
ok(r2.rn && r2.sub === 'dance' && r2.screen && r2.state === 'menu', 'R2 點地板→dance 場景+menu（sub=' + r2.sub + '）');

/* R3：menu 歌曲鈕顯示 */
let r3 = await $(() => ({ recs: !$('#dance-songs').classList.contains('hidden'), n: document.querySelectorAll('#dance-songs .dance-s').length }));
ok(r3.recs && r3.n === 3, 'R3 menu 顯示 3 歌曲鈕（n=' + r3.n + '）');

/* R4：選歌→make 狀態+zone 合法 */
let r4 = await $(() => {
  dancePick('salsa');
  return { state: Dancer.state, id: Dancer.song.id, z0: +Dancer.zone.z0.toFixed(2), z1: +Dancer.zone.z1.toFixed(2), w: +(Dancer.zone.z1 - Dancer.zone.z0).toFixed(2) };
});
ok(r4.state === 'make' && r4.id === 'salsa' && r4.z0 >= 0.05 && r4.z1 <= 0.95 && Math.abs(r4.w - 0.22) < 0.01, 'R4 dancePick(salsa)→make+zone 0.22（z=' + r4.z0 + '~' + r4.z1 + '）');

/* R5：標記會移動＋三下命中→result+加錢（每段加速） */
let r5 = await $(async () => {
  const m0 = Dancer.mark;
  await new Promise(r => setTimeout(r, 150));
  const moved = Math.abs(Dancer.mark - m0) > 0.02;
  Dancer.mark = (Dancer.zone.z0 + Dancer.zone.z1) / 2; danceAction();
  const s1 = Dancer.stage === 1 && Dancer.state === 'make';
  const sp1 = +Dancer.speed.toFixed(2);
  Dancer.mark = (Dancer.zone.z0 + Dancer.zone.z1) / 2; danceAction();
  const s2 = Dancer.stage === 2;
  const sp2 = +Dancer.speed.toFixed(2);
  const money0 = Game.money, n0 = Game.dance ? Game.dance.n : 0;
  Dancer.mark = (Dancer.zone.z0 + Dancer.zone.z1) / 2; danceAction();
  return { moved, s1, s2, sp1, sp2, state: Dancer.state, dMoney: Game.money - money0, dn: (Game.dance ? Game.dance.n : 0) - n0 };
});
ok(r5.moved, 'R5 標記會移動（updateDance 跑）');
ok(r5.s1 && Math.abs(r5.sp1 - 2.4) < 0.05, 'R5 第一下拍點命中→stage 1+加速 2.0*1.2（speed=' + r5.sp1 + '）');
ok(r5.s2 && Math.abs(r5.sp2 - 2.88) < 0.05, 'R5 第二下舞步命中→stage 2+加速（speed=' + r5.sp2 + '）');
ok(r5.state === 'result' && r5.dMoney === 30 && r5.dn === 1, 'R5 第三下收尾命中→result+30元+1首（money+' + r5.dMoney + '）');

/* R6：result 自動回 menu；失手→頭暈回 menu */
let r6 = await $(async () => {
  await new Promise(r => setTimeout(r, 1700)); /* result 1.6s 自動回 menu */
  const auto = Dancer.state === 'menu';
  dancePick('waltz');
  Dancer.mark = 0.01; /* zone z0>=0.06，必然區外 */
  danceAction();
  return { auto, state: Dancer.state, msg: $('#dance-msg').textContent };
});
ok(r6.auto && r6.state === 'menu' && /轉暈/.test(r6.msg), 'R6 result 自動回 menu；失手→轉暈（' + r6.msg + '）');

/* R7：存檔有跳舞數 */
let r7 = await $(() => {
  const sv = fullSave(Game.stage);
  return { dance: sv.dance };
});
ok(r7.dance && r7.dance.n === 1, 'R7 fullSave.dance.n=1（' + JSON.stringify(r7.dance) + '）');

/* R8：Esc 離開→free */
await page.keyboard.press('Escape');
let r8 = await $(() => ({ sub: Game.sub, rn: !!Dancer, screen: $('#screen-dance').classList.contains('hidden') }));
ok(r8.sub === 'free' && !r8.rn && r8.screen, 'R8 Esc→回 free+Dancer 清空');

ok(errs.length === 0, 'pageErr 0（' + errs.length + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ DANCE40 全過' : '❌ DANCE40 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
