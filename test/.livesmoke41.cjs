/** 41-5 live smoke：GitHub Pages 上驗證任務系統（點任務看板/8任務/領獎加錢存檔/HTML/CSS/字型 v32）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof QUESTS !== 'undefined' && typeof startQuests === 'function', null, { timeout: 15000 });
  /* 行為測試：擺任務看板(2×1)→點看板→釣魚1→領 fish1 +20→Esc */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = [];
    Game.furniture.push({ id: 'questBoard', tx: 6, ty: 4, rot: 0 });
    rebuildBlocked();
    const [nx, ny] = tileScreen(7, 4.5); /* 2×1 中心 */
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const entered = Game.sub === 'quest' && !document.getElementById('screen-quest').classList.contains('hidden');
    Game.fish = { caught: 1 };
    setQuestUI();
    const money0 = Game.money;
    claimQuest('fish1');
    const done = Game.money === money0 + 20 && Game.quest && Game.quest.claimed.includes('fish1');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const exited = Game.sub === 'free';
    return { entered, done, exited, save: !!(fullSave(Game.stage).quest) };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const sq = startQuests.toString(), cq = claimQuest.toString(), su = setQuestUI.toString(), fs = fullSave.toString();
    return {
      quests: QUESTS.length === 8 && QUESTS.find(x => x.id === 'pet3').reward === 40, /* 41-1 */
      claim: cq.includes('Game.money += q.reward') && cq.includes('claimed.push'), /* 41-1 */
      noGate: sq.includes("setSub('quest')") && !sq.includes('hasCourse'), /* 41-1 */
      furniture: BUILD_ITEMS.questBoard && !BUILD_ITEMS.questBoard.needsCourse, /* 41-1 */
      ui: su.includes('quest-card') && su.includes('claimQuest'), /* 41-1 */
      html: !!document.getElementById('quest-x') && document.querySelectorAll('#quest-list .quest-card').length === 8, /* 41-2 */
      css: css.some(t => t.includes('#screen-quest')) && css.some(t => t.includes('.quest-claim')), /* 41-2 */
      save: fs.includes('quest: Game.quest'), /* 41-1 */
      fontV32: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=32')), /* 41-4 */
    };
  });
  console.log('LIVE41 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.entered && behavior.done && behavior.exited && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke41' : 'FAIL: livesmoke41');
  process.exit(pass ? 0 : 1);
})();
