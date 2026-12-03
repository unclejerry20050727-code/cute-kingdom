/** 47-8 live smoke：GitHub Pages 上驗證 47 輪已部署（ready 態/節奏 pattern/花輪加速/woodwork 木工/手型游標；字型 v37） */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof beginGame === 'function', null, { timeout: 20000 });
  const r = await p.evaluate(async () => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['coffee', 'sport', 'dance', 'flower', 'furniture'];
    const out = {};
    /* source 指標 */
    out.srcWood = typeof WOOD_GOAL_T !== 'undefined' && WOOD_GOAL_T === 6 && WOOD_TIP === 0.55;
    out.srcDanceOffs = typeof DANCE_SONGS !== 'undefined' && DANCE_SONGS[0].offs && DANCE_SONGS[1].offs && Math.abs((DANCE_SONGS[1].offs[3] - DANCE_SONGS[1].offs[2]) - 0.35) < 0.001;
    /* 字型 v37：強制用 RHR 700 渲染 47 輪新字觸發抓取，再查 resource */
    const fd = document.createElement('div');
    fd.style.cssText = 'position:absolute;left:-9999px;font:700 16px RHR, sans-serif;';
    fd.textContent = '倒開始跑驗收翻搖長凳刨台穩歪';
    document.body.appendChild(fd);
    void fd.offsetHeight; /* 強制 layout→啟動字型抓取 */
    await document.fonts.ready;
    await new Promise(r => setTimeout(r, 400));
    out.fontV37 = performance.getEntriesByType('resource').some(e => e.name.includes('rhr-700.woff2?v=37'));
    fd.remove();
    /* 游標（fine pointer 才啟用） */
    out.cursor = {
      div: !!document.getElementById('ck-cursor'),
      cls: document.documentElement.classList.contains('ck-cursor'),
      native: getComputedStyle(document.documentElement).cursor,
    };
    /* coffee ready 態 */
    startCoffee(); coffeePick('latte');
    out.coffee = { st: Coffee.state, btn: $('#coffee-act').textContent, fill: Coffee.fill };
    exitCoffee();
    /* sport ready 態 */
    startSport(); sportPick('dash');
    out.sport = { st: Runner.state, btn: $('#sport-act').textContent, x: Runner.x };
    exitSport();
    /* dance 節奏 pattern（salsa 第二間距 0.35 長短拍） */
    startDance(); dancePick('salsa');
    out.dance = { gap1: Dancer.notes[1].hitTime - Dancer.notes[0].hitTime, gap2: Dancer.notes[3].hitTime - Dancer.notes[2].hitTime };
    exitDance();
    /* flower 加速 */
    startBouquet(); bouquetPick('rose');
    out.flower = { speed: Bouquet.spinSpeed };
    exitBouquet();
    /* woodwork 木工 */
    startWoodwork(); woodworkPick('chair');
    out.wood = { st: Woodwork.state, btn: $('#woodwork-act').textContent, chairs: WOODWORK_CHAIRS.length };
    exitWoodwork();
    return out;
  });
  const checks = [
    [r.srcWood, 'source：WOOD_GOAL_T=6/WOOD_TIP=0.55 已部署'],
    [r.srcDanceOffs, 'source：DANCE_SONGS offs（salsa 長短拍 0.35）已部署'],
    [r.fontV37, '字型 rhr-700.woff2?v=37 已載入'],
    [r.cursor.div && r.cursor.cls && r.cursor.native === 'none', `游標：div=${r.cursor.div} class=${r.cursor.cls} 原生=${r.cursor.native}`],
    [r.coffee && r.coffee.st === 'ready' && r.coffee.btn === '🫗 開始倒！' && r.coffee.fill === 0, `coffee：選完等第一下（state=${r.coffee && r.coffee.st} btn=${r.coffee && r.coffee.btn} fill=${r.coffee && r.coffee.fill}）`],
    [r.sport && r.sport.st === 'ready' && r.sport.btn === '🏃 起跑！' && r.sport.x === 120, `sport：選完站起點（state=${r.sport && r.sport.st} btn=${r.sport && r.sport.btn} x=${r.sport && r.sport.x}）`],
    [r.dance && Math.abs(r.dance.gap1 - 0.7) < 0.001 && Math.abs(r.dance.gap2 - 0.35) < 0.001, `dance：salsa 長短拍（gap1=${r.dance && r.dance.gap1} 短拍=${r.dance && r.dance.gap2}）`],
    [r.flower && Math.abs(r.flower.speed - 2.4) < 0.001, `flower：base 速 2.4（=${r.flower && r.flower.speed}）`],
    [r.wood && r.wood.st === 'ready' && r.wood.btn === '🔨 開始驗收！' && r.wood.chairs === 3, `woodwork：進場選椅（state=${r.wood && r.wood.st} btn=${r.wood && r.wood.btn} 椅=${r.wood && r.wood.chairs}）`],
    [errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? errs[0] : ''}`],
  ];
  let fails = 0;
  for (const [ok, m] of checks) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + m); if (!ok) fails++; }
  console.log(fails === 0 ? '✅ LIVESMOKE47 全過（部署驗證）' : '❌ LIVESMOKE47 失敗 ' + fails);
  await b.close();
  process.exit(fails === 0 ? 0 : 1);
})();
