/* 47 快速驗證：封面手游標（DOM/位置/按下黃點/隱藏）＋截圖目視（丟棄式） */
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
await page.evaluate(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
});
let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };

/* 啟用條件＋初始隱藏 */
const base = await page.evaluate(() => ({
  exists: !!document.getElementById('ck-cursor'),
  htmlCls: document.documentElement.classList.contains('ck-cursor'),
  native: getComputedStyle(document.documentElement).cursor,
  display: getComputedStyle(document.getElementById('ck-cursor')).display,
}));
ok(base.exists, '#ck-cursor 已建立');
ok(base.htmlCls, 'html.ck-cursor 已加');
ok(base.native === 'none', `原生游標 hidden（=${base.native}）`);
ok(base.display === 'none', `初始隱藏（=${base.display}）`);

/* mousemove→跟隨 */
await page.mouse.move(400, 300);
await new Promise(r => setTimeout(r, 50));
const mv = await page.evaluate(() => {
  const c = document.getElementById('ck-cursor');
  return { display: getComputedStyle(c).display, t: c.style.transform };
});
ok(mv.display === 'block', `移動後顯示（=${mv.display}）`);
ok(mv.t.includes('384') && mv.t.includes('297'), `指尖對準滑鼠（transform=${mv.t}）`);

/* 截圖：正常態 */
await page.screenshot({ path: '/tmp/cur-normal.png', clip: { x: 300, y: 200, width: 300, height: 220 } });

/* 按下→黃點 */
await page.mouse.down();
await new Promise(r => setTimeout(r, 350));
const down = await page.evaluate(() => {
  const c = document.getElementById('ck-cursor');
  const d = c.querySelector('.cdot');
  return { cls: c.classList.contains('down'), dot: getComputedStyle(d).opacity, n: c.querySelectorAll('.cdot').length };
});
ok(down.cls, 'pointerdown→.down');
ok(+down.dot > 0.9, `3 黃點顯示（opacity=${down.dot} n=${down.n}）`);
ok(down.n === 3, '剛好 3 個黃點');
await page.screenshot({ path: '/tmp/cur-down.png', clip: { x: 300, y: 200, width: 300, height: 220 } });
await page.mouse.up();
await new Promise(r => setTimeout(r, 150));
const up = await page.evaluate(() => document.getElementById('ck-cursor').classList.contains('down'));
ok(!up, 'pointerup 移除 .down');

/* 離開視窗→隱藏 */
const hid = await page.evaluate(() => {
  document.documentElement.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
  return getComputedStyle(document.getElementById('ck-cursor')).display;
});
ok(hid === 'none', `離開視窗隱藏（=${hid}）`);

ok(errs.length === 0, `pageerror 0（${errs.length}）`);
console.log(fails === 0 ? '✅ QUICK47C 全過' : `❌ QUICK47C 失敗 ${fails}`);
await browser.close(); server.close();
process.exit(fails === 0 ? 0 : 1);
