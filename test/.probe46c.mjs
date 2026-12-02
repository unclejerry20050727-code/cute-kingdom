/* 46 探針：cook 場景 (828,193) 周圍像素 */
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
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction(() => typeof beginGame === 'function', null, { timeout: 20000 });
const $ = (f) => page.evaluate(f);
await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking'];
  startCooking(); cookPick('rice');
});
await page.waitForTimeout(300);
const grid = await page.evaluate(() => {
  const out = [];
  for (let xx = 800; xx <= 880; xx += 10) {
    let row = '';
    for (let yy = 170; yy <= 410; yy += 10) {
      const px = Math.round(Game.dpr * (Game.ws * xx + Game.offX));
      const py = Math.round(Game.dpr * (Game.ws * yy + Game.offY));
      const d = [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
      row += d.join(',') + ' | ';
    }
    out.push('xx=' + xx + '  ' + row);
  }
  out.push('flame=' + Cook.flame.toFixed(2) + ' zone=' + JSON.stringify(Cook.zone));
  return out.join('\n');
}, null);
console.log(grid);
await browser.close(); server.close();
