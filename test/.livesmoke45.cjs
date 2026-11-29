/** 45-4 live smoke：GitHub Pages 上驗證日/夜與天氣循環已部署（source：updateDaylight/WEATHERS/字型 v35；行為：新遊戲 sunny+badge ☀️、23:00 窗景夜色+地板變暗、weather 換 emoji） */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof beginGame === 'function' && typeof updateDaylight === 'function', null, { timeout: 15000 });
  const behavior = await p.evaluate(async () => {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const S = (x, y) => {
      const px = Math.round(Game.dpr * (Game.ws * x + Game.offX));
      const py = Math.round(Game.dpr * (Game.ws * y + Game.offY));
      return [...Game.ctx.getImageData(px, py, 1, 1).data].slice(0, 3);
    };
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    await sleep(500);
    const sunny = { weather: Game.weather, phase: DAYLIGHT.phase, sky: C_ROOM.sky, badge: $('#clock-badge').textContent };
    const [fx, fy] = P(2.5, 2.5);
    const floorDay = S(fx, fy);
    Game.clock.hour = 23; Game.clock.min = 0;
    await sleep(300);
    const night = { sky: C_ROOM.sky, night: DAYLIGHT.night, floorNight: S(fx, fy) };
    const floorDarker = night.floorNight[0] < floorDay[0] - 20 && night.floorNight[2] < floorDay[2] - 10;
    Game.weather = 'rainy';
    await sleep(1400); /* 等 tickClock 走 1 分鐘→badge 重繪 */
    const rainyBadge = $('#clock-badge').textContent;
    Game.clock.hour = 12; Game.weather = 'sunny';
    await sleep(100);
    return { sunny, floorDarker, night, rainyBadge, subFree: Game.sub === 'free' };
  });
  const r = await p.evaluate(() => {
    const srcW = updateDaylight.toString();
    const srcG = typeof advanceClockMinute === 'function' ? advanceClockMinute.toString() : '';
    return {
      hasDaylight: srcW.includes('DAYLIGHT_PHASES'), /* world.js 新函式在 deploy */
      hasWeatherTick: srcG.includes('newDayWeather') || (typeof newDayWeather === 'function'), /* game.js 天氣抽卡 */
      hasQuest: QUESTS.some(q => q.id === 'rain1'), /* mini.js 任務 9 張 */
      fontV35: [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } }).some(t => t.includes('rhr-700.woff2') && t.includes('v=35')), /* 字型版本 */
    };
  });
  console.log('LIVE45 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass =
    behavior.sunny.weather === 'sunny' && behavior.sunny.badge.includes('☀️') &&
    behavior.night.sky === '#31406E' && behavior.night.night === true &&
    behavior.floorDarker &&
    behavior.rainyBadge.includes('🌧️') &&
    behavior.subFree &&
    Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke45' : 'FAIL: livesmoke45');
  process.exit(pass ? 0 : 1);
})();
