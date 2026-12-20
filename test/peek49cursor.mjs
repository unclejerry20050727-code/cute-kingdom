/* 49-1 驗證：封面游標截圖（常駐 + 點擊 .down 兩態） */
import { chromium } from 'playwright';
import http from 'http';
import { readFile } from 'fs/promises';
import path from 'path';

const ROOT = '/home/obot/Projects/20261023_3rd-game';
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  try {
    const data = await readFile(path.join(ROOT, p));
    res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('⚠️ pageerror:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('⚠️ console:', m.text()); });

await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForTimeout(1200); /* cover 入場動畫 */
await page.mouse.move(640, 360);
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/shots49/idle.png' });

await page.mouse.down();
await page.waitForTimeout(400); /* .down scale transition */
await page.screenshot({ path: '/tmp/shots49/down.png' });
await page.mouse.up();

/* 游標區域放大裁切（idle）：游標 div 約在 (619.75, 336.6) 起 59.4×64.8 */
const el = await page.$('#ck-cursor');
const box = await el.boundingBox();
console.log('cursor box:', JSON.stringify(box));
await page.screenshot({ path: '/tmp/shots49/cursor-crop.png', clip: { x: box.x - 15, y: box.y - 15, width: box.width + 30, height: box.height + 30 } });

await browser.close();
server.close();
console.log('done');
