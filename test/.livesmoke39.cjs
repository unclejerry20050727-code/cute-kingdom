/** 39-5 live smoke：GitHub Pages 上驗證體育課（點跑道/3賽事/三段timing起跑/過關/衝線/加錢存檔/HTML/CSS/字型 v30）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof SPRINT_EVENTS !== 'undefined' && typeof startSport === 'function', null, { timeout: 15000 });
  /* 行為測試：擺跑道(2×1)→點跑道→選110米跨欄→起跑+過關+衝線→+30元→Esc */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['sport'];
    Game.furniture.push({ id: 'track', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(7, 4.5); /* 2×1 中心 */
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const entered = Game.sub === 'sport' && Runner && Runner.state === 'menu';
    sportPick('hurdle');
    const money0 = Game.money;
    for (let i = 0; i < 3; i++) {
      Runner.mark = (Runner.zone.z0 + Runner.zone.z1) / 2;
      sportAction();
    }
    const done = Runner.state === 'result' && Game.money === money0 + 30 && Game.sport.n === 1;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const exited = Game.sub === 'free' && !Runner;
    return { entered, done, exited, save: !!(fullSave(Game.stage).sport) };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const ss = startSport.toString(), sa = sportAction.toString(), rs = renderSport.toString(), sf = sfx.toString();
    return {
      gate: ss.includes("hasCourse('sport')") && ss.includes("setSub('sport')"), /* 39-1 */
      events: SPRINT_EVENTS.length === 3 && SPRINT_EVENTS.find(x => x.id === 'relay').coins === 50, /* 39-1 */
      threeStage: sa.includes('Runner.stage < 2') && sa.includes('Game.sport.n += 1'), /* 39-1 */
      sfxWhistle: sf.includes("case 'whistle'"), /* 39-1 */
      furniture: BUILD_ITEMS.track && BUILD_ITEMS.track.needsCourse === 'sport', /* 39-1 */
      field: rs.includes('drawCharacter') && rs.includes('今日體育'), /* 39-2 */
      html: !!document.getElementById('sport-act') && document.querySelectorAll('#sport-events .sport-e').length === 3, /* 39-2 */
      css: css.some(t => t.includes('#screen-sport')) && css.some(t => t.includes('.sport-e')), /* 39-2 */
      fontV30: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=30')), /* 39-4 */
    };
  });
  console.log('LIVE39 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.entered && behavior.done && behavior.exited && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke39' : 'FAIL: livesmoke39');
  process.exit(pass ? 0 : 1);
})();
