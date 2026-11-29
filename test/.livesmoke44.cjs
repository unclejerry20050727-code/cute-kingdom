/** 44-3 live smoke：GitHub Pages 上驗證小遊戲場景渲染修復已部署（renderGame 4 分支＋canvas 像素：5 遊戲 menu 場景背景色＋make 棒子區） */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof beginGame === 'function' && typeof renderCoffee === 'function', null, { timeout: 15000 });
  /* 行為：5 遊戲 menu 場景背景色（世界 (10,20)）＋make 棒子區 9 點取樣＋房間對照 */
  const behavior = await p.evaluate(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const S = (x, y) => {
      const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
      const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
      return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
    };
    const near = (a, b, t) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t && Math.abs(a[2] - b[2]) <= t;
    const bar = (bg) => {
      let n = 0;
      for (const x of [310, 355, 400, 445, 490, 535, 580, 625, 670]) {
        const q = S(x, 161);
        if (Math.abs(q[0] - bg[0]) > 25 || Math.abs(q[1] - bg[1]) > 25 || Math.abs(q[2] - bg[2]) > 25) n++;
      }
      return n;
    };
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
    await sleep(500);
    const room = S(10, 20);
    const games = [
      { k: 'cook', start: startCooking, pick: () => cookPick('rice'), exit: exitCooking, bg: [251, 234, 211] },
      { k: 'coffee', start: startCoffee, pick: () => coffeePick('americano'), exit: exitCoffee, bg: [243, 233, 215] },
      { k: 'flower', start: startBouquet, pick: () => bouquetPick('rose'), exit: exitBouquet, bg: [249, 236, 236] },
      { k: 'sport', start: startSport, pick: () => sportPick('dash'), exit: exitSport, bg: [207, 232, 245] },
      { k: 'dance', start: startDance, pick: () => dancePick('waltz'), exit: exitDance, bg: [227, 207, 242] },
    ];
    const out = {};
    for (const g of games) {
      setSub('free');
      g.start();
      await sleep(200);
      const menuOk = near(S(10, 20), g.bg, 12);
      g.pick();
      await sleep(200);
      const hits = bar(g.bg);
      g.exit();
      await sleep(50);
      out[g.k] = { menuOk, hits };
    }
    out.roomDistinct = games.every(g => !near(room, g.bg, 25));
    out.subFree = Game.sub === 'free';
    return out;
  });
  const r = await p.evaluate(() => {
    const src = renderGame.toString();
    return {
      branches: src.includes('renderCoffee') && src.includes('renderFlower') && src.includes('renderSport') && src.includes('renderDance'), /* 44-1：4 分支在 deploy 的 game.js */
      cookBranch: src.includes("Game.sub === 'cook'") && src.includes('renderCook'), /* 對照分支仍在 */
      fontV34: [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } }).some(t => t.includes('rhr-700.woff2') && t.includes('v=34')), /* 字型版本未漂移 */
    };
  });
  console.log('LIVE44 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.roomDistinct && behavior.subFree &&
    ['cook', 'coffee', 'flower', 'sport', 'dance'].every(k => behavior[k].menuOk && behavior[k].hits >= 8) &&
    Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke44' : 'FAIL: livesmoke44');
  process.exit(pass ? 0 : 1);
})();
