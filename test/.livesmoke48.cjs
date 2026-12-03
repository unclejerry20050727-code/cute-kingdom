/** 48-7 live smoke：GitHub Pages 上驗證 48 輪已部署（游標傾斜＋驚嘆棒/sport ready 正確場地/號碼布胸前/woodwork 按鈕樣式/break 加難；字型 v38） */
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
    /* 字型 v38：強制用 RHR 700 渲染 48 輪新字觸發抓取，再查 resource */
    const fd = document.createElement('div');
    fd.style.cssText = 'position:absolute;left:-9999px;font:700 16px RHR, sans-serif;';
    fd.textContent = '傾斜可愛棒發散倒開始跑驗收';
    document.body.appendChild(fd);
    void fd.offsetHeight; /* 強制 layout→啟動字型抓取 */
    await document.fonts.ready;
    await new Promise(r => setTimeout(r, 400));
    out.fontV38 = performance.getEntriesByType('resource').some(e => e.name.includes('rhr-700.woff2?v=38'));
    fd.remove();
    /* 游標：傾斜手＋3 根驚嘆棒（食指前方） */
    const cur = document.getElementById('ck-cursor');
    const svg = cur && cur.querySelector('svg');
    out.cursor = {
      div: !!cur,
      cls: document.documentElement.classList.contains('ck-cursor'),
      native: getComputedStyle(document.documentElement).cursor,
      viewBox: svg ? svg.getAttribute('viewBox') : '',
      rot: svg && svg.querySelector('g') ? svg.querySelector('g').getAttribute('transform') : '',
      sparks: svg ? [...svg.querySelectorAll('.cdot')].filter(el => el.tagName.toLowerCase() === 'rect' && el.y.baseVal.value < 3).length : 0,
    };
    /* sport：ready 態即正確場地（hurdle 4 欄）＋站起點 */
    startSport(); sportPick('hurdle');
    out.sport = { st: Runner.state, x: Runner.x, hurdles: Runner.hurdles ? Runner.hurdles.join(',') : '' };
    out.srcSport = String(renderSport).includes("Runner.state === 'ready' || Runner.state === 'run'")
      && String(renderSport).includes('py - 31 * s') && String(renderSport).includes('py - 27 * s');
    exitSport();
    /* dance：break 加難（拍 0.45、freeze 空兩拍 0.9） */
    startDance(); dancePick('break');
    out.dance = { gap1: Dancer.notes[1].hitTime - Dancer.notes[0].hitTime, freeze: Dancer.notes[4].hitTime - Dancer.notes[3].hitTime };
    exitDance();
    /* woodwork：按鈕有樣式（fish-btn 定位＋wood-c 木色系） */
    startWoodwork(); woodworkPick('chair');
    const act = getComputedStyle($('#woodwork-act'));
    const wood = getComputedStyle(document.querySelector('#woodwork-chairs .wood-c'));
    out.wood = { st: Woodwork.state, actPos: act.position, actRad: act.borderRadius, cRad: wood.borderRadius, cBorder: wood.borderTopColor };
    exitWoodwork();
    return out;
  });
  const checks = [
    [r.fontV38, '字型 rhr-700.woff2?v=38 已載入'],
    [r.cursor.div && r.cursor.cls && r.cursor.native === 'none', `游標：div=${r.cursor.div} class=${r.cursor.cls} 原生=${r.cursor.native}`],
    [r.cursor.viewBox === '0 -20 58 72' && r.cursor.rot.indexOf('rotate(-28') === 0, `游標：傾斜 -28°＋viewBox 上延（vb=${r.cursor.viewBox} rot=${r.cursor.rot}）`],
    [r.cursor.sparks === 3, `游標：3 根驚嘆棒在指尖前方（=${r.cursor.sparks}）`],
    [r.sport && r.sport.st === 'ready' && r.sport.x === 120 && r.sport.hurdles === '300,470,640,810', `sport：ready 即正確場地（state=${r.sport && r.sport.st} x=${r.sport && r.sport.x} hurdles=${r.sport && r.sport.hurdles}）`],
    [r.srcSport, 'source：relay ready 交接區＋號碼布胸前（py-31s/py-27s）'],
    [r.dance && Math.abs(r.dance.gap1 - 0.45) < 0.001 && Math.abs(r.dance.freeze - 0.9) < 0.001, `dance：break 加難（拍=${r.dance && r.dance.gap1.toFixed(3)} freeze=${r.dance && r.dance.freeze.toFixed(3)}）`],
    [r.wood && r.wood.actPos === 'absolute' && r.wood.actRad === '999px', `woodwork：主鈕定位（pos=${r.wood && r.wood.actPos} rad=${r.wood && r.wood.actRad}）`],
    [r.wood && r.wood.cRad === '999px' && r.wood.cBorder === 'rgb(200, 155, 106)', `woodwork：家具鈕木色系（rad=${r.wood && r.wood.cRad} border=${r.wood && r.wood.cBorder}）`],
    [errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? errs[0] : ''}`],
  ];
  let fails = 0;
  for (const [ok, m] of checks) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + m); if (!ok) fails++; }
  console.log(fails === 0 ? '✅ LIVESMOKE48 全過（部署驗證）' : '❌ LIVESMOKE48 失敗 ' + fails);
  await b.close();
  process.exit(fails === 0 ? 0 : 1);
})();
