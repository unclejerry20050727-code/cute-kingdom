/* 45 測試：日/夜與天氣循環（45-1）——palette 精確值 + canvas 像素（窗景天色/房間疊色/地圖變暗）
   + 午夜抽天氣 + 聽雨計數 + badge emoji + 存檔載入 + 任務 9 張 + pageErr（R0-R12） */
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
await page.waitForFunction(() => typeof beginGame === 'function' && typeof updateDaylight === 'function', null, { timeout: 20000 });
const $ = (f, a) => page.evaluate(f, a);
let fails = 0;

/* 像素 helper 注入頁內（Playwright 函式序列化只帶自包含代碼，不能引用 Node 端 const） */
await page.addScriptTag({ content: `
  window.__S = {
    SAMPLE(p) {
      const px = Math.round(Game.dpr * (Game.ws * p.x + Game.offX));
      const py = Math.round(Game.dpr * (Game.ws * p.y + Game.offY));
      return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
    },
    FLOOR_P() { const r = P(2.5, 2.5); return { x: r[0], y: r[1] }; },
    /* 窗戶天空區 25 點格線（x 3.0~4.5 × oy -230~-160）：數「接近 exp 色」點（太陽/月亮/雲佔掉幾點，門檻 ≥15） */
    WIN_SCAN(exp, tol) {
      let hit = 0;
      for (const tx of [3.0, 3.3, 3.6, 3.9, 4.5]) for (const oy of [-230, -220, -200, -190, -160]) {
        const r = P(tx, 0, oy);
        const px = Math.round(Game.dpr * (Game.ws * r[0] + Game.offX));
        const py = Math.round(Game.dpr * (Game.ws * r[1] + Game.offY));
        const d = [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
        if (Math.abs(d[0] - exp[0]) <= tol && Math.abs(d[1] - exp[1]) <= tol && Math.abs(d[2] - exp[2]) <= tol) hit++;
      }
      return hit;
    },
    /* 地圖 5 點取樣 */
    MAP_PX() {
      const out = [];
      for (const q of [[200, 200], [400, 300], [600, 400], [300, 450], [700, 250]]) {
        const px = Math.round(Game.dpr * (Game.ws * q[0] + Game.offX));
        const py = Math.round(Game.dpr * (Game.ws * q[1] + Game.offY));
        out.push([...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3));
      }
      return out;
    },
  };
`});

/* 設定：新遊戲（furniture 空、無課）→ 房間乾淨好取樣地板 */
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
});
await page.waitForTimeout(400);

const NEAR = (a, b, tol) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
const mixHexNode = (a, b, t) => { /* 與頁內 mixHex 同式（算期望值） */
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

/* R0：新遊戲 1/1 08:00 sunny / DAYLIGHT.day / 窗景原色 */
let r0 = await $(() => ({
  clock: { ...Game.clock }, weather: Game.weather,
  phase: DAYLIGHT.phase, sky: C_ROOM.sky, tint: DAYLIGHT.tint,
}));
ok(r0.weather === 'sunny' && r0.clock.month === 1 && r0.clock.day === 1 && r0.clock.hour === 8 && r0.phase === 'day' && r0.sky === '#CBE9F8' && r0.tint === 'rgba(0,0,0,0)',
  `R0 新遊戲 1/1 08:00 sunny（phase=${r0.phase}, sky=${r0.sky}）`);

/* R1：白天 sunny——窗景 25 點多數=原天色；地板記錄對照 */
const r1floor = await $(() => __S.SAMPLE(__S.FLOOR_P()));
const r1hits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [203, 233, 248], tol: 12 });
ok(r1hits >= 15, `R1 白天 sunny 窗景天色（25 點中 ${r1hits} 點=#CBE9F8）`);

/* R3：黃昏 18:00——palette 精確 + 窗景變橙 */
await $(() => { Game.clock.hour = 18; Game.clock.min = 0; return true; });
await page.waitForTimeout(200);
let r3sky = await $(() => C_ROOM.sky);
const r3hits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [255, 158, 122], tol: 20 });
ok(r3sky === '#FF9E7A' && r3hits >= 15, `R3 黃昏 18:00 窗景變橙（sky=${r3sky}, ${r3hits}/25）`);

/* R4：黎明 06:00——palette 精確 + 窗景變暖 */
await $(() => { Game.clock.hour = 6; Game.clock.min = 0; return true; });
await page.waitForTimeout(200);
const r4sky = await $(() => C_ROOM.sky);
const r4hits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [255, 217, 168], tol: 20 });
ok(r4sky === '#FFD9A8' && r4hits >= 15, `R4 黎明 06:00 窗景變暖（sky=${r4sky}, ${r4hits}/25）`);

/* R2+R11：夜晚 23:00——palette 精確 + 窗景變暗藍 + 房間地板被疊色變暗（day vs night） */
await $(() => { Game.clock.hour = 23; Game.clock.min = 0; return true; });
await page.waitForTimeout(200);
const r2sky = await $(() => C_ROOM.sky);
const r2night = await $(() => DAYLIGHT.night);
const r2hits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [49, 64, 110], tol: 15 });
const r2floor = await $(() => __S.SAMPLE(__S.FLOOR_P()));
ok(r2sky === '#31406E' && r2night === true && r2hits >= 15, `R2 夜晚 23:00 窗景變暗藍+月（sky=${r2sky}, ${r2hits}/25）`);
ok(!NEAR(r2floor, r1floor, 15), `R11 夜晚房間地板疊色變暗（day [${r1floor}] → night [${r2floor}]）`);

/* 回白天 sunny（給 R5 做對照） */
await $(() => { Game.clock.hour = 12; Game.clock.min = 0; Game.weather = 'sunny'; return true; });
await page.waitForTimeout(200);

/* R5a：多雲——天空色 = mixHex(原天色, #9FB4C4, 0.55) 精確 */
await $(() => { Game.weather = 'cloudy'; return true; });
await page.waitForTimeout(200);
const r5asky = await $(() => C_ROOM.sky);
const r5ahits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [179, 204, 220], tol: 8 });
const expCloudy = mixHexNode('#CBE9F8', '#9FB4C4', 0.55);
ok(r5asky === expCloudy && r5ahits >= 15, `R5a 多雲天空色精確（sky=${r5asky} 期望 ${expCloudy}, ${r5ahits}/25）`);

/* R5b：下雨——palette 精確 + DAYLIGHT.rain + 窗景變灰 */
await $(() => { Game.weather = 'rainy'; return true; });
await page.waitForTimeout(200);
const r5bsky = await $(() => C_ROOM.sky);
const r5brain = await $(() => DAYLIGHT.rain);
const r5bhits = await $((arg) => __S.WIN_SCAN(arg.exp, arg.tol), { exp: [149, 173, 192], tol: 12 });
const expRainy = mixHexNode('#CBE9F8', '#7E93A8', 0.7);
ok(r5bsky === expRainy && r5brain === true && r5bhits >= 15, `R5b 下雨天空色精確（sky=${r5bsky} 期望 ${expRainy}, rain=${r5brain}, ${r5bhits}/25）`);

/* R5c：地圖雨天變暗（sunny 基線 vs rainy，5 點平均通道差） */
await $(() => { Game.weather = 'sunny'; Game.mapP = { x: 490, y: 235, facing: 'down', walkT: 0, walking: false }; setSub('map'); return true; });
await page.waitForTimeout(250);
const mapSunny = await $(() => __S.MAP_PX());
await $(() => { Game.weather = 'rainy'; return true; });
await page.waitForTimeout(250);
const mapRainy = await $(() => __S.MAP_PX());
const mapDiff = mapSunny.reduce((s, c, i) => s + Math.abs(c[0] - mapRainy[i][0]) + Math.abs(c[1] - mapRainy[i][1]) + Math.abs(c[2] - mapRainy[i][2]), 0) / (mapSunny.length * 3);
ok(mapDiff >= 5, `R5c 地圖雨天變暗（5 點平均通道差 ${mapDiff.toFixed(1)} ≥ 5）`);
await $(() => { Game.weather = 'sunny'; setSub('free'); return true; });
await page.waitForTimeout(150);

/* R6：午夜 0:00 抽新天氣（Math.random 鎖 0.9 → rainy；day+1） */
let r6 = await $(() => {
  Game.weather = 'sunny';
  Game.clock.hour = 23; Game.clock.min = 59; Game.clock.day = 10;
  const _r = Math.random; Math.random = () => 0.9;
  advanceClockMinute();
  Math.random = _r;
  return { day: Game.clock.day, hour: Game.clock.hour, min: Game.clock.min, weather: Game.weather };
});
ok(r6.day === 11 && r6.hour === 0 && r6.min === 0 && r6.weather === 'rainy',
  `R6 午夜抽天氣（1/10 23:59→1/11 0:00, weather=${r6.weather}）`);

/* R7：聽雨計數——rainy+在家整點 +1；不在家（map）不加；QUESTS rain1 get() 同步 */
let r7 = await $(() => {
  const h0 = Game.wx.rainH;
  Game.clock.hour = 10; Game.clock.min = 59;
  advanceClockMinute(); /* 11:00，sub=free → +1 */
  const h1 = Game.wx.rainH;
  Game.mapP = { x: 490, y: 235, facing: 'down', walkT: 0, walking: false };
  setSub('map');
  Game.clock.min = 59;
  advanceClockMinute(); /* 12:00，sub=map → 不加 */
  const h2 = Game.wx.rainH;
  setSub('free');
  const q = QUESTS.find(x => x.id === 'rain1');
  return { h0, h1, h2, qGet: q ? q.get() : null, qNeed: q ? q.need : null };
});
ok(r7.h1 === r7.h0 + 1 && r7.h2 === r7.h1 && r7.qGet === r7.h2 && r7.qNeed === 3,
  `R7 聽雨計數（在家 +1→${r7.h1}，map 不加→${r7.h2}，rain1 get=${r7.qGet}/3）`);

/* R8：badge 顯示天氣 emoji（等 1.4 秒讓 tickClock 自然走 1 分鐘更新文字） */
await $(() => { Game.weather = 'cloudy'; return true; });
await page.waitForTimeout(1400);
let r8 = await $(() => ({ badge: $('#clock-badge').textContent, expect: clockText() }));
ok(r8.badge.includes('⛅') && r8.badge === r8.expect, `R8 badge 含天氣 emoji（「${r8.badge}」）`);

/* R9：存檔——fullSave 含 weather/wx；載入還原；舊存檔（無欄位）預設 sunny/0 */
let r9 = await $(() => {
  const sv = fullSave(Game.stage);
  const s1 = { weather: sv.weather, wx: sv.wx };
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done', weather: 'rainy', wx: { rainH: 5 } }, true);
  const s2 = { weather: Game.weather, wx: Game.wx.rainH };
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true); /* 舊存檔無 weather/wx */
  const s3 = { weather: Game.weather, wx: Game.wx.rainH };
  setSub('free');
  return { s1, s2, s3 };
});
ok(r9.s1.weather === 'cloudy' && r9.s1.wx.rainH === 1 && r9.s2.weather === 'rainy' && r9.s2.wx === 5 && r9.s3.weather === 'sunny' && r9.s3.wx === 0,
  `R9 存檔（save=${JSON.stringify(r9.s1)}；載入=${JSON.stringify(r9.s2)}；舊存檔=${JSON.stringify(r9.s3)}）`);

/* R10：任務 9 張，rain1 在列（0/3） */
let r10 = await $(() => {
  startQuests();
  const cards = [...document.querySelectorAll('#quest-list .quest-card')];
  const rain = cards.find(c => c.textContent.includes('窗邊聽雨'));
  const txt = rain ? rain.textContent : '';
  exitQuests();
  return { n: cards.length, hasRain: !!rain, txt03: txt.includes('0 / 3') };
});
ok(r10.n === 9 && r10.hasRain && r10.txt03, `R10 任務 9 張含 rain1「窗邊聽雨」0/3（n=${r10.n}）`);

/* R12：pageErr */
ok(errs.length === 0, 'R12 pageErr 0（' + errs.length + (errs.length ? ': ' + errs[0] : '') + '）');
console.log(fails === 0 && errs.length === 0 ? '✅ DAYLIGHT45 全過' : '❌ DAYLIGHT45 有失敗（' + fails + '）');
await browser.close();
server.close();
process.exit(fails === 0 && errs.length === 0 ? 0 : 1);
