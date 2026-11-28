/** 36-6 live smoke：GitHub Pages 上驗證寵物課（點貓選單/摸摸/餵料理/親密/存檔/HTML/CSS/字型 v27）已部署＋真實行為 */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://unclejerry20050727-code.github.io/cute-kingdom/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.waitForFunction(() => typeof COOK_RECIPES !== 'undefined' && typeof petCat === 'function', null, { timeout: 15000 });
  /* 行為測試：擺貓→點貓→摸摸→餵 rice→Esc→存檔 */
  const behavior = await p.evaluate(() => {
    Game.playerCfg = defaultConfig('female');
    beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'done' }, true);
    setSub('free');
    Game.school.selected = ['pet', 'cooking'];
    Game.player.x = 7; Game.player.y = 7; Game.moveTarget = null;
    Game.pet = { x: 7, y: 7, walking: false, happy: 60, petN: 0, feedN: 0 };
    const [nx, ny] = tileScreen(7.5, 7.5);
    Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: nx * Game.ws + Game.offX, clientY: ny * Game.ws + Game.offY, bubbles: true }));
    const opened = !document.getElementById('pet-menu').classList.contains('hidden');
    petCat();
    const petted = Game.pet.petN === 1 && Game.pet.happy > 67 && Game.pet.happy <= 68;
    Game.cook = { n: 1, dishes: { rice: 1, soup: 0, grill: 0 } };
    openPetMenu(); showPetDishes();
    const dishBtns = document.querySelectorAll('#pet-dishes .pet-d').length;
    feedCat('rice');
    const fed = Game.cook.dishes.rice === 0 && Game.pet.feedN === 1 && PetFx.eat && PetFx.eat.id === 'rice' && Game.pet.happy > 87;
    openPetMenu();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const esc = document.getElementById('pet-menu').classList.contains('hidden');
    const s = fullSave(Game.stage);
    const save = s.pet && typeof s.pet.happy === 'number' && s.pet.petN === 1 && s.pet.feedN === 1 && s.cook.dishes.rice === 0;
    return { opened, petted, dishBtns, fed, esc, save };
  });
  const r = await p.evaluate(() => {
    const css = [...document.styleSheets].flatMap(s => { try { return [...s.cssRules].map(x => x.cssText); } catch { return []; } });
    const pc = petCat.toString(), fd = feedCat.toString(), dp = drawCat.toString(), sf = sfx.toString();
    return {
      pet8: pc.includes('+ 8') && pc.includes("sfx('purr')"), /* 36-2：摸摸 */
      feedDish: fd.includes('dishes[id] -= 1') && fd.includes("sfx('nom')"), /* 36-2：餵料理 */
      menuFollow: typeof positionPetMenu === 'function', /* 36-2：選單跟貓 */
      catFace: dp.includes('happy ?? 60') && dp.includes('drawHeartShape'), /* 36-3：親密表情+愛心 */
      catEat: dp.includes('fx.eat'), /* 36-3：進食 */
      sfxCases: sf.includes("case 'purr'") && sf.includes("case 'nom'"), /* 36-2：sfx */
      html: !!document.getElementById('pet-pet') && !!document.getElementById('pet-feed'), /* 36-2：DOM */
      css: css.some(t => t.includes('#pet-menu')) && css.some(t => t.includes('.pet-d')), /* 36-2：CSS */
      fontV27: css.some(t => t.includes('rhr-700.woff2') && t.includes('v=27')), /* 36-5 */
    };
  });
  console.log('LIVE36 behavior:', JSON.stringify(behavior), 'src:', JSON.stringify(r), 'pageErr:', errs.length, errs.slice(0, 2));
  await b.close();
  const pass = behavior.opened && behavior.petted && behavior.dishBtns === 1 && behavior.fed && behavior.esc && behavior.save && Object.values(r).every(Boolean) && errs.length === 0;
  console.log(pass ? 'PASS: livesmoke36' : 'FAIL: livesmoke36');
  process.exit(pass ? 0 : 1);
})();
