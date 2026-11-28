/** 38-5 live smoke：GitHub Pages 上驗證花藝課（點花架/3花束/三段timing剪枝/綁束/裝飾/加錢存檔/HTML/CSS/字型 v29）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof FLOWER_BUNDLES !== 'undefined' && typeof startBouquet === 'function', null, { timeout: 15000 });
  /* 行為測試：擺花架→點花架→選野花籃→剪枝+綁束+裝飾→+30元→Esc */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['flower'];
    Game.furniture.push({ id: 'flowerStand', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(6.5, 4.5);
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const entered = Game.sub === 'flower' && Bouquet && Bouquet.state === 'menu';
    bouquetPick('mixed');
    const money0 = Game.money;
    for (let i = 0; i < 3; i++) {
      Bouquet.mark = (Bouquet.zone.z0 + Bouquet.zone.z1) / 2;
      bouquetAction();
    }
    const done = Bouquet.state === 'result' && Game.money === money0 + 30 && Game.flower.n === 1;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const exited = Game.sub === 'free' && !Bouquet;
    return { entered, done, exited, save: !!(fullSave(Game.stage).flower) };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const sb = startBouquet.toString(), ba = bouquetAction.toString(), rf = renderFlower.toString(), sf = sfx.toString();
    return {
      gate: sb.includes("hasCourse('flower')") && sb.includes("setSub('flower')"), /* 38-1 */
      bundles: FLOWER_BUNDLES.length === 3 && FLOWER_BUNDLES.find(x => x.id === 'crown').coins === 50, /* 38-1 */
      threeStage: ba.includes('Bouquet.stage < 2') && ba.includes('Game.flower.n += 1'), /* 38-1 */
      sfxScissors: sf.includes("case 'scissors'"), /* 38-1 */
      furniture: FURNITURE_ITEMS.flowerStand && FURNITURE_ITEMS.flowerStand.needsCourse === 'flower', /* 38-1 */
      studio: rf.includes('drawCharacter') && rf.includes('今日花藝'), /* 38-2 */
      html: !!document.getElementById('flower-act') && document.querySelectorAll('#flower-recipes .flower-r').length === 3, /* 38-2 */
      css: css.some(t => t.includes('#screen-flower')) && css.some(t => t.includes('.flower-r')), /* 38-2 */
      fontV29: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=29')), /* 38-4 */
    };
  });
  console.log('LIVE38 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.entered && behavior.done && behavior.exited && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke38' : 'FAIL: livesmoke38');
  process.exit(pass ? 0 : 1);
})();
