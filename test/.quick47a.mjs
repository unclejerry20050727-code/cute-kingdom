/* 47 快速驗證：coffee/sport ready 態＋dance offs＋flower 擺動（丟棄式） */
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
let fails = 0;
const ok = (b, m) => { console.log((b ? 'PASS' : 'FAIL') + ' ' + m); if (!b) fails++; };

await $(() => {
  Game.playerCfg = defaultConfig('female');
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
  setSub('free');
  Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance', 'furniture'];
});

/* 47-1 coffee：pick→ready（不直接倒），第一下開始倒，第二下停流 */
const cf = await $(() => {
  const out = {};
  startCoffee(); coffeePick('latte');
  out.p = { state: Coffee.state, btn: $('#coffee-act').textContent, fill: Coffee.fill };
  updateCoffee(0.1);
  out.afterUpdate = { state: Coffee.state, fill: Coffee.fill };
  coffeeAction();
  out.start = { state: Coffee.state, btn: $('#coffee-act').textContent };
  updateCoffee(0.1);
  out.filling = Coffee.fill > 0;
  Coffee.fill = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
  out.end = { state: Coffee.state, n: Game.coffee && Game.coffee.n, money: Game.money };
  return out;
});
ok(cf.p.state === 'ready' && cf.p.btn === '🫗 開始倒！' && cf.p.fill === 0, `coffee pick→ready（btn=${cf.p.btn}）`);
ok(cf.afterUpdate.state === 'ready' && cf.afterUpdate.fill === 0, 'coffee ready 態不填充');
ok(cf.start.state === 'cook' && cf.start.btn === '🫗 停流！', `coffee 第一下→cook（btn=${cf.start.btn}）`);
ok(cf.filling, 'coffee cook 態開始填充');
ok(cf.end.state === 'result' && cf.end.n === 1 && cf.end.money >= 30, `coffee 金帶停流成功（n=${cf.end.n} money=${cf.end.money}）`);
await $(() => { Coffee.state = 'menu'; Coffee.t = 0; Coffee.recipe = null; setCoffeeUI(); setSub('free'); });

/* 47-2 sport：pick→ready（不跑），第一下起跑 */
const sp = await $(() => {
  const out = {};
  startSport(); sportPick('dash');
  out.p = { state: Runner.state, x: Runner.x, btn: $('#sport-act').textContent };
  updateSport(0.1);
  out.still = Runner.x;
  sportAction();
  out.start = Runner.state;
  updateSport(0.1);
  out.moving = Runner.x;
  return out;
});
ok(sp.p.state === 'ready' && sp.p.x === 120 && sp.p.btn === '🏃 起跑！', `sport pick→ready（x=${sp.p.x} btn=${sp.p.btn}）`);
ok(sp.still === 120, 'sport ready 態不跑');
ok(sp.start === 'run', 'sport 第一下→run');
ok(sp.moving > 125, `sport run 態移動（x=${sp.moving.toFixed(1)}）`);
await $(() => { setSub('free'); });

/* 47-3 dance：每首自訂 rhythm pattern */
const dn = await $(() => {
  const out = {};
  startDance();
  const gap = (id) => { Dancer.state = 'menu'; dancePick(id); const n = Dancer.notes; return [n[3].hitTime - n[2].hitTime, n[5].hitTime - n[4].hitTime]; };
  out.waltz = gap('waltz');
  out.salsa = gap('salsa');
  out.break = gap('break');
  return out;
});
ok(Math.abs(dn.waltz[0] - 0.9) < 0.01, `waltz 3/4 拍（gap=${dn.waltz[0].toFixed(2)}）`);
ok(Math.abs(dn.salsa[0] - 0.35) < 0.01, `salsa 長短拍（gap=${dn.salsa[0].toFixed(2)}）`);
ok(Math.abs(dn.break[1] - 1.1) < 0.01, `break freeze（gap=${dn.break[1].toFixed(2)}＝空兩拍）`);
await $(() => { Dancer.state = 'menu'; setDanceUI(); setSub('free'); });

/* 47-4 flower：速度提升＋擺動 */
const fl = await $(() => {
  const out = {};
  startBouquet(); bouquetPick('rose');
  out.speed0 = Bouquet.spinSpeed;
  Bouquet.t = 0; Bouquet.spin = 0; updateBouquet(0.1); const d1 = Bouquet.spin;
  Bouquet.t = Math.PI / 4; Bouquet.spin = 0; updateBouquet(0.1); const d2 = Bouquet.spin;
  out.d1 = d1; out.d2 = d2;
  return out;
});
ok(fl.speed0 === 2.4, `flower stage0 速度 2.4（=${fl.speed0}）`);
ok(fl.d2 > fl.d1 + 0.03, `flower 擺動（慢=${fl.d1.toFixed(3)} 快=${fl.d2.toFixed(3)}）`);
await $(() => { Bouquet.state = 'menu'; setFlowerUI(); setSub('free'); });

ok(errs.length === 0, `pageerror 0（${errs.length}）`);
console.log(fails === 0 ? '✅ QUICK47A 全過' : `❌ QUICK47A 失敗 ${fails}`);
await browser.close(); server.close();
process.exit(fails === 0 ? 0 : 1);
