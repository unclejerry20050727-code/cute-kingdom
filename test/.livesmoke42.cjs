/** 42-5 live smoke：GitHub Pages 上驗證麥當勞家具角（3件商店家具/購買解鎖/build 門控/原椅子沙發未受影響）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof SHOP_FURN !== 'undefined' && typeof buyShopFurn === 'function', null, { timeout: 15000 });
  /* 行為測試：開商店→家具角3項→買書架 -80→存檔→關店 */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.money = 500;
    openShop();
    const btns = [...document.querySelectorAll('#shop-furn .shop-buy')].map(x => x.textContent.trim());
    const ui = document.querySelectorAll('#shop-furn .shop-furn-item').length === 3
      && btns.includes('購買 60') && btns.includes('購買 80') && btns.includes('購買 150');
    buyShopFurn('bookshelf');
    const bought = Game.money === 420 && shopBought('bookshelf');
    const save = !!(fullSave(Game.stage).shop) && fullSave(Game.stage).shop.bought.includes('bookshelf');
    closeShop();
    const exited = Game.sub === 'map';
    return { ui, bought, save, exited };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const bq = buyShopFurn.toString(), fc = floorCard.toString(), fs = fullSave.toString();
    return {
      shopFurn: Object.keys(SHOP_FURN).length === 3 && SHOP_FURN.loveseat === 150 && SHOP_FURN.armchair === 60, /* 42-1 */
      items: BUILD_ITEMS.armchair.needsShop === 'armchair' && BUILD_ITEMS.bookshelf.needsShop === 'bookshelf' && BUILD_ITEMS.loveseat.needsShop === 'loveseat', /* 42-1 */
      buy: bq.includes('Game.money -= price') && bq.includes('saveGame(fullSave'), /* 42-1 */
      unlock: fc.includes('needsShop') && fc.includes('shopBought') && fc.includes('麥當勞購買解鎖'), /* 42-1 */
      originalSafe: BUILD_ITEMS.chair.tab === 'furniture' && BUILD_ITEMS.chair.name === '椅子' && BUILD_ITEMS.sofa.tab === 'furniture' && BUILD_ITEMS.sofa.name === '沙發', /* 42-1b 防回归 */
      html: !!document.getElementById('shop-furn') && !!document.querySelector('.shop-levels-title'), /* 42-2 */
      css: css.some(t => t.includes('.shop-furn-item')) && css.some(t => t.includes('.shop-furn')), /* 42-2 */
      save: fs.includes('shop: Game.shop'), /* 42-1 */
      fontV33: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=33')), /* 42-4 */
    };
  });
  console.log('LIVE42 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.ui && behavior.bought && behavior.save && behavior.exited && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke42' : 'FAIL: livesmoke42');
  process.exit(pass ? 0 : 1);
})();
