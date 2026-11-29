/** 43-5 live smoke：GitHub Pages 上驗證成就牆家具角（awardWall/點牆入面板/8課行/任務段/商店段/總數/Esc 回房間）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof startAward === 'function' && typeof AWARD_STATS !== 'undefined', null, { timeout: 15000 });
  /* 行為測試：擺成就牆→點牆入面板→選課+計數→買書架→總數2→關面板 */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.furniture.push({ id: 'awardWall', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(7, 4.5);
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const inAward = Game.sub === 'award' && !document.getElementById('screen-award').classList.contains('hidden');
    Game.school.selected = ['coffee'];
    Game.coffee = { n: 3 };
    setAwardUI();
    const coffeeRow = [...document.querySelectorAll('#award-list .award-row')].find(r => r.textContent.includes('咖啡課'));
    const courseOk = !!coffeeRow && coffeeRow.textContent.includes('3 杯咖啡') && !coffeeRow.classList.contains('off');
    const nOff = document.querySelectorAll('#award-list .award-row.off').length;
    Game.money = 500; buyShopFurn('bookshelf');
    setAwardUI();
    const shopRow = [...document.querySelectorAll('#award-list .award-row')].find(r => r.textContent.includes('書架'));
    const shopOk = !!shopRow && shopRow.textContent.includes('80 元');
    const totalOk = document.getElementById('award-msg').textContent.includes('總榮譽 2 項');
    document.getElementById('award-x').click();
    const exited = Game.sub === 'free' && document.getElementById('screen-award').classList.contains('hidden');
    return { inAward, courseOk, nOff, shopOk, totalOk, exited };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    return {
      item: BUILD_ITEMS.awardWall && BUILD_ITEMS.awardWall.w === 2 && BUILD_ITEMS.awardWall.h === 18 && BUILD_ITEMS.awardWall.max === 1 && BUILD_ITEMS.awardWall.tab === 'decor', /* 43-1 */
      draw: typeof drawAwardWall === 'function' && drawAwardWall.toString().includes('#F6C445'), /* 43-1 */
      panel: setAwardUI.toString().includes('AWARD_STATS') && setAwardUI.toString().includes('awardTotal'), /* 43-1 */
      gate: startAward.toString().includes("Game.sub !== 'free'"), /* 43-1 */
      sfx: sfx.toString().includes("'trophy'"), /* 43-1 */
      stat: AWARD_STATS.coffee.toString().includes('杯咖啡') && AWARD_STATS.pet.toString().includes('親密度'), /* 43-1 */
      html: !!document.getElementById('screen-award') && !!document.getElementById('award-list') && !!document.getElementById('award-x'), /* 43-2 */
      css: css.some(t => t.includes('.award-section')) && css.some(t => t.includes('.award-row')), /* 43-2 */
      fontV34: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=34')), /* 43-4 */
    };
  });
  console.log('LIVE43 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.inAward && behavior.courseOk && behavior.nOff === 7 && behavior.shopOk && behavior.totalOk && behavior.exited && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke43' : 'FAIL: livesmoke43');
  process.exit(pass ? 0 : 1);
})();
