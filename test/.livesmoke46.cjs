/** 46-8 live smoke：GitHub Pages 上驗證五小遊戲新機制已部署（source：SPORT_BATON/dancerNewRun/cookNewZone 2 段；行為：5 遊戲按鈕/音符/欄數；字型 v36） */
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
    Game.school.selected = ['cooking', 'coffee', 'flower', 'sport', 'dance'];
    const out = {};
    /* source 指標 */
    out.srcBatons = typeof SPORT_BATON !== 'undefined' && SPORT_BATON.z0 === 560 && SPORT_BATON.z1 === 670;
    out.srcDance = typeof dancerNewRun === 'function' && typeof DANCE_BEATS !== 'undefined' && DANCE_BEATS === 8;
    out.srcCook2stage = /0\.65/.test(cookNewZone.toString());
    /* 字型 v36：強制用 RHR 700 渲染隱藏文字觸發抓取，再查 resource */
    const fd = document.createElement('div');
    fd.style.cssText = 'position:absolute;left:-9999px;font:700 16px RHR, sans-serif;';
    fd.textContent = '測試';
    document.body.appendChild(fd);
    void fd.offsetHeight; /* 強制 layout→啟動字型抓取 */
    await document.fonts.ready;
    await new Promise(r => setTimeout(r, 400));
    out.fontV36 = performance.getEntriesByType('resource').some(e => e.name.includes('rhr-700.woff2?v=36'));
    fd.remove();
    /* cook 火候 */
    startCooking(); cookPick('rice');
    out.cook = { st: Cook.state, btn: $('#cook-act').textContent };
    exitCooking();
    /* coffee 停杯 */
    startCoffee(); coffeePick('latte');
    out.coffee = { btn: $('#coffee-act').textContent, zone: Coffee.zone && Coffee.zone.z1 <= 0.78 };
    exitCoffee();
    /* flower 轉盤 */
    startBouquet(); bouquetPick('mixed');
    out.flower = { st: Bouquet.state, btn: $('#flower-act').textContent, sector: typeof bouquetWheelSector === 'function' ? bouquetWheelSector(0) : -1 };
    exitBouquet();
    /* sport 跨欄 */
    startSport(); sportPick('hurdle');
    out.sport = { st: Runner.state, btn: $('#sport-act').textContent, h: Runner.hurdles.length };
    exitSport();
    /* dance 踩點 */
    startDance(); dancePick('waltz');
    out.dance = { st: Dancer.state, n: Dancer.notes.length, gap: Dancer.notes[1].hitTime - Dancer.notes[0].hitTime };
    exitDance();
    return out;
  });
  const checks = [
    [r.srcBatons, 'source：SPORT_BATON 560..670 已部署'],
    [r.srcDance, 'source：dancerNewRun/DANCE_BEATS=8 已部署'],
    [r.srcCook2stage, 'source：cookNewZone 2 段窄化（0.65）已部署'],
    [r.fontV36, '字型 rhr-700.woff2?v=36 已載入'],
    [r.cook && r.cook.st === 'cook' && r.cook.btn === '🔥 鎖火候！', `cook：state=${r.cook && r.cook.st} btn=${r.cook && r.cook.btn}`],
    [r.coffee && r.coffee.btn === '🫗 停流！' && r.coffee.zone, `coffee：btn=${r.coffee && r.coffee.btn} 金帶≤0.78=${r.coffee && r.coffee.zone}`],
    [r.flower && r.flower.st === 'make' && r.flower.btn === '🎯 停輪！' && r.flower.sector === 0, `flower：state=${r.flower && r.flower.st} btn=${r.flower && r.flower.btn}`],
    [r.sport && r.sport.st === 'run' && r.sport.btn === '🦘 跳！' && r.sport.h === 4, `sport：state=${r.sport && r.sport.st} btn=${r.sport && r.sport.btn} 欄=${r.sport && r.sport.h}`],
    [r.dance && r.dance.st === 'beat' && r.dance.n === 8 && Math.abs(r.dance.gap - 0.9) < 0.001, `dance：state=${r.dance && r.dance.st} 音符=${r.dance && r.dance.n} 間距=${r.dance && r.dance.gap}`],
    [errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? errs[0] : ''}`],
  ];
  let fails = 0;
  for (const [ok, m] of checks) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + m); if (!ok) fails++; }
  console.log(fails === 0 ? '✅ LIVESMOKE46 全過（部署驗證）' : '❌ LIVESMOKE46 失敗 ' + fails);
  await b.close();
  process.exit(fails === 0 ? 0 : 1);
})();
