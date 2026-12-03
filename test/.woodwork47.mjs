/* 47 快速驗證：woodwork 木工驗收（家具課新小遊戲）——行為+物理+存檔+像素（丟棄式） */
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
const PX = (x, y) => page.evaluate(([x, y]) => {
  const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
  const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
  return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
}, [x, y]);
const NEAR = (a, b, tol = 18) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = []; /* 先空：測試門控 */
});

/* 門控：沒有家具課不能進 */
const gate = await $(() => {
  startWoodwork();
  const blocked = Woodwork === null && Game.sub === 'free';
  Game.school.selected = ['furniture'];
  startWoodwork();
  return { blocked, entered: !!Woodwork && Game.sub === 'woodwork', btn: $('#woodwork-act') && $('#woodwork-act').textContent };
});
ok(gate.blocked, '沒家具課→擋住（Woodwork null）');
ok(gate.entered, '有家具課→進場（sub=woodwork）');
ok(gate.btn === '🪑 選一件', `menu 按鈕（=${gate.btn}）`);

/* pick→ready */
const pk = await $(() => {
  woodworkPick('chair');
  return { state: Woodwork.state, btn: $('#woodwork-act').textContent, theta: Woodwork.theta };
});
ok(pk.state === 'ready' && pk.btn === '🔨 開始驗收！' && pk.theta === 0.15, `pick→ready（btn=${pk.btn}）`);

/* 第一下→run＋倒立擺會發散 */
const run = await $(() => {
  woodworkAction();
  const s0 = { state: Woodwork.state, btn: $('#woodwork-act').textContent };
  Woodwork.theta = 0.15; Woodwork.omega = 0.3; Woodwork.nextKick = 999; Woodwork.t = 0;
  updateWoodwork(0.1);
  return { s0, theta: Woodwork.theta };
});
ok(run.s0.state === 'run' && run.s0.btn === '🫸 拍拍拍！', `run 態（btn=${run.s0.btn}）`);
ok(run.theta > 0.15, `倒立擺發散（θ ${0.15}→${run.theta.toFixed(3)}）`);

/* 拍一下＝往正推 */
const tap = await $(() => {
  Woodwork.theta = 0.5; Woodwork.omega = 1;
  woodworkAction();
  return Woodwork.omega;
});
ok(tap < 0, `拍拍回正（ω 1→${tap.toFixed(2)}）`);

/* 翻倒失敗 */
const failT = await $(() => {
  Woodwork.theta = 0.55; Woodwork.omega = 0.5; Woodwork.nextKick = 999;
  updateWoodwork(0.01);
  const f = { state: Woodwork.state, fail: Woodwork.fail, msg: $('#woodwork-msg').textContent };
  Woodwork.t = 1.7; updateWoodwork(0.01); /* 跳回 menu */
  return { f, back: Woodwork.state };
});
ok(failT.f.state === 'result' && failT.f.fail === true, `翻倒→result（msg=${failT.f.msg}）`);
ok(failT.back === 'menu', '1.6s 後回 menu');

/* 成功：模擬玩家拍椅撐過 6 秒 */
const win = await $(() => {
  woodworkPick('chair'); woodworkAction();
  Woodwork.theta = 0.05; Woodwork.omega = 0; Woodwork.nextKick = 999; Woodwork.t = 0;
  const money0 = Game.money;
  for (let i = 0; i < 70 && Woodwork.state === 'run'; i++) {
    if (Math.abs(Woodwork.theta) > 0.2) { Woodwork.omega += -2.5 * Woodwork.theta; Woodwork.omega = Math.max(-4.5, Math.min(4.5, Woodwork.omega)); }
    updateWoodwork(0.1);
  }
  const w = { state: Woodwork.state, fail: Woodwork.fail, money: Game.money, n: Game.woodwork && Game.woodwork.n };
  const saved = JSON.parse(localStorage.getItem('cute-kingdom-save-v1'));
  return { w, savedN: saved.woodwork && saved.woodwork.n, money0 };
});
ok(win.w.state === 'result' && win.w.fail === false, `撐過 6 秒→驗收通過（msg 含 +15）`);
ok(win.w.money === win.money0 + 15 && win.w.n === 1, `計數＋存檔（+${win.w.money - win.money0} 元 n=${win.w.n} saved=${win.savedN}）`);

/* 像素：run 態場景 */
await $(() => {
  Woodwork.state = 'run'; Woodwork.t = 1; Woodwork.theta = 0.1; Woodwork.omega = 0; Woodwork.nextKick = 999;
});
await new Promise(r => setTimeout(r, 150)); /* 等 loop 渲染一幀 */
const P = {};
P.wall = await PX(50, 400);
P.floor = await PX(50, 500);
P.board = await PX(300, 300);
P.frame = await PX(108, 200);
P.bench = await PX(800, 365);
P.seat = await PX(465, 352);
P.gaugeGreen = await PX(490, 278);
const redPt = await $(() => { const a = -Math.PI / 2 + 0.585; return [490 + 150 * Math.cos(a), 428 + 150 * Math.sin(a)]; });
P.gaugeRed = await PX(redPt[0], redPt[1]);
P.progFill = await PX(360, 55);
P.progBg = await PX(620, 55);
ok(NEAR(P.wall, [245, 232, 211]), `牆色 ${P.wall}`);
ok(NEAR(P.floor, [232, 201, 160]), `地板 ${P.floor}`);
ok(NEAR(P.board, [62, 94, 78]), `黑板綠 ${P.board}`);
ok(NEAR(P.frame, [138, 90, 59]), `黑板木框 ${P.frame}`);
ok(NEAR(P.bench, [176, 131, 92]), `工作台 ${P.bench}`);
ok(NEAR(P.seat, [200, 155, 106]), `椅面木色 ${P.seat}`);
ok(NEAR(P.gaugeGreen, [139, 195, 74]), `量表安全綠 ${P.gaugeGreen}`);
ok(NEAR(P.gaugeRed, [232, 90, 106]), `量表危險紅 ${P.gaugeRed}`);
ok(NEAR(P.progFill, [139, 195, 74]), `進度條填充 ${P.progFill}`);
ok(NEAR(P.progBg, [255, 246, 232]), `進度條底 ${P.progBg}`);

/* exit */
const ex = await $(() => { exitWoodwork(); return { null: Woodwork === null, sub: Game.sub }; });
ok(ex.null && ex.sub === 'free', 'exit 回房間');

ok(errs.length === 0, `pageerror 0（${errs.length}${errs.length ? ': ' + errs[0] : ''}）`);
console.log(fails === 0 ? '✅ WOODWORK47 全過' : `❌ WOODWORK47 失敗 ${fails}`);
await browser.close(); server.close();
process.exit(fails === 0 ? 0 : 1);
