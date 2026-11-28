/** 37-5 live smoke：GitHub Pages 上驗證咖啡課（點咖啡機/3飲品/磨豆+停萃取/加錢存檔/HTML/CSS/字型 v28）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof COFFEE_DRINKS !== 'undefined' && typeof startCoffee === 'function', null, { timeout: 15000 });
  /* 行為測試：擺咖啡機→點咖啡機→選拿鐵→磨豆+停萃取→+30元→Esc */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['coffee'];
    Game.furniture.push({ id: 'coffee', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(6.5, 4.5);
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const entered = Game.sub === 'coffee' && Coffee && Coffee.state === 'menu';
    coffeePick('latte');
    const money0 = Game.money;
    Coffee.mark = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
    Coffee.mark = (Coffee.zone.z0 + Coffee.zone.z1) / 2; coffeeAction();
    const done = Coffee.state === 'result' && Game.money === money0 + 30 && Game.coffee.n === 1;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const exited = Game.sub === 'free' && !Coffee;
    return { entered, done, exited, save: !!(fullSave(Game.stage).coffee) };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const sc = startCoffee.toString(), ca = coffeeAction.toString(), rc = renderCoffee.toString(), sf = sfx.toString();
    return {
      gate: sc.includes("hasCourse('coffee')") && sc.includes("setSub('coffee')"), /* 37-1 */
      drinks: COFFEE_DRINKS.length === 3 && COFFEE_DRINKS.find(x => x.id === 'cappuccino').coins === 50, /* 37-1 */
      twoStop: ca.includes('Coffee.round += 1') && ca.includes('Game.coffee.n += 1'), /* 37-1 */
      sfxGrind: sf.includes("case 'grind'"), /* 37-1 */
      cafe: rc.includes('drawCharacter') && rc.includes('今日菜單'), /* 37-2 */
      html: !!document.getElementById('coffee-act') && document.querySelectorAll('#coffee-recipes .coffee-r').length === 3, /* 37-2 */
      css: css.some(t => t.includes('#screen-coffee')) && css.some(t => t.includes('.coffee-r')), /* 37-2 */
      fontV28: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=28')), /* 37-4 */
    };
  });
  console.log('LIVE37 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.entered && behavior.done && behavior.exited && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke37' : 'FAIL: livesmoke37');
  process.exit(pass ? 0 : 1);
})();
