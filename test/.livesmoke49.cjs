/** 49-3 live smoke：GitHub Pages 上驗證 49 輪游標已部署（雙層輪廓：最外白＋內層深咖啡 #5A4445／拇指鼓包突出／3 棒點擊才出現） */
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
    const out = {};
    const cur = document.getElementById('ck-cursor');
    const svg = cur && cur.querySelector('svg');
    const paths = svg ? [...svg.querySelectorAll('path')] : [];
    const cbar = svg ? [...svg.querySelectorAll('.cbar')] : [];
    const op = (el) => getComputedStyle(el).opacity;
    out.cursor = {
      div: !!cur,
      native: getComputedStyle(document.documentElement).cursor,
      viewBox: svg ? svg.getAttribute('viewBox') : '',
      rot: svg && svg.querySelector('g') ? svg.querySelector('g').getAttribute('transform') : '',
      whiteOuter: paths.some(p => p.getAttribute('stroke') === '#FFFFFF' && p.getAttribute('stroke-width') === '6.8' && p.getAttribute('fill') === '#FFE1D0'),
      darkInner: paths.some(p => p.getAttribute('stroke') === '#5A4445' && p.getAttribute('stroke-width') === '2.4' && p.getAttribute('fill') === 'none'),
      thumb: paths.some(p => (p.getAttribute('d') || '').includes('C2.6 36.6 0.7 34.5 0.6 32')),
      bars: cbar.length,
      barIdle: cbar.length ? op(cbar[0]) : 'n/a',
    };
    if (cur) {
      cur.classList.add('down');
      await new Promise(r => setTimeout(r, 250));
      out.barDown = cbar.length ? op(cbar[0]) : 'n/a';
      cur.classList.remove('down');
    }
    return out;
  });
  const c = r.cursor;
  const checks = [
    [c.div && c.native === 'none', `游標：div=${c.div} 原生=${c.native}`],
    [c.viewBox === '-5.5 -23 70 73' && c.rot.indexOf('rotate(-28') === 0, `游標：viewBox 70×73＋傾斜 -28°（vb=${c.viewBox}）`],
    [c.whiteOuter, '雙層輪廓：最外白 6.8＋淡桃填 #FFE1D0'],
    [c.darkInner, '雙層輪廓：內層深咖啡 #5A4445 2.4（fill=none 純描邊）'],
    [c.thumb, '拇指鼓包路徑（凹口塑形 C2.6 36.6 0.7 34.5 0.6 32）'],
    [c.bars === 3, `3 根棒（=${c.bars}）`],
    [c.barIdle === '0', `棒子預設隱藏（opacity=${c.barIdle}）`],
    [c.barDown === '1', `點擊才出現（.down opacity=${c.barDown}）`],
    [errs.length === 0, `pageErr 0（${errs.length}）${errs.length ? errs[0] : ''}`],
  ];
  let fails = 0;
  for (const [ok, m] of checks) { console.log((ok ? 'PASS' : 'FAIL') + ' ' + m); if (!ok) fails++; }
  console.log(fails === 0 ? '✅ LIVESMOKE49 全過（部署驗證）' : '❌ LIVESMOKE49 失敗 ' + fails);
  await b.close();
  process.exit(fails === 0 ? 0 : 1);
})();
