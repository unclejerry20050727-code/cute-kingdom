/** 40-5 live smoke：GitHub Pages 上驗證跳舞課（點舞池地板/3首歌/三段timing拍點/舞步/收尾/加錢存檔/HTML/CSS/字型 v31）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof DANCE_SONGS !== 'undefined' && typeof startDance === 'function', null, { timeout: 15000 });
  /* 行為測試：擺舞池地板(2×2)→點地板→選莎莎舞→拍點+舞步+收尾→+30元→Esc */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['dance'];
    Game.furniture.push({ id: 'danceFloor', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(7, 5); /* 2×2 中心 */
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const entered = Game.sub === 'dance' && Dancer && Dancer.state === 'menu';
    dancePick('salsa');
    const money0 = Game.money;
    for (let i = 0; i < 3; i++) {
      Dancer.mark = (Dancer.zone.z0 + Dancer.zone.z1) / 2;
      danceAction();
    }
    const done = Dancer.state === 'result' && Game.money === money0 + 30 && Game.dance.n === 1;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const exited = Game.sub === 'free' && !Dancer;
    return { entered, done, exited, save: !!(fullSave(Game.stage).dance) };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const ss = startDance.toString(), sa = danceAction.toString(), rs = renderDance.toString(), sf = sfx.toString();
    return {
      gate: ss.includes("hasCourse('dance')") && ss.includes("setSub('dance')"), /* 40-1 */
      songs: DANCE_SONGS.length === 3 && DANCE_SONGS.find(x => x.id === 'break').coins === 50, /* 40-1 */
      threeStage: sa.includes('Dancer.stage < 2') && sa.includes('Game.dance.n += 1'), /* 40-1 */
      sfxClap: sf.includes("case 'clap'"), /* 40-1 */
      furniture: BUILD_ITEMS.danceFloor && BUILD_ITEMS.danceFloor.needsCourse === 'dance', /* 40-1 */
      studio: rs.includes('drawCharacter') && rs.includes('今日舞池'), /* 40-2 */
      html: !!document.getElementById('dance-act') && document.querySelectorAll('#dance-songs .dance-s').length === 3, /* 40-2 */
      css: css.some(t => t.includes('#screen-dance')) && css.some(t => t.includes('.dance-s')), /* 40-2 */
      fontV31: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=31')), /* 40-4 */
    };
  });
  console.log('LIVE40 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.entered && behavior.done && behavior.exited && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke40' : 'FAIL: livesmoke40');
  process.exit(pass ? 0 : 1);
})();
