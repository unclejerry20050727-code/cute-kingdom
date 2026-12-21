/* ══════════ 可愛國 — 主程式 ══════════ */
'use strict';

/* 第二十八輪：學校課程表（8 選 4） */
const SCHOOL_COURSES = [
  { id: 'furniture', name: '家具課', emoji: '🪑', desc: '學會做家具' },
  { id: 'cooking', name: '烹飪課', emoji: '🍳', desc: '做美味料理' },
  { id: 'fishing', name: '釣魚課', emoji: '🎣', desc: '學會釣魚' },
  { id: 'flower', name: '花藝課', emoji: '💐', desc: '插漂亮的花' },
  { id: 'coffee', name: '咖啡課', emoji: '☕', desc: '學會做咖啡' },
  { id: 'sport', name: '體育課', emoji: '⚽', desc: '鍛鍊體力' },
  { id: 'pet', name: '寵物課', emoji: '🐾', desc: '照顧小動物' },
  { id: 'dance', name: '跳舞課', emoji: '💃', desc: '學會跳舞' },
];
const SCHOOL_MAX = 4;

/* 第二十九輪：課程生效（體育課速度/家具課黑板/花藝課花環） */
function hasCourse(id) { return !!(Game.school && Game.school.selected && Game.school.selected.includes(id)); }
const COURSE_NAMES = { cooking: '烹飪課', furniture: '家具課', fishing: '釣魚課', flower: '花藝課', coffee: '咖啡課', sport: '體育課' }; /* 第二十九輪：課程門控提示用 */
function speedMul() { return hasCourse('sport') ? 1.25 : 1; } /* 第二十九輪：體育課 ⚽ */

/* 第三十輪：跳舞課♪音符粒子（spawn 在 updateGame 'free'、draw 在 renderGame 玩家之後） */
let danceNotes = [], danceNoteT = 0;

const Game = {
  state: 'cover',   // cover | title | create | game
  sub: null,        // fp | talk | meet | tutBuild | placing | praise | goOut | free | loading | map | work
  mapTarget: null,
  t: 0,
  canvas: null,
  ctx: null,
  dpr: 1, ws: 1, offX: 0, offY: 0,
  playerCfg: null,
  player: { x: 4.5, y: 5.5, facing: 'down', walkT: 0, walking: false, gaze: 0, eyesClosed: true, getup: 1 },
  npc: { x: 0.9, y: 7.1, facing: 'right', visible: false, popT: 0, revealed: false },
  blink: makeBlinkState(),
  furniture: [],
  wallItems: [],    // [{ id, wall:'A'|'B', pos }]
  tints: { wall: 0, floor: 0 },
  blocked: new Set(),
  placement: null,   // { mode:'floor'|'wall'|'remove', item, ... }
  moveTarget: null,
  keys: new Set(),
  dpadDir: null,
  stage: 'created',  // created | bed | done
  awakeT: 0, meetT: 0,
  loadingTimer: 0,
  /* 第一人稱剛醒 */
  fp: { on: false, phase: 'closed', openT: 0, t: 0, camX: 710 },
  /* 金錢 / 打工裝備 */
  money: 100,
  gear: { uniform: false, hat: false },
  /* 第十三輪b：打工關卡進度 */
  work: { unlocked: 1, best: {} },
  /* 第十八輪：遊樂園星星與最佳紀錄（1★=2🪙） */
  park: { stars: 0, best: { coaster: 0, catch: 0, wheel: 0 } },
  /* 第二十八輪：學校（已訪/選好的 4 堂課） */
  school: { visited: false, confirmed: false, selected: [] },
  /* 第三十輪 30-4：釣魚（釣魚課；累計釣到數） */
  fish: { caught: 0 },
  /* 第三十輪 30-5：寵物課——小貓（tile 座標跟隨；無課=null） */
  pet: null,
  /* 第三十五輪 35-1：烹飪課——做幾道菜 */
  cook: null,
  /* 第二十八輪：時間（1/1 起、無年；1 秒＝1 遊戲分鐘） */
  clock: { month: 1, day: 1, hour: 8, min: 0 },
  clockAcc: 0, clockText: '',
  /* 地圖 */
  mapP: { x: 490, y: 195, facing: 'down', walkT: 0, walking: false },
  mouse: { wx: 0, wy: 0, tx: 0, ty: 0 },
};

/* ══════════ 初始化 ══════════ */
function init() {
  Game.canvas = $('#game-canvas');
  Game.ctx = Game.canvas.getContext('2d');
  Dialogue.init();
  onResize();
  window.addEventListener('resize', onResize);
  setupInput();
  setupCreateUI();
  setupBuildUI();

  $('#cover-enter').onclick = () => { sfx('confirm'); startBGM(); showScreen('title'); };
  $('#btn-start').onclick = () => { sfx('confirm'); startGame(); };
  $('#btn-new').onclick = () => { sfx('click'); newGame(); };
  $('#create-back').onclick = () => { sfx('back'); showScreen('title'); };
  $('#create-confirm').onclick = () => { sfx('confirm'); confirmCreate(); };
  $('#build-btn').onclick = () => { sfx('pop'); toggleBuildPanel(); };
  $('#out-btn').onclick = () => {
    if (Game.sub === 'goOut') hideHint();
    if (Game.sub === 'goOut' || Game.sub === 'free') goOutside();
  };
  $('#pose-btn').onclick = () => startPose(); /* 第十五輪：📷 擺拍（sfx 在 startPose 內） */
  $('#photo-btn').onclick = () => takePhoto(); /* 第十五輪：📸 拍照（sfx 在 takePhoto 內） */
  $('#map-home').onclick = () => { sfx('whoosh'); homeFromMap(); };
  $('#shop-x').onclick = () => { sfx('back'); closeShop(); };
  $('#work-x').onclick = () => { sfx('back'); exitWork(); };
  /* 第三十輪 30-4：釣魚；第三十二輪 32-1：長按蓄力（pointerdown 開始、pointerup/leave/cancel 放開拋竿） */
  $('#fish-x').onclick = () => { sfx('back'); exitFishing(); };
  const fishAct = $('#fish-act');
  fishAct.addEventListener('pointerdown', () => fishAction());
  fishAct.addEventListener('pointerup', () => releaseCast());
  fishAct.addEventListener('pointerleave', () => releaseCast());
  fishAct.addEventListener('pointercancel', () => releaseCast());
  $('#fish-recast').onclick = () => { sfx('click'); recast(); }; /* 33-1：重新拋竿 */
  /* 第三十五輪 35-3：烹飪（點爐子進）：✕離開/停火鈕/食譜鈕 */
  $('#cook-x').onclick = () => { sfx('back'); exitCooking(); };
  const cookAct = $('#cook-act');
  cookAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!cookAct.disabled) cookAction(); });
  document.querySelectorAll('#cook-recipes .cook-r').forEach(b => { b.onclick = () => cookPick(b.dataset.id); });
  /* 第三十七輪 37-2：咖啡機按鈕 */
  $('#coffee-x').onclick = () => { sfx('back'); exitCoffee(); };
  const coffeeAct = $('#coffee-act');
  coffeeAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!coffeeAct.disabled) coffeeAction(); });
  document.querySelectorAll('#coffee-recipes .coffee-r').forEach(b => { b.onclick = () => coffeePick(b.dataset.id); });
  /* 第三十八輪 38-2：花架按鈕 */
  $('#flower-x').onclick = () => { sfx('back'); exitBouquet(); };
  const flowerAct = $('#flower-act');
  flowerAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!flowerAct.disabled) bouquetAction(); });
  document.querySelectorAll('#flower-recipes .flower-r').forEach(b => { b.onclick = () => bouquetPick(b.dataset.id); });
  /* 第三十九輪 39-2：跑道按鈕 */
  $('#sport-x').onclick = () => { sfx('back'); exitSport(); };
  const sportAct = $('#sport-act');
  sportAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!sportAct.disabled) sportAction(); });
  document.querySelectorAll('#sport-events .sport-e').forEach(b => { b.onclick = () => sportPick(b.dataset.id); });
  /* 第四十輪 40-2：舞池按鈕 */
  $('#dance-x').onclick = () => { sfx('back'); exitDance(); };
  const danceAct = $('#dance-act');
  danceAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!danceAct.disabled) danceAction(); });
  document.querySelectorAll('#dance-songs .dance-s').forEach(b => { b.onclick = () => dancePick(b.dataset.id); });
  /* 第四十七輪 47-5：黑板木工驗收按鈕 */
  $('#woodwork-x').onclick = () => { sfx('back'); exitWoodwork(); };
  const woodworkAct = $('#woodwork-act');
  woodworkAct.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!woodworkAct.disabled) woodworkAction(); });
  document.querySelectorAll('#woodwork-chairs .wood-c').forEach(b => { b.onclick = () => woodworkPick(b.dataset.id); });
  /* 第四十一輪 41-1：任務看板按鈕 */
  $('#quest-x').onclick = () => { sfx('back'); exitQuests(); };
  $('#award-x').onclick = () => { sfx('back'); exitAward(); }; /* 第四十三輪 43-1 */
  $('#pet-pet').onclick = () => petCat(); /* 36-2：摸摸小貓 */
  $('#pet-feed').onclick = () => { sfx('click'); showPetDishes(); }; /* 36-2：餵料理 */
  /* 第二十八輪：學校 */
  $('#school-x').onclick = () => { sfx('back'); exitSchool(); };
  $('#school-tut').onclick = () => advanceSchoolTut();
  $('#school-courses').addEventListener('click', (e) => {
    const b = e.target.closest('.school-course');
    if (b) toggleSchoolCourse(b.dataset.id);
  });
  $('#school-confirm').onclick = () => confirmOrChangeSchool();
  $('#buy-uniform').onclick = () => buyGear('uniform');
  $('#buy-hat').onclick = () => buyGear('hat');
  $('#btn-mute').onclick = toggleMute;
  updateMuteBtn();

  /* 手寫風 loading 圈圈（種子化手繪 path） */
  document.getElementById('ld-ring').setAttribute('d', handCirclePathD(110, 110, 82, 7, 2.6));
  document.getElementById('ld-ring-dash').setAttribute('d', handCirclePathD(110, 110, 96, 13, 3.4));

  requestAnimationFrame(frame);
}

function onResize() {
  const c = Game.canvas;
  const dpr = window.devicePixelRatio || 1;
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  c.style.width = innerWidth + 'px';
  c.style.height = innerHeight + 'px';
  Game.dpr = dpr;
  Game.ws = Math.min(innerWidth / VW, innerHeight / VH);
  Game.offX = (innerWidth - VW * Game.ws) / 2;
  Game.offY = (innerHeight - VH * Game.ws) / 2;
  positionHint();
}

function showScreen(name) {
  for (const id of ['screen-cover', 'screen-title', 'screen-create', 'screen-game', 'screen-loading']) {
    document.getElementById(id).classList.add('hidden');
  }
  hideHint();
  if (name === 'cover') Game.state = 'cover';
  else if (name === 'title') Game.state = 'title';
  else if (name === 'create') Game.state = 'create';
  document.getElementById('screen-' + name).classList.remove('hidden');
}

/* ══════════ 流程 ══════════ */
function startGame() {
  const save = loadGame();
  if (!save || !save.cfg) {
    showToast('還沒有遊戲進度，先來新增遊戲吧！✨');
    setTimeout(newGame, 500);
    return;
  }
  beginGame(save, true);
}

function newGame() {
  Game.playerCfg = defaultConfig('female');
  showScreen('create');
  refreshCreateUI();
}

function confirmCreate() {
  saveGame({ cfg: Game.playerCfg, furniture: [], wallItems: [], tints: { wall: 0, floor: 0 }, stage: 'created' });
  beginGame({ cfg: Game.playerCfg, furniture: [], stage: 'created' }, false);
}

function beginGame(save, skipIntro) {
  Game.playerCfg = save.cfg;
  /* 書包（舊存檔補預設值） */
  if (!Game.playerCfg.pack) {
    Game.playerCfg.pack = Game.playerCfg.gender === 'male' ? 'brown' : 'beige';
  }
  /* 存檔消毒：九b前舊存檔無 id（當床處理）；床最多保留一張 */
  const cleanFurn = [];
  let beds = 0;
  for (const f of (save.furniture || [])) {
    if (!f || f.tx === undefined || f.ty === undefined) continue;
    const id = f.id || 'bed';
    if (id === 'bed' && ++beds > 1) continue;
    cleanFurn.push({ id, tx: f.tx, ty: f.ty, rot: f.rot ? 1 : 0 }); /* 第十輪：保留旋轉（舊存檔無 rot 預設 0） */
  }
  Game.furniture = cleanFurn;
  Game.wallItems = (save.wallItems || []).map(w => ({ id: w.id, wall: w.wall, pos: w.pos, h: w.h != null ? w.h : (WALL_ITEMS[w.id] ? WALL_ITEMS[w.id].hMid : 110), num: w.num != null ? w.num : 8 })); /* 第十一輪c：舊存檔補預設高度；14d：補歲數氣球 num（舊存檔預設 8） */
  Game.tints = save.tints || { wall: 0, floor: 0 };
  setRoomTints(Game.tints.wall, Game.tints.floor);
  Game.stage = save.stage || 'created';
  /* 階段↔床一致性：created 已有床→進 goOut；bed 卻沒床→回教學（避免卡死） */
  const hasBed = Game.furniture.some(f => f.id === 'bed');
  if (Game.stage === 'created' && hasBed) Game.stage = 'bed';
  else if (Game.stage === 'bed' && !hasBed) Game.stage = 'created';
  rebuildBlocked();
  /* 金錢 / 打工裝備（舊存檔補預設值） */
  Game.money = save.money ?? 100;
  Game.gear = save.gear ?? { uniform: false, hat: false };
  /* 第十三輪b：打工關卡（舊存檔補預設值） */
  Game.work = {
    unlocked: Math.max(1, Math.min(WORK_LEVELS.length, (save.work && save.work.unlocked) || 1)),
    best: (save.work && save.work.best) || {},
  };
  /* 第十八輪：遊樂園（舊存檔補預設值） */
  Game.park = {
    stars: (save.park && save.park.stars) || 0,
    best: Object.assign({ coaster: 0, catch: 0, wheel: 0 }, save.park && save.park.best),
  };
  /* 第二十八輪：時間（舊存檔補預設 1/1 08:00） */
  Game.clock = (save.clock && typeof save.clock.day === 'number')
    ? save.clock
    : { month: 1, day: 1, hour: 8, min: 0 };
  Game.clockAcc = 0;
  /* 第二十八輪：學校（舊存檔補預設） */
  Game.school = {
    visited: !!(save.school && save.school.visited),
    confirmed: !!(save.school && save.school.confirmed),
    selected: Array.isArray(save.school && save.school.selected) ? save.school.selected : [],
  };
  Game.fish = { caught: (save.fish && save.fish.caught) || 0 }; /* 第三十輪 30-4 */
  Game.pet = (save.pet && typeof save.pet.x === 'number' && hasCourse('pet'))
    ? { x: save.pet.x, y: save.pet.y, walking: false, happy: typeof save.pet.happy === 'number' ? save.pet.happy : 60, petN: save.pet.petN || 0, feedN: save.pet.feedN || 0 }
    : (hasCourse('pet') ? { x: 4.5, y: 5.5, walking: false, happy: 60, petN: 0, feedN: 0 } : null); /* 第三十輪 30-5：小貓（無存檔=玩家出生點旁）；36-1：親密度 */
  Game.cook = (save.cook && typeof save.cook.n === 'number') ? { n: save.cook.n, dishes: save.cook.dishes || { rice: 0, soup: 0, grill: 0 } } : null; /* 第三十五輪 35-1；36-1：料理庫存 */
  Game.coffee = (save.coffee && typeof save.coffee.n === 'number') ? { n: save.coffee.n } : null; /* 第三十七輪 37-1 */
  Game.flower = (save.flower && typeof save.flower.n === 'number') ? { n: save.flower.n } : null; /* 第三十八輪 38-1 */
  Game.sport = (save.sport && typeof save.sport.n === 'number') ? { n: save.sport.n } : null; /* 第三十九輪 39-1 */
  Game.dance = (save.dance && typeof save.dance.n === 'number') ? { n: save.dance.n } : null; /* 第四十輪 40-1 */
  Game.woodwork = (save.woodwork && typeof save.woodwork.n === 'number') ? { n: save.woodwork.n } : null; /* 第四十七輪 47-5 */
  Game.quest = save.quest && Array.isArray(save.quest.claimed) ? { claimed: save.quest.claimed.filter(x => typeof x === 'string') } : null; /* 第四十一輪 41-1 */
  Game.shop = save.shop && Array.isArray(save.shop.bought) ? { bought: save.shop.bought.filter(x => typeof x === 'string') } : null; /* 第四十二輪 42-1 */
  Game.weather = (save.weather && WEATHERS[save.weather]) ? save.weather : 'sunny'; /* 第四十五輪 45-1：天氣（舊存檔預設 sunny） */
  Game.wx = { rainH: (save.wx && save.wx.rainH) || 0 }; /* 45-1：聽雨時數（任務） */

  const p = Game.player;
  p.x = 4.5; p.y = 5.5; p.facing = 'down'; p.walkT = 0; p.walking = false;
  p.gaze = 0; p.moveDone = false;
  Game.moveTarget = null;
  Game.placement = null;

  const n = Game.npc;
  n.x = 0.9; n.y = 7.1; n.facing = 'right'; n.popT = 1;

  $('#hud-name').textContent = '小島';
  Game.state = 'game';
  for (const id of ['screen-cover', 'screen-title', 'screen-create', 'screen-loading', 'screen-shop', 'screen-work', 'screen-school']) {
    document.getElementById(id).classList.add('hidden');
  }
  $('#screen-game').classList.remove('hidden');
  $('#clock-badge').classList.remove('hidden'); /* 第二十八輪：左下角時鐘 */
  Dialogue.close();

  if (skipIntro) {
    /* 載入舊進度：小宥已在場，依階段續玩 */
    n.visible = true;
    n.revealed = true;
    p.eyesClosed = false;
    p.getup = 1;
    showBuildBtn();
    showOutBtn();
    if (Game.stage === 'done') {
      setSub('free');
    } else if (Game.stage === 'bed') {
      setSub('goOut');
      setTimeout(() => showHint($('#out-btn'), '點『出門』'), 700);
    } else {
      setSub('tutBuild');
      openBuildPanel(null);
      setTimeout(() => showHint($('#build-tabs .btab[data-tab="furniture"]'), '點『家具』'), 700);
    }
    return;
  }

  /* 全新遊戲：從剛醒開始（第一人稱：閉眼→睜眼→左右看） */
  n.visible = false;
  n.revealed = false;
  p.eyesClosed = true;
  p.getup = 0;
  Game.fp = { on: true, phase: 'closed', openT: 0, t: 0, camX: 710 };
  setSub('fp');
  $('#click-next').textContent = '👆 點擊睜開眼睛';
  $('#click-next').classList.remove('hidden');
}

function setSub(sub) {
  Game.sub = sub;
  hideHint(); /* 第十輪：任何子狀態切換先清舊提示，避免紅圓框殘留（如地圖「回家」圈帶進房間） */
  if (sub !== 'fp' && sub !== 'wakeup') $('#click-next').classList.add('hidden');
  const roomSub = ['meet', 'tutBuild', 'placing', 'praise', 'goOut', 'free'].includes(sub);
  $('#out-btn').classList.toggle('hidden', !roomSub);
  $('#build-btn').classList.toggle('hidden', !roomSub);
  if (!roomSub) closeBuildPanel();
  if (sub === 'free' || sub === 'map' || sub === 'park3d') showDpad(); /* 第十八輪18d：公園也用 dpad */
  else showDpad(false); /* 第十一輪d：放置中 dpad 無用且會與放置操作鈕重疊，一律隱藏 */
  if (sub === 'park3d') $('#screen-park3d').classList.remove('hidden');
  else $('#screen-park3d').classList.add('hidden'); /* 第十八輪18d：3D 公園全屏層 */
  if (sub === 'school') $('#screen-school').classList.remove('hidden');
  else $('#screen-school').classList.add('hidden'); /* 第二十八輪：學校全屏層 */
  $('#map-home').classList.toggle('hidden', sub !== 'map');
  const canPose = sub === 'free' || sub === 'map'; /* 16a：地圖也顯示擺拍/拍照鈕 */
  $('#pose-btn').classList.toggle('hidden', !canPose); /* 第十五輪：擺拍鈕；16a：地圖也支援 */
  $('#photo-btn').classList.toggle('hidden', !canPose); /* 第十五輪：拍照鈕同上 */
  updatePlaceActions(); /* 第十一輪d：放置操作鈕跟隨子狀態 */
  syncMoneyUI();
}

function syncMoneyUI() {
  const inWorld = ['free', 'goOut', 'map', 'work'].includes(Game.sub);
  $('#hud-money').classList.toggle('hidden', !inWorld);
  if (typeof Game.money === 'number') $('#hud-money-val').textContent = Game.money;
}

/* ══════════ 第二十八輪：時間系統（1/1 起無年；1 秒＝1 遊戲分鐘） ══════════ */
const CLOCK_DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function advanceClockMinute() {
  const c = Game.clock;
  c.min++;
  if (c.min >= 60) {
    c.min = 0; c.hour++;
    if (c.hour >= 24) {
      c.hour = 0; c.day++;
      if (c.day > CLOCK_DIM[c.month - 1]) {
        c.day = 1; c.month++;
        if (c.month > 12) c.month = 1; /* 無年份：12 月後回 1 月 */
      }
    }
  }
  if (c.hour === 0 && c.min === 0) newDayWeather(); /* 第四十五輪 45-1：午夜抽新一天天氣 */
  else if (c.min === 0) hourRainTick(); /* 45-1：窗邊聽雨任務整點計數 */
}
function clockText() {
  const c = Game.clock;
  const w = WEATHERS[Game.weather] || WEATHERS.sunny; /* 45-1：天氣 emoji */
  return `🕐 ${c.month}/${c.day} ${String(c.hour).padStart(2, '0')}:${String(c.min).padStart(2, '0')} ${w.emoji}`;
}

/* ══════════ 第四十五輪 45-1：天氣（每天 0:00 抽一次；新遊戲預設 sunny） ══════════ */
const WEATHERS = { sunny: { emoji: '☀️', name: '晴' }, cloudy: { emoji: '⛅', name: '多雲' }, rainy: { emoji: '🌧️', name: '雨' } };
function pickWeather() { const r = Math.random(); return r < 0.5 ? 'sunny' : r < 0.8 ? 'cloudy' : 'rainy'; }
function newDayWeather() {
  Game.weather = pickWeather();
  showToast(`新的一天 ${Game.clock.month}/${Game.clock.day} ${WEATHERS[Game.weather].emoji}${WEATHERS[Game.weather].name}`);
}
function hourRainTick() {
  const inRoom = ['meet', 'tutBuild', 'placing', 'praise', 'goOut', 'free', 'quest', 'award'].includes(Game.sub);
  if (Game.weather === 'rainy' && inRoom && Game.wx) { Game.wx.rainH++; saveGame(fullSave(Game.stage)); }
}
function tickClock(dt) {
  if (Game.state !== 'game') return;
  Game.clockAcc = (Game.clockAcc || 0) + dt;
  let changed = false;
  while (Game.clockAcc >= 1) { Game.clockAcc -= 1; advanceClockMinute(); changed = true; }
  if (changed || Game.clockText === '') {
    Game.clockText = clockText();
    const el = $('#clock-badge');
    if (el) el.textContent = Game.clockText;
  }
}

/* ══════════ 子狀態更新 ══════════ */
function updateGame(dt) {
  Game.blink.update(dt, Game.t);
  const p = Game.player;

  switch (Game.sub) {
    case 'fp': {
      const fp = Game.fp;
      if (fp.phase === 'open') {
        fp.openT = clamp(fp.openT + dt / 0.9, 0, 1);
        fp.t += dt;
        fp.camX = fpCamX(fp.t);
        if (fp.t >= FP_PAN_DUR) {
          /* 左右看完 → 問一句（還維持第一人稱） */
          setSub('talk');
          Dialogue.start([
            { who: 'player', name: '小島', text: '這是哪裡？' },
          ], () => {
            Game.fp.on = false; /* 之後小宥說話 → 第三人稱 */
            Game.player.getup = 0;
            setSub('wakeup'); /* 第十輪：先停在小島躺在棉被裡，點一下再起來 */
            $('#click-next').textContent = '👆 點擊起來';
            $('#click-next').classList.remove('hidden');
          });
        }
      }
      break;
    }
    case 'talk': {
      /* 第一人稱緩慢晃動（小宥還沒出場的對話） */
      Game.fp.camX = fpCamIdle(Game.t);
      break;
    }
    case 'wakeup': {
      /* 等待玩家點擊才起來（小島仍躺在棉被裡） */
      break;
    }
    case 'meet': {
      Game.meetT += dt;
      const t = Game.meetT;
      p.getup = clamp(t / 0.55, 0, 1);
      if (t >= 0.35 && !Game.npc.visible) { Game.npc.visible = true; Game.npc.popT = 0; }
      if (Game.npc.visible) Game.npc.popT = clamp(Game.npc.popT + dt / 0.5, 0, 1);
      if (t >= 0.85) runXiaoyouIntro();
      break;
    }
    case 'tutBuild': {
      /* 自愈：已有床（異常存檔）→ 直接進 goOut，避免「教學要求放床卻已有床」死路 */
      if (countItem('bed') >= 1) {
        saveGame(fullSave('bed'));
        setSub('goOut');
        showOutBtn();
        setTimeout(() => showHint($('#out-btn'), '點『出門』'), 700);
      }
      break;
    }
    case 'free': {
      updateMovement(dt);
      /* 第三十輪 30-5：寵物課——小貓跟隨（領頭 0.45 tile、6 tile/s、限房內） */
      if (Game.pet) {
        const pet = Game.pet;
        const pdx = p.x - pet.x, pdy = p.y - pet.y;
        const pd = Math.hypot(pdx, pdy);
        if (pd > 0.45) {
          const step = Math.min(6 * dt, pd - 0.2);
          pet.x += (pdx / pd) * step; pet.y += (pdy / pd) * step;
          pet.walking = true;
        } else pet.walking = false;
        pet.x = Math.min(9.7, Math.max(0.3, pet.x));
        pet.y = Math.min(9.7, Math.max(0.3, pet.y));
      }
      /* 第三十六輪 36-2：親密度衰減＋寵物特效更新＋選單跟貓 */
      if (Game.pet) {
        Game.pet.happy = Math.max(0, (Game.pet.happy ?? 60) - dt * 0.1);
        if (Game.pet.happy >= 80 && Math.random() < dt * 0.25) PetFx.hearts.push({ x: Game.pet.x + (Math.random() - 0.5) * 0.5, y: Game.pet.y - 0.3, t: 0 });
        if (!$('#pet-menu').classList.contains('hidden')) positionPetMenu();
      }
      for (const h of PetFx.hearts) h.t += dt;
      PetFx.hearts = PetFx.hearts.filter(h => h.t < 1.2);
      if (PetFx.eat) { PetFx.eat.t += dt; if (PetFx.eat.t > 1.4) PetFx.eat = null; }
      /* 第十五輪：姿勢計時（1.8s 自動回 idle） */
      if (Game.player.pose) {
        Game.player.pose.t += dt;
        if (Game.player.pose.t >= 1.8) Game.player.pose = null;
      }
      /* 第三十輪：跳舞課——跳舞時頭上冒音符 */
      if (Game.player.pose && Game.player.pose.id === 'dance' && hasCourse('dance')) {
        danceNoteT += dt;
        if (danceNoteT >= 0.4) {
          danceNoteT = 0;
          const [nx, ny] = tileScreen(Game.player.x, Game.player.y);
          danceNotes.push({ x: nx + (Math.random() - 0.5) * 26, y: ny - 96, t: Game.t, seed: Math.random(), ch: Math.random() < 0.5 ? '♪' : '♫', col: ['#FF7EB6', '#B083E8', '#6FC3E8', '#FFB84D'][Math.floor(Math.random() * 4)] });
          sfx('note');
        }
      }
      break;
    }
    case 'park3d': { /* 第十八輪18d：3D 遊樂園 */
      if (window.Park3D) Park3D.update(dt);
      break;
    }
    case 'school': { /* 第二十八輪：學校畫面（純 UI，無世界更新） */
      break;
    }
    case 'map': {
      /* 地圖走路：WASD / 點地面 / D-pad，限道路上 */
      const m = Game.mapP, k = Game.keys;
      /* 16a：擺拍 1.8s 自動恢復 */
      if (m.pose) {
        m.pose.t += dt;
        if (m.pose.t >= 1.8) m.pose = null;
      }
      let dx = 0, dy = 0;
      if (k.has('up')) dy -= 1;
      if (k.has('down')) dy += 1;
      if (k.has('left')) dx -= 1;
      if (k.has('right')) dx += 1;
      if (!dx && !dy && Game.dpadDir) { dx = Game.dpadDir[0]; dy = Game.dpadDir[1]; }
      const len = Math.hypot(dx, dy);
      if (len > 0 || Game.mapTarget) m.pose = null; /* 16a：移動即取消擺拍 */
      if (len > 0) {
        Game.mapTarget = null;
        m.x = clamp(m.x + (dx / len) * 235 * speedMul() * dt, ROAD_L + 10, ROAD_R - 10);
        m.y = clamp(m.y + (dy / len) * 235 * speedMul() * dt, 182, 640);
        m.facing = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
        m.walking = true; m.walkT += dt;
      } else if (Game.mapTarget) {
        const { x, y } = Game.mapTarget;
        const d = Math.hypot(x - m.x, y - m.y);
        if (d < 7) { Game.mapTarget = null; m.walking = false; }
        else {
          m.x += (x - m.x) * Math.min(1, dt * 250 * speedMul() / d);
          m.y += (y - m.y) * Math.min(1, dt * 250 * speedMul() / d);
          m.facing = Math.abs(x - m.x) > Math.abs(y - m.y) ? (x > m.x ? 'right' : 'left') : (y > m.y ? 'down' : 'up');
          m.walking = true; m.walkT += dt;
        }
      } else {
        m.walking = false;
      }
      break;
    }
    case 'work':
      updateWork(dt);
      break;
    case 'fish':
      updateFish(dt); /* 第三十輪 30-4：釣魚 */
      break;
    case 'cook':
      updateCook(dt); /* 第三十五輪 35-1：烹飪 */
      break;
    case 'coffee':
      updateCoffee(dt); /* 第三十七輪 37-1：咖啡 */
      break;
    case 'flower':
      updateBouquet(dt); /* 第三十八輪 38-1：花藝 */
      break;
    case 'sport':
      updateSport(dt); /* 第三十九輪 39-1：體育 */
      break;
    case 'dance':
      updateDance(dt); /* 第四十輪 40-1：舞蹈 */
      break;
    case 'woodwork':
      updateWoodwork(dt); /* 第四十七輪 47-5：木工驗收 */
      break;
    case 'quest': { /* 第四十一輪 41-1：任務看板（純 UI，無世界更新） */
      break;
    }
    case 'award': { /* 第四十三輪 43-1：成就牆（純 UI，無世界更新） */
      break;
    }
    case 'placing': {
      const pl = Game.placement;
      if (!pl) break;
      if (pl.mode === 'floor') {
        const it = BUILD_ITEMS[pl.item];
        const w = pl.rot ? it.d : it.w, d = pl.rot ? it.w : it.d; /* 第十輪：rot=1 時 w/d 互換 */
        pl.tx = clamp(Math.floor(Game.mouse.tx), 0, N - w);
        pl.ty = clamp(Math.floor(Game.mouse.ty), 0, N - d);
        pl.valid = floorValid(pl.item, pl.tx, pl.ty, pl.rot);
      } else if (pl.mode === 'wall') {
        const s = wallSlotFromMouse();
        if (s) { pl.wall = s.wall; pl.pos = s.pos; }
        pl.valid = wallSlotValid(pl.item, pl.wall, pl.pos, pl.h); /* 16b：帶高度驗垂直重疊 */
      } else if (pl.mode === 'wallAdj') {
        pl.valid = wallSlotValid(pl.item, pl.wall, pl.pos, pl.h, pl.idx); /* 16b：調整中重驗重疊（排除自己） */
      } else if (pl.mode === 'remove') {
        pl.target = removeTargetFromMouse();
      }
      break;
    }
    case 'loading': {
      Game.loadingTimer += dt;
      if (Game.loadingTimer >= 3.2) {
        $('#screen-loading').classList.add('hidden');
        /* 手寫 loading 過場 → 室外地圖 */
        Game.mapP = { x: 490, y: 235, facing: 'down', walkT: 0, walking: false };
        Game.mapTarget = null;
        setSub('map');
        showHint($('#map-home'), '按『回家』回房間');
      }
      break;
    }
  }
}

function gazeTimeline(t) {
  const ease = (a, b, s, e) => {
    if (t < s) return a;
    if (t > e) return b;
    const k = (t - s) / (e - s);
    return a + (b - a) * (k * k * (3 - 2 * k));
  };
  if (t < 0.45) return 0;
  if (t < 1.25) return ease(0, -1, 0.45, 1.1);
  if (t < 1.5) return -1;
  if (t < 2.35) return ease(-1, 1, 1.5, 2.2);
  if (t < 2.6) return 1;
  return ease(1, 0, 2.6, 3.0);
}

function runXiaoyouIntro() {
  setSub('talk');
  Dialogue.start([
    { who: 'mystery', name: '???', text: '這裡是你的家。' },
    { who: 'player', name: '小島', text: '你是誰呀？' },
    { who: 'mystery', name: '???', revealed: true, text: '我是小宥。',
      onEnter: () => { Game.npc.revealed = true; } },
    { who: 'npc', name: '小宥', text: '你在此處可以過著幸福快樂的生活，不用拘束，可以放飛自我，在這裡，你只要開心就好。' },
    { who: 'npc', name: '小宥', text: '你想要去哪一個地方玩都隨便你，大吃大喝也不會胖！' },
    { who: 'npc', name: '小宥', text: '那你先來跟我裝潢一下吧！' },
  ], () => startBuildTutorial());
}

function startBuildTutorial() {
  setSub('tutBuild');
  showBuildBtn();
  openBuildPanel(null);
  setTimeout(() => showHint($('#build-tabs .btab[data-tab="furniture"]'), '點『家具』'), 600);
}

function showBuildBtn() {
  const b = $('#build-btn');
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  b.classList.add('pop-in');
}
function showOutBtn() {
  const b = $('#out-btn');
  b.classList.remove('hidden');
  b.classList.add('pop-in');
}
function showDpad(on = true) {
  $('#dpad').classList.toggle('hidden', !on);
}

/* 第十一輪d：牆飾高度微調（鍵盤/觸控/滾輪共用） */
function nudgeWallH(delta) {
  const pl = Game.placement;
  if (Game.sub === 'placing' && pl && (pl.mode === 'wall' || pl.mode === 'wallAdj')) {
    pl.h = clampWallH(pl.h + delta);
    refreshWallValid(); /* 16b：調高度後立即重驗垂直重疊 */
    sfx('click');
  }
}
/* 16b：牆飾放置/調整高度後重驗同槽重疊（wallAdj 排除自己） */
function refreshWallValid() {
  const pl = Game.placement;
  if (Game.sub === 'placing' && pl && (pl.mode === 'wall' || pl.mode === 'wallAdj')) {
    pl.valid = wallSlotValid(pl.item, pl.wall, pl.pos, pl.h, pl.mode === 'wallAdj' ? pl.idx : -1);
  }
}
/* 第十一輪d：放置操作鈕顯示邏輯（🔄 floor 非正方形／14d 歲數氣球；▲▼ 僅 wall/wallAdj；✖️ 常駐） */
function updatePlaceActions() {
  const bar = $('#place-actions');
  if (!bar) return;
  const pl = Game.placement;
  const placing = Game.sub === 'placing' && !!pl;
  bar.classList.toggle('hidden', !placing);
  if (!placing) return;
  let showRot = false, showH = false;
  if (pl.mode === 'floor') {
    const it = BUILD_ITEMS[pl.item];
    showRot = !!(it && it.w !== it.d);
  } else if (pl.mode === 'wall' || pl.mode === 'wallAdj') {
    showH = true;
    const it = WALL_ITEMS[pl.item]; /* 14d：歲數氣球顯示 🔄（兼換數字入口） */
    showRot = !!(it && it.numSelectable);
  }
  $('#pa-rot').classList.toggle('hidden', !showRot);
  $('#pa-up').classList.toggle('hidden', !showH);
  $('#pa-down').classList.toggle('hidden', !showH);
}

function goOutside() {
  saveGame(fullSave('done'));
  setSub('loading');
  Game.loadingTimer = 0;
  sfx('whoosh');
  setLoadingQuote();
  $('#screen-loading').classList.remove('hidden');
  hideHint();
}

/* Loading 金句（每次隨機） */
const LOADING_QUOTES = [
  '好東西，都值得慢慢等。',
  '走路不趕，才會看見風景。',
  '今天的我，比昨天多會一點點。',
  '慢慢來，比較快。',
  '肚子餓了，就去找漢堡。',
  '開心是最好的裝潢。',
  '走錯路，也是風景的一部分。',
  '一天一小步，累積一大步。',
];
function setLoadingQuote() {
  const q = LOADING_QUOTES[Math.floor(Math.random() * LOADING_QUOTES.length)];
  document.getElementById('loading-quote').textContent = '「' + q + '」';
}

/* ══════════ 回家 / 麥當勞商店 ══════════ */
function homeFromMap() {
  hideHint(); /* 第十輪：回房間先清地圖「回家」紅圈 */
  $('#screen-shop').classList.add('hidden');
  Game.mapTarget = null;
  Game.player.x = 1.5; Game.player.y = 7.2; Game.player.facing = 'down';
  setSub('free');
}

function openShop() {
  sfx('pop');
  hideHint();
  fillShopUI();
  $('#screen-shop').classList.remove('hidden');
}

function closeShop() {
  $('#screen-shop').classList.add('hidden');
  if (Game.sub !== 'work') setSub('map');
}

/* ══════════ 第十八輪18d：3D 遊樂園（延遲載入 Three.js） ══════════ */
async function enterPark() {
  sfx('pop');
  showToast('🎡 進入遊樂園…');
  try {
    await Park3D.enter();
  } catch (e) {
    console.warn('Park3D enter 失敗', e);
    $('#screen-park3d').classList.add('hidden');
    showToast('⚠️ 進不了遊樂園（這台裝置可能不支援 3D）');
    return;
  }
  setSub('park3d');
}

/* ══════════ 第二十八輪：學校（教學→大字選課，8 選 4） ══════════ */
let schoolTutLine = 0;
const SCHOOL_TUT_LINES = [
  '哇，歡迎來到學校！我是學校的嚮導小宥！',
  '這裡可以上你喜歡的課——從做家具到做咖啡，課程超多的~',
  `一次先選 ${SCHOOL_MAX} 堂課：點課程卡就能選，選滿就按「確認」~`,
  '了解了吧？那來選課吧！（之後都可以回學校換課喔~）',
];

function enterSchool() {
  sfx('pop');
  hideHint();
  openSchoolScreen();
  setSub('school');
}

function exitSchool() {
  sfx('whoosh');
  saveGame(fullSave(Game.stage));
  setSub('map');
}

function openSchoolScreen() {
  schoolTutLine = 0;
  /* 小宥頭像 */
  const face = document.getElementById('school-tut-face');
  const fctx = face.getContext('2d');
  fctx.clearRect(0, 0, face.width, face.height);
  drawPortrait(fctx, XIAOYOU_CFG, face.width, {});
  renderSchoolCourses();
  if (!Game.school.visited) {
    /* 第一次：先教學 */
    $('#school-tut').classList.remove('hidden');
    $('#school-big').classList.add('hidden');
    $('#school-courses').classList.add('hidden');
    $('#school-foot').classList.add('hidden');
    showSchoolTutLine();
  } else {
    $('#school-tut').classList.add('hidden');
    $('#school-big').classList.remove('hidden');
    $('#school-courses').classList.remove('hidden');
    $('#school-foot').classList.remove('hidden');
    updateSchoolFoot();
  }
}

function showSchoolTutLine() {
  $('#school-tut-name').textContent = '小宥';
  $('#school-tut-text').textContent = SCHOOL_TUT_LINES[schoolTutLine];
  $('#school-tut-more').textContent =
    schoolTutLine < SCHOOL_TUT_LINES.length - 1 ? '👆 點一下繼續' : '👆 開始選課吧！';
}

function advanceSchoolTut() {
  schoolTutLine++;
  if (schoolTutLine >= SCHOOL_TUT_LINES.length) {
    sfx('ding');
    $('#school-tut').classList.add('hidden');
    $('#school-big').classList.remove('hidden');
    $('#school-courses').classList.remove('hidden');
    $('#school-foot').classList.remove('hidden');
    updateSchoolFoot();
  } else {
    sfx('click');
    showSchoolTutLine();
  }
}

function selectedCourseIds() {
  return (Game.school.selected || []).filter(id => SCHOOL_COURSES.some(c => c.id === id));
}

function renderSchoolCourses() {
  const wrap = $('#school-courses');
  const sel = new Set(selectedCourseIds());
  wrap.innerHTML = SCHOOL_COURSES.map(c => `
    <button class="school-course${sel.has(c.id) ? ' on' : ''}" data-id="${c.id}">
      <span class="school-course-emoji">${c.emoji}</span>
      <span class="school-course-name">${c.name}</span>
      <span class="school-course-desc">${c.desc}</span>
      <span class="school-course-check">${sel.has(c.id) ? '✅' : '☐'}</span>
    </button>`).join('');
}

function toggleSchoolCourse(id) {
  const sel = selectedCourseIds();
  const i = sel.indexOf(id);
  if (i >= 0) { sel.splice(i, 1); sfx('click'); }
  else {
    if (sel.length >= SCHOOL_MAX) { showToast(`一次最多選 ${SCHOOL_MAX} 堂課，先取消一門再說~`); return; }
    sel.push(id); sfx('pop');
  }
  Game.school.selected = sel;
  renderSchoolCourses();
  updateSchoolFoot();
}

function updateSchoolFoot() {
  const n = selectedCourseIds().length;
  const full = n >= SCHOOL_MAX;
  $('#school-count').textContent =
    (Game.school.confirmed && full) ? `📚 課表 ${n}/${SCHOOL_MAX} ✅` : `已選 ${n}/${SCHOOL_MAX}`;
  const btn = $('#school-confirm');
  if (Game.school.confirmed && full) { btn.disabled = false; btn.textContent = '換課'; }
  else { btn.disabled = !full; btn.textContent = '確認！'; }
}

function confirmOrChangeSchool() {
  if (Game.school.confirmed) {
    Game.school.confirmed = false;
    sfx('click');
    showToast('換成喜歡的課吧~');
  } else {
    Game.school.visited = true;
    Game.school.confirmed = true;
    sfx('ding');
    showToast('📚 選課完成！你的 4 堂課定下來了~');
  }
  /* 第三十輪 30-5：小貓隨寵物課出現/離開 */
  if (hasCourse('pet') && !Game.pet) {
    Game.pet = { x: Game.player.x, y: Game.player.y, walking: false, happy: 60, petN: 0, feedN: 0 }; /* 36-1：親密度初始化 */
    showToast('🐱 小貓來陪你囉~');
  } else if (!hasCourse('pet') && Game.pet) {
    Game.pet = null;
    showToast('🐱 小貓回教室了…（重新選寵物課可以叫它回來）');
  }
  saveGame(fullSave(Game.stage));
  updateSchoolFoot();
}

function fillShopUI() {
  drawShopIcon(document.getElementById('icon-uniform'), 'uniform');
  drawShopIcon(document.getElementById('icon-hat'), 'hat');
  const pc = document.getElementById('shop-char-canvas');
  const c2 = pc.getContext('2d');
  c2.clearRect(0, 0, pc.width, pc.height);
  drawCharacter(c2, Game.playerCfg, {
    x: pc.width / 2, y: pc.height - 24,
    facing: 'down', t: 0.8, walking: false,
    scale: 1.15, gear: Game.gear,
  });
  /* 購買按鈕 */
  const bu = document.getElementById('buy-uniform');
  const bh = document.getElementById('buy-hat');
  bu.disabled = Game.gear.uniform;
  bu.textContent = Game.gear.uniform ? '✅ 已購買' : '購買 50';
  bh.disabled = Game.gear.hat;
  bh.textContent = Game.gear.hat ? '✅ 已購買' : '購買 30';
  document.getElementById('shop-money').textContent = Game.money;
  const ready = Game.gear.uniform && Game.gear.hat;
  document.getElementById('shop-ready-msg').textContent = ready ? '' : '集齊制服＋帽子才能打工喔';
  renderLevelList(ready); /* 第十三輪b：關卡選擇 */
  fillShopFurn(); /* 第四十二輪 42-1：家具角 */
}

/* 第四十二輪 42-1：麥當勞家具角——買了才解鎖 build tab 摆放 */
const SHOP_FURN = { armchair: 60, bookshelf: 80, loveseat: 150 };
function shopBought(id) { return !!(Game.shop && Game.shop.bought && Game.shop.bought.includes(id)); }
function fillShopFurn() {
  const box = document.getElementById('shop-furn');
  if (!box) return;
  box.innerHTML = '';
  for (const [id, price] of Object.entries(SHOP_FURN)) {
    const it = BUILD_ITEMS[id];
    const item = document.createElement('div');
    item.className = 'shop-furn-item';
    const cv = document.createElement('canvas'); cv.width = 84; cv.height = 72;
    const c2 = cv.getContext('2d');
    const s = Math.min(0.62, 56 / (it.h + (it.w + it.d) * 8));
    const pv = 96 - it.h / 2;
    c2.save();
    c2.translate(42, 38);
    c2.scale(s, s);
    c2.translate(-OX, -(OY + pv));
    it.draw(c2, 3 - it.w / 2, 3 - it.d / 2);
    c2.restore();
    const nm = document.createElement('div');
    nm.className = 'shop-furn-name'; nm.textContent = it.name;
    const btn = document.createElement('button');
    btn.className = 'btn shop-buy';
    if (shopBought(id)) { btn.disabled = true; btn.textContent = '✅ 已購買'; }
    else { btn.textContent = `購買 ${price}`; btn.onclick = () => buyShopFurn(id); }
    item.append(cv, nm, btn);
    box.appendChild(item);
  }
}
function buyShopFurn(id) {
  const price = SHOP_FURN[id];
  if (!price || shopBought(id)) return;
  if (Game.money < price) { sfx('buzz'); showToast(`💸 錢不夠！${BUILD_ITEMS[id].name}要 ${price} 元`); return; }
  Game.money -= price;
  if (!Game.shop) Game.shop = { bought: [] };
  Game.shop.bought.push(id);
  saveGame(fullSave(Game.stage));
  sfx('ding');
  showToast(`🛒 買到${BUILD_ITEMS[id].name}！到建造面板擺放`);
  syncMoneyUI();
  fillShopFurn();
}

function drawShopIcon(cv, kind) {
  const c2 = cv.getContext('2d');
  const x = cv.width / 2, y = cv.height / 2;
  c2.clearRect(0, 0, cv.width, cv.height);
  if (kind === 'uniform') {
    /* 白T紅領小制服 */
    c2.fillStyle = '#FFFFFF';
    c2.strokeStyle = '#E4D5BD';
    c2.lineWidth = 2.5;
    c2.beginPath();
    c2.moveTo(x - 16, y - 12);
    c2.lineTo(x + 16, y - 12);
    c2.lineTo(x + 22, y - 2);
    c2.lineTo(x + 14, y + 2);
    c2.lineTo(x + 14, y + 18);
    c2.lineTo(x - 14, y + 18);
    c2.lineTo(x - 14, y + 2);
    c2.lineTo(x - 22, y - 2);
    c2.closePath();
    c2.fill(); c2.stroke();
    c2.strokeStyle = '#D94F4F';
    c2.lineWidth = 3.5;
    c2.lineCap = 'round';
    c2.beginPath(); c2.arc(x, y - 11, 8, 0, Math.PI); c2.stroke();
    c2.fillStyle = '#D94F4F';
    c2.fillRect(x - 9, y + 4, 18, 14);
  } else {
    /* 紅帽子 */
    c2.fillStyle = '#C43F3F';
    c2.beginPath();
    c2.ellipse(x, y + 10, 26, 7, 0, 0, Math.PI * 2);
    c2.fill();
    c2.fillStyle = '#D94F4F';
    c2.beginPath();
    c2.arc(x, y + 6, 20, Math.PI, 0);
    c2.closePath();
    c2.fill();
    c2.strokeStyle = '#F7C948';
    c2.lineWidth = 3.5;
    c2.lineCap = 'round';
    const mw = 7;
    const arch = (x0) => {
      c2.beginPath();
      c2.moveTo(x0, y + 2);
      c2.quadraticCurveTo(x0, y - 8, x0 + mw / 2, y - 8);
      c2.quadraticCurveTo(x0 + mw, y - 8, x0 + mw, y + 2);
      c2.stroke();
    };
    arch(x - mw - 1.5);
    arch(x + 1.5);
  }
}

function buyGear(kind) {
  const price = kind === 'uniform' ? 50 : 30;
  if (Game.gear[kind]) return;
  if (Game.money < price) {
    showToast('錢不夠！先打工賺一點吧 🪙');
    sfx('buzz');
    return;
  }
  Game.money -= price;
  Game.gear[kind] = true;
  sfx('coin');
  syncMoneyUI();
  fillShopUI();
  saveGame(fullSave(Game.stage));
}

/* ══════════ 移動 ══════════ */
function tileBlocked(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= N || ty >= N) return true;
  return Game.blocked.has(tx + ',' + ty);
}

/* ══════════ 第十五輪：擺拍 ══════════ */
const POSE_ORDER = ['peace', 'wave', 'cheer', 'dance', 'hug', 'pray', 'salute', 'flex', 'meditate', 'wink'];

function startPose() {
  const p = Game.sub === 'map' ? Game.mapP : Game.player; /* 16a：地圖也可擺拍 */
  if (Game.sub !== 'free' && Game.sub !== 'map') return;
  if (Dialogue.active) return;
  if (Game.sub === 'free' && p.getup < 1) return;
  if (!$('#build-panel').classList.contains('hidden')) return; /* 建造面板開啟中不擺拍（第十五輪） */
  sfx('pop');
  p.poseIdx = p.poseIdx == null ? 0 : (p.poseIdx + 1) % POSE_ORDER.length;
  const id = POSE_ORDER[p.poseIdx];
  p.pose = { id, t: 0 };
  p.facing = 'down';
  p.walking = false;
  Game.moveTarget = null;
  showToast(`📷 ${POSES[id].label}！`);
}

/* 第十五輪：拍照（C 鍵/📸 鈕）——全程序化繪製無跨域，toDataURL 安全 */
function takePhoto() {
  if (Game.sub !== 'free' && Game.sub !== 'map') return; /* 16a：地圖也可拍照 */
  sfx('blip');
  /* e3：iOS Safari 打不開 ~2MB+ 的 dataURL（canvas 1280x720 PNG base64 會超）
     → 改 Blob + objectURL；iOS 13+ 對 blob 下載會正常彈出儲存/共用選單 */
  Game.canvas.toBlob((blob) => {
    if (!blob) { showToast('⚠️ 拍照失敗，再試一次～'); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cute-kingdom-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000); /* 留時間給 iOS 讀 blob */
    showToast('📸 拍照完成！');
  }, 'image/png');
}

function updateMovement(dt) {
  const p = Game.player;
  let dx = 0, dy = 0;
  const k = Game.keys;
  if (k.has('up')) { dx -= 1; dy -= 1; }
  if (k.has('down')) { dx += 1; dy += 1; }
  if (k.has('left')) { dx -= 1; dy += 1; }
  if (k.has('right')) { dx += 1; dy -= 1; }
  if (dx === 0 && dy === 0 && Game.dpadDir) { dx = Game.dpadDir[0]; dy = Game.dpadDir[1]; }
  /* 第十五輪：按移動鍵（或點地面走）立即取消擺拍 */
  if (p.pose && (dx !== 0 || dy !== 0 || Game.moveTarget)) p.pose = null;

  if (dx !== 0 || dy !== 0) {
    Game.moveTarget = null;
    const len = Math.hypot(dx, dy);
    dx /= len; dy /= len;
    const speed = 4.4 * speedMul() * dt;
    tryMove(p, dx * speed, dy * speed);
    /* 朝向：以畫面速度判斷 */
    const vx = (dx - dy), vy = (dx + dy);
    if (Math.abs(vy) > Math.abs(vx)) p.facing = vy > 0 ? 'down' : 'up';
    else p.facing = vx > 0 ? 'right' : 'left';
    p.walking = true;
    p.walkT += dt;
    p.gaze = 0;
  } else if (Game.moveTarget) {
    const tx = Game.moveTarget.x, ty = Game.moveTarget.y;
    const mx = tx - p.x, my = ty - p.y;
    const d = Math.hypot(mx, my);
    if (d < 0.12) {
      Game.moveTarget = null;
      p.walking = false;
    } else {
      const speed = 4.8 * speedMul();
      const nx = mx / d * speed * dt, ny = my / d * speed * dt;
      const before = [p.x, p.y];
      tryMove(p, nx, ny);
      p.walking = true;
      p.walkT += dt;
      p.gaze = 0;
      const vx = (mx - my), vy = (mx + my);
      if (Math.abs(vy) > Math.abs(vx)) p.facing = vy > 0 ? 'down' : 'up';
      else p.facing = vx > 0 ? 'right' : 'left';
      if (p.x === before[0] && p.y === before[1]) Game.moveTarget = null; /* 被擋住 */
    }
  } else {
    p.walking = false;
  }
}

function tryMove(p, dx, dy) {
  const nx = clamp(p.x + dx, 0.35, N - 0.35);
  if (!tileBlocked(Math.floor(nx), Math.floor(p.y))) p.x = nx;
  const ny = clamp(p.y + dy, 0.35, N - 0.35);
  if (!tileBlocked(Math.floor(p.x), Math.floor(ny))) p.y = ny;
}

function rebuildBlocked() {
  Game.blocked.clear();
  for (const f of Game.furniture) {
    const it = BUILD_ITEMS[f.id];
    if (!it || !it.block) continue;
    for (const [tx, ty] of itemTiles(f.id, f.tx, f.ty, f.rot)) Game.blocked.add(tx + ',' + ty);
  }
}

/* ══════════ 渲染 ══════════ */
/* ── 渲染分發 ── */
function renderGame() {
  const ctx = Game.ctx;
  const w = innerWidth, h = innerHeight;
  ctx.setTransform(Game.dpr, 0, 0, Game.dpr, 0, 0);
  drawPolkaBg(ctx, w, h);
  updateDaylight(); /* 第四十五輪 45-1：依時段/天氣更新窗景天色與疊色 */

  if (Game.fp.on && (Game.sub === 'fp' || Game.sub === 'talk')) {
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    const skin = (PALETTES.skin.find(s => s.id === Game.playerCfg.skin) || PALETTES.skin[0]).c;
    renderFP(ctx, Game.fp.camX, Game.fp.openT, skin);
    return;
  }

  if (Game.sub === 'map') {
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderMap(ctx, Game.t, Game.mapP);
    return;
  }

  if (Game.sub === 'park3d') return; /* 第十八輪18d：3D 全屏層在上，2D canvas 不用畫 */

  if (Game.sub === 'work') {
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderWork(ctx, Game.t);
    return;
  }

  if (Game.sub === 'fish') { /* 第三十輪 30-4：釣魚小遊戲 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderFish(ctx, Game.t);
    return;
  }

  if (Game.sub === 'cook') { /* 第三十五輪 35-2：烹飪小遊戲 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderCook(ctx, Game.t);
    return;
  }

  /* 第四十四輪 44-1：補上漏加的 4 個場景分支（37-2/38-2/39-2/40-2 的 render 函數建好但從未被呼叫→canvas 掉進 drawRoom 畫房間，玩家看不到場景與 timing 棒子） */
  if (Game.sub === 'coffee') { /* 第三十七輪 37-2：咖啡小遊戲場景 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderCoffee(ctx, Game.t);
    return;
  }
  if (Game.sub === 'flower') { /* 第三十八輪 38-2：花藝小遊戲場景 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderFlower(ctx, Game.t);
    return;
  }
  if (Game.sub === 'sport') { /* 第三十九輪 39-2：體育小遊戲場景 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderSport(ctx, Game.t);
    return;
  }
  if (Game.sub === 'dance') { /* 第四十輪 40-2：舞蹈小遊戲場景 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderDance(ctx, Game.t);
    return;
  }
  if (Game.sub === 'woodwork') { /* 第四十七輪 47-5：木工驗收場景 */
    ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
    renderWoodwork(ctx, Game.t);
    return;
  }

  ctx.setTransform(Game.dpr * Game.ws, 0, 0, Game.dpr * Game.ws, Game.dpr * Game.offX, Game.dpr * Game.offY);
  drawRoom(ctx);

  /* 牆飾（移除模式標紅；第十一輪c：每件有獨立高度 h） */
  const rmTarget0 = Game.placement && Game.placement.mode === 'remove' ? Game.placement.target : null;
  const adjPl = Game.placement && Game.placement.mode === 'wallAdj' ? Game.placement : null;
  Game.wallItems.forEach((w, i) => {
    const it = WALL_ITEMS[w.id];
    if (!it) return;
    if (adjPl && adjPl.idx === i) return; /* 調整中的品項用新高度 ghost 畫，實物先跳過 */
    const o = { h: w.h, num: w.num }; /* 14d：numBalloon 帶數字 */
    if (rmTarget0 && rmTarget0.type === 'wall' && rmTarget0.idx === i) o.highlight = true;
    it.draw(ctx, w.wall, w.pos + 0.5 * (it.span || 1), o);
  });
  if (Game.placement && Game.placement.mode === 'wall') {
    const pl = Game.placement, it = WALL_ITEMS[pl.item];
    if (it) it.draw(ctx, pl.wall, pl.pos + 0.5 * (it.span || 1), { ghost: true, tint: pl.valid ? 'ok' : 'bad', h: pl.h, num: pl.num });
  }
  if (adjPl) {
    const it = WALL_ITEMS[adjPl.item];
    if (it) it.draw(ctx, adjPl.wall, adjPl.pos + 0.5 * (it.span || 1), { ghost: true, tint: 'ok', h: adjPl.h, num: adjPl.num });
  }

  /* 地飾（地層：貼地板，先於家具與角色繪製；移除模式標紅） */
  Game.furniture.forEach((f, i) => {
    const it = BUILD_ITEMS[f.id];
    if (!it || it.layer !== 'floor') return;
    if (f.rot) drawRot90(f.tx, f.ty, it, () => it.draw(ctx, f.tx, f.ty));
    else it.draw(ctx, f.tx, f.ty);
    if (rmTarget0 && rmTarget0.type === 'floor' && rmTarget0.idx === i) {
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#E05A6A';
      const w = f.rot ? it.d : it.w, d = f.rot ? it.w : it.d;
      const g0 = P(f.tx, f.ty), g1 = P(f.tx + w, f.ty), g2 = P(f.tx + w, f.ty + d), g3 = P(f.tx, f.ty + d);
      poly(ctx, [g0[0], g0[1]], [g1[0], g1[1]], [g2[0], g2[1]], [g3[0], g3[1]]);
      ctx.globalAlpha = 1;
    }
  });
  if (Game.placement && Game.placement.mode === 'floor') {
    const pl = Game.placement, it = BUILD_ITEMS[pl.item];
    if (it && it.layer === 'floor') {
      if (pl.rot) drawRot90(pl.tx, pl.ty, it, () => it.draw(ctx, pl.tx, pl.ty, { ghost: true, tint: pl.valid ? 'ok' : 'bad' }));
      else it.draw(ctx, pl.tx, pl.ty, { ghost: true, tint: pl.valid ? 'ok' : 'bad' });
    }
  }

  /* 可繪項目（深度排序） */
  const items = [];
  const rmTarget = rmTarget0;
  Game.furniture.forEach((f, i) => {
    const it = BUILD_ITEMS[f.id];
    if (!it || it.layer === 'floor') return;
    const isRm = rmTarget && rmTarget.type === 'floor' && rmTarget.idx === i;
    const lift = (it.tab === 'decor' || it.onFurn) ? surfaceHAt(f.tx, f.ty) : 0; /* 第十一/十四輪c：擺飾＋onFurn（蛋糕/禮盒）抬到家具頂面 */
    items.push({
      depth: itemDepth(f), /* 第十一輪b：站在家具上的擺飾畫在家具之後 */
      draw: () => {
        const doDraw = () => { if (f.rot) drawRot90(f.tx, f.ty, it, () => it.draw(ctx, f.tx, f.ty)); else it.draw(ctx, f.tx, f.ty); };
        if (lift) drawLifted(lift, doDraw); else doDraw();
        if (isRm) {
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = '#E05A6A';
          const w = f.rot ? it.d : it.w, d = f.rot ? it.w : it.d;
          const g0 = P(f.tx, f.ty, -lift), g1 = P(f.tx + w, f.ty, -lift), g2 = P(f.tx + w, f.ty + d, -lift), g3 = P(f.tx, f.ty + d, -lift);
          poly(ctx, [g0[0], g0[1]], [g1[0], g1[1]], [g2[0], g2[1]], [g3[0], g3[1]]);
          ctx.globalAlpha = 1;
        }
      },
    });
  });
  if (Game.npc.visible) {
    const n = Game.npc;
    items.push({
      depth: n.x + n.y,
      draw: () => {
        const s = 0.5 + 0.5 * easeOutBack(n.popT);
        drawCharacter(ctx, XIAOYOU_CFG, {
          x: tileScreen(n.x, n.y)[0], y: tileScreen(n.x, n.y)[1],
          facing: n.facing, t: Game.t + 1.7, walking: false,
          scale: s,
        });
        if (n.popT < 1) {
          ctx.fillStyle = '#FF8FB2';
          ctx.font = '700 30px "RHR", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('!', tileScreen(n.x, n.y)[0], tileScreen(n.x, n.y)[1] - 95 - (1 - n.popT) * 20);
        }
      },
    });
  }
  if (Game.placement && Game.placement.mode === 'floor') {
    const pl = Game.placement, it = BUILD_ITEMS[pl.item];
    if (it && it.layer !== 'floor') {
      const gLift = (it.tab === 'decor' || it.onFurn) ? surfaceHAt(pl.tx, pl.ty) : 0; /* 第十一/十四輪c：ghost 跟隨家具頂面高度（含 onFurn） */
      items.push({
        depth: itemDepthAt(pl.item, pl.tx, pl.ty, pl.rot), /* 第十一輪b：ghost 在家具上時也要畫在家具之後 */
        draw: () => {
          const doDraw = () => {
            if (pl.rot) drawRot90(pl.tx, pl.ty, it, () => it.draw(ctx, pl.tx, pl.ty, { ghost: true, tint: pl.valid ? 'ok' : 'bad' }));
            else it.draw(ctx, pl.tx, pl.ty, { ghost: true, tint: pl.valid ? 'ok' : 'bad' });
          };
          if (gLift) drawLifted(gLift, doDraw); else doDraw();
        },
      });
    }
  }
  /* 玩家 */
  const p = Game.player;
  items.push({
    depth: p.x + p.y + (p.getup < 1 ? -0.5 : 0),
    draw: () => {
      const [sx, sy] = tileScreen(p.x, p.y);
      if (p.getup < 1) {
        const t = easeOutBack(p.getup);
        drawLying(ctx, Game.playerCfg, { x: sx, y: sy, t: Game.t, alpha: 1 - t, gaze: p.gaze, eyesClosed: p.eyesClosed });
        if (t > 0.02) {
          drawCharacter(ctx, Game.playerCfg, {
            x: sx + 6, y: sy - 6, facing: p.facing, t: Game.t, walking: false,
            scale: 0.6 + 0.4 * t, alpha: t, gaze: p.gaze, eyesClosed: p.eyesClosed,
          });
        }
      } else {
        drawCharacter(ctx, Game.playerCfg, {
          x: sx, y: sy, facing: p.facing, t: p.walkT,
          walking: p.walking, gaze: p.gaze, eyesClosed: p.eyesClosed,
          blink: Game.blink.timer > 0 ? 1 : 0,
          pose: p.pose || undefined,
        });
      }
    },
  });

  /* 第三十輪 30-5：寵物課——小貓（depth 玩家+0.15=畫玩家前面） */
  if (Game.pet) {
    const pet = Game.pet;
    items.push({
      depth: pet.x + pet.y + 0.15,
      draw: () => drawCat(ctx, pet.x, pet.y, Game.t, !!pet.walking, PetFx, pet.happy ?? 60), /* 36-2：特效+親密 */
    });
  }

  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) it.draw();

  /* 第三十輪：跳舞課音符（上浮+搖擺+淡出） */
  if (danceNotes.length) {
    danceNotes = danceNotes.filter(n => Game.t - n.t < 1.2);
    ctx.textAlign = 'center';
    for (const n of danceNotes) {
      const age = Game.t - n.t, k = age / 1.2;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = n.col;
      ctx.font = '700 20px "RHR", sans-serif';
      ctx.fillText(n.ch, n.x + Math.sin(age * 4 + n.seed * 6) * 7, n.y - age * 26);
    }
    ctx.globalAlpha = 1;
  }
  /* 第四十五輪 45-1：日/夜/天氣疊色（整個房間場景：窗、家具、角色） */
  if (DAYLIGHT.tint !== 'rgba(0,0,0,0)') {
    ctx.fillStyle = DAYLIGHT.tint;
    ctx.fillRect(0, -WALL_H - 60, 980, 660 + WALL_H + 60);
  }
}

function tileScreen(tx, ty) {
  return P(tx, ty);
}

/* ══════════ 主迴圈 ══════════ */
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  Game.t += dt;
  Dialogue.update(dt);
  if (Game.state === 'create') updatePreview();
  if (Game.state === 'game' && Game.sub) {
    tickClock(dt); /* 第二十八輪：時間走針（1 秒＝1 遊戲分鐘） */
    updateGame(dt);
    if (Game.sub !== 'loading') renderGame();
  }
  requestAnimationFrame(frame);
}

/* ══════════ 輸入 ══════════ */
function setupInput() {
  window.addEventListener('keydown', (e) => {
    const dialogueWasActive = Dialogue.active; /* 同一次按鍵若剛推進完對話，不觸發 wakeup 點擊（避免「對話結尾=自動起來」） */
    const keyMap = {
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
    };
    if (Game.sub === 'free' && keyMap[e.key]) {
      Game.keys.add(keyMap[e.key]);
      e.preventDefault();
    }
    if (Game.sub === 'map' && keyMap[e.key]) {
      Game.keys.add(keyMap[e.key]);
      e.preventDefault();
    }
    /* 第十八輪18d：公園移動（WASD/方向鍵） */
    if (Game.sub === 'park3d' && keyMap[e.key]) {
      Game.keys.add(keyMap[e.key]);
      e.preventDefault();
    }
    /* 第十八輪18d：Space/E = 上車/動作 */
    if (Game.sub === 'park3d' && (e.key === ' ' || e.key === 'e' || e.key === 'E')) {
      if (window.Park3D) { Park3D.action(); e.preventDefault(); }
      return;
    }
    /* 第三十二輪 32-1：釣魚 Space 長按蓄力、放開拋竿（bite 時=撈）；33-2：搏鬥時連按（鍵盤自動重發不算） */
    if (Game.sub === 'fish' && e.key === ' ') {
      if (!e.repeat) fishAction();
      e.preventDefault();
      return;
    }
    /* 第十五輪：P = 擺拍（10 姿勢輪流） */
    if ((e.key === 'p' || e.key === 'P') && (Game.sub === 'free' || Game.sub === 'map') && !Dialogue.active) {
      startPose();
      e.preventDefault();
      return;
    }
    /* 第十五輪：C = 拍照（下載 PNG） */
    if ((e.key === 'c' || e.key === 'C') && (Game.sub === 'free' || Game.sub === 'map') && !Dialogue.active) {
      takePhoto();
      e.preventDefault();
      return;
    }
    if ((e.key === ' ' || e.key === 'Enter') && Dialogue.active) {
      Dialogue.advance();
      e.preventDefault();
    }
    if ((e.key === ' ' || e.key === 'Enter') && Game.sub === 'fp' && !Dialogue.active && !dialogueWasActive) {
      Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: innerWidth / 2, clientY: innerHeight / 2 }));
      e.preventDefault();
    }
    if ((e.key === ' ' || e.key === 'Enter') && Game.sub === 'wakeup' && !Dialogue.active && !dialogueWasActive) {
      Game.canvas.dispatchEvent(new MouseEvent('click', { clientX: innerWidth / 2, clientY: innerHeight / 2 }));
      e.preventDefault();
    }
    /* 第十輪：放置中按 R 旋轉 90°（只對非正方形品項有意義） */
    if ((e.key === 'r' || e.key === 'R') && Game.sub === 'placing' && Game.placement && Game.placement.mode === 'floor') {
      const it = BUILD_ITEMS[Game.placement.item];
      if (it && it.w !== it.d) { Game.placement.rot = Game.placement.rot ? 0 : 1; sfx('click'); }
      e.preventDefault();
    }
    /* 14d：牆飾放置/調整中按 R 換數字（歲數氣球 1→2→…→9→1） */
    if ((e.key === 'r' || e.key === 'R') && Game.sub === 'placing' && Game.placement && (Game.placement.mode === 'wall' || Game.placement.mode === 'wallAdj')) {
      const it = WALL_ITEMS[Game.placement.item];
      if (it && it.numSelectable) { Game.placement.num = (Game.placement.num || 8) % 9 + 1; sfx('click'); }
      e.preventDefault();
    }
    /* 第十一輪c：牆飾放置/調整中，↑↓/WS 微調高度 */
    if (Game.sub === 'placing' && Game.placement && (Game.placement.mode === 'wall' || Game.placement.mode === 'wallAdj')) {
      const up = e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
      const down = e.key === 'ArrowDown' || e.key === 's' || e.key === 'S';
      if (up || down) { nudgeWallH(up ? 6 : -6); e.preventDefault(); }
    }
    if (e.key === 'Escape') {
      if (Game.sub === 'park3d' && window.Park3D) { Park3D.exit(); return; } /* 第十八輪18d */
      if (Game.sub === 'school') { exitSchool(); return; } /* 第二十八輪 */
      if (Game.sub === 'fish') { exitFishing(); return; } /* 第三十輪 30-4 */
      if (Game.sub === 'cook') { exitCooking(); return; } /* 第三十五輪 35-1 */
      if (Game.sub === 'coffee') { exitCoffee(); return; } /* 第三十七輪 37-1 */
      if (Game.sub === 'flower') { exitBouquet(); return; } /* 第三十八輪 38-1 */
      if (Game.sub === 'sport') { exitSport(); return; } /* 第三十九輪 39-1 */
      if (Game.sub === 'dance') { exitDance(); return; } /* 第四十輪 40-1 */
      if (Game.sub === 'quest') { exitQuests(); return; } /* 第四十一輪 41-1 */
      if (Game.sub === 'award') { exitAward(); return; } /* 第四十三輪 43-1 */
      if (Game.sub === 'free' && !$('#pet-menu').classList.contains('hidden')) { closePetMenu(); return; } /* 36-2：收寵物選單 */
      if (Game.sub === 'placing') cancelPlacement();
      else if (!$('#build-panel').classList.contains('hidden')) closeBuildPanel();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (Game.sub === 'fish' && e.key === ' ') { releaseCast(); return; } /* 32-1：放開拋竿 */
    const keyMap = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
    if (keyMap[e.key]) Game.keys.delete(keyMap[e.key]);
  });

  Game.canvas.addEventListener('mousemove', (e) => {
    const wx = (e.clientX - Game.offX) / Game.ws;
    const wy = (e.clientY - Game.offY) / Game.ws;
    Game.mouse.wx = wx; Game.mouse.wy = wy;
    const [tx, ty] = screenToTile(wx, wy);
    Game.mouse.tx = tx; Game.mouse.ty = ty;
  });
  /* 14a：手機觸控——tap 由瀏覽器原生 fire click（重用既有 click 邏輯）；拖曳只更新座標（移動放置 ghost） */
  const updateTouchPos = (e) => {
    const t = e.touches[0];
    if (!t) return;
    const wx = (t.clientX - Game.offX) / Game.ws;
    const wy = (t.clientY - Game.offY) / Game.ws;
    Game.mouse.wx = wx; Game.mouse.wy = wy;
    const [tx, ty] = screenToTile(wx, wy);
    Game.mouse.tx = tx; Game.mouse.ty = ty;
  };
  Game.canvas.addEventListener('touchstart', updateTouchPos, { passive: true });
  Game.canvas.addEventListener('touchmove', updateTouchPos, { passive: true });
  Game.canvas.addEventListener('contextmenu', (e) => e.preventDefault()); /* 防 iOS 長按選單 */

  Game.canvas.addEventListener('wheel', (e) => {
    /* 第十一輪c：牆飾放置/調整中用滾輪調高度（上滾＝調高） */
    if (Game.sub === 'placing' && Game.placement && (Game.placement.mode === 'wall' || Game.placement.mode === 'wallAdj')) {
      Game.placement.h = clampWallH(Game.placement.h + (e.deltaY > 0 ? -6 : 6));
      refreshWallValid(); /* 16b：滾輪調高度後重驗重疊 */
      e.preventDefault();
    }
  }, { passive: false });

  Game.canvas.addEventListener('click', (e) => {
    if (Dialogue.active) { Dialogue.advance(); return; }
    const wx = (e.clientX - Game.offX) / Game.ws;
    const wy = (e.clientY - Game.offY) / Game.ws;
    const [tx, ty] = screenToTile(wx, wy);
    Game.mouse.tx = tx; Game.mouse.ty = ty;

    switch (Game.sub) {
      case 'fp':
        if (Game.fp.phase === 'closed') {
          Game.fp.phase = 'open';
          Game.fp.openT = 0;
          Game.fp.t = 0;
          Game.player.eyesClosed = false;
          $('#click-next').classList.add('hidden');
          sfx('wake');
        } else {
          /* 加速看完 */
          Game.fp.t = FP_PAN_DUR;
        }
        break;
      case 'wakeup':
        Game.player.getup = 0;
        Game.meetT = 0;
        setSub('meet');
        $('#click-next').classList.add('hidden');
        sfx('wake');
        break;
      case 'free': {
        /* 第十一輪c：點已掛的牆飾 → 進高度調整模式 */
        let adjHit = null;
        for (let i = 0; i < Game.wallItems.length; i++) {
          const w = Game.wallItems[i], it = WALL_ITEMS[w.id];
          if (it && wallItemHit(w, wx, wy)) { adjHit = { i, w, it }; break; }
        }
        if (adjHit) {
          Game.placement = { mode: 'wallAdj', item: adjHit.w.id, wall: adjHit.w.wall, pos: adjHit.w.pos, h: adjHit.w.h != null ? adjHit.w.h : adjHit.it.hMid, idx: adjHit.i, prevSub: 'free', num: adjHit.w.num != null ? adjHit.w.num : 8, valid: true }; /* 14d：帶 num；16b：初始 valid（自己不算重疊） */
          setSub('placing');
          const bar = $('#hint-bar');
          const adjNumTip = adjHit.it.numSelectable ? '、R/🔄 換數字' : ''; /* 14d：歲數氣球 */
          bar.textContent = `🖼️ ${adjHit.it.name}：按 ↑/↓ 或滾輪調高度${adjNumTip}，再點一次確認！（Esc／✖️ 取消）`;
          bar.classList.remove('hidden');
          sfx('click');
          break;
        }
        /* 第三十五輪 35-1：點爐子→烹飪小遊戲 */
        const cookHit = removeTargetFromMouse();
        if (cookHit && cookHit.type === 'floor') { /* 37-1：爐子/咖啡機入口 */
          const hitFurn = Game.furniture[cookHit.idx].id;
          if (hitFurn === 'stove') { startCooking(); break; }
          if (hitFurn === 'coffee') { startCoffee(); break; } /* 第三十七輪 37-1 */
          if (hitFurn === 'flowerStand') { startBouquet(); break; } /* 第三十八輪 38-1 */
          if (hitFurn === 'track') { startSport(); break; } /* 第三十九輪 39-1 */
          if (hitFurn === 'danceFloor') { startDance(); break; } /* 第四十輪 40-1 */
          if (hitFurn === 'board') { startWoodwork(); break; } /* 第四十七輪 47-5：家具課黑板→木工驗收 */
          if (hitFurn === 'questBoard') { startQuests(); break; } /* 第四十一輪 41-1 */
          if (hitFurn === 'awardWall') { startAward(); break; } /* 第四十三輪 43-1 */
        }
        /* 第三十六輪 36-2：點小貓→寵物選單（點別處收合，點擊放行） */
        if (Game.pet) {
          if (Math.hypot(tx - Game.pet.x, ty - Game.pet.y) < 0.8) { openPetMenu(); break; }
          if (!$('#pet-menu').classList.contains('hidden')) closePetMenu();
        }
        if (tx > 0.2 && ty > 0.2 && tx < N - 0.2 && ty < N - 0.2) {
          Game.moveTarget = { x: clamp(tx, 0.4, N - 0.4), y: clamp(ty, 0.4, N - 0.4) };
        }
        break;
      }
      case 'placing': {
        const pl = Game.placement;
        if (!pl) break;
        if (pl.mode === 'floor') {
          if (pl.valid) placeItem(pl.item, pl.tx, pl.ty, pl.rot);
          else showToast('這裡放不了喔，換個位置試試～');
        } else if (pl.mode === 'wall') {
          if (pl.valid) {
            const prevSub = pl.prevSub;
            Game.wallItems.push({ id: pl.item, wall: pl.wall, pos: pl.pos, h: pl.h, num: pl.num }); /* 第十一輪c：帶高度；14d：帶 num（numBalloon 才有用） */
            Game.placement = null;
            $('#hint-bar').classList.add('hidden');
            sfx('place');
            saveGame(fullSave(Game.stage));
            showToast(`掛上${WALL_ITEMS[pl.item].name}～`);
            setSub(prevSub || 'free');
            openBuildPanel();
          } else showToast('這裡掛不了～換個位置，或↑↓調高度上下錯開即可同槽多掛～');
        } else if (pl.mode === 'wallAdj') {
          /* 第十一輪c：再點一次 → 確認新高度；14d：numSelectable 同時寫入 num；16b：重驗垂直重疊 */
          if (pl.valid === false) {
            showToast('這裡掛不了～把高度上下錯開不重疊再確認喔～');
          } else {
            Game.wallItems[pl.idx].h = pl.h;
            const adjIt = WALL_ITEMS[pl.item];
            if (adjIt && adjIt.numSelectable) Game.wallItems[pl.idx].num = pl.num;
            Game.placement = null;
            $('#hint-bar').classList.add('hidden');
            sfx('place');
            saveGame(fullSave(Game.stage));
            showToast('牆飾高度調好啦～');
            setSub(pl.prevSub || 'free');
          }
        } else if (pl.mode === 'remove') {
          if (pl.target) removeItem(pl.target);
          else showToast('點家具或牆飾把它移走');
        }
        break;
      }
      case 'map': {
        /* 點麥當勞 → 商店；點遊樂園 → 3D 公園；點道路 → 走過去 */
        if (Math.hypot(wx - MC.x, wy - MC.y) < 34) { openShop(); break; }
        if (Math.hypot(wx - PK.x, wy - PK.y) < 34) { enterPark(); break; } /* 第十八輪18d */
        if (Math.hypot(wx - SC.x, wy - SC.y) < 34) { enterSchool(); break; } /* 第二十八輪：學校 */
        { const pdx = (wx - POND.x) / (POND.rx + 10), pdy = (wy - POND.y) / (POND.ry + 10); /* 第三十輪 30-4：湖（含釣魚課門控，startFishing 內） */
          if (pdx * pdx + pdy * pdy < 1) { startFishing(); break; } }
        if (wx > ROAD_L && wx < ROAD_R && wy > 175 && wy < 645) {
          Game.mapTarget = { x: clamp(wx, ROAD_L + 10, ROAD_R - 10), y: clamp(wy, 182, 640) };
        }
        break;
      }
      case 'work': {
        /* 點食材卡 */
        for (let i = 0; i < WORK_CARDS.length; i++) {
          const c = WORK_CARDS[i];
          if (wx > c.x - CARD_W / 2 && wx < c.x + CARD_W / 2 && wy > c.y && wy < c.y + CARD_H) {
            workClick(i);
            return;
          }
        }
        break;
      }
    }
  });

  /* 方向鍵 DOM */
  for (const btn of document.querySelectorAll('.dpad button')) {
    const [dx, dy] = btn.dataset.d.split(',').map(Number);
    const on = () => { Game.dpadDir = [dx, dy]; };
    const off = () => { if (Game.dpadDir && Game.dpadDir[0] === dx && Game.dpadDir[1] === dy) Game.dpadDir = null; };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); });
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
    btn.addEventListener('pointercancel', off);
  }

  /* 第十一輪d：放置操作鈕（觸控：🔄＝R、▲▼＝↑↓、✖️＝Esc） */
  const paBind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { fn(); el.blur(); });
  };
  paBind('pa-rot', () => {
    const pl = Game.placement;
    if (Game.sub === 'placing' && pl && pl.mode === 'floor') {
      const it = BUILD_ITEMS[pl.item];
      if (it && it.w !== it.d) { pl.rot = pl.rot ? 0 : 1; sfx('click'); updatePlaceActions(); }
    } else if (Game.sub === 'placing' && pl && (pl.mode === 'wall' || pl.mode === 'wallAdj')) { /* 14d：歲數氣球換數字 */
      const it = WALL_ITEMS[pl.item];
      if (it && it.numSelectable) { pl.num = (pl.num || 8) % 9 + 1; sfx('click'); updatePlaceActions(); }
    }
  });
  paBind('pa-up', () => nudgeWallH(6));
  paBind('pa-down', () => nudgeWallH(-6));
  paBind('pa-cancel', () => {
    if (Game.sub === 'placing') cancelPlacement();
    else if (!$('#build-panel').classList.contains('hidden')) closeBuildPanel();
  });
}

/* ══════════ 教學提示（箭頭+圈圈） ══════════ */
let hintTarget = null;
/* ═══ 第三十六輪 36-2：寵物課——摸摸貓/餵料理（親密度） ═══ */
const PetFx = { hearts: [], eat: null }; /* hearts:{x,y,t}；eat:{id,t} */
function openPetMenu() {
  sfx('pop');
  $('#pet-dishes').classList.add('hidden');
  $('#pet-main').classList.remove('hidden');
  $('#pet-menu').classList.remove('hidden');
  positionPetMenu();
}
function closePetMenu() { $('#pet-menu').classList.add('hidden'); }
function positionPetMenu() {
  if (!Game.pet || $('#pet-menu').classList.contains('hidden')) return;
  const [cx, cy] = tileScreen(Game.pet.x, Game.pet.y);
  const el = $('#pet-menu');
  el.style.left = (Game.offX + cx * Game.ws) + 'px';
  el.style.top = (Game.offY + cy * Game.ws - 52) + 'px'; /* 貓頭上方 */
}
function petCat() {
  const pet = Game.pet;
  if (!pet) return;
  pet.happy = Math.min(100, (pet.happy ?? 60) + 8);
  pet.petN = (pet.petN || 0) + 1;
  sfx('purr');
  for (let i = 0; i < 3; i++) PetFx.hearts.push({ x: pet.x + (Math.random() - 0.5) * 0.5, y: pet.y - 0.3, t: -i * 0.18 });
  showToast(pet.happy >= 80 ? '💗 小貓超開心！喵～' : pet.happy >= 40 ? '😸 小貓舒服地呼嚕～' : '😼 小貓心情好多了～');
  saveGame(fullSave(Game.stage));
  closePetMenu();
}
function showPetDishes() {
  const dishes = (Game.cook && Game.cook.dishes) || { rice: 0, soup: 0, grill: 0 };
  const box = $('#pet-dishes');
  box.innerHTML = '';
  let n = 0;
  COOK_RECIPES.forEach(r => {
    const c = dishes[r.id] || 0;
    if (c <= 0) return;
    n++;
    const b = document.createElement('button');
    b.className = 'pet-d';
    b.textContent = `${r.emoji} ${r.name} x${c}`;
    b.onclick = () => feedCat(r.id);
    box.appendChild(b);
  });
  if (!n) { showToast('🍽️ 沒有菜了～先去煮一道吧（點爐子）'); sfx('buzz'); closePetMenu(); return; }
  $('#pet-main').classList.add('hidden');
  box.classList.remove('hidden');
}
function feedCat(id) {
  const pet = Game.pet;
  if (!pet || !Game.cook || (Game.cook.dishes[id] || 0) <= 0) return;
  Game.cook.dishes[id] -= 1;
  pet.feedN = (pet.feedN || 0) + 1;
  pet.happy = Math.min(100, (pet.happy ?? 60) + 20);
  const r = COOK_RECIPES.find(x => x.id === id);
  PetFx.eat = { id, t: 0 };
  sfx('nom');
  showToast(`😋 小貓超愛${r.name}！`);
  saveGame(fullSave(Game.stage));
  closePetMenu();
}

function showHint(el, label) {
  if (!el || el.offsetParent === null) return; /* 第十輪：目標不可見（面板已關）就不顯示，避免延遲 setTimeout 造成殘留紅圈 */
  hintTarget = el;
  $('#hint-label').textContent = label;
  const h = $('#hint');
  h.classList.remove('hidden');
  positionHint();
}
function positionHint() {
  if (!hintTarget) return;
  const r = hintTarget.getBoundingClientRect();
  const h = $('#hint');
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  h.style.left = cx + 'px';
  h.style.top = (r.top + r.height / 2) + 'px';
  /* 氣泡置中在目標上方，且不出畫面；若目標靠畫面上方（如「回家」鈕）則翻到下方 */
  const flip = r.top < 200;
  const a = $('#hint .hint-arrow');
  if (a) {
    a.textContent = flip ? '⬆️' : '⬇️';
    a.style.top = flip ? (r.bottom - cy + 12) + 'px' : '';
  }
  const b = $('#hint .hint-bubble');
  if (b && b.offsetWidth) {
    const pad = 10;
    let left = -b.offsetWidth / 2;
    let bl = cx + left, br = cx + left + b.offsetWidth;
    if (br > innerWidth - pad) left -= br - (innerWidth - pad);
    if (bl < pad) left += pad - bl;
    b.style.left = left + 'px';
    b.style.top = flip ? (r.bottom - cy + 66) + 'px' : '';
  }
}
function hideHint() {
  hintTarget = null;
  $('#hint').classList.add('hidden');
}

/* ══════════ 建造 UI ══════════ */
let buildTab = null;
const BUILD_TABS = {
  furniture: '🛏️ 家具',
  decor: '⭐ 擺飾',
  wall: '🖼️ 牆飾',
  floor: '🌸 地飾',
  fest: '🎉 節慶',
  renovate: '🎨 裝潢',
  remove: '🧹 移除',
};
const TINT_NAMES = { wall: ['原色', '粉嫩', '天空', '薄荷', '檸檬'], floor: ['原色', '粉嫩', '天空', '薄荷', '檸檬'] };
const TINT_SWATCH = { wall: ['#FDF2DF', '#FCE4EC', '#DDEEF9', '#E5F2DF', '#FBF0CE'], floor: ['#FBEDD9', '#FBE3EA', '#E7F0F8', '#ECF3E3', '#F9EFD0'] };

function setupBuildUI() {
  for (const tab of document.querySelectorAll('.btab')) {
    tab.onclick = () => { sfx('click'); selectBuildTab(tab.dataset.tab); };
  }
}

function openBuildPanel(tab) {
  $('#build-panel').classList.remove('hidden');
  $('#pose-btn').classList.add('hidden'); /* 第十五輪：面板開啟時隱藏擺拍/拍照鈕，避免蓋到 */
  $('#photo-btn').classList.add('hidden');
  selectBuildTab(tab || buildTab || 'furniture');
}
function closeBuildPanel() {
  $('#build-panel').classList.add('hidden');
  if (Game.sub === 'free') { /* 第十五輪 */
    $('#pose-btn').classList.remove('hidden');
    $('#photo-btn').classList.remove('hidden');
  }
}
function toggleBuildPanel() {
  const panel = $('#build-panel');
  if (panel.classList.contains('hidden')) {
    openBuildPanel(buildTab || 'furniture');
    if (Game.sub === 'tutBuild') showHint($('.btab[data-tab="' + (buildTab || 'furniture') + '"]'), '點『家具』');
  } else {
    closeBuildPanel();
    hideHint();
  }
}

function selectBuildTab(tab, force) {
  buildTab = tab;
  for (const b of document.querySelectorAll('.btab')) b.classList.toggle('sel', b.dataset.tab === tab);
  const box = $('#build-items');
  box.innerHTML = '';
  const inTutorial = Game.stage === 'created';

  const emptyMsg = (msg) => {
    const empty = document.createElement('div');
    empty.className = 'build-empty';
    empty.innerHTML = msg;
    box.appendChild(empty);
  };

  if (tab === 'remove') {
    if (inTutorial) { emptyMsg('🌟 先完成放床教學，才能移除喔～ 🌟'); return; }
    const item = document.createElement('div');
    item.className = 'build-item pop-in';
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 84;
    const c2 = cv.getContext('2d');
    c2.font = '44px serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
    c2.fillText('🧹', 64, 42);
    const nm = document.createElement('div'); nm.className = 'bi-name'; nm.textContent = '移除品項';
    item.append(cv, nm);
    item.onclick = () => { sfx('click'); startRemoveMode(); };
    box.appendChild(item);
    return;
  }

  if (tab === 'renovate') {
    if (inTutorial) { emptyMsg('🌟 先完成放床教學，就能裝潢囉～ 🌟'); return; }
    for (const kind of ['wall', 'floor']) {
      const row = document.createElement('div');
      row.className = 'tint-row';
      const lab = document.createElement('div');
      lab.className = 'tint-label';
      lab.textContent = (kind === 'wall' ? '牆面色' : '地板色') + '：' + TINT_NAMES[kind][Game.tints[kind]];
      row.appendChild(lab);
      TINT_SWATCH[kind].forEach((sw, i) => {
        const chip = document.createElement('button');
        chip.className = 'tint-chip' + (Game.tints[kind] === i ? ' sel' : '');
        chip.style.background = sw;
        chip.title = TINT_NAMES[kind][i];
        chip.onclick = () => setTint(kind, i);
        row.appendChild(chip);
      });
      box.appendChild(row);
    }
    const tip = document.createElement('div');
    tip.className = 'build-empty';
    tip.style.fontSize = '15px';
    tip.textContent = '點色塊即換色，牆面、地板可自由混搭～';
    box.appendChild(tip);
    return;
  }

  if (tab === 'wall') {
    if (inTutorial) { emptyMsg('🌟 先完成放床教學，就能掛牆飾囉～ 🌟'); return; } /* 第十輪：補上教學鎖（舊版牆飾可跳過教學直接掛） */
    const list = Object.entries(WALL_ITEMS).filter(([id, it]) => it.tab === 'wall'); /* 第十四輪c：排除 14d 節慶牆飾（會進 🎉 頁） */
    if (!list.length) {
      emptyMsg(`🌟 ${BUILD_TABS[tab]} 敬請期待 🌟<br><small style="opacity:.7">之後會開更多好玩的東西！</small>`);
      return;
    }
    for (const [id, it] of list) box.appendChild(wallCard(id, it));
    return;
  }

  if (tab === 'fest') { /* 第十四輪c：🎉 節慶頁（fest 地面裝飾＋14d fest 牆飾） */
    if (inTutorial) { emptyMsg('🌟 先完成放床教學，就能放節慶裝飾囉～ 🌟'); return; }
    const fl = Object.entries(BUILD_ITEMS).filter(([id, it]) => it.tab === 'fest');
    const wl = Object.entries(WALL_ITEMS).filter(([id, it]) => it.tab === 'fest');
    if (!fl.length && !wl.length) {
      emptyMsg(`🌟 ${BUILD_TABS[tab]} 敬請期待 🌟<br><small style="opacity:.7">之後會開更多好玩的東西！</small>`);
      return;
    }
    for (const [id, it] of fl) box.appendChild(floorCard(id, it));
    for (const [id, it] of wl) box.appendChild(wallCard(id, it));
    return;
  }

  const list = Object.entries(BUILD_ITEMS).filter(([id, it]) => it.tab === tab && (!inTutorial || id === 'bed'));
  if (!list.length) {
    emptyMsg(inTutorial ? '🌟 先完成放床教學，就能放更多家具囉～ 🌟' : `🌟 ${BUILD_TABS[tab]} 敬請期待 🌟<br><small style="opacity:.7">之後會開更多好玩的東西！</small>`);
    return;
  }
  for (const [id, it] of list) box.appendChild(floorCard(id, it));
  if (inTutorial && tab === 'furniture' && !force) {
    setTimeout(() => showHint(box.querySelector('.build-item'), '點選『床』'), 500);
  }
}

function floorCard(id, it) {
  const item = document.createElement('div');
  item.className = 'build-item pop-in';
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 84;
  const c2 = cv.getContext('2d');
  c2.save();
  const s = Math.min(0.72, 78 / (it.h + (it.w + it.d) * 8));
  const pv = it.pv ?? (96 - it.h / 2);
  /* 第二十九輪 29-2：課程解鎖；第四十二輪 42-1：商店解鎖——未滿足 → 灰卡 + 🔒 */
  const locked = (it.needsCourse && !hasCourse(it.needsCourse)) || (it.needsShop && !shopBought(it.needsShop));
  c2.translate(64, 42);
  c2.scale(s, s);
  c2.translate(-OX, -(OY + pv)); /* 視覺中心對齊卡片中央（pv 可自訂，如氣球） */
  it.draw(c2, 3 - it.w / 2, 3 - it.d / 2);
  c2.restore();
  const nm = document.createElement('div');
  nm.className = 'bi-name';
  const n = countItem(id);
  nm.textContent = it.name + (locked ? ' 🔒' : (n >= it.max ? `（${n}/${it.max}）` : ''));
  if (locked) {
    const hk = document.createElement('div');
    hk.className = 'bi-lock';
    hk.textContent = it.needsShop ? '麥當勞購買解鎖' : `上${COURSE_NAMES[it.needsCourse]}解鎖`;
    item.append(cv, nm, hk);
  } else item.append(cv, nm);
  if (n >= it.max || locked) item.classList.add('dis');
  if (locked) item.classList.add('locked');
  item.onclick = () => {
    sfx('click');
    if (locked) { showToast(it.needsShop ? `🔒 先到麥當勞購買${it.name}才能解鎖` : `🔒 先上${COURSE_NAMES[it.needsCourse]}才能解鎖${it.name}`); return; }
    const cur = countItem(id);
    if (cur >= it.max) { showToast(`已經有 ${cur} 個${it.name}囉～`); return; }
    if (!canPlaceNow()) return;
    startPlacement(id);
  };
  return item;
}

function wallCard(id, it) {
  const item = document.createElement('div');
  item.className = 'build-item pop-in';
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 84;
  const c2 = cv.getContext('2d');
  const n = countWallItem(id);
  /* 第二十九輪 29-3：課程解鎖——未選該課程 → 灰卡 + 🔒 */
  const locked = it.needsCourse && !hasCourse(it.needsCourse);
  const [wx, wy] = P(0.5, 0, -(it.hMid ?? 110));
  c2.save();
  c2.translate(64, 40);
  c2.scale(0.7, 0.7);
  c2.translate(-wx, -wy);
  const wpts = [P(-0.9, 0, -180), P(1.9, 0, -180), P(1.9, 0, -20), P(-0.9, 0, -20)];
  c2.fillStyle = '#FDF2DF';
  poly(c2, ...wpts);
  c2.strokeStyle = '#E4CBA5'; c2.lineWidth = 2;
  c2.beginPath(); c2.moveTo(wpts[0][0], wpts[0][1]);
  for (let i = 1; i < 4; i++) c2.lineTo(wpts[i][0], wpts[i][1]);
  c2.closePath(); c2.stroke();
  it.draw(c2, 'A', 0.5);
  c2.restore();
  const nm = document.createElement('div');
  nm.className = 'bi-name';
  nm.textContent = it.name + (locked ? ' 🔒' : (n >= it.max ? `（${n}/${it.max}）` : ''));
  if (locked) {
    const hk = document.createElement('div');
    hk.className = 'bi-lock';
    hk.textContent = `上${COURSE_NAMES[it.needsCourse]}解鎖`;
    item.append(cv, nm, hk);
  } else item.append(cv, nm);
  if (n >= it.max || locked) item.classList.add('dis');
  if (locked) item.classList.add('locked');
  item.onclick = () => {
    sfx('click');
    if (locked) { showToast(`🔒 先上${COURSE_NAMES[it.needsCourse]}才能解鎖${it.name}`); return; }
    const cur = countWallItem(id);
    if (cur >= it.max) { showToast(`已經有 ${cur} 個${it.name}囉～`); return; }
    if (!canPlaceNow()) return;
    startWallPlacement(id);
  };
  return item;
}

function canPlaceNow() {
  return ['tutBuild', 'free', 'goOut'].includes(Game.sub);
}

function startPlacement(itemId) {
  const item = BUILD_ITEMS[itemId];
  if (!item) return;
  const prevSub = Game.sub;
  closeBuildPanel();
  hideHint();
  setSub('placing');
  Game.placement = { mode: 'floor', item: itemId, prevSub, rot: 0, tx: 0, ty: 0, valid: false };
  const bar = $('#hint-bar');
  bar.textContent = `🛏️ 移到喜歡的位置，點一下放下${item.name}！` + (item.w !== item.d ? '（R／🔄 旋轉 90°）' : '') + '（Esc／✖️ 取消）'; /* 第十二輪b：提示加入觸控鈕 */
  bar.classList.remove('hidden');
  updatePlaceActions(); /* 第十一輪d：setSub 在 placement 指派前跑過，補一次 */
}

function startWallPlacement(id) {
  const item = WALL_ITEMS[id];
  if (!item) return;
  const prevSub = Game.sub;
  closeBuildPanel();
  hideHint();
  setSub('placing');
  const s = wallSlotFromMouse() || { wall: 'A', pos: 3 };
  Game.placement = { mode: 'wall', item: id, prevSub, wall: s.wall, pos: s.pos, valid: false, h: item.hMid, num: 8 }; /* 第十一輪c：初始高度 = hMid；14d：numBalloon 初始 8 */
  const bar = $('#hint-bar');
  const numTip = item.numSelectable ? '、R/🔄 換數字' : ''; /* 14d：歲數氣球可換數字 */
  bar.textContent = `🖼️ 移到牆上，點一下掛上${item.name}！（↑↓/滾輪/▲▼ 調高度${numTip}、Esc／✖️ 取消；上下錯開可同槽多掛）`;
  bar.classList.remove('hidden');
  updatePlaceActions(); /* 第十一輪d */
}

function startRemoveMode() {
  const prevSub = Game.sub;
  closeBuildPanel();
  hideHint();
  setSub('placing');
  Game.placement = { mode: 'remove', prevSub, target: null };
  const bar = $('#hint-bar');
  bar.textContent = '🧹 移除模式：點家具或牆飾把它移走！（Esc／✖️ 取消）';
  bar.classList.remove('hidden');
  updatePlaceActions(); /* 第十一輪d */
}

function cancelPlacement() {
  const prev = Game.placement ? Game.placement.prevSub : null;
  const wasAdj = Game.placement && Game.placement.mode === 'wallAdj'; /* 第十一輪c */
  Game.placement = null;
  $('#hint-bar').classList.add('hidden');
  if (Game.sub === 'placing') {
    setSub(prev || (Game.stage === 'created' ? 'tutBuild' : 'free'));
    if (!wasAdj) openBuildPanel(); /* 調整模式是從 free 進的，取消時不彈建造面板 */
  }
}

function fullSave(stage) {
  return {
    cfg: Game.playerCfg,
    furniture: Game.furniture,
    wallItems: Game.wallItems.map(w => ({ id: w.id, wall: w.wall, pos: w.pos, h: w.h, num: w.num })), /* 第十一輪c：存高度；14d：存 num（undefined 被 JSON 剔除，不影響其他品項） */
    tints: Game.tints,
    stage,
    money: Game.money ?? 100,
    gear: Game.gear ?? { uniform: false, hat: false },
    work: Game.work, /* 第十三輪b：關卡進度 */
    park: Game.park, /* 第十八輪：遊樂園星星與紀錄（載入時舊存檔補預設） */
    clock: Game.clock, /* 第二十八輪：時間 */
    school: Game.school, /* 第二十八輪：學校選課 */
    fish: { caught: Game.fish ? Game.fish.caught : 0 }, /* 第三十輪 30-4：釣魚紀錄 */
    pet: Game.pet ? { x: +Game.pet.x.toFixed(3), y: +Game.pet.y.toFixed(3), happy: Math.round(Game.pet.happy ?? 60), petN: Game.pet.petN || 0, feedN: Game.pet.feedN || 0 } : null, /* 第三十輪 30-5：小貓；36-1：親密/次數 */
    cook: Game.cook ? { n: Game.cook.n, dishes: Game.cook.dishes || { rice: 0, soup: 0, grill: 0 } } : null, /* 第三十五輪 35-1：做菜數；36-1：料理庫存 */
    coffee: Game.coffee ? { n: Game.coffee.n } : null, /* 第三十七輪 37-1：做杯數 */
    flower: Game.flower ? { n: Game.flower.n } : null, /* 第三十八輪 38-1：做束數 */
    sport: Game.sport ? { n: Game.sport.n } : null, /* 第三十九輪 39-1：跑次數 */
    dance: Game.dance ? { n: Game.dance.n } : null, /* 第四十輪 40-1：跳舞數 */
    woodwork: Game.woodwork ? { n: Game.woodwork.n } : null, /* 第四十七輪 47-5：驗收數 */
    quest: Game.quest && Game.quest.claimed.length ? { claimed: Game.quest.claimed } : null, /* 第四十一輪 41-1：已領任務 */
    shop: Game.shop && Game.shop.bought.length ? { bought: Game.shop.bought } : null, /* 第四十二輪 42-1：商店買的家具 */
    weather: Game.weather, /* 第四十五輪 45-1：天氣 */
    wx: { rainH: Game.wx ? Game.wx.rainH : 0 }, /* 45-1：聽雨時數（任務） */
  };
}

function setTint(kind, i) {
  Game.tints[kind] = i;
  setRoomTints(Game.tints.wall, Game.tints.floor);
  sfx('click');
  saveGame(fullSave(Game.stage));
  selectBuildTab('renovate', true);
  showToast(i === 0
    ? (kind === 'wall' ? '牆面換回原色囉～' : '地板換回原色囉～')
    : (kind === 'wall' ? '牆面' : '地板') + '換成「' + TINT_NAMES[kind][i] + '」囉～');
}

function placeItem(itemId, tx, ty, rot = 0) {
  const item = BUILD_ITEMS[itemId];
  const prevSub = Game.placement ? Game.placement.prevSub : null;
  Game.furniture.push({ id: itemId, tx, ty, rot: rot ? 1 : 0 }); /* 第十輪：存旋轉狀態（舊存檔無 rot 預設 0） */
  rebuildBlocked();
  Game.placement = null;
  $('#hint-bar').classList.add('hidden');
  sfx('place');
  if (itemId === 'bed' && Game.stage === 'created') {
    Game.stage = 'bed'; /* 第十輪：runtime 同步推進（舊版只寫進存檔，同場 session inTutorial 一直卡 true） */
    saveGame(fullSave('bed'));
    setSub('praise');
    Dialogue.start([
      { who: 'npc', name: '小宥', text: '哇塞，你真的是做得太好了！' },
    ], () => {
      setSub('goOut');
      showOutBtn();
      setTimeout(() => showHint($('#out-btn'), '點『出門』'), 700);
    });
  } else {
    saveGame(fullSave(Game.stage));
    showToast(`放好${item.name}囉～`);
    setSub(prevSub || 'free');
    openBuildPanel();
  }
}

function removeTargetFromMouse() {
  for (let i = 0; i < Game.wallItems.length; i++) {
    if (wallItemHit(Game.wallItems[i], Game.mouse.wx, Game.mouse.wy)) return { type: 'wall', idx: i };
  }
  const mtx = Math.floor(Game.mouse.tx), mty = Math.floor(Game.mouse.ty);
  /* 第十二輪：同一格有多件（擺飾站在家具上）時，先取最上面的——
     得分 = 高度(lift)優先，其次擺飾（畫在平鋪層上），再次非平鋪層 */
  let best = null;
  for (let i = 0; i < Game.furniture.length; i++) {
    const f = Game.furniture[i];
    const it = BUILD_ITEMS[f.id];
    if (!it) continue;
    if (!itemTiles(f.id, f.tx, f.ty, f.rot).some(([x, y]) => x === mtx && y === mty)) continue;
    const lift = (it.tab === 'decor' || it.onFurn) ? surfaceHAt(f.tx, f.ty) : 0; /* 第十四輪c：含 onFurn */
    const score = lift * 100 + ((it.tab === 'decor' || it.onFurn) ? 2 : 0) + (it.layer === 'floor' ? 0 : 1);
    if (!best || score > best.score) best = { idx: i, score };
  }
  return best ? { type: 'floor', idx: best.idx } : null;
}

function removeItem(target) {
  if (!target) return;
  if (target.type === 'wall') {
    const w = Game.wallItems[target.idx];
    const it = WALL_ITEMS[w.id];
    Game.wallItems.splice(target.idx, 1);
    sfx('back');
    saveGame(fullSave(Game.stage));
    showToast(`移除了${it.name}～`);
  } else {
    const f = Game.furniture[target.idx];
    const it = BUILD_ITEMS[f.id];
    if (f.id === 'bed') { showToast('床是全屋最重要的家具，不能移除喔～'); return; }
    Game.furniture.splice(target.idx, 1);
    rebuildBlocked();
    sfx('back');
    saveGame(fullSave(Game.stage));
    showToast(`移除了${it.name}～`);
  }
  Game.placement.target = null;
}

/* ══════════ 角色自定義 UI ══════════ */
function setupCreateUI() {
  /* 性別 */
  for (const btn of document.querySelectorAll('#opt-gender .chip')) {
    btn.onclick = () => {
      sfx('click');
      const d = defaultConfig(btn.dataset.val);
      Game.playerCfg.gender = d.gender;
      /* 切換性別時同步重置造型模板（髮型/上衣/下裝/書包） */
      Game.playerCfg.hairStyle = d.hairStyle;
      Game.playerCfg.top = d.top;
      Game.playerCfg.bottom = d.bottom;
      Game.playerCfg.pack = d.pack;
      refreshCreateUI();
    };
  }
  /* 髮型 */
  fillChips('#opt-hairstyle', HAIR_STYLES, 'hairStyle');
  /* 顏色 */
  fillSwatches('#group-skin .swatches', PALETTES.skin, 'skin');
  fillSwatches('#group-hair .swatches', PALETTES.hair, 'hair');
  fillSwatches('#group-eye .swatches', PALETTES.eye, 'eye');
  fillSwatches('#group-nose .swatches', PALETTES.nose, 'nose');
  fillSwatches('#group-mouth .swatches', PALETTES.mouth, 'mouth');
  /* 形狀 */
  fillChips('#opt-eyeShape', EYE_SHAPES, 'eyeShape');
  fillChips('#opt-noseShape', NOSE_SHAPES, 'noseShape');
  fillChips('#opt-mouthShape', MOUTH_SHAPES, 'mouthShape');
  /* 服裝 */
  fillClothChips('#opt-top', PALETTES.top, 'top');
  fillClothChips('#opt-bottom', PALETTES.bottom, 'bottom');
}

function fillChips(sel, opts, key) {
  const box = document.querySelector(sel);
  box.innerHTML = '';
  for (const o of opts) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = o.name;
    b.onclick = () => { sfx('click'); Game.playerCfg[key] = o.id; refreshCreateUI(); };
    box.appendChild(b);
  }
}
function fillSwatches(sel, opts, key) {
  const box = document.querySelector(sel);
  box.innerHTML = '';
  for (const o of opts) {
    const s = document.createElement('button');
    s.className = 'swatch';
    s.style.background = o.c;
    s.dataset.name = o.name;
    s.setAttribute('aria-label', o.name);
    s.onclick = () => { sfx('click'); Game.playerCfg[key] = o.id; refreshCreateUI(); };
    box.appendChild(s);
  }
}
function fillClothChips(sel, opts, key) {
  const box = document.querySelector(sel);
  box.innerHTML = '';
  for (const o of opts) {
    const b = document.createElement('button');
    b.className = 'chip';
    const dot = document.createElement('i');
    dot.style.cssText = `display:inline-block;width:14px;height:14px;border-radius:50%;background:${o.c};border:2px solid rgba(122,82,54,.3);margin-right:6px;vertical-align:-2px;`;
    b.append(dot, document.createTextNode(o.name));
    b.onclick = () => { sfx('click'); Game.playerCfg[key] = o.id; refreshCreateUI(); };
    box.appendChild(b);
  }
}

function refreshCreateUI() {
  const cfg = Game.playerCfg;
  if (!cfg) return;
  for (const btn of document.querySelectorAll('#opt-gender .chip'))
    btn.classList.toggle('sel', btn.dataset.val === cfg.gender);
  const markChip = (sel, id) => {
    const box = document.querySelector(sel);
    if (!box) return;
    for (const c of box.children) {
      const txt = c.textContent;
      const opt = [...HAIR_STYLES, ...EYE_SHAPES, ...NOSE_SHAPES, ...MOUTH_SHAPES, ...PALETTES.top, ...PALETTES.bottom].find(o => o.name === txt);
      if (opt) c.classList.toggle('sel', opt.id === id);
    }
  };
  markChip('#opt-hairstyle', cfg.hairStyle);
  markChip('#opt-eyeShape', cfg.eyeShape);
  markChip('#opt-noseShape', cfg.noseShape);
  markChip('#opt-mouthShape', cfg.mouthShape);
  markChip('#opt-top', cfg.top);
  markChip('#opt-bottom', cfg.bottom);
  for (const group of ['skin', 'hair', 'eye', 'nose', 'mouth']) {
    const box = document.querySelector(`#group-${group} .swatches`);
    let i = 0;
    for (const s of box.children) {
      s.classList.toggle('sel', PALETTES[group][i].id === cfg[group]);
      i++;
    }
  }
  $('#preview-name').textContent = '小島（' + (cfg.gender === 'female' ? '女生' : '男生') + '）';
}

const previewBlink = makeBlinkState();
function updatePreview() {
  const cv = $('#preview-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  /* 小地板 */
  ctx.fillStyle = '#F6E1C6';
  ellipse(ctx, W / 2, H - 52, 105, 34);
  ctx.strokeStyle = 'rgba(122,82,54,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(W / 2, H - 52, 105, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  previewBlink.update(1 / 60, Game.t);
  drawCharacter(ctx, Game.playerCfg, {
    x: W / 2, y: H - 58,
    facing: 'down', t: Game.t, walking: false,
    scale: 2.1,
    blink: previewBlink.timer > 0 ? 1 : 0,
  });
}

/* ══════════ 啟動 ══════════ */
window.addEventListener('DOMContentLoaded', init);

/* ══════════ 第四十七輪 47-6：封面手游標——白手 SVG＋點擊 3 個黃點（滑鼠裝置才啟用）══════════ */
(function () {
  if (!matchMedia('(pointer: fine)').matches) return; /* 觸控裝置保留系統預設 */
  const c = document.createElement('div');
  c.id = 'ck-cursor';
  /* 48-1：比照封面傾斜 -28°（指尖為軸）＋可愛化（圓拳頭/拇指鼓包/粉紅袖口）；48-1b：指尖前 3 根驚嘆棒
     49-1：對齊封面參考游標（art/game-cover.png 引導角色指向手）——手合併成單一連續路徑（無部件拼線）、
     輪廓改白色 3.4＋封面淡桃填色 #FFE1D0、袖口改無線條純填色、3 棒放大（7×16）＋白邊＋常駐顯示
     49-2：雙層輪廓（最外白＋內層深咖啡 #5A4445 實測封面）、拇指鼓包加大更突出、3 棒改點擊才出現 */
  c.innerHTML = '<svg viewBox="-5.5 -23 70 73" width="63" height="65.7"><g transform="rotate(-28 17.5 3)"><rect class="cbar" x="9.5" y="-18.8" width="7" height="16" rx="3.5" transform="rotate(-20 13 -10.8)"></rect><rect class="cbar" x="14" y="-21" width="7" height="16" rx="3.5"></rect><rect class="cbar" x="18.5" y="-18.8" width="7" height="16" rx="3.5" transform="rotate(20 22 -10.8)"></rect><path d="M17.5 3C21.5 3 24.5 5.8 24.5 9.8L24.5 23.5C28.5 24.5 33.5 27.5 35.2 32.5C36.6 36.8 36.2 41.5 34.4 44.8C32.2 48.8 27.5 50.5 23 50.5L16 50.5C11 50.5 7.5 48.5 6.2 44.5C5.2 42.5 4.8 41 5 39.5C4.9 38.6 5.2 37.8 5.8 37.3C2.6 36.6 0.7 34.5 0.6 32C0.5 29 3.2 26.8 6 26.5C8.4 26.2 10.5 25.8 10.5 24.6L10.5 9.8C10.5 5.8 13.5 3 17.5 3Z" fill="#FFE1D0" stroke="#FFFFFF" stroke-width="6.8" stroke-linejoin="round"></path><path d="M17.5 3C21.5 3 24.5 5.8 24.5 9.8L24.5 23.5C28.5 24.5 33.5 27.5 35.2 32.5C36.6 36.8 36.2 41.5 34.4 44.8C32.2 48.8 27.5 50.5 23 50.5L16 50.5C11 50.5 7.5 48.5 6.2 44.5C5.2 42.5 4.8 41 5 39.5C4.9 38.6 5.2 37.8 5.8 37.3C2.6 36.6 0.7 34.5 0.6 32C0.5 29 3.2 26.8 6 26.5C8.4 26.2 10.5 25.8 10.5 24.6L10.5 9.8C10.5 5.8 13.5 3 17.5 3Z" fill="none" stroke="#5A4445" stroke-width="2.4" stroke-linejoin="round"></path><rect x="7.5" y="45" width="25" height="4.5" rx="2.2" fill="#F5A8C0"></rect></g></svg>';
  document.body.appendChild(c);
  document.documentElement.classList.add('ck-cursor');
  const offX = 20.7, offY = 23.4; /* 指尖熱點 (17.5,3)；viewBox x0=-5.5 y0=-23；SCALE 0.9 → (17.5+5.5)×0.9 / (3+23)×0.9 */
  window.addEventListener('mousemove', (e) => {
    c.style.display = 'block';
    c.style.transform = `translate(${Math.round(e.clientX - offX)}px, ${Math.round(e.clientY - offY)}px)`;
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { c.style.display = 'none'; c.classList.remove('down'); });
  window.addEventListener('pointerdown', () => c.classList.add('down'));
  window.addEventListener('pointerup', () => c.classList.remove('down'));
  window.addEventListener('pointercancel', () => c.classList.remove('down'));
})();
