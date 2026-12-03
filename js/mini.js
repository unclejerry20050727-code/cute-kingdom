/* ══════════ 麥當勞打工：依訂單食譜組餐點給客人 ══════════
 * 主畫布渲染（sub = 'work'），DOM 只剩左上角 X。
 * 第十三輪b：資料驅動——每關有不同菜單/排隊人數/耐心/工資倍率。
 */
'use strict';

/* 第十三輪b：食材（+起司）/ 品項（食譜+價格）/ 五個關卡 */
const WORK_INGREDIENTS = [
  { id: 'bun', name: '麵包胚' },
  { id: 'meat', name: '肉片' },
  { id: 'tomato', name: '番茄' },
  { id: 'lettuce', name: '生菜' },
  { id: 'cheese', name: '起司' },
];
const WORK_ITEMS = {
  burger: { name: '經典漢堡', recipe: ['bun', 'meat', 'tomato', 'lettuce', 'bun'], price: 20 },
  toast: { name: '起司吐司', recipe: ['bun', 'cheese', 'bun'], price: 15 },
  veggie: { name: '蔬菜堡', recipe: ['bun', 'lettuce', 'tomato', 'cheese', 'bun'], price: 25 },
  double: { name: '雙層堡', recipe: ['bun', 'meat', 'cheese', 'meat', 'bun'], price: 30 },
  special: { name: '特製套餐', recipe: ['bun', 'meat', 'cheese', 'tomato', 'lettuce', 'bun'], price: 40 },
};
/* 每關：queue=排隊人數、patience=耐心秒數、payMul=工資倍率、rush=尖峰客機率、goals=[★1,★2,★3 完成數門檻]（第十三輪d） */
const WORK_LEVELS = [
  { id: 1, name: '新人上工', queue: 1, patience: 20, time: 60, payMul: 1.0, rush: 0, menu: ['toast', 'burger'], goals: [4, 8, 12] },
  { id: 2, name: '熟手班', queue: 2, patience: 16, time: 60, payMul: 1.2, rush: 0, menu: ['toast', 'burger', 'veggie'], goals: [4, 8, 12] },
  { id: 3, name: '忙碌時段', queue: 3, patience: 13, time: 60, payMul: 1.5, rush: 0, menu: ['burger', 'veggie', 'double'], goals: [4, 8, 11] },
  { id: 4, name: '午休尖峰', queue: 4, patience: 10, time: 60, payMul: 1.8, rush: 0.25, menu: ['veggie', 'double', 'special'], goals: [5, 8, 11] },
  { id: 5, name: '全店總動員', queue: 5, patience: 8, time: 60, payMul: 2.0, rush: 0.35, menu: ['double', 'special', 'burger'], goals: [5, 9, 12] },
];
const WORK_CARDS = WORK_INGREDIENTS.map((ing, i) => ({ ...ing, x: 110 + i * 190, y: 505 }));
const CARD_W = 150, CARD_H = 118;

let Work = null;

function startWork(lv = 1) {
  sfx('confirm');
  const level = WORK_LEVELS.find(l => l.id === lv) || WORK_LEVELS[0];
  Work = {
    phase: 'count', t: 0,
    left: level.time,
    level, /* 第十三輪b：關卡資料 */
    stack: [],
    flying: null,
    shake: 0,
    queue: [], /* 第十三輪c：排隊客人（[0] = 服務中） */
    customer: null, /* = queue 裡第一個 state 'queue' 的（服務中） */
    count: 0,
    misses: 0, /* 第十三輪c：氣走人數 */
    combo: 0, /* 第十三輪d：連續完成數（每 3 個 → +10 小費） */
    floaters: [],
  };
  while (Work.queue.length < level.queue) spawnCustomer(); /* 第十三輪c：一次補滿排隊 */
  $('#screen-shop').classList.add('hidden');
  $('#screen-work').classList.remove('hidden');
  setSub('work');
  syncMoneyUI();
}

/* 第十三輪b：商店關卡選擇列 */
function renderLevelList(ready) {
  const list = document.getElementById('level-list');
  list.innerHTML = '';
  const unlocked = (Game.work && Game.work.unlocked) || 1;
  for (const L of WORK_LEVELS) {
    const best = (Game.work && Game.work.best[L.id]) || 0;
    const locked = !ready || L.id > unlocked;
    const d = document.createElement('div');
    d.className = 'level-card' + (locked ? ' locked' : '');
    d.dataset.lv = L.id;
    d.innerHTML =
      `<div class="level-name">${ready && locked ? '🔒 ' : ''}${L.name}</div>` +
      `<div class="level-info">👤${L.queue} · ${L.menu.length}種 · ${L.time}s</div>` +
      `<div class="level-stars">${'★'.repeat(best)}${'☆'.repeat(3 - best)}</div>`;
    if (!locked) d.onclick = () => startWork(L.id);
    else d.onclick = () => {
      sfx('buzz');
      showToast(ready ? '先拿前一關的 ★1 就能解鎖！' : '先買制服＋帽子才能打工喔');
    };
    list.appendChild(d);
  }
}

function exitWork() {
  $('#screen-work').classList.add('hidden');
  Work = null;
  setSub('map');
}

function endWork() {
  const w = Work;
  const n = w ? w.count : 0;
  const stars = w ? calcStars(w) : 0;
  let extra = '';
  /* 第十三輪d：存最佳星數＋解鎖下一關 */
  if (w && stars >= 1) {
    Game.work.best[w.level.id] = Math.max(Game.work.best[w.level.id] || 0, stars);
    const before = Game.work.unlocked;
    if (w.level.id < WORK_LEVELS.length) Game.work.unlocked = Math.max(before, w.level.id + 1);
    if (Game.work.unlocked > before) extra = `、解鎖了「${WORK_LEVELS[Game.work.unlocked - 1].name}」`;
  }
  $('#screen-work').classList.add('hidden');
  Work = null;
  setSub('map');
  $('#screen-shop').classList.remove('hidden');
  fillShopUI();
  saveGameEndShift();
  showToast(stars >= 1
    ? `下工囉！${n} 個品項・${'★'.repeat(stars)}${extra}`
    : (n > 0 ? `下工囉！做了 ${n} 個品項，再快點就能拿 ★ 了` : '下工囉！下次加油 🍔'));
}

/* 第十三輪b：下工存檔用 fullSave（舊版漏存牆飾/換色），並存入關卡進度 */
function saveGameEndShift() {
  const s = fullSave('done');
  s.work = Game.work;
  saveGame(s);
}

/* 第十三輪c：排隊位置（[0] 在櫃台前；越往後越遠＝越小越高） */
function queueSlot(i) {
  return [700 - i * 95, 430 - i * 14, Math.max(0.48, 1 - i * 0.13)];
}

function spawnCustomer() {
  const hairs = ['#5A3E2B', '#3B2A1F', '#8A5A3B', '#2F2A26', '#7A4A3A'];
  const skins = ['#FFE9D4', '#F8D9B8', '#EFC39A', '#D9A87C'];
  const rnd = Math.random;
  const w = Work, L = w.level;
  const item = WORK_ITEMS[L.menu[Math.floor(rnd() * L.menu.length)]]; /* 第十三輪b：隨機點單品項 */
  const rush = rnd() < L.rush; /* 第十三輪c：尖峰客（耐心×0.6、工資×1.5） */
  const pat = Math.round(L.patience * (rush ? 0.6 : 1));
  const [sx, sy, ss] = queueSlot(w.queue.filter(c => c.state === 'queue').length);
  w.queue.push({
    item, /* { name, recipe, price } */
    rush, patience: pat, patienceMax: pat,
    hair: hairs[Math.floor(rnd() * hairs.length)],
    skin: skins[Math.floor(rnd() * skins.length)],
    bob: rnd() * 10,
    x: sx, y: sy, scale: 0, tx: sx, ty: sy, tScale: ss,
    state: 'queue', /* queue → served / angry */
    animT: 0,
  });
}

/* 點擊食材卡（game.js 轉調） */
function workClick(i) {
  const w = Work;
  if (!w || w.phase !== 'play' || w.flying || !w.customer) return;
  const need = w.customer.item.recipe[w.stack.length]; /* 第十三輪b：依當前訂單食譜 */
  if (WORK_CARDS[i].id === need) {
    w.stack.push(need);
    sfx('place');
    if (w.stack.length === w.customer.item.recipe.length) {
      w.flying = { t: 0 };
      sfx('fly');
    }
  } else {
    w.shake = 0.35;
    w.combo = 0; /* 第十三輪d：點錯中斷連擊 */
    sfx('buzz');
  }
}

function updateWork(dt) {
  const w = Work;
  if (!w) return;
  w.shake = Math.max(0, w.shake - dt);
  w.floaters = w.floaters.filter(f => (f.t += dt) < 1.1);
  for (const f of w.floaters) f.y -= 34 * dt;

  if (w.phase === 'count') {
    w.t += dt;
    for (const c of w.queue) c.scale += (c.tScale - c.scale) * Math.min(1, dt * 4); /* 第十三輪c：倒數時排隊客長大入場 */
    if (w.t >= 3) w.phase = 'play';
    return;
  }
  if (w.phase === 'play') {
    if (w.flying) {
      w.flying.t += dt / 0.55;
      if (w.flying.t >= 1) {
        w.flying = null;
        const c = w.customer;
        const pay = Math.round(c.item.price * w.level.payMul * (c.rush ? 1.5 : 1)); /* 第十三輪c：尖峰客 +50% */
        c.state = 'served'; c.animT = 0; /* 第十三輪c：滿意走人 */
        w.stack = [];
        w.count += 1;
        Game.money += pay;
        w.floaters.push({ x: 700, y: 330, t: 0, txt: `+${pay}` });
        /* 第十三輪d：連擊小費（每 3 個連環完成 +10） */
        w.combo += 1;
        if (w.combo % 3 === 0) {
          Game.money += 10;
          w.floaters.push({ x: 300, y: 392, t: 0, txt: '🔥 連擊小費 +10' });
        }
        sfx('coin');
        syncMoneyUI();
      }
    }
    /* 第十三輪c：排隊動畫＋耐心值＋補客 */
    for (const c of w.queue)
      if (c.state !== 'queue') c.animT += dt;
    w.queue = w.queue.filter(c => !(c.state !== 'queue' && c.animT >= 0.9));
    w.customer = w.queue.find(c => c.state === 'queue') || null;
    let qi = 0;
    for (const c of w.queue) {
      if (c.state !== 'queue') {
        c.x += (c.state === 'served' ? 240 : -240) * dt; /* 滿意→右、氣走→左 */
        c.scale = Math.max(0, c.scale - dt * 0.8);
        continue;
      }
      const [qx, qy, qs] = queueSlot(qi++);
      c.tx = qx; c.ty = qy; c.tScale = qs;
      const k = Math.min(1, dt * 5);
      c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.scale += (c.tScale - c.scale) * k;
    }
    while (w.queue.filter(c => c.state === 'queue').length < w.level.queue) spawnCustomer();
    const act = w.customer;
    if (act) {
      act.patience -= dt;
      if (act.patience <= 0) {
        act.patience = 0; act.state = 'angry'; act.animT = 0;
        w.misses += 1;
        w.combo = 0; /* 第十三輪d：連擊中斷 */
        if (w.flying) w.flying = null; /* 在半空的餐點作廢 */
        w.stack = []; /* 已疊的料報廢 */
        w.floaters.push({ x: act.x, y: act.y - 120, t: 0, txt: '💢 走了！' });
        sfx('buzz');
      }
    }
    w.left -= dt;
    if (w.left <= 0) {
      w.left = 0;
      w.phase = 'end';
      w.t = 0;
    }
    return;
  }
  if (w.phase === 'end') {
    w.t += dt;
    if (w.t >= 4.2) endWork(); /* 第十三輪d：結算畫面停 4.2s */
  }
}

/* ── 渲染 ── */
function renderWork(ctx, t) {
  const w = Work;
  if (!w) return;

  /* 廚房背景 */
  ctx.fillStyle = '#FDF3E3';
  ctx.fillRect(0, 0, VW, 470);
  ctx.fillStyle = '#EAD9BF';
  ctx.fillRect(0, 470, VW, VH - 470);
  handLineLong(ctx, 0, 470, VW, 470, { seed: 71, amp: 2, lw: 3 });
  /* 牆上木條線 + 招牌 */
  handLineLong(ctx, 0, 130, VW, 130, { stroke: '#E4CDA8', seed: 72, amp: 1.5, lw: 8 });
  handShape(ctx, [[360, 170], [620, 170], [620, 232], [360, 232]], { fill: '#F7EBD3', seed: 73 });
  ctx.fillStyle = '#B9473F';
  ctx.font = '900 42px RHR'; /* 第十三輪a：RHR 圓體加粗 */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('打工時間！', 490, 204);

  /* 櫃台 */
  handShape(ctx, [[60, 470], [920, 470], [920, 535], [60, 535]], { fill: '#D9A87C', seed: 74 });
  ctx.fillStyle = '#C89468';
  ctx.fillRect(70, 535, 840, 10);

  /* 計時圈 */
  const frac = w.left / w.level.time;
  ctx.strokeStyle = '#E8D9C2';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(490, 92, 42, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = w.left < 10 ? '#D94F4F' : '#7A9E5E';
  ctx.beginPath();
  ctx.arc(490, 92, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.stroke();
  ctx.fillStyle = w.left < 10 ? '#D94F4F' : '#5A3E2B';
  ctx.font = '700 34px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(Math.ceil(w.left), 490, 94);
  /* 第十三輪b：關卡名 */
  ctx.fillStyle = '#8A6E52';
  ctx.font = '700 22px RHR';
  ctx.fillText(`${w.level.id} 關・${w.level.name}`, 490, 152);

  /* 金額（右上） */
  handEllipse(ctx, 852, 70, 17, 17, { fill: '#FFD98A', lw: 3, seed: 75 });
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '700 30px RHR';
  ctx.textAlign = 'left';
  ctx.fillText(String(Game.money), 878, 72);

  /* 完成數（左上） */
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '700 30px RHR';
  ctx.textAlign = 'left';
  ctx.fillText(`做了 ${w.count} 個`, 60, 72);
  /* 第十三輪d：連擊顯示 */
  if (w.combo >= 2) {
    ctx.fillStyle = '#B9473F';
    ctx.font = '800 22px RHR';
    ctx.textAlign = 'left';
    ctx.fillText(`🔥 連擊 x${w.combo}`, 60, 106);
  }

  /* 第十三輪c：排隊客人（由後往前畫＝遠的在後、近的前）＋訂單氣泡＋耐心條 */
  for (let i = w.queue.length - 1; i >= 0; i--) {
    const c = w.queue[i];
    const leaving = c.state !== 'queue';
    ctx.globalAlpha = leaving ? Math.max(0, 1 - c.animT / 0.9) : 1;
    drawCustomer(ctx, c.x, c.y, c, t);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (c.state === 'queue' && c.rush) {
      ctx.font = '700 24px RHR';
      ctx.fillText('⚡', c.x + 36 * c.scale, c.y - 84 * c.scale);
    }
    if (c.state === 'served') { ctx.font = '700 28px RHR'; ctx.fillText('💖', c.x, c.y - 96); }
    if (c.state === 'angry') { ctx.font = '700 30px RHR'; ctx.fillText('💢', c.x, c.y - 96); }
    if (c.state === 'queue' && c !== w.customer)
      drawMenuItem(ctx, c.item, c.x, c.y - 104 * c.scale, 0.2); /* 排隊中的訂單小圖示 */
    ctx.globalAlpha = 1;
  }
  if (w.customer) {
    const c = w.customer;
    const bx = 700, by = 168;
    handShape(ctx, [[bx - 78, by - 46], [bx + 78, by - 46], [bx + 78, by + 40], [bx - 78, by + 40]],
      { fill: '#FFF8EC', seed: 76, amp: 2 });
    handShape(ctx, [[bx + 18, by + 40], [bx + 44, by + 40], [bx + 30, by + 62]], { fill: '#FFF8EC', seed: 77, amp: 1 });
    ctx.fillStyle = '#5A3E2B';
    ctx.font = '700 26px RHR';
    ctx.textAlign = 'center';
    ctx.fillText(c.item.name, bx, by - 20); /* 第十三輪b：顯示品項名 */
    drawMenuItem(ctx, c.item, bx, by + 14, 0.5);
    /* 第十三輪c：耐心條（服務中客人頭上） */
    const pf = c.patience / c.patienceMax, pw = 74;
    ctx.fillStyle = 'rgba(90,62,43,.18)';
    roundRectPath(ctx, 700 - pw / 2, 328, pw, 9, 4.5);
    ctx.fill();
    if (pf > 0) {
      ctx.fillStyle = pf > 0.5 ? '#7A9E5E' : pf > 0.25 ? '#E8A13C' : '#D94F4F';
      roundRectPath(ctx, 700 - pw / 2, 328, Math.max(6, pw * pf), 9, 4.5);
      ctx.fill();
    }
  }

  /* 盤子 + 疊起的料 */
  handEllipse(ctx, 300, 452, 62, 16, { fill: '#FFFFFF', lw: 3, seed: 78 });
  for (let i = 0; i < w.stack.length; i++)
    drawIngredient(ctx, w.stack[i], 300, 440 - i * 13, 1);

  /* 飛向客人的餐點 */
  if (w.flying) {
    const ft = easeOutQuad(w.flying.t);
    const x = lerp(300, 700, ft);
    const y = lerp(420, 372, ft) - Math.sin(ft * Math.PI) * 70;
    drawMenuItem(ctx, w.customer.item, x, y, 0.75 + 0.05 * Math.sin(ft * Math.PI));
  }

  /* 食材卡（放錯會整排抖一下） */
  const sh = w.shake > 0 ? Math.sin(w.shake * 40) * 4 * (w.shake / 0.35) : 0;
  for (let i = 0; i < WORK_CARDS.length; i++) {
    const c = WORK_CARDS[i];
    const x0 = c.x - CARD_W / 2 + sh, y0 = c.y;
    handShape(ctx, [[x0, y0], [x0 + CARD_W, y0], [x0 + CARD_W, y0 + CARD_H], [x0, y0 + CARD_H]],
      { fill: i % 2 ? '#FFF3DC' : '#FFFBF2', seed: 80 + i, amp: 2 });
    drawIngredient(ctx, c.id, c.x + sh, y0 + 44, 0.9);
    ctx.fillStyle = '#5A3E2B';
    ctx.font = '600 24px RHR';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(c.name, c.x + sh, y0 + CARD_H - 24);
  }

  /* 3-2-1 倒數 */
  if (w.phase === 'count') {
    const n = 3 - Math.floor(w.t);
    const fr = w.t % 1;
    const sc = 1 + 0.35 * (1 - fr);
    ctx.fillStyle = 'rgba(90,62,43,0.35)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.save();
    ctx.translate(490, 300);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#FFF8EC';
    ctx.font = '900 130px RHR';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), 0, 0);
    ctx.restore();
  }
  /* 第十三輪d：下工結算（星星評價＋新紀錄，取代舊版單句「時間到」） */
  if (w.phase === 'end') {
    const p = Math.min(1, w.t / 0.4);
    ctx.fillStyle = `rgba(90,62,43,${0.45 * p})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.save();
    ctx.globalAlpha = p;
    const px = 490, py = 300;
    handShape(ctx, [[px - 215, py - 135], [px + 215, py - 135], [px + 215, py + 135], [px - 215, py + 135]],
      { fill: '#FFF8EC', seed: 93, amp: 3 });
    const stars = calcStars(w);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#B9473F';
    ctx.font = '900 40px RHR';
    ctx.fillText('⏰ 下工時間到！', px, py - 84);
    ctx.fillStyle = '#5A4632';
    ctx.font = '700 26px RHR';
    ctx.fillText(`做了 ${w.count} 個品項`, px, py - 32);
    if (w.misses > 0) {
      ctx.fillStyle = '#8A6E52';
      ctx.font = '600 20px RHR';
      ctx.fillText(`氣走 ${w.misses} 人`, px, py);
    }
    for (let i = 0; i < 3; i++) {
      const st = w.t - 0.8 - i * 0.3;
      const pop = st < 0 ? 0.55 : 1 + 0.35 * Math.sin(Math.min(1, st / 0.3) * Math.PI / 2);
      ctx.save();
      ctx.translate(px + (i - 1) * 66, py + 56);
      ctx.scale(pop, pop);
      ctx.globalAlpha = p * (st < 0 ? 0.35 : 1);
      ctx.font = '900 56px RHR';
      ctx.fillStyle = i < stars ? '#F5B84C' : 'rgba(90,62,43,.22)';
      ctx.fillText('★', 0, 0);
      ctx.restore();
    }
    const prevBest = (Game.work.best[w.level.id]) || 0;
    ctx.globalAlpha = p;
    if (stars > prevBest && stars >= 1) {
      ctx.fillStyle = '#B9473F';
      ctx.font = '800 24px RHR';
      ctx.fillText('✨ 新紀錄！', px, py + 106);
    } else if (stars >= 1) {
      ctx.fillStyle = '#8A6E52';
      ctx.font = '600 20px RHR';
      ctx.fillText('回商店看進度', px, py + 106);
    } else {
      ctx.fillStyle = '#8A6E52';
      ctx.font = '600 20px RHR';
      ctx.fillText(`做滿 ${w.level.goals[0]} 個就能拿 ★ 了！`, px, py + 106);
    }
    ctx.restore();
  }

  /* 浮字 +20 */
  for (const f of w.floaters) {
    ctx.globalAlpha = 1 - f.t / 1.1;
    ctx.fillStyle = '#B9793F';
    ctx.font = '700 36px RHR';
    ctx.textAlign = 'center';
    ctx.fillText(f.txt, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

/* 第十三輪d：依完成數算星星 */
function calcStars(w) {
  const g = w.level.goals;
  return w.count >= g[2] ? 3 : w.count >= g[1] ? 2 : w.count >= g[0] ? 1 : 0;
}

/* ── 圖形小零件 ── */

function drawBurger(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  /* 下麵包 */
  handEllipse(ctx, 0, 16, 34, 13, { fill: '#F2B05C', stroke: null, seed: 91 });
  /* 生菜 */
  ctx.fillStyle = '#8FC47E';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.arc(i * 13, 8, 8, 0, Math.PI); ctx.fill();
  }
  /* 肉片 */
  handShape(ctx, [[-32, -2], [32, -2], [32, 9], [-32, 9]], { fill: '#8A5A3B', stroke: null, seed: 92, amp: 1.5 });
  /* 番茄 */
  ctx.fillStyle = '#E86A5A';
  ctx.beginPath(); ctx.ellipse(-12, -8, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(14, -8, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  /* 上麵包 */
  ctx.fillStyle = '#F2B05C';
  ctx.beginPath(); ctx.arc(0, -10, 34, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  /* 芝麻 */
  ctx.fillStyle = '#FFF3DC';
  for (const [sx, sy] of [[-16, -26], [-4, -31], [10, -28], [19, -21]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, 2.6, 1.7, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* 第十三輪b：品項小圖示（依食譜疊出，每樣餐點長得不一樣） */
function drawMenuItem(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const r = item.recipe, gap = 13, y0 = (r.length - 1) * gap / 2;
  for (let i = 0; i < r.length; i++)
    drawIngredient(ctx, r[i], 0, y0 - i * gap, 0.55);
  ctx.restore();
}

function drawIngredient(ctx, id, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  switch (id) {
    case 'bun':
      ctx.fillStyle = '#F2B05C';
      ctx.beginPath(); ctx.arc(0, 4, 32, Math.PI, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#FFF3DC';
      for (const [sx, sy] of [[-15, -10], [-3, -14], [10, -11], [18, -4]]) {
        ctx.beginPath(); ctx.ellipse(sx, sy, 2.5, 1.6, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'meat':
      handShape(ctx, [[-32, -8], [32, -8], [32, 8], [-32, 8]], { fill: '#8A5A3B', seed: 93, amp: 1.5 });
      ctx.fillStyle = '#6E4429';
      for (const [sx, sy] of [[-16, 0], [2, 2], [16, -2]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'tomato':
      ctx.fillStyle = '#E86A5A';
      ctx.strokeStyle = '#C24F42';
      ctx.lineWidth = 2;
      for (const sx of [-14, 14]) {
        ctx.beginPath(); ctx.ellipse(sx, 0, 15, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      break;
    case 'lettuce':
      ctx.fillStyle = '#8FC47E';
      ctx.strokeStyle = '#6FA85E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-32, 2);
      for (let i = -32; i <= 16; i += 16)
        ctx.quadraticCurveTo(i + 8, -9, i + 16, 2);
      ctx.lineTo(32, 6);
      for (let i = 32; i >= -16; i -= 16)
        ctx.quadraticCurveTo(i - 8, 13, i - 16, 6);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      break;
    case 'cheese': /* 第十三輪b：新食材 */
      ctx.fillStyle = '#FFD966';
      ctx.strokeStyle = '#E8B93C';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -30, -12, 60, 24, 8);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F0BE45';
      for (const [sx, sy] of [[-16, -4], [2, 3], [18, -5]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
      }
      break;
  }
  ctx.restore();
}

function drawCustomer(ctx, x, y, c, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(c.scale || 1, c.scale || 1); /* 第十三輪c：排隊深度縮放 */
  const bob = Math.sin(t * 2 + c.bob) * 2;
  /* 身體 */
  ctx.fillStyle = '#7FA8C9';
  roundRectPath(ctx, -26, -34 + bob, 52, 44, 14);
  ctx.fill();
  /* 頭 */
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(0, -52 + bob, 27, 0, Math.PI * 2); ctx.fill();
  /* 頭髮 */
  ctx.fillStyle = c.hair;
  ctx.beginPath(); ctx.arc(0, -54 + bob, 27, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  /* 臉 */
  ctx.fillStyle = '#3B2A1F';
  ctx.beginPath(); ctx.arc(-9, -50 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -50 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3B2A1F';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -42 + bob, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.restore();
}

/* ══════════ 第三十輪 30-4：釣魚（釣魚課）══════════ */
const FISH_TABLE = {
  minnow: { id: 'minnow', name: '小魚', coins: 8,  win: 1.1 },
  color:  { id: 'color',  name: '彩魚', coins: 15, win: 0.9 },
  crab:   { id: 'crab',   name: '青蟹', coins: 25, win: 0.7 },
  puffer: { id: 'puffer', name: '金魚', coins: 40, win: 0.5 },
};
/* 32-1：分區魚表——越遠越稀有（金魚只在深處）；wait=等待秒數範圍 */
const FISH_ZONES = [
  { id: 'near', label: '近・淺水', x: 470, y: 480, wait: [1.2, 2.6], table: [['minnow', 70], ['color', 25], ['crab', 5]] },
  { id: 'mid',  label: '中・中湖', x: 620, y: 465, wait: [2.0, 4.0], table: [['minnow', 30], ['color', 50], ['crab', 20]] },
  { id: 'far',  label: '遠・深處', x: 770, y: 450, wait: [3.0, 6.0], table: [['color', 40], ['crab', 35], ['puffer', 25]] },
];

let Fish = null;

function rollZoneFish(zoneIdx) {
  const zone = FISH_ZONES[zoneIdx];
  const total = zone.table.reduce((s, r) => s + r[1], 0);
  let r = Math.random() * total;
  for (const [id, w] of zone.table) { r -= w; if (r <= 0) return FISH_TABLE[id]; }
  return FISH_TABLE[zone.table[0][0]];
}

/* 33-3：抽一輪（魚+size 0.6~4.0+等待+假咬+魚影） */
function rollWaitFish(F) {
  F.fish = rollZoneFish(F.zoneIdx);
  const r = Math.random();
  F.size = r < 0.55 ? 0.6 + Math.random() * 0.6      /* 小 0.6~1.2 */
         : r < 0.85 ? 1.2 + Math.random() * 1.0      /* 中 1.2~2.2 */
         : 2.2 + Math.random() * 1.8;                /* 大 2.2~4.0（=舊最大 4×） */
  const [w0, w1] = FISH_ZONES[F.zoneIdx].wait;
  F.biteAt = w0 + Math.random() * (w1 - w0);
  F.nibbles = [];
  const n = Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) F.nibbles.push(0.35 + Math.random() * 0.55);
  F.nibbles.sort((a, b) => a - b);
  F.dipT = null;
  F.jig = null;
  F.jigglesLeft = 2; /* 33-1：每次拋竿限 2 次逗引 */
  F.hover = false; F.patienceAt = 0; /* 34-2：猶豫期 */
  const z = F.castLand;
  F.shade = { x0: z.x + (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 80), y0: z.y + 12 + Math.random() * 26, st: 'in', t: 0, leave: false }; /* 33-3：魚影 */
}

function startFishing() {
  if (!hasCourse('fishing')) { showToast('🎣 先上『釣魚課』才能釣魚喔～'); return; }
  sfx('pop');
  Fish = {
    state: 'ready', t: 0, power: 0, zoneIdx: 1, biteAt: 0, nibbles: [], dipT: null,
    fish: null, size: 1, coins: 0, floaters: [], splashes: [],
    castFrom: null, castLand: null, releaseAngle: -0.44,
    school: initFishSchool(), jumpAt: 5 + Math.random() * 6,
    jig: null, jigglesLeft: 2, shade: null, reel: null, hover: false, patienceAt: 0, /* 33-1~34-2：逗引/搏鬥/魚影/猶豫期 */
  };
  $('#screen-fish').classList.remove('hidden');
  setSub('fish');
  setFishUI('長按 🎣 蓄力，放開拋竿！越遠越稀有～'); /* 32-1 */
}

function exitFishing() {
  $('#screen-fish').classList.add('hidden');
  Fish = null;
  setSub('map');
}

function setFishUI(msg) {
  const btn = $('#fish-act');
  if (!btn || !Fish) return;
  const rec = $('#fish-recast');
  if (rec) rec.classList.toggle('hidden', !['wait', 'bite', 'reel'].includes(Fish.state)); /* 34-4：竿在水中才顯示 */
  if (Fish.state === 'ready') { btn.textContent = '🎣 長按蓄力'; btn.disabled = false; btn.classList.remove('hot'); }
  else if (Fish.state === 'charge') { btn.textContent = '🎣 蓄力中…'; btn.disabled = false; btn.classList.remove('hot'); }
  else if (Fish.state === 'cast') { btn.textContent = '🎣 拋竿…'; btn.disabled = true; btn.classList.remove('hot'); }
  else if (Fish.state === 'wait') {
    if (Fish.jig) { btn.textContent = '🪝 拉線中…'; btn.classList.remove('hot'); }
    else if (Fish.hover) { btn.textContent = '🪝 輕輕拉！'; btn.classList.add('hot'); } /* 34-2：魚來了，誘咬時機 */
    else { btn.textContent = '🎣 長按輕拉逗魚'; btn.classList.remove('hot'); }
    btn.disabled = false;
  }
  else if (Fish.state === 'bite') { btn.textContent = '💦 撈！'; btn.disabled = false; btn.classList.add('hot'); }
  else if (Fish.state === 'reel') { btn.textContent = '🪝 猛按收線！'; btn.disabled = false; btn.classList.add('hot'); } /* 33-2 */
  else { btn.textContent = '🎣 …'; btn.disabled = true; btn.classList.remove('hot'); } /* caught/missed：短暫動畫 */
  if (msg) $('#fish-msg').textContent = msg;
}

function fishAction() {
  if (!Fish) return;
  if (Fish.state === 'ready') {
    Fish.state = 'charge'; Fish.t = 0; Fish.power = 0;
    sfx('blip');
    setFishUI();
  } else if (Fish.state === 'wait') {
    if (!Fish.jig) { Fish.jig = { t: 0 }; sfx('blip'); setFishUI(); } /* 33-1：長按開始逗引 */
  } else if (Fish.state === 'bite') {
    /* 33-2：中魚→搏鬥（不再直接上陸） */
    Fish.state = 'reel'; Fish.t = 0;
    Fish.reel = { prog: 20, burstAt: 1.0 + Math.random() * 0.6, dashT: 0 };
    sfx('ding');
    setFishUI('上鉤了！猛按按鈕拉線，把它拉上來！');
  } else if (Fish.state === 'reel') {
    /* 34-3：每按收一截（魚發力破水中按壓無效） */
    const R = Fish.reel;
    if (R.dashT > 0) {
      sfx('buzz');
    } else {
      R.prog += 8 + Math.random() * 6;
      const z = Fish.castLand;
      if (z) Fish.splashes.push({ x: z.x + (Math.random() * 20 - 10), y: z.y, t: 0.35 });
      sfx('tick');
      if (R.prog >= 100) landFish();
    }
  }
}

/* 33-2：上陸——代幣=基礎×size；size≥2.0 大獲再×1.5 */
function landFish() {
  const f = Fish.fish;
  let coins = Math.round(f.coins * Fish.size);
  const big = Fish.size >= 2.0;
  if (big) coins = Math.round(coins * 1.5);
  Fish.coins = coins;
  Game.fish.caught += 1;
  Game.money += coins;
  Fish.state = 'caught'; Fish.t = 0; Fish.reel = null;
  const lx = Fish.castLand ? Fish.castLand.x : 560;
  Fish.floaters.push({ text: `+${coins}`, x: lx + 60, y: 420, t: 0 });
  scatterSchool();
  sfx('coin');
  syncMoneyUI();
  setFishUI(big ? `🎉 大獲！${f.name}！+${coins} 元` : `撈到${f.name}！+${coins} 元`);
  saveGame(fullSave('done'));
}

/* 32-1：放開→按蓄力力度拋竿；33-1：wait 中放開=結束逗引（輕拉吸引/太猛嚇跑） */
function releaseCast() {
  if (!Fish) return;
  if (Fish.state === 'charge') {
    const p = Fish.power;
    Fish.zoneIdx = p < 0.33 ? 0 : p < 0.66 ? 1 : 2;
    Fish.releaseAngle = rodAngle(Fish); /* 32-3：記下後拉角度供甩竿動畫 */
    const tip = rodTipPos(Fish);
    Fish.castFrom = { x: tip.x, y: tip.y };
    Fish.castLand = FISH_ZONES[Fish.zoneIdx];
    Fish.state = 'cast'; Fish.t = 0;
    sfx('whoosh');
    setFishUI('拋竿中…');
  } else if (Fish.state === 'wait' && Fish.jig) {
    const d = Fish.jig.t;
    Fish.jig = null;
    const z = Fish.castLand;
    const gone = Fish.shade && Fish.shade.st === 'flee'; /* 34-2：魚已逃離 */
    if (d < 0.25) { setFishUI(); return; } /* 太快了不算 */
    if (d <= 1.0) {
      /* 34-2：輕拉=誘魚以為是小蟲 */
      if (gone) { setFishUI(); return; } /* 魚已走，拉了也沒用 */
      if (Fish.hover) {
        Fish.state = 'bite'; Fish.t = 0;
        if (z) Fish.splashes.push({ x: z.x, y: z.y, t: 0.3 });
        sfx('ding');
        setFishUI('⚠️ 咬餌了！快撈！');
        return;
      }
      /* 魚還在游來：輕拉讓它更快靠近（每竿限 2 次） */
      if (Fish.jigglesLeft > 0 && Fish.t < Fish.biteAt - 0.4) {
        Fish.jigglesLeft -= 1;
        Fish.biteAt = Math.max(Fish.t + 0.5, Fish.t + (Fish.biteAt - Fish.t) * 0.55);
        if (z) Fish.splashes.push({ x: z.x, y: z.y, t: 0.3 });
        sfx('blip');
        setFishUI('魚兒好奇地靠過來了～');
      } else setFishUI();
    } else {
      /* 拉太猛→嚇跑 */
      Fish.hover = false;
      scatterSchool();
      Fish.biteAt = Fish.t + 1.2 + Math.random() * 1.8;
      if (Fish.shade) { Fish.shade.st = 'flee'; Fish.shade.t = 0; Fish.shade.leave = false; }
      sfx('buzz');
      setFishUI('啊…拉太猛，把魚嚇跑了～');
    }
  }
}

/* 33-1：重新拋竿——只有玩家按它才回 ready 重新蓄力 */
function recast() {
  if (!Fish || !['wait', 'bite', 'reel'].includes(Fish.state)) return; /* 34-4：caught/missed 已自動處理 */
  Fish.state = 'ready'; Fish.t = 0; Fish.power = 0;
  Fish.jig = null; Fish.reel = null; Fish.shade = null; Fish.dipT = null;
  sfx('whoosh');
  setFishUI('長按 🎣 蓄力，放開拋竿！越遠越稀有～');
}

function updateFish(dt) {
  if (!Fish) return;
  Fish.t += dt;
  if (Fish.state === 'charge') {
    Fish.power = Math.min(1, Fish.t / 1.2); /* 32-1：1.2s 滿力 */
  } else if (Fish.state === 'cast' && Fish.t >= 0.9) {
    /* 32-1：落水→33-3 抽一輪（魚/size/假咬/魚影） */
    Fish.state = 'wait'; Fish.t = 0;
    rollWaitFish(Fish);
    Fish.splashes.push({ x: Fish.castLand.x, y: Fish.castLand.y, t: 0 });
    sfx('splash');
    setFishUI('魚影快來了…到了輕輕拉線誘它咬～');
  } else if (Fish.state === 'wait') {
    if (Fish.jig) Fish.jig.t += dt; /* 33-1：逗引計時 */
    const frac = Fish.t / Fish.biteAt;
    if (Fish.nibbles.length && frac >= Fish.nibbles[0]) { /* 假咬（小抖+tick） */
      Fish.nibbles.shift();
      Fish.dipT = 0;
      sfx('tick');
    }
    if (Fish.t >= Fish.biteAt && Fish.shade && Fish.shade.st === 'in') { /* 34-2：魚到才猶豫（逃離中不計） */
      if (!Fish.hover) {
        /* 34-2：魚到浮標旁開始猶豫——要輕輕拉線誘它咬（大魚沒耐心） */
        Fish.hover = true;
        Fish.patienceAt = Fish.t + (Fish.size >= 2 ? 1.6 + Math.random() * 1.2 : 2.6 + Math.random() * 2.0);
        sfx('blip');
        setFishUI('🐟 魚來了！輕輕拉線誘它咬～');
      } else if (Fish.t >= Fish.patienceAt) {
        /* 34-2：等太久→魚失去興趣離開，換新魚影 */
        Fish.hover = false;
        Fish.jig = null;
        if (Fish.shade) { Fish.shade.st = 'flee'; Fish.shade.t = 0; Fish.shade.leave = true; }
        sfx('buzz');
        setFishUI('魚等得不耐煩走了…再等一條～');
      }
    }
  } else if (Fish.state === 'bite' && Fish.t > (Fish.fish ? Fish.fish.win : 0.9)) {
    Fish.state = 'missed'; Fish.t = 0;
    sfx('buzz');
    scatterSchool();
    setFishUI('魚跑掉了…浮標還在水中，等下一條～'); /* 33-1：不換竿 */
  } else if (Fish.state === 'reel') {
    /* 33-2：搏鬥——持續流失＋定時發力破水 */
    const R = Fish.reel;
    R.prog -= (8 + 3 * Fish.size) * dt; /* 34-3：加難 */
    if (Fish.t >= R.burstAt) {
      R.prog -= 6 + 2 * Fish.size;
      R.burstAt = Fish.t + 0.9 + Math.random() * 0.6;
      R.dashT = 0.5;
      Fish.splashes.push({ x: Fish.castLand.x, y: Fish.castLand.y, t: 0 });
      Fish.splashes.push({ x: Fish.castLand.x + 16, y: Fish.castLand.y - 6, t: 0.1 });
      sfx('splash');
    }
    if (R.dashT > 0) R.dashT -= dt;
    if (R.prog <= 0) {
      Fish.state = 'missed'; Fish.t = 0; Fish.reel = null;
      sfx('buzz');
      scatterSchool();
      setFishUI('掙脫了！魚跑掉了…浮標還在水中～');
    }
  } else if ((Fish.state === 'caught' || Fish.state === 'missed') && Fish.t > 0.9) {
    if (Fish.state === 'missed') {
      /* 33-1：不換竿——自動換新魚繼續等 */
      Fish.state = 'wait'; Fish.t = 0;
      rollWaitFish(Fish);
      setFishUI('魚影快來了…到了輕輕拉線誘它咬～');
    } else {
      /* 34-4：成功上陸→重新拋竿（回 ready） */
      Fish.state = 'ready'; Fish.t = 0; Fish.power = 0;
      Fish.jig = null; Fish.shade = null;
      setFishUI('🎣 上來了！再拋一竿？（長按蓄力）');
    }
  }
  /* 33-3/34-2：魚影逃離——嚇跑=同條魚從更遠回來；失去興趣=換新魚 */
  if (Fish.shade && Fish.shade.st === 'flee') {
    Fish.shade.t += dt;
    if (Fish.shade.t > 0.8) {
      if (Fish.shade.leave) {
        rollWaitFish(Fish);
        Fish.t = 0; /* 34-2：等新魚影重新接近（重計時） */
        setFishUI('又一條魚影游過來了～');
      } else {
        Fish.shade.st = 'in';
        const z = Fish.castLand;
        Fish.shade.x0 = z.x + (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 80);
        Fish.shade.y0 = z.y + 12 + Math.random() * 26;
        Fish.shade.t = 0;
      }
    }
  }
  if (Fish.dipT !== null) { Fish.dipT += dt; if (Fish.dipT > 0.35) Fish.dipT = null; }
  updateFishSchool(Fish, dt); /* 32-2：魚群 AI */
  for (const sp of Fish.splashes) sp.t += dt;
  Fish.splashes = Fish.splashes.filter(s => s.t < 0.6);
  for (const fl of Fish.floaters) fl.t += dt;
  Fish.floaters = Fish.floaters.filter(f => f.t < 1.2);
}

/* ── 釣魚場景（側視：天空/遠山/湖/岸/碼頭/小宥/浮標/魚）── */
function renderFish(ctx, t) {
  const W = VW, H = VH;
  /* 天空 */
  ctx.fillStyle = '#CBE9F8';
  ctx.fillRect(0, 0, W, H);
  /* 太陽 */
  ctx.beginPath(); ctx.arc(858, 88, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#FFD98A'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(858, 88, 43, 0, Math.PI * 2); ctx.stroke();
  /* 雲 */
  drawFishCloud(ctx, 180, 84 + Math.sin(t * 0.4) * 3, 1);
  drawFishCloud(ctx, 560, 58 + Math.sin(t * 0.3 + 2) * 3, 0.75);
  /* 遠山 */
  ctx.fillStyle = '#A8D8B9';
  fishHill(ctx, 150, 252, 240, 62);
  fishHill(ctx, 540, 252, 280, 84);
  fishHill(ctx, 880, 252, 230, 56);
  /* 湖水 */
  ctx.fillStyle = '#8FD3E8';
  ctx.fillRect(0, 252, W, H - 252);
  /* 水波紋 */
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const rx = 90 + i * 130 + Math.sin(t * 0.8 + i * 1.7) * 10;
    const ry = 300 + ((i * 89) % 320);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + 18, ry - 4, rx + 36, ry); ctx.stroke();
  }
  /* 32-2：魚群（游動/被吸引/繞圈/跳魚，取代舊的 2 條固定淡影） */
  drawFishSchool(ctx, Fish);
  /* 左岸 */
  ctx.fillStyle = '#8FC47E';
  ctx.beginPath();
  ctx.moveTo(0, 236); ctx.lineTo(150, 252); ctx.quadraticCurveTo(110, 340, 70, 420); ctx.lineTo(0, 430);
  ctx.closePath(); ctx.fill();
  /* 右岸 */
  ctx.fillStyle = '#7FB86B';
  ctx.beginPath();
  ctx.moveTo(W, 236); ctx.lineTo(W - 140, 252); ctx.quadraticCurveTo(W - 100, 340, W - 56, 420); ctx.lineTo(W, 430);
  ctx.closePath(); ctx.fill();
  /* 蘆葦 */
  drawReeds(ctx, 46, 252, t);
  drawReeds(ctx, W - 96, 254, t + 1.3);
  /* 睡蓮 */
  drawLily(ctx, 690, 356, 1, t);
  drawLily(ctx, 850, 540, 0.8, t + 0.7);
  /* 碼頭 */
  ctx.fillStyle = 'rgba(47,84,102,0.18)';
  for (const lx of [166, 268, 372]) { ctx.fillRect(lx, 412, 12, 52); }
  ctx.fillStyle = '#B98A5F';
  for (const lx of [166, 268, 372]) { ctx.fillRect(lx, 412, 12, 34); }
  ctx.fillStyle = '#D9B98C';
  roundRectPath(ctx, 138, 394, 264, 18, 5); ctx.fill();
  ctx.strokeStyle = '#B98A5F'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(185,138,95,0.7)'; ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(138 + i * 52, 396); ctx.lineTo(138 + i * 52, 410); ctx.stroke(); }
  /* 水桶（碼頭左端） */
  ctx.fillStyle = '#B8C4CC';
  ctx.beginPath(); ctx.moveTo(196, 372); ctx.lineTo(224, 372); ctx.lineTo(220, 394); ctx.lineTo(200, 394); ctx.closePath();
  ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  /* 小宥（坐碼頭右端、持釣竿）＋32-3 蓄力條/目標圈 */
  drawFisher(ctx, t, Fish);
  drawFishChargeUI(ctx, Fish);
  /* 32-3：浮標（蓄力/飛行/漂浮/咬餌）＋釣線 */
  const bp = fishBobPos(Fish, t);
  if (bp) {
    const tip = rodTipPos(Fish);
    const sag = bp.fly ? 4 : Fish.state === 'bite' ? -8 : 30;
    ctx.strokeStyle = 'rgba(90,62,43,0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + bp.x) / 2, (tip.y + bp.y) / 2 + sag, bp.x, bp.y - 8);
    ctx.stroke();
    /* 咬餌漣漪 */
    if (Fish.state === 'bite' || (Fish.state === 'missed' && Fish.t < 0.8)) {
      const rp = Fish.state === 'bite' ? (Fish.t % 0.5) / 0.5 : Fish.t / 0.8;
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - rp)})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(bp.x, bp.y + 8, 10 + rp * 26, 4 + rp * 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawBobber(ctx, bp.x, bp.y);
    /* 32-1：咬餌時魚影在浮標下掙扎 */
    if (Fish.state === 'bite' && Fish.fish) {
      ctx.save(); ctx.globalAlpha = 0.6;
      drawCatchFish(ctx, Fish.fish, bp.x, bp.y + 34, 0.9 * Math.min(4, Fish.size), Math.sin(t * 14) * 0.2); /* 33-3：隨 size */
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
  /* 33-3：魚影慢慢接近（wait 從 140~220px 外游來；bite 到位） */
  if ((Fish.state === 'wait' || Fish.state === 'bite') && Fish.shade && Fish.castLand) {
    const z = Fish.castLand, sh = Fish.shade;
    let sx, sy, vis;
    if (sh.st === 'flee') {
      const k = Math.min(1, sh.t / 0.8);
      const side = sh.x0 >= z.x ? 1 : -1;
      sx = z.x + side * (40 + 180 * k);
      sy = z.y + 18 - 6 * k;
      vis = 1 - 0.7 * k;
    } else {
      const k = Fish.state === 'bite' ? 1 : Math.min(1, Fish.t / Math.max(0.1, Fish.biteAt - 0.4));
      sx = sh.x0 + (z.x - sh.x0) * k;
      sy = sh.y0 + (z.y + 18 - sh.y0) * k;
      vis = 1;
    }
    ctx.save();
    ctx.globalAlpha = 0.32 * vis;
    ctx.fillStyle = '#2C4A5E';
    const L = 24 * Fish.size; /* 魚越大影越大（最大 4×） */
    ctx.translate(sx, sy + Math.sin(t * 3) * 2);
    if (sx >= z.x) ctx.scale(-1, 1); /* 頭朝浮標 */
    ctx.beginPath(); ctx.ellipse(0, 0, L * 0.5, Math.max(4, L * 0.2), 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.lineTo(-L * 0.75, -Math.max(4, L * 0.18));
    ctx.lineTo(-L * 0.75, Math.max(4, L * 0.18));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* 33-2：搏鬥——計條＋發力時魚破水抵抗（濺水花） */
  if (Fish.state === 'reel' && Fish.reel && Fish.castLand) {
    const z = Fish.castLand;
    if (Fish.reel.dashT > 0) {
      const k = Fish.reel.dashT / 0.5;
      ctx.save();
      ctx.globalAlpha = 0.85;
      drawCatchFish(ctx, Fish.fish, z.x + Math.sin(t * 30) * 4, z.y - 14 - 10 * Math.sin(k * Math.PI), 1.2 * Math.min(4, Fish.size), Math.sin(t * 25) * 0.3);
      ctx.restore();
    }
    const bx = z.x - 45, by = z.y - 74;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundRectPath(ctx, bx - 3, by - 3, 96, 14, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    const p = Math.max(0, Math.min(1, Fish.reel.prog / 100));
    ctx.fillStyle = p > 0.66 ? '#7BC8A4' : p > 0.33 ? '#FFD98A' : '#E85A6A';
    if (p > 0.01) { roundRectPath(ctx, bx, by, 90 * p, 8, 4); ctx.fill(); }
    ctx.fillStyle = INK;
    ctx.font = '800 12px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('拉線！', z.x, by - 8);
  }

  /* 32-3：水花粒子（落水/跳魚） */
  drawFishSplashes(ctx, Fish);
  /* 咬餌「!」（32-3：跟隨浮標落點） */
  if (Fish.state === 'bite' && bp) {
    ctx.fillStyle = '#FFF8EC';
    ctx.beginPath(); ctx.arc(bp.x, bp.y - 46, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#E85A6A';
    ctx.font = '800 22px RHR, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', bp.x, bp.y - 45);
  }
  /* 撈到：魚飛出動畫（32-1：按 size 放大） */
  if (Fish.state === 'caught' && Fish.t < 0.7 && Fish.fish) {
    const z = Fish.castLand || { x: 560, y: 470 };
    const f = Math.min(Fish.t / 0.7, 1);
    const fx = z.x + 110 * f;
    const fy = z.y - 130 * Math.sin(f * Math.PI) + 30 * f;
    drawCatchFish(ctx, Fish.fish, fx, fy, 1.4 * Math.min(4, Fish.size), -f * 2.2 + 0.4); /* 33-3：最大 4× */
    /* 水花 */
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(z.x + s * 12, z.y - 2 - f * 16, 5 * (1 - f) + 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* 漂走：水花 */
  if (Fish.state === 'missed' && Fish.t < 0.8) {
    const z = Fish.castLand || { x: 560, y: 470 };
    const f = Fish.t / 0.8;
    ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - f)})`;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(z.x + s * 14, z.y - 2 - f * 20, 5 * (1 - f) + 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* 浮字 +N */
  for (const fl of Fish.floaters) {
    const a = 1 - fl.t / 1.2;
    const fy = fl.y - fl.t * 46;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#E8A93C';
    ctx.beginPath(); ctx.arc(fl.x - 16, fy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#B26F22'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5A3E2B';
    ctx.font = '800 22px RHR, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(fl.text, fl.x - 3, fy);
    ctx.globalAlpha = 1;
  }
  /* 右上角：已釣 N 隻（避開錢幣 HUD） */
  ctx.fillStyle = '#FFF8EC';
  roundRectPath(ctx, W - 210, 20, 128, 40, 20); ctx.fill();
  ctx.strokeStyle = '#5FA8C4'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '800 20px RHR, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`已釣 ${Game.fish.caught} 隻`, W - 146, 41);
}

function drawFishCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y - 8 * s, 15 * s, 0, Math.PI * 2);
  ctx.arc(x + 44 * s, y, 17 * s, 0, Math.PI * 2);
  ctx.arc(x + 22 * s, y + 6 * s, 16 * s, 0, Math.PI * 2);
  ctx.fill();
}

function fishHill(ctx, cx, base, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, base);
  ctx.quadraticCurveTo(cx, base - h * 2, cx + w / 2, base);
  ctx.closePath(); ctx.fill();
}

function drawReeds(ctx, x, y, t) {
  ctx.strokeStyle = '#5F9E52'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const sw = Math.sin(t * 1.4 + i) * 4;
    const hx = x + i * 9 - 9;
    ctx.beginPath(); ctx.moveTo(hx, y);
    ctx.quadraticCurveTo(hx + sw * 0.5, y - 22, hx + sw, y - 40 - (i === 1 ? 8 : 0));
    ctx.stroke();
    ctx.fillStyle = '#8A5A3B';
    ctx.beginPath(); ctx.ellipse(hx + sw, y - 46 - (i === 1 ? 8 : 0), 3.5, 8, sw * 0.03, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLily(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x + Math.sin(t * 0.7) * 2, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#7BC8A4';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.arc(0, 0, 15, 0.35, Math.PI * 2 - 0.35);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(47,84,102,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#FFC2D4';
  ctx.beginPath(); ctx.arc(6, -6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFisher(ctx, t, fish) {
  const bob = Math.sin(t * 1.8) * 1.5;
  /* 33-4：主角本人（drawCharacter：跟家裡/學校同一張臉、同一髮型），坐碼頭邊腿垂下 */
  const px = 352, py = 388 + bob;
  const lean = fish && fish.state === 'charge' ? fish.power * 0.07 : 0; /* 蓄力微後仰 */
  /* 34-5：主角的手拿釣竿——手臂先畫（被身體/帽子遮住），拳頭畫在竿上才有握持感 */
  const base = FISH_ROD_BASE;
  const tip = fish ? rodTipPos(fish) : { x: 474, y: 290 };
  const cc = Game.playerCfg ? resolveConfig(Game.playerCfg) : null;
  const grip = { x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2 - 4 }; /* 手把位置（竿曲線中點） */
  const sx = px + 13, sy = py - 44; /* 肩 */
  const ex = sx + (grip.x - sx) * 0.45, ey = sy + (grip.y - sy) * 0.45; /* 袖口 */
  ctx.strokeStyle = cc ? cc.topColor : '#F4F0E6'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = cc ? cc.skinColor : '#F7CBA4'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(grip.x - 2, grip.y + 1); ctx.stroke();
  ctx.save();
  ctx.translate(px, py - 30);
  ctx.rotate(-lean);
  ctx.translate(-px, -(py - 30));
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: 1.05 });
  /* 釣魚帽（草陽帽，維持主角外觀＋漁夫風） */
  const hx2 = px + 2, hy2 = py - 87;
  ctx.fillStyle = '#F2D091';
  ctx.beginPath(); ctx.ellipse(hx2, hy2, 30, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(hx2, hy2 - 2, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#E85A6A'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(hx2, hy2 - 2, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
  /* 釣竿（手臂之後、拳頭之前） */
  ctx.strokeStyle = '#8A5A3B'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo((base.x + tip.x) / 2, (base.y + tip.y) / 2 - 8, tip.x, tip.y); ctx.stroke();
  /* 拳頭（在竿上，握住手把） */
  ctx.fillStyle = cc ? cc.skinColor : '#F7CBA4';
  ctx.beginPath(); ctx.arc(grip.x - 1, grip.y, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
}

/* 撈到的魚（小魚/彩魚/青蟹/金魚；rot 旋轉、s 縮放） */
function drawCatchFish(ctx, f, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  if (f.id === 'crab') {
    /* 青蟹：身体+鉗+腳+眼柄 */
    ctx.strokeStyle = '#3F7E76'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(sd * 10, 2 + i * 4); ctx.lineTo(sd * (20 + i * 2), 8 + i * 3); ctx.stroke();
    }
    ctx.fillStyle = '#5FA8A0';
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sd * 13, -10, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sd * 13, -16); ctx.lineTo(sd * 9, -13); ctx.stroke();
    }
    ctx.fillStyle = '#FFF';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 5, -8, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = INK;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 5, -8, 1.6, 0, Math.PI * 2); ctx.fill(); }
  } else if (f.id === 'puffer') {
    /* 金魚（河豚）：圓身+小刺+大眼 */
    ctx.strokeStyle = '#D98F2B'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 11);
      ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 16); ctx.stroke();
    }
    ctx.fillStyle = '#FFB84C';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#FFF';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 5, -4, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = INK;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 5, -4, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 4, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else {
    /* 魚身（小魚=藍、彩魚=粉+紋） */
    const body = f.id === 'minnow' ? '#7FB4D9' : '#FF8FB2';
    const fin = f.id === 'minnow' ? '#5F93B8' : '#FFD98A';
    ctx.fillStyle = fin;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-22, -8); ctx.lineTo(-22, 8); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (f.id === 'color') {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(2, 0, 7, -1.1, 1.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, 0, 7, -1.1, 1.1); ctx.stroke();
    }
    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(8, -2, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(8.8, -2, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* ═════ 第三十二輪 32-2：釣魚魚群 AI（游動/被吸引/繞圈咬餌/逃散/跳魚）════ */
function initFishSchool() {
  const mk = (kind, y0, sp, size) => ({
    kind, x: 250 + Math.random() * 620, y: y0, baseY: y0,
    dir: Math.random() < 0.5 ? 1 : -1, sp, size,
    phase: Math.random() * 6.28, st: 'swim', t: Math.random() * 3,
    turnAt: 1.5 + Math.random() * 3, ang: 0, jx: 0,
    orb: 16 + Math.random() * 26, orbSp: 1.6 + Math.random() * 1.8, /* 34-1：每條魚個別繞軌 */
  });
  const s = [];
  for (let i = 0; i < 5; i++) s.push(mk('minnow', 375 + i * 13, 26 + Math.random() * 22, 0.75 + Math.random() * 0.3)); /* 34-1：微調大一點易見 */
  for (let i = 0; i < 4; i++) s.push(mk('color', 435 + i * 17, 20 + Math.random() * 16, 0.85 + Math.random() * 0.3));
  s.push(mk('crab', 580, 16, 0.9));
  s.push(mk('crab', 594, 13, 0.8));
  s.push(mk('turtle', 606, 7, 1.3));
  return s;
}

function scatterSchool() {
  if (!Fish) return;
  for (const f of Fish.school) { if (f.st !== 'jump') { f.st = 'flee'; f.t = 0; } }
}

function updateFishSchool(fish, dt) {
  /* 環境跳魚：每 7~15s 一條小魚跳出水面 */
  fish.jumpAt -= dt;
  if (fish.jumpAt <= 0) {
    fish.jumpAt = 7 + Math.random() * 8;
    const c = fish.school.filter(f => (f.kind === 'minnow' || f.kind === 'color') && f.st === 'swim');
    if (c.length) {
      const j = c[Math.floor(Math.random() * c.length)];
      j.st = 'jump'; j.t = 0; j.jx = j.x;
      fish.splashes.push({ x: j.x, y: 252, t: 0 });
      sfx('splash');
    }
  }
  const bob = (fish.state === 'wait' || fish.state === 'bite') ? fish.castLand : null;
  for (const f of fish.school) {
    f.t += dt;
    if (f.st === 'swim') {
      f.x += f.dir * f.sp * dt;
      if (f.kind === 'crab') { /* 橫走小步 */
        if (f.t > f.turnAt) { f.t = 0; f.turnAt = 0.7 + Math.random() * 1.1; f.dir *= -1; }
        if (f.x < 200 || f.x > 820) f.dir *= -1; /* 34-1：避開右岸遮蔽區 */
        f.y = f.baseY + Math.sin(f.t * 9) * 2;
      } else {
        f.y = f.baseY + Math.sin(fish.t * 1.5 + f.phase) * 7;
        if (f.x < 190 || f.x > 830) f.dir *= -1; /* 34-1 */
        else if (f.kind !== 'turtle' && Math.random() < dt * 0.22) f.dir *= -1;
      }
      /* 浮標落水後：附近的魚被吸引過去（34-1：最多 3 條，其餘繼續游，不再擠成一堆） */
      const nearN = fish.school.filter(g => g.st === 'approach' || g.st === 'circle').length;
      if (bob && f.kind !== 'turtle' && nearN < 3 && Math.abs(f.x - bob.x) < 170 && Math.random() < dt * 0.5) {
        f.st = 'approach'; f.t = 0;
      }
    } else if (f.st === 'approach' && bob) {
      const tx = bob.x, ty = bob.y + 44;
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
      f.x += (dx / d) * 62 * dt; f.y += (dy / d) * 62 * dt;
      f.dir = dx >= 0 ? 1 : -1;
      if (d < 26) { f.st = 'circle'; f.t = 0; f.ang = Math.atan2(f.y - ty, f.x - tx); }
      if (!bob) f.st = 'swim';
    } else if (f.st === 'circle' && bob) {
      f.ang += dt * f.orbSp * f.dir; /* 34-1：個別軌道（半徑/速度不同，不再重疊） */
      f.x = bob.x + Math.cos(f.ang) * f.orb;
      f.y = bob.y + 44 + Math.sin(f.ang) * f.orb * 0.55;
      if (fish.state !== 'wait' && fish.state !== 'bite') f.st = 'swim';
    } else if (f.st === 'flee') {
      const bx = bob ? bob.x : 560, by = bob ? bob.y + 40 : 470;
      const fx = bx - f.x, fy = by - f.y, fd = Math.hypot(fx, fy) || 1;
      f.x -= (fx / fd) * 135 * dt; f.y -= (fy / fd) * 135 * dt;
      f.y = Math.max(345, Math.min(612, f.y));
      if (f.t > 0.9) { f.st = 'swim'; f.t = 0; f.baseY = Math.max(370, Math.min(600, f.y)); f.turnAt = 2 + Math.random() * 3; }
    } else if (f.st === 'jump') {
      if (f.t < 1.1) {
        const k = f.t / 1.1;
        f.x = f.jx + f.dir * 85 * k;
        f.y = 252 - 54 * Math.sin(k * Math.PI) + 30 * k;
      } else { f.st = 'swim'; f.t = 0; f.baseY = 380 + Math.random() * 70; f.y = f.baseY; }
    }
  }
}

/* ═════ 第三十二輪 32-3：釣魚視覺（甩竿/蓄力條/目標圈/魚群/水花/浮標）════ */
const FISH_ROD_BASE = { x: 370, y: 340 }; /* 33-4：主角手部位置 */
const FISH_ROD_LEN = 117;

function rodAngle(fish) {
  const REST = -0.44;
  if (fish.state === 'charge') return REST + (-2.0 - REST) * fish.power; /* 後拉 */
  if (fish.state === 'cast') {
    if (fish.t < 0.3) { const k = 1 - Math.pow(1 - fish.t / 0.3, 3); return fish.releaseAngle + (0.35 - fish.releaseAngle) * k; } /* 前甩 */
    const k = Math.min(1, (fish.t - 0.3) / 0.5);
    return 0.35 + (REST - 0.35) * k; /* 收回 */
  }
  if (fish.state === 'reel') return REST - 0.3 - Math.sin(fish.t * 14) * 0.06; /* 33-2：拚命拉，竿尖顫 */
  return REST;
}

function rodTipPos(fish) {
  const a = rodAngle(fish);
  return { x: FISH_ROD_BASE.x + FISH_ROD_LEN * Math.cos(a), y: FISH_ROD_BASE.y + FISH_ROD_LEN * Math.sin(a) };
}

/* 浮標位置（蓄力/飛行/漂浮/咬餌） */
function fishBobPos(fish, t) {
  if (fish.state === 'cast') {
    const k = Math.min(1, fish.t / 0.9);
    const from = fish.castFrom, to = fish.castLand;
    if (!from || !to) return null;
    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 120, fly: true };
  }
  if (fish.state === 'wait' || fish.state === 'bite' || fish.state === 'caught' || fish.state === 'missed' || fish.state === 'reel') {
    const z = fish.castLand;
    if (!z) return null;
    let dip = 0, jx = 0;
    if (fish.state === 'wait') {
      dip = Math.sin(t * 2.2) * 3;
      if (fish.dipT !== null) dip += Math.sin(Math.min(1, fish.dipT / 0.35) * Math.PI) * 6; /* 假咬小沉 */
      if (fish.jig) jx = -Math.min(1, fish.jig.t) * 10; /* 33-1：逗引中浮標被慢慢往竿側拉 */
    } else if (fish.state === 'bite') dip = 13 + Math.sin(t * 20) * 3; /* 真咬大沉+顫 */
    else if (fish.state === 'reel') dip = -5 + Math.sin(fish.t * 18) * 4; /* 33-2：被拉得上下亂跳 */
    return { x: z.x + jx, y: z.y + dip };
  }
  return null;
}

function drawBobber(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fillStyle = '#FFF8EC'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 0); ctx.fillStyle = '#E85A6A'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -15); ctx.stroke();
  ctx.restore();
}

/* 魚群（水下魚半透明、龜/蟹各自畫法、跳魚全透明度高） */
function drawFishSchool(ctx, fish) {
  for (const f of fish.school) {
    if (f.kind === 'turtle') { drawFishTurtle(ctx, f); continue; }
    if (f.kind === 'crab') {
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.dir * f.size, f.size);
      ctx.globalAlpha = 0.75;
      drawCatchFish(ctx, FISH_TABLE.crab, 0, 0, 1, 0);
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir * f.size, f.size);
    ctx.rotate(Math.sin(fish.t * 6 + f.phase) * 0.08); /* 擺尾搖擺 */
    ctx.globalAlpha = f.st === 'jump' ? 0.95 : 0.62; /* 34-1：微調易見 */
    drawCatchFish(ctx, FISH_TABLE[f.kind], 0, 0, 1, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawFishTurtle(ctx, f) {
  ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.dir, 1); ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#8FBF7A';
  for (const i of [-8, 8]) {
    ctx.beginPath(); ctx.ellipse(i, 9, 6, 3, i < 0 ? 0.5 : -0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#6B9E5F';
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(47,84,102,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -8); ctx.lineTo(-4, 8);
  ctx.moveTo(0, -9); ctx.lineTo(0, 9);
  ctx.moveTo(8, -8); ctx.lineTo(4, 8);
  ctx.stroke();
  ctx.fillStyle = '#8FBF7A';
  ctx.beginPath(); ctx.arc(19, -2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2F5466';
  ctx.beginPath(); ctx.arc(21, -3, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/* 水花粒子（落水/跳魚） */
function drawFishSplashes(ctx, fish) {
  for (const sp of fish.splashes) {
    const k = sp.t / 0.6;
    ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - k)})`;
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * 13 * k, dy = -32 * k + 58 * k * k;
      ctx.beginPath(); ctx.arc(sp.x + dx, sp.y + dy, 4 * (1 - k) + 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 8 + k * 26, 3 + k * 8, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

/* 蓄力條＋近/中/遠目標圈 */
function drawFishChargeUI(ctx, fish) {
  if (fish.state === 'ready' || fish.state === 'charge') {
    const cur = fish.power < 0.33 ? 0 : fish.power < 0.66 ? 1 : 2;
    for (let i = 0; i < 3; i++) {
      const z = FISH_ZONES[i];
      const active = fish.state === 'charge' && cur === i;
      ctx.strokeStyle = active ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = active ? 3 : 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(z.x, z.y, 26, 9, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = active ? '#FFF8EC' : 'rgba(255,248,236,0.55)';
      ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(['近', '中', '遠'][i], z.x, z.y - 18);
    }
  }
  if (fish.state === 'charge') {
    const bx = 288, by = 274, bw = 124;
    ctx.fillStyle = 'rgba(255,248,236,0.92)';
    roundRectPath(ctx, bx - 5, by - 5, bw + 10, 22, 11); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#7BC8A4'); g.addColorStop(0.6, '#FFD98A'); g.addColorStop(1, '#E85A6A');
    ctx.fillStyle = g;
    roundRectPath(ctx, bx, by, Math.max(6, bw * fish.power), 12, 6); ctx.fill();
    ctx.fillStyle = '#5A3E2B';
    ctx.font = '800 14px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('蓄力', bx - 24, by + 6);
  }
}

/* ══════════ 第三十五輪 35-1：烹飪課——爐子小遊戲（狀態機） ══════════ */
const COOK_RECIPES = [
  { id: 'rice', name: '蛋炒飯', emoji: '🍚', coins: 20, zone: 0.30, speed: 1.4 },
  { id: 'soup', name: '番茄蛋湯', emoji: '🍅', coins: 35, zone: 0.22, speed: 2.0 },
  { id: 'grill', name: '烤全魚', emoji: '🐟', coins: 55, zone: 0.15, speed: 2.6 },
];
let Cook = null;

function cookNewZone(r, stage) {
  const w = r.zone * (stage === 0 ? 1 : 0.65); /* 46-1：第 2 段帶更窄 */
  const z0 = 0.08 + Math.random() * (0.92 - w);
  return { z0, z1: z0 + w };
}

function startCooking() {
  if (!hasCourse('cooking')) { showToast('🍳 先上『烹飪課』才能煮東西喔～'); return; }
  closePetMenu(); /* 第三十六輪 36-2：先收合寵物選單 */
  sfx('pop');
  Cook = { state: 'menu', t: 0, recipe: null, stage: 0, flame: 0, flameDir: 1, speed: 0, zone: null };
  $('#screen-cook').classList.remove('hidden');
  setSub('cook');
  setCookUI('今天想做什麼？（選食譜）');
}

function exitCooking() {
  $('#screen-cook').classList.add('hidden');
  Cook = null;
  setSub('free');
}

function setCookUI(msg) {
  const btn = $('#cook-act'), rec = $('#cook-recipes');
  if (!btn || !Cook) return;
  if (rec) rec.classList.toggle('hidden', Cook.state !== 'menu');
  if (Cook.state === 'menu') { btn.textContent = '🍳 選食譜'; btn.disabled = true; btn.classList.remove('hot'); }
  else if (Cook.state === 'cook') { btn.textContent = '🔥 鎖火候！'; btn.disabled = false; btn.classList.add('hot'); }
  else { btn.textContent = '✨ 完成～'; btn.disabled = true; btn.classList.remove('hot'); }
  if (msg) $('#cook-msg').textContent = msg;
}

function cookPick(id) {
  if (!Cook || Cook.state !== 'menu') return;
  const r = COOK_RECIPES.find(x => x.id === id);
  if (!r) return;
  Cook.recipe = r; Cook.stage = 0;
  Cook.flame = 0; Cook.flameDir = 1; Cook.speed = r.speed * 0.65; /* 46-1：火焰計速度（比舊棒慢） */
  Cook.zone = cookNewZone(r, 0);
  Cook.state = 'cook'; Cook.t = 0;
  sfx('click');
  setCookUI(`開始做 ${r.emoji} ${r.name}！把火焰停在金黃「剛好」帶～`);
}

function cookAction() {
  if (!Cook || Cook.state !== 'cook') return;
  if (Cook.flame >= Cook.zone.z0 && Cook.flame <= Cook.zone.z1) {
    Cook.stage += 1;
    if (Cook.stage >= 2) {
      const r = Cook.recipe;
      Game.money += r.coins;
      Game.cook = Game.cook || { n: 0, dishes: { rice: 0, soup: 0, grill: 0 } };
      Game.cook.n += 1;
      Game.cook.dishes = Game.cook.dishes || { rice: 0, soup: 0, grill: 0 }; /* 第三十六輪 36-1：料理庫存 */
      Game.cook.dishes[r.id] = (Game.cook.dishes[r.id] || 0) + 1;
      saveGame(fullSave(Game.stage));
      Cook.state = 'result'; Cook.t = 0;
      sfx('ding');
      setCookUI(`🎉 ${r.emoji} ${r.name}完成！+${r.coins} 元（目前共做 ${Game.cook.n} 道菜）`);
    } else {
      sfx('ding');
      showToast('✅ 熱鍋剛好！主火段準備～');
      Cook.zone = cookNewZone(Cook.recipe, 1);
      Cook.speed = Cook.recipe.speed * 0.65 * 1.35; /* 第 2 段更快 */
      setCookUI('火力加大，第二段準備～');
    }
  } else {
    Cook.state = 'menu'; Cook.t = 0;
    sfx('buzz');
    setCookUI(Cook.flame < Cook.zone.z0 ? '🥶 火候不足…食材沒熟～' : '🔥 燒焦了…再來一次～');
  }
}

function updateCook(dt) {
  if (!Cook) return;
  Cook.t += dt;
  if (Cook.state === 'cook') {
    Cook.flame += Cook.flameDir * Cook.speed * dt;
    if (Cook.flame > 1) { Cook.flame = 2 - Cook.flame; Cook.flameDir = -1; }
    else if (Cook.flame < 0) { Cook.flame = -Cook.flame; Cook.flameDir = 1; }
  } else if (Cook.state === 'result' && Cook.t >= 1.6) {
    Cook.state = 'menu'; Cook.t = 0; Cook.recipe = null;
    setCookUI('接下來想做什麼？（選食譜）');
  }
}

/* ══════════ 第三十七輪 37-1：咖啡課——咖啡機小遊戲（狀態機） ══════════ */
const COFFEE_DRINKS = [
  { id: 'americano', name: '美式咖啡', emoji: '☕', coins: 15, zone: 0.30, speed: 1.4 },
  { id: 'latte',     name: '拿鐵',     emoji: '🥛', coins: 30, zone: 0.22, speed: 2.0 },
  { id: 'cappuccino',name: '卡布奇諾', emoji: '🍵', coins: 50, zone: 0.15, speed: 2.6 },
];
let Coffee = null;

function coffeeNewZone(r) {
  const w = r.zone;
  const z0 = 0.10 + Math.random() * (0.68 - w); /* 46-2：金帶頂部 ≤78%（46-8 修正：原 0.78-w 實為 z1≤88%），留溢杯反應時間 */
  return { z0, z1: z0 + w };
}

function startCoffee() {
  if (!hasCourse('coffee')) { showToast('☕ 要先上『咖啡課』才能用咖啡機喔～'); return; }
  closePetMenu(); /* 第三十六輪：先收合寵物選單 */
  sfx('pop');
  Coffee = { state: 'menu', t: 0, recipe: null, fill: 0, speed: 0, zone: null };
  $('#screen-coffee').classList.remove('hidden');
  setSub('coffee');
  setCoffeeUI('今天想做什麼？（選飲品）');
}

function exitCoffee() {
  $('#screen-coffee').classList.add('hidden');
  Coffee = null;
  setSub('free');
}

function setCoffeeUI(msg) {
  const btn = $('#coffee-act'), rec = $('#coffee-recipes');
  if (!btn || !Coffee) return;
  if (rec) rec.classList.toggle('hidden', Coffee.state !== 'menu');
  if (Coffee.state === 'menu') { btn.textContent = '☕ 選飲品'; btn.disabled = true; btn.classList.remove('hot'); }
  else if (Coffee.state === 'ready') { btn.textContent = '🫗 開始倒！'; btn.disabled = false; btn.classList.add('hot'); } /* 47-1：第一下才開始倒 */
  else if (Coffee.state === 'cook') { btn.textContent = '🫗 停流！'; btn.disabled = false; btn.classList.add('hot'); }
  else { btn.textContent = '✨ 完成～'; btn.disabled = true; btn.classList.remove('hot'); }
  if (msg) $('#coffee-msg').textContent = msg;
}

function coffeePick(id) {
  if (!Coffee || Coffee.state !== 'menu') return;
  const r = COFFEE_DRINKS.find(x => x.id === id);
  if (!r) return;
  Coffee.recipe = r;
  Coffee.fill = 0; Coffee.speed = r.speed * 0.42; /* 46-2：填充速度（杯/秒） */
  Coffee.zone = coffeeNewZone(r);
  Coffee.state = 'ready'; Coffee.t = 0; /* 47-1：先點一下才開始倒（不直接倒） */
  sfx('grind');
  setCoffeeUI(`選了 ${r.emoji} ${r.name}！點一下開始倒，杯到金黃帶再停流（小心溢杯）～`);
}

function coffeeAction() {
  if (!Coffee) return;
  if (Coffee.state === 'ready') { /* 47-1：第一下＝開始倒 */
    Coffee.state = 'cook'; Coffee.t = 0;
    sfx('whoosh');
    setCoffeeUI('☕ 咖啡流起來了——金黃帶按停流！');
    return;
  }
  if (Coffee.state !== 'cook') return;
  if (Coffee.fill >= Coffee.zone.z0 && Coffee.fill <= Coffee.zone.z1) {
    const r = Coffee.recipe;
    Game.money += r.coins;
    Game.coffee = Game.coffee || { n: 0 };
    Game.coffee.n += 1;
    saveGame(fullSave(Game.stage));
    Coffee.state = 'result'; Coffee.t = 0;
    sfx('ding');
    setCoffeeUI(`🎉 ${r.emoji} ${r.name}完成！+${r.coins} 元（目前共做 ${Game.coffee.n} 杯）`);
  } else {
    Coffee.state = 'menu'; Coffee.t = 0;
    sfx('buzz');
    setCoffeeUI(Coffee.fill < Coffee.zone.z0 ? '🥛 還不夠…味道太淡～' : '💨 太飽了…再來一次～');
  }
}

function updateCoffee(dt) {
  if (!Coffee) return;
  Coffee.t += dt;
  if (Coffee.state === 'cook') {
    Coffee.fill += Coffee.speed * dt;
    if (Coffee.fill > 1.03) { /* 溢杯自動失敗 */
      Coffee.state = 'menu'; Coffee.t = 0;
      sfx('buzz');
      setCoffeeUI('💦 溢杯了…再來一次～');
    }
  } else if (Coffee.state === 'result' && Coffee.t >= 1.6) {
    Coffee.state = 'menu'; Coffee.t = 0; Coffee.recipe = null;
    setCoffeeUI('接下來想做什麼？（選飲品）');
  }
}

/* ══════════ 第三十五輪 35-2：renderCook——廚房場景 ══════════ */
function renderCook(ctx, t) {
  /* 背景：暖色牆＋木地板 */
  ctx.fillStyle = '#FBEAD3'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#E8C9A0'; ctx.fillRect(0, 430, 980, 130);
  ctx.strokeStyle = 'rgba(138,90,59,0.25)'; ctx.lineWidth = 2;
  for (let x = 60; x < 980; x += 96) { ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x - 14, 560); ctx.stroke(); }
  /* 牆上小窗 */
  ctx.fillStyle = '#BFE3F2'; roundRectPath(ctx, 120, 90, 120, 100, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(180, 90); ctx.lineTo(180, 190); ctx.moveTo(120, 140); ctx.lineTo(240, 140); ctx.stroke();

  const cooking = Cook && Cook.state === 'cook';
  /* 爐子（右） */
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(690, 486, 110, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B8C4CE'; roundRectPath(ctx, 585, 300, 210, 186, 12); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#8FA0AD'; roundRectPath(ctx, 600, 340, 180, 74, 8); ctx.fill(); ctx.stroke(); /* 爐門 */
  ctx.fillStyle = '#5A6B7A'; roundRectPath(ctx, 614, 352, 152, 50, 6); ctx.fill();
  if (cooking) { const g = ctx.createRadialGradient(690, 377, 4, 690, 377, 70); g.addColorStop(0, 'rgba(255,150,60,0.85)'); g.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = g; ctx.fillRect(614, 352, 152, 50); }
  ctx.fillStyle = '#3A4750'; ctx.beginPath(); ctx.ellipse(640, 300, 30, 8, 0, 0, Math.PI * 2); ctx.ellipse(740, 300, 30, 8, 0, 0, Math.PI * 2); ctx.fill(); /* 爐頭 */
  /* 煎鍋（左爐頭上） */
  ctx.strokeStyle = '#2A333B'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(668, 296); ctx.lineTo(724, 282); ctx.stroke(); /* 鍋把 */
  ctx.fillStyle = '#3A4750'; ctx.beginPath(); ctx.ellipse(640, 292, 46, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  if (cooking && Cook.recipe) { /* 鍋中食物 */
    ctx.fillStyle = Cook.recipe.id === 'rice' ? '#FFF1CE' : (Cook.recipe.id === 'soup' ? '#F08A5A' : '#E8A855');
    ctx.beginPath(); ctx.ellipse(640, 290, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (cooking) { /* 鍋下火焰＋蒸汽（火焰大小隨火候值，46-1） */
    const fh0 = 5 + Cook.flame * 15;
    for (let i = 0; i < 4; i++) { const fx = 616 + i * 16, fh = fh0 + Math.sin(t * 14 + i * 1.7) * 4; ctx.fillStyle = i % 2 ? '#FFB84D' : '#F0703A'; ctx.beginPath(); ctx.moveTo(fx, 302); ctx.quadraticCurveTo(fx + 6, 302 - fh, fx + 12, 302); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 3; i++) { const sy = 268 - ((t * 26 + i * 22) % 66), sx = 640 + (i - 1) * 16 + Math.sin(t * 2.4 + i) * 5; ctx.globalAlpha = Math.max(0, 1 - (268 - sy) / 66); ctx.beginPath(); ctx.arc(sx, sy, 5 + i, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* 中間流理台（result 時上菜） */
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(455, 486, 84, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#C89B6A'; roundRectPath(ctx, 380, 352, 150, 134, 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#E8C9A0'; roundRectPath(ctx, 372, 344, 166, 16, 8); ctx.fill(); ctx.stroke();
  if (Cook && Cook.state === 'result' && Cook.recipe) drawDish(ctx, 455, 330, Cook.recipe, t);

  /* 主角（左，圍裙＋廚師帽） */
  const px = 292, py = 484 + Math.sin(t * 1.8) * 1.5, s = 1.15;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, py + 4, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: s });
  ctx.save();
  /* 圍裙 */
  const acx = px + 2, aw = 34 * s;
  ctx.fillStyle = '#FFF8F0'; roundRectPath(ctx, acx - aw / 2, py - 52 * s, aw, 46 * s, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(acx - aw / 2 + 5, py - 28 * s); ctx.lineTo(acx + aw / 2 - 5, py - 28 * s); ctx.stroke(); /* 口袋 */
  /* 廚師帽 */
  const hx = px + 2, hy = py - 87 * s + 5; /* 頭頂+5px（帽帶壓住頭髮，不飄浮） */
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, hx - 17, hy - 4, 34, 12, 4); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(hx - 11, hy - 8, 9, 0, Math.PI * 2); ctx.arc(hx + 11, hy - 8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy - 14, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx - 11, hy - 8, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 11, hy - 8, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx, hy - 14, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  /* 火候計（垂直，46-1）：火焰 ping-pong 擺動，點按鎖在「剛好」金黃帶 */
  if (cooking) {
    const gx = 826, gy = 190, gw = 34, gh = 200;
    ctx.fillStyle = '#5A3E2B'; roundRectPath(ctx, gx, gy, gw, gh, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    const tx = gx + 8, ty = gy + 8, tw = gw - 16, th = gh - 16; /* 內軌 184px */
    ctx.fillStyle = '#3E2E1E'; roundRectPath(ctx, tx, ty, tw, th, 8); ctx.fill();
    ctx.fillStyle = '#FFD98A'; ctx.fillRect(tx, ty + (1 - Cook.zone.z1) * th, tw, (Cook.zone.z1 - Cook.zone.z0) * th); /* 金黃「剛好」帶 */
    const fy = ty + (1 - Cook.flame) * th; /* 火焰指標（1＝頂） */
    const fcol = Cook.flame < 0.33 ? '#8FC7E8' : Cook.flame < 0.66 ? '#FFB84D' : '#F0703A';
    ctx.fillStyle = fcol;
    ctx.beginPath();
    ctx.moveTo(gx + gw / 2, fy - 11);
    ctx.quadraticCurveTo(gx + gw / 2 + 10, fy - 2, gx + gw / 2 + 5, fy + 6);
    ctx.quadraticCurveTo(gx + gw / 2, fy + 12, gx + gw / 2 - 5, fy + 6);
    ctx.quadraticCurveTo(gx + gw / 2 - 10, fy - 2, gx + gw / 2, fy - 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(gx + gw / 2, fy + 2, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5A3E2B'; ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔥 火候', gx + gw / 2, gy - 16);
    ctx.fillText(`第 ${Cook.stage + 1}/2 段`, gx + gw / 2, gy + gh + 16);
  }

  /* 菜單黑板（menu 狀態） */
  if (Cook && Cook.state === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 316, 106, 348, 158, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 328, 118, 324, 134, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 22px RHR, sans-serif';
    ctx.fillText('🍳 今日菜單', 490, 146);
    ctx.font = '700 17px RHR, sans-serif';
    COOK_RECIPES.forEach((r, i) => {
      ctx.fillText(`${r.emoji} ${r.name} — ${r.coins} 元`, 470, 178 + i * 26);
      const dn = (Game.cook && Game.cook.dishes && Game.cook.dishes[r.id]) || 0; /* 36-1：手上數 */
      if (dn > 0) { ctx.fillStyle = '#FFD98A'; ctx.textAlign = 'right'; ctx.fillText(`x${dn}`, 640, 178 + i * 26); ctx.fillStyle = '#FFF6E8'; ctx.textAlign = 'center'; }
    });
  }
}

function drawDish(ctx, x, y, r, t) {
  /* 盤子 */
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(x, y, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  if (r.id === 'rice') { /* 蛋炒飯：白飯山＋蛋花 */
    ctx.fillStyle = '#FFF6E8'; ctx.beginPath(); ctx.ellipse(x, y - 8, 32, 17, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FFD98A';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - 20 + i * 10, y - 12 - (i % 2) * 6, 2.6, 0, Math.PI * 2); ctx.fill(); }
  } else if (r.id === 'soup') { /* 番茄蛋湯：碗＋湯面 */
    ctx.fillStyle = '#F0705A'; ctx.beginPath(); ctx.arc(x, y - 6, 30, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#FFB37E'; ctx.beginPath(); ctx.ellipse(x, y - 6, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF6E8'; ctx.beginPath(); ctx.ellipse(x + 6, y - 9, 6, 3, 0, 0, Math.PI * 2); ctx.fill(); /* 蛋花 */
  } else { /* 烤全魚：金色魚身＋尾巴＋烤紋 */
    ctx.fillStyle = '#E8A855'; ctx.beginPath(); ctx.ellipse(x, y - 10, 32, 14, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 26, y - 12); ctx.lineTo(x + 42, y - 22); ctx.lineTo(x + 40, y - 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#B4713A'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 12 + i * 10, y - 20); ctx.lineTo(x - 6 + i * 10, y - 2); ctx.stroke(); }
    ctx.fillStyle = '#3A2A1A'; ctx.beginPath(); ctx.arc(x - 22, y - 14, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  /* 蒸汽＋閃光 */
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 3; i++) { const sy = y - 30 - ((t * 22 + i * 18) % 44), sx = x - 14 + i * 14 + Math.sin(t * 2 + i) * 4; ctx.globalAlpha = Math.max(0, 0.9 - (y - 30 - sy) / 44); ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFB84D';
  for (let i = 0; i < 2; i++) { const a = t * 3 + i * Math.PI; const sxx = x + Math.cos(a) * 58, syy = y - 14 + Math.sin(a) * 16; ctx.save(); ctx.translate(sxx, syy); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -2); ctx.lineTo(7, 0); ctx.lineTo(2, 2); ctx.lineTo(0, 7); ctx.lineTo(-2, 2); ctx.lineTo(-7, 0); ctx.lineTo(-2, -2); ctx.closePath(); ctx.fill(); ctx.restore(); }
}

/* ══════════ 第三十七輪 37-2：renderCoffee——咖啡廳場景 ══════════ */
function renderCoffee(ctx, t) {
  /* 背景：拿鐵色牆＋木地板 */
  ctx.fillStyle = '#F3E9D7'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#C89B6A'; ctx.fillRect(0, 430, 980, 130);
  ctx.strokeStyle = 'rgba(138,90,59,0.25)'; ctx.lineWidth = 2;
  for (let x = 60; x < 980; x += 96) { ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x - 14, 560); ctx.stroke(); }
  /* 牆上小窗＋菜單海報 */
  ctx.fillStyle = '#BFE3F2'; roundRectPath(ctx, 120, 90, 120, 100, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(180, 90); ctx.lineTo(180, 190); ctx.moveTo(120, 140); ctx.lineTo(240, 140); ctx.stroke();
  ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 60, 240, 150, 110, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFF6E8'; ctx.font = '800 17px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('☕ 咖啡吧', 135, 268);
  ctx.font = '700 13px RHR, sans-serif';
  ctx.fillText('每天現烘', 135, 296);
  ctx.fillText('熱飲供應', 135, 318);

  const brewing = Coffee && Coffee.state === 'cook';
  /* 吧台（右） */
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(690, 486, 130, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B98A5C'; roundRectPath(ctx, 560, 330, 260, 156, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#D8B48C'; roundRectPath(ctx, 552, 322, 276, 16, 8); ctx.fill(); ctx.stroke();
  /* 咖啡機（銀身） */
  ctx.fillStyle = '#C8D0D8'; roundRectPath(ctx, 620, 178, 150, 148, 14); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 632, 188, 126, 22, 8); ctx.fill(); /* 豆槽 */
  if (brewing) { /* 磨好的豆子在槽裡（46-2） */
    ctx.fillStyle = '#5A3A22';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(650 + i * 18, 199, 4, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#FFF8F0'; ctx.beginPath(); ctx.arc(700, 240, 17, 0, Math.PI * 2); ctx.fill(); /* 計量表 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  const na = brewing ? t * 6 : -Math.PI / 3;
  ctx.strokeStyle = '#E85A6A'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(700, 240); ctx.lineTo(700 + Math.cos(na) * 12, 240 + Math.sin(na) * 12); ctx.stroke();
  ctx.fillStyle = '#8FA0AD'; ctx.beginPath(); ctx.arc(652, 244, 6, 0, Math.PI * 2); ctx.arc(672, 244, 6, 0, Math.PI * 2); ctx.fill(); /* 按鈕 */
  /* 沖煮頭＋把手 */
  ctx.fillStyle = '#5A6B7A'; roundRectPath(ctx, 680, 288, 40, 26, 5); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#3A2A1A'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(720, 300); ctx.lineTo(748, 306); ctx.stroke();
  /* 杯架＋大杯（46-2：杯子＝萃取量杯） */
  ctx.fillStyle = '#8FA0AD'; roundRectPath(ctx, 656, 316, 88, 10, 4); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  const fillC = Coffee && Coffee.recipe ? (Coffee.recipe.id === 'americano' ? '#4A2E1E' : Coffee.recipe.id === 'latte' ? '#C89B6A' : '#7A4A2B') : '#4A2E1E';
  ctx.fillStyle = '#FFF8F0';
  ctx.beginPath(); ctx.moveTo(672, 318); ctx.lineTo(728, 318); ctx.lineTo(722, 378); ctx.lineTo(678, 378); ctx.closePath(); ctx.fill();
  if (brewing) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(672, 318); ctx.lineTo(728, 318); ctx.lineTo(722, 378); ctx.lineTo(678, 378); ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(255,217,138,0.55)'; /* 金黃「剛好」帶（先畫，讓玩家看到目標） */
    ctx.fillRect(668, 374 - Coffee.zone.z1 * 52, 64, (Coffee.zone.z1 - Coffee.zone.z0) * 52);
    const fh = Math.min(1.05, Coffee.fill) * 52; /* 填充（底 374，滿 322） */
    ctx.fillStyle = fillC; ctx.fillRect(668, 374 - fh, 64, fh + 4);
    if (fh > 2) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(700, 374 - fh, 24, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    /* 咖啡流（出水口→液面） */
    const ySurf = 374 - Math.min(1, Coffee.fill) * 52;
    ctx.strokeStyle = '#4A2E1E'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(696, 314); ctx.lineTo(696, ySurf); ctx.moveTo(704, 314); ctx.lineTo(704, ySurf); ctx.stroke();
    if (Coffee.fill > 1) { ctx.fillStyle = '#6B4226'; ctx.beginPath(); ctx.ellipse(700, 318, 30, 5, 0, 0, Math.PI * 2); ctx.fill(); } /* 溢杯 */
    ctx.fillStyle = '#FFF6E8'; roundRectPath(ctx, 656, 386, 88, 22, 10); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); /* 46-3b：標籤底提對比 */
    ctx.fillStyle = '#5A3E2B'; ctx.font = '800 13px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`填充 ${Math.min(100, Math.round(Coffee.fill * 100))}%`, 700, 397);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(672, 318); ctx.lineTo(728, 318); ctx.lineTo(722, 378); ctx.lineTo(678, 378); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.arc(732, 348, 10, -Math.PI / 2, Math.PI / 2); ctx.stroke(); /* 杯把 */
  if (brewing) { /* 蒸汽 */
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 3; i++) { const sy = 336 - ((t * 26 + i * 20) % 60), sx = 700 + (i - 1) * 12 + Math.sin(t * 2.4 + i) * 5; ctx.globalAlpha = Math.max(0, 1 - (336 - sy) / 60); ctx.beginPath(); ctx.arc(sx, sy, 4 + i, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* 中間吧台（result 時上杯） */
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(455, 486, 84, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B98A5C'; roundRectPath(ctx, 380, 352, 150, 134, 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#D8B48C'; roundRectPath(ctx, 372, 344, 166, 16, 8); ctx.fill(); ctx.stroke();
  if (Coffee && Coffee.state === 'result' && Coffee.recipe) {
    const r = Coffee.recipe, cx = 455, cy = 430;
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(cx, cy, 46, 12, 0, 0, Math.PI * 2); ctx.fill(); /* 碟 */
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#FFF8F0';
    ctx.beginPath(); ctx.moveTo(cx - 30, cy - 46); ctx.lineTo(cx + 30, cy - 46); ctx.lineTo(cx + 23, cy - 4); ctx.lineTo(cx - 23, cy - 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 34, cy - 26, 10, -Math.PI / 2, Math.PI / 2); ctx.stroke(); /* 杯把 */
    ctx.fillStyle = r.id === 'americano' ? '#4A2E1E' : r.id === 'latte' ? '#C89B6A' : '#7A4A2B';
    ctx.beginPath(); ctx.ellipse(cx, cy - 46, 29, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    if (r.id !== 'americano') { /* 奶泡＋拉花 */
      ctx.fillStyle = 'rgba(255,248,240,0.9)'; ctx.beginPath(); ctx.ellipse(cx, cy - 46, 20, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#C89B6A'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx - 6, cy - 47, 4, 0.4, Math.PI * 1.6); ctx.arc(cx + 6, cy - 47, 4, -0.6, Math.PI * 0.6); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; /* 蒸汽＋閃光 */
    for (let i = 0; i < 3; i++) { const sy = cy - 58 - ((t * 22 + i * 18) % 44), sx = cx - 12 + i * 12 + Math.sin(t * 2 + i) * 4; ctx.globalAlpha = Math.max(0, 0.9 - (cy - 58 - sy) / 44); ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  /* 主角（左，圍裙＋咖啡師扁帽） */
  const px = 292, py = 484 + Math.sin(t * 1.8) * 1.5, s = 1.15;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, py + 4, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: s });
  ctx.save();
  const acx = px + 2, aw = 34 * s;
  ctx.fillStyle = '#F5EFE2'; roundRectPath(ctx, acx - aw / 2, py - 52 * s, aw, 46 * s, 7); ctx.fill(); /* 圍裙 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(acx - aw / 2 + 5, py - 28 * s); ctx.lineTo(acx + aw / 2 - 5, py - 28 * s); ctx.stroke();
  const hx = px + 2, hy = py - 87 * s + 3;
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, hx - 16, hy - 8, 32, 12, 5); ctx.fill(); /* 扁帽 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath(); ctx.ellipse(hx + 12, hy + 4, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); /* 帽簷 */
  ctx.fillStyle = '#8A5A3B'; ctx.beginPath(); ctx.arc(hx, hy - 2, 3, 0, Math.PI * 2); ctx.fill(); /* 小 logo */
  ctx.restore();

  /* 提示牌（brewing 狀態，46-2；47-1：ready 態也顯示） */
  if (brewing || (Coffee && Coffee.state === 'ready')) {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 320, 120, 300, 40, 10); ctx.fill(); /* 46-3b：避機器角（620,178） */
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 16px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(brewing ? '🫗 杯到金黃帶時停流！' : '🫗 點一下開始倒咖啡！', 470, 141);
  }

  /* 菜單黑板（menu 狀態） */
  if (Coffee && Coffee.state === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 316, 106, 348, 158, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 328, 118, 324, 134, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 22px RHR, sans-serif';
    ctx.fillText('☕ 今日菜單', 490, 146);
    ctx.font = '700 17px RHR, sans-serif';
    COFFEE_DRINKS.forEach((r, i) => ctx.fillText(`${r.emoji} ${r.name} — ${r.coins} 元`, 470, 178 + i * 26));
  }
}

/* ══════════ 第三十八輪 38-1：花藝課狀態機（三段 timing：剪枝→綁束→裝飾） ══════════ */
const FLOWER_BUNDLES = [
  { id: 'rose', name: '玫瑰花束', emoji: '🌹', coins: 15, zone: 0.30, speed: 1.4, flowers: ['#E85A6A', '#E85A6A', '#E85A6A'] },
  { id: 'mixed', name: '野花籃', emoji: '🌼', coins: 30, zone: 0.22, speed: 2.0, flowers: ['#E85A6A', '#FFF6E8', '#FFD98A'] },
  { id: 'crown', name: '花冠', emoji: '🌸', coins: 50, zone: 0.15, speed: 2.6, flowers: ['#F5A8C0', '#FFF6E8', '#F5A8C0'] },
];
const FLOWER_WHEEL = ['#E85A6A', '#FFF6E8', '#FFD98A', '#F5A8C0', '#FF9E6A', '#A8D98A', '#6FC3E8', '#B083E8']; /* 46-3：8 色輪盤（所有花束色 ⊆ 輪盤） */
const FLOWER_WHEEL_NAMES = { '#E85A6A': '紅', '#FFF6E8': '米白', '#FFD98A': '黃', '#F5A8C0': '粉', '#FF9E6A': '橘', '#A8D98A': '綠', '#6FC3E8': '藍', '#B083E8': '紫' };
let Bouquet = null;
function bouquetWheelSector(spin) { /* 46-3：頂端指針對到的顏色扇區（0＝正上方，順時針） */
  const a = ((-spin % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(a / (Math.PI / 4)) % 8;
}
function startBouquet() {
  if (Game.sub !== 'free') return;
  if (!hasCourse('flower')) { showToast('💐 先上『花藝課』才能插花喔～'); sfx('buzz'); return; }
  Bouquet = { state: 'menu', t: 0, recipe: null, stage: 0, doneN: 0, spin: 0, spinSpeed: 0 };
  setSub('flower'); setFlowerUI();
  $('#screen-flower').classList.remove('hidden');
  sfx('pop');
}
function exitBouquet() {
  if (Bouquet) { Bouquet.state = 'menu'; Bouquet = null; }
  $('#screen-flower').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setFlowerUI(overrideMsg) {
  const msg = $('#flower-msg'), act = $('#flower-act'), recs = $('#flower-recipes');
  if (!Bouquet) return;
  if (Bouquet.state === 'menu') {
    msg.textContent = '今天想插什麼？（選花束）';
    recs.classList.remove('hidden');
    act.disabled = true; act.textContent = '🌸 選花束'; act.classList.remove('hot');
  } else if (Bouquet.state === 'make') {
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot');
    act.textContent = '🎯 停輪！';
    msg.textContent = `開始插 ${Bouquet.recipe.emoji} ${Bouquet.recipe.name}！指針對到中央目標色就停～`;
  } else {
    recs.classList.add('hidden');
    act.disabled = true; act.classList.remove('hot'); act.textContent = '🌸 完成';
    msg.textContent = `🎉 ${Bouquet.recipe.name}完成！+${Bouquet.recipe.coins} 元（目前共做 ${Game.flower.n} 束）`;
  }
  if (overrideMsg) msg.textContent = overrideMsg;
}
function bouquetPick(id) {
  if (!Bouquet || Bouquet.state !== 'menu') return;
  Bouquet.recipe = FLOWER_BUNDLES.find(r => r.id === id);
  if (!Bouquet.recipe) return;
  Bouquet.state = 'make'; Bouquet.t = 0; Bouquet.stage = 0; Bouquet.doneN = 0;
  Bouquet.spin = Math.random() * Math.PI * 2; Bouquet.spinSpeed = 2.4; /* 46-3：rad/s，每段加速；47-4：難度提升（原 1.6） */
  sfx('scissors');
  setFlowerUI(`開始插 ${Bouquet.recipe.emoji} ${Bouquet.recipe.name}！指針對到目標色就停（1/3：${FLOWER_WHEEL_NAMES[Bouquet.recipe.flowers[0]]}）～`);
}
function bouquetAction() {
  if (!Bouquet || Bouquet.state !== 'make') return;
  const target = Bouquet.recipe.flowers[Bouquet.stage];
  const got = FLOWER_WHEEL[bouquetWheelSector(Bouquet.spin)]; /* 46-3：頂端指針顏色 */
  if (got === target) {
    Bouquet.doneN = Bouquet.stage + 1;
    if (Bouquet.stage >= 2) {
      sfx('ding'); Game.money += Bouquet.recipe.coins;
      if (!Game.flower) Game.flower = { n: 0 };
      Game.flower.n += 1;
      Bouquet.state = 'result'; Bouquet.t = 0;
      saveGame(fullSave(Game.stage));
      setFlowerUI();
    } else {
      sfx('ding');
      Bouquet.stage += 1; Bouquet.spinSpeed = 2.4 + Bouquet.stage * 1.0; /* 47-4：2.4/3.4/4.4（原 1.6/2.4/3.2） */
      showToast(`✅ 摘到${FLOWER_WHEEL_NAMES[got]}花！（${Bouquet.doneN}/3）`);
      setFlowerUI(`漂亮！轉盤加速～下一個目標：${FLOWER_WHEEL_NAMES[Bouquet.recipe.flowers[Bouquet.stage]]}（${Bouquet.doneN + 1}/3）`);
    }
  } else {
    sfx('buzz');
    Bouquet.state = 'menu';
    setFlowerUI(`🌫️ 指針對到${FLOWER_WHEEL_NAMES[got]}，目標是${FLOWER_WHEEL_NAMES[target]}…再來一次～`);
  }
}
function updateBouquet(dt) {
  if (!Bouquet) return;
  if (Bouquet.state === 'result') {
    Bouquet.t += dt;
    if (Bouquet.t > 1.6) { Bouquet.state = 'menu'; setFlowerUI(); } /* 1.6s 自動回 menu */
    return;
  }
  if (Bouquet.state !== 'make') return;
  Bouquet.t += dt;
  Bouquet.spin += (Bouquet.spinSpeed + Math.sin(Bouquet.t * 2.0) * Bouquet.spinSpeed * 0.35) * dt; /* 46-3：輪盤旋轉；47-4：快慢擺動（決定性 sin，難度↑） */
}

/* ══════════ 第三十八輪 38-2：renderFlower——花藝教室場景 ══════════ */
function renderFlower(ctx, t) {
  /* 背景：淡粉牆＋木地板 */
  ctx.fillStyle = '#F9ECEC'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#D3A87C'; ctx.fillRect(0, 430, 980, 130);
  ctx.strokeStyle = 'rgba(138,90,59,0.25)'; ctx.lineWidth = 2;
  for (let x = 60; x < 980; x += 96) { ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x - 14, 560); ctx.stroke(); }
  /* 牆上小窗＋海報＋置物架盆栽 */
  ctx.fillStyle = '#BFE3F2'; roundRectPath(ctx, 120, 90, 120, 100, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(180, 90); ctx.lineTo(180, 190); ctx.moveTo(120, 140); ctx.lineTo(240, 140); ctx.stroke();
  ctx.fillStyle = '#8FA8B8'; roundRectPath(ctx, 60, 240, 150, 110, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFF6F0'; ctx.font = '800 17px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🌸 花藝教室', 135, 268);
  ctx.font = '700 13px RHR, sans-serif';
  ctx.fillText('每日鮮花', 135, 296);
  ctx.fillText('手綁花束', 135, 318);
  ctx.fillStyle = '#C89B6A'; ctx.fillRect(300, 250, 180, 8); /* 置物架 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(300, 250, 180, 8);
  for (let i = 0; i < 3; i++) { /* 架上盆栽 */
    const sx = 330 + i * 55;
    ctx.fillStyle = '#C87A5A'; ctx.beginPath(); ctx.moveTo(sx - 10, 250); ctx.lineTo(sx + 10, 250); ctx.lineTo(sx + 7, 234); ctx.lineTo(sx - 7, 234); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = ['#E85A6A', '#FFD98A', '#F5A8C0'][i];
    for (let pI = 0; pI < 5; pI++) { const a = pI * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 3.6, 226 + Math.sin(a) * 3.6, 2.8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(sx, 226, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  const making = Bouquet && Bouquet.state === 'make';
  const doneN = Bouquet ? (Bouquet.state === 'result' ? 3 : Bouquet.state === 'make' ? Bouquet.stage : 0) : 0;
  /* 工作台（中右）+花瓶 */
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(690, 486, 130, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B98A5C'; roundRectPath(ctx, 560, 330, 260, 156, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#D8B48C'; roundRectPath(ctx, 552, 322, 276, 16, 8); ctx.fill(); ctx.stroke();
  /* 桌上小花剪＋花泥（裝飾） */
  ctx.strokeStyle = '#8FA0AD'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(586, 316); ctx.lineTo(606, 300); ctx.moveTo(596, 316); ctx.lineTo(610, 296); ctx.stroke();
  ctx.fillStyle = '#5F8A4C'; roundRectPath(ctx, 770, 300, 34, 22, 6); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  /* 中央花瓶（隨 stage 逐朵插花） */
  const vx = 690, vy = 322;
  const cols = (Bouquet && Bouquet.recipe) ? Bouquet.recipe.flowers : ['#E85A6A', '#FFF6E8', '#FFD98A'];
  for (let i = 0; i < doneN; i++) { /* 花莖+花（扇形散開） */
    const lean = (i - (doneN - 1) / 2) * 16;
    const fx = vx + lean, fy = vy - 46 - (i === Math.floor(doneN / 2) ? 8 : 0);
    ctx.strokeStyle = '#5F8A4C'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(vx, vy - 26); ctx.quadraticCurveTo(vx + lean * 0.4, vy - 36, fx, fy + 4); ctx.stroke();
    ctx.fillStyle = cols[i];
    for (let pI = 0; pI < 5; pI++) { const a = pI * Math.PI * 2 / 5 + i * 0.6; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 5.5, fy + Math.sin(a) * 5.5, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.fillStyle = '#F5EFE2'; ctx.beginPath(); ctx.ellipse(vx, vy - 16, 15, 18, 0, 0, Math.PI * 2); ctx.fill(); /* 花瓶 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(90,62,43,0.15)'; ctx.beginPath(); ctx.ellipse(vx, vy - 26, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
  if (Bouquet && Bouquet.state === 'result') { /* 完成：粉蝴蝶結+閃光 */
    ctx.fillStyle = '#F5A8C0';
    ctx.beginPath(); ctx.ellipse(vx - 8, vy - 30, 7, 5, -0.5, 0, Math.PI * 2); ctx.ellipse(vx + 8, vy - 30, 7, 5, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#FFB84D';
    for (let i = 0; i < 3; i++) { const a = t * 3 + i * Math.PI * 2 / 3, sx = vx + Math.cos(a) * 44, sy = vy - 40 + Math.sin(a) * 20; ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -2); ctx.lineTo(7, 0); ctx.lineTo(2, 2); ctx.lineTo(0, 7); ctx.lineTo(-2, 2); ctx.lineTo(-7, 0); ctx.lineTo(-2, -2); ctx.closePath(); ctx.fill(); ctx.restore(); }
  }

  /* 主角（左，圍裙+草帽+粉蝴蝶結） */
  const px = 292, py = 484 + Math.sin(t * 1.8) * 1.5, s = 1.15;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, py + 4, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: s });
  ctx.save();
  const acx = px + 2, aw = 34 * s;
  ctx.fillStyle = '#F5EFE2'; roundRectPath(ctx, acx - aw / 2, py - 52 * s, aw, 46 * s, 7); ctx.fill(); /* 圍裙 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(acx - aw / 2 + 5, py - 28 * s); ctx.lineTo(acx + aw / 2 - 5, py - 28 * s); ctx.stroke();
  const hx = px + 2, hy = py - 87 * s + 2;
  ctx.fillStyle = '#E8C98A';
  ctx.beginPath(); ctx.ellipse(hx, hy + 2, 24, 6, 0, 0, Math.PI * 2); ctx.fill(); /* 草帽帽簷 */
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#F2DCA8';
  ctx.beginPath(); ctx.arc(hx, hy - 2, 13, Math.PI, 0); ctx.fill(); ctx.stroke(); /* 帽頂 */
  ctx.fillStyle = '#F5A8C0'; ctx.beginPath(); ctx.arc(hx - 12, hy - 4, 3.4, 0, Math.PI * 2); ctx.fill(); /* 小蝴蝶結 */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();

  /* 46-3：選花轉盤（make 狀態）——點按即停，頂端指針對到中央目標色 */
  if (making) {
    /* 上方提示牌（46-3b：上移避免與輪盤撞） */
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 470, 42, 380, 36, 10); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🎯 點按停輪，指針對到目標色！', 660, 61);
    const wx = 770, wy = 190, wr = 88; /* 46-3b：移牆右上（避置物架/工作台/花瓶） */
    ctx.fillStyle = '#5A3E2B'; ctx.beginPath(); ctx.arc(wx, wy, wr + 4, 0, Math.PI * 2); ctx.fill(); /* 輪盤外框 */
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    for (let i = 0; i < 8; i++) { /* 8 色扇區（0＝正上方，順時針） */
      const a0 = -Math.PI / 2 + Bouquet.spin + i * Math.PI / 4;
      ctx.fillStyle = FLOWER_WHEEL[i];
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.arc(wx, wy, wr, a0, a0 + Math.PI / 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,62,43,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      const am = a0 + Math.PI / 8;
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(wx + Math.cos(am) * 58, wy + Math.sin(am) * 58, 7, 0, Math.PI * 2); ctx.fill(); /* 扇區花點 */
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    }
    const targetC = Bouquet.recipe.flowers[Bouquet.stage];
    ctx.fillStyle = '#FFF8F0'; ctx.beginPath(); ctx.arc(wx, wy, 24, 0, Math.PI * 2); ctx.fill(); /* 中心軸＝目標色 */
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = targetC; ctx.beginPath(); ctx.arc(wx, wy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#E85A6A'; ctx.beginPath(); ctx.moveTo(wx - 13, wy - wr - 22); ctx.lineTo(wx + 13, wy - wr - 22); ctx.lineTo(wx, wy - wr - 4); ctx.closePath(); ctx.fill(); /* 頂端指針 */
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5A3E2B'; ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`🎯 目標：${FLOWER_WHEEL_NAMES[targetC]}`, wx, wy + wr + 24);
    ctx.fillText(`🌸 ${Bouquet.doneN}/3`, 905, 190);
  }

  /* 菜單黑板（menu 狀態） */
  if (Bouquet && Bouquet.state === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 316, 106, 348, 158, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 328, 118, 324, 134, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 22px RHR, sans-serif';
    ctx.fillText('🌸 今日花藝', 490, 146);
    ctx.font = '700 17px RHR, sans-serif';
    FLOWER_BUNDLES.forEach((r, i) => ctx.fillText(`${r.emoji} ${r.name} — ${r.coins} 元`, 470, 178 + i * 26));
  }
}

/* ══════════ 第三十九輪 39-1：體育課狀態機（三段 timing：起跑/過關/衝線） ══════════ */
const SPRINT_EVENTS = [
  { id: 'dash', name: '100米衝刺', emoji: '🏃', coins: 15, zone: 0.30, speed: 1.4, stages: ['🚦 反應起跑', '💨 加速衝刺', '🏁 衝線！'] },
  { id: 'hurdle', name: '110米跨欄', emoji: '🤸', coins: 30, zone: 0.22, speed: 2.0, stages: ['🚦 反應起跑', '🤸 跨越欄架', '🏁 衝線！'] },
  { id: 'relay', name: '4×100接力', emoji: '🏅', coins: 50, zone: 0.15, speed: 2.6, stages: ['🚦 反應起跑', '🤚 傳棒交接', '🏁 衝線！'] },
];
let Runner = null;
/* 46-4：實時跨欄——自動跑＋跳＋接力棒（欄位/交接區隨賽事） */
function sportHurdles(ev) { return ev.id === 'hurdle' ? [300, 470, 640, 810] : [330, 510, 690]; }
const SPORT_BATON = { z0: 560, z1: 670 }; /* 接力交接區（110px ≈ 0.33s @338px/s） */
function sportJumpY(jt) { if (jt == null) return 0; const u = jt / 0.45; return -40 * 4 * u * (1 - u); }
function startSportRun() {
  Runner.state = 'run'; Runner.t = 0;
  Runner.x = 120; Runner.jt = null; Runner.cleared = [];
  Runner.relayDone = false; Runner.inZone = false;
  Runner.hurdles = sportHurdles(Runner.ev);
  setSportUI();
}
function startSport() {
  if (Game.sub !== 'free') return;
  if (!hasCourse('sport')) { showToast('⚽ 先上『體育課』才能比賽喔～'); sfx('buzz'); return; }
  Runner = { state: 'menu', t: 0, ev: null, x: 120, jt: null, cleared: [], relayDone: false, inZone: false, hurdles: null };
  setSub('sport'); setSportUI();
  $('#screen-sport').classList.remove('hidden');
  sfx('whistle');
}
function exitSport() {
  if (Runner) { Runner.state = 'menu'; Runner = null; }
  $('#screen-sport').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setSportUI(overrideMsg) {
  const msg = $('#sport-msg'), act = $('#sport-act'), recs = $('#sport-events');
  if (!Runner) return;
  if (Runner.state === 'menu') {
    msg.textContent = '今天想練什麼？（選賽事）';
    recs.classList.remove('hidden');
    act.disabled = true; act.textContent = '🏃 選賽事'; act.classList.remove('hot');
  } else if (Runner.state === 'ready') { /* 47-2：第一下才起跑 */
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot'); act.textContent = '🏃 起跑！';
    msg.textContent = `選了 ${Runner.ev.emoji} ${Runner.ev.name}！點一下起跑` + (Runner.ev.id === 'relay' ? '，交接區內再按一次接棒' : '，點按跳欄');
  } else if (Runner.state === 'run') {
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot');
    const needHand = Runner.ev.id === 'relay' && !Runner.relayDone;
    act.textContent = (needHand && Runner.inZone) ? '🤚 交接！' : '🦘 跳！';
    msg.textContent = (needHand && Runner.inZone)
      ? '🤚 交接區！點按接棒再全速衝線！'
      : `🏃 ${Runner.ev.name} 自動跑！點按跨過欄架`;
  } else {
    recs.classList.add('hidden');
    act.disabled = true; act.classList.remove('hot'); act.textContent = '🏅 完成';
    msg.textContent = `🏅 ${Runner.ev.name}完成！+${Runner.ev.coins} 元（目前共跑 ${Game.sport.n} 次）`;
  }
  if (overrideMsg) msg.textContent = overrideMsg;
}
function sportPick(id) {
  if (!Runner || Runner.state !== 'menu') return;
  Runner.ev = SPRINT_EVENTS.find(e => e.id === id);
  if (!Runner.ev) return;
  Runner.state = 'ready'; Runner.t = 0; Runner.x = 120; Runner.jt = null; Runner.cleared = []; Runner.relayDone = false; Runner.inZone = false; Runner.hurdles = sportHurdles(Runner.ev); /* 48-2：ready 態就顯示正確場地（欄架/交接區） */
  sfx('whistle'); setSportUI();
}
function sportAction() {
  if (!Runner) return;
  if (Runner.state === 'ready') { startSportRun(); return; } /* 47-2：第一下＝起跑 */
  if (Runner.state !== 'run') return;
  if (Runner.ev.id === 'relay' && !Runner.relayDone && Runner.inZone) { /* 接力：交接區內點按＝接棒 */
    Runner.relayDone = true;
    sfx('ding'); showToast('🤝 交接成功！全速衝線～');
    setSportUI();
    return;
  }
  if (Runner.jt == null) { Runner.jt = 0; sfx('whoosh'); } /* 點按＝起跳（僅地面） */
}
function sportFail(msgText) {
  sfx('buzz');
  Runner.state = 'menu';
  setSportUI(msgText);
}
function updateSport(dt) {
  if (!Runner) return;
  if (Runner.state === 'result') {
    Runner.t += dt;
    if (Runner.t > 1.6) { Runner.state = 'menu'; setSportUI(); } /* 1.6s 自動回 menu */
    return;
  }
  if (Runner.state !== 'run') return;
  Runner.t += dt;
  const pxps = Runner.ev.speed * 130; /* dash 182 / hurdle 260 / relay 338 px/s */
  const prevX = Runner.x;
  Runner.x += pxps * dt;
  if (Runner.jt != null) { Runner.jt += dt; if (Runner.jt >= 0.45) Runner.jt = null; }
  const jy = sportJumpY(Runner.jt);
  for (let i = 0; i < Runner.hurdles.length; i++) { /* 欄架判定：過欄瞬間高度足夠＝跨過 */
    const hx = Runner.hurdles[i];
    if (!Runner.cleared.includes(i) && prevX < hx && Runner.x >= hx) {
      if (jy <= -20) { Runner.cleared.push(i); sfx('pop'); }
      else { sportFail('🤸 絆到欄架了…再來一次～'); return; }
    }
  }
  if (Runner.ev.id === 'relay' && !Runner.relayDone) { /* 接力交接區：須在區內點按 */
    const wasIn = Runner.inZone;
    Runner.inZone = Runner.x >= SPORT_BATON.z0 && Runner.x <= SPORT_BATON.z1;
    if (Runner.inZone && !wasIn) setSportUI(); /* 按鈕→交接！ */
    if (Runner.x > SPORT_BATON.z1) { sportFail('💨 漏接了…再來一次～'); return; } /* 過了區還沒接＝漏接 */
  }
  if (Runner.x >= 890) { /* 終點 */
    sfx('whistle'); Game.money += Runner.ev.coins;
    if (!Game.sport) Game.sport = { n: 0 };
    Game.sport.n += 1;
    Runner.state = 'result'; Runner.t = 0;
    saveGame(fullSave(Game.stage));
    setSportUI();
  }
}

/* ══════════ 第三十九輪 39-2：renderSport——體育場場景 ══════════ */
function renderSport(ctx, t) {
  /* 背景：天空+太陽+雲+遠山 */
  ctx.fillStyle = '#CFE8F5'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(880, 90, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [cx, cy, s] of [[180, 100, 1], [420, 70, 0.8], [650, 120, 0.65]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22 * s, cy + 4 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 24 * s, cy + 5 * s, 24 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8FBE7A';
  ctx.beginPath(); ctx.moveTo(0, 430);
  ctx.quadraticCurveTo(140, 360, 300, 424);
  ctx.quadraticCurveTo(470, 370, 640, 426);
  ctx.quadraticCurveTo(810, 366, 980, 428);
  ctx.lineTo(980, 430); ctx.closePath(); ctx.fill();
  /* 地面：草地+紅跑道+白線 */
  ctx.fillStyle = '#7DB86A'; ctx.fillRect(0, 430, 980, 130);
  ctx.fillStyle = '#D86A5A'; ctx.fillRect(0, 452, 980, 92);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.setLineDash([14, 10]);
  for (const y of [483, 514]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(980, y); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 452); ctx.lineTo(980, 452); ctx.moveTo(0, 544); ctx.lineTo(980, 544); ctx.stroke();
  /* 欄架（中車道，46-4：位置隨賽事） */
  const hurdles = (Runner && Runner.hurdles) ? Runner.hurdles : [330, 510, 690];
  for (let i = 0; i < hurdles.length; i++) {
    const hx = hurdles[i], hy = 512;
    ctx.strokeStyle = '#F5F0E8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx - 14, hy); ctx.lineTo(hx, hy - 30); ctx.lineTo(hx + 14, hy); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx - 12, hy - 24); ctx.lineTo(hx + 12, hy - 24); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(hx - 12, hy - 24); ctx.lineTo(hx + 12, hy - 24); ctx.stroke();
  }
  /* 終點棋格（右） */
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#3A3A44' : '#F5F0E8';
    ctx.fillRect(906 + c * 10, 456 + r * 21, 10, 21);
  }

  /* 46-4：接力交接區（綠色區+標籤） */
  if (Runner && Runner.ev && Runner.ev.id === 'relay' && (Runner.state === 'ready' || Runner.state === 'run' || Runner.state === 'result')) { /* 48-2：ready 態也顯示交接區 */
    ctx.fillStyle = Runner.relayDone ? 'rgba(143,190,122,0.55)' : 'rgba(120,200,110,0.5)';
    ctx.fillRect(SPORT_BATON.z0, 454, SPORT_BATON.z1 - SPORT_BATON.z0, 88);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.strokeRect(SPORT_BATON.z0, 454, SPORT_BATON.z1 - SPORT_BATON.z0, 88); ctx.setLineDash([]);
    ctx.fillStyle = '#3E5E4E'; ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(Runner.relayDone ? '🤝 已接棒' : '🤚 交接區', (SPORT_BATON.z0 + SPORT_BATON.z1) / 2, 446);
  }

  /* 主角（46-4：run/result 實時位置，影子留地面，跳躍偏移） */
  const running = Runner && (Runner.state === 'run' || Runner.state === 'result');
  const px = running ? Math.min(Runner.x, 890) : (Runner && Runner.state === 'ready' ? Runner.x : 190); /* 48-2：ready 站起點 */
  const jy = (Runner && Runner.state === 'run') ? sportJumpY(Runner.jt) : 0;
  const py = 500 + Math.sin(t * 1.8) * 1.5 + jy, s = 1.15;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, 504, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: s });
  ctx.save();
  const hx = px + 2, hy = py - 87 * s + 2;
  ctx.fillStyle = '#E85A6A'; roundRectPath(ctx, hx - 15, hy - 6, 30, 7, 3); ctx.fill(); /* 髮帶 */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#FFF8F0'; roundRectPath(ctx, px - 11, py - 31 * s, 22, 18, 3); ctx.fill(); /* 號碼布（48-3：胸前，不遮臉） */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#E85A6A'; ctx.font = '800 12px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('7', px, py - 27 * s);
  ctx.restore();

  /* 完成：獎牌+紙屑 */
  if (Runner && Runner.state === 'result') {
    const mx = px, my = py - 40 * s;
    ctx.fillStyle = '#E85A6A'; ctx.beginPath(); ctx.moveTo(mx - 8, my - 18); ctx.lineTo(mx, my - 6); ctx.lineTo(mx + 8, my - 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFD98A'; ctx.beginPath(); ctx.arc(mx, my, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#C89B4A'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#C89B4A'; ctx.font = '800 10px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('1', mx, my + 1);
    ctx.fillStyle = '#FFB84D';
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + i * Math.PI * 2 / 3, sx = px + Math.cos(a) * 44, sy = py - 60 + Math.sin(a) * 20;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -2); ctx.lineTo(7, 0); ctx.lineTo(2, 2); ctx.lineTo(0, 7); ctx.lineTo(-2, 2); ctx.lineTo(-7, 0); ctx.lineTo(-2, -2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  /* 46-4：比賽進度棒（取代舊 timing 棒） */
  if (Runner && Runner.state === 'run') {
    const bx = 300, by = 148, bw = 380;
    ctx.fillStyle = '#5A3E2B'; roundRectPath(ctx, bx, by, bw, 26, 13); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    const frac = Math.min(1, Math.max(0, (Runner.x - 120) / 770));
    ctx.save(); roundRectPath(ctx, bx, by, bw, 26, 13); ctx.clip();
    ctx.fillStyle = '#FFD98A'; ctx.fillRect(bx + 3, by + 3, (bw - 6) * frac, 20);
    ctx.restore();
    ctx.fillStyle = '#F0703A'; ctx.beginPath(); ctx.arc(bx + 3 + (bw - 6) * frac, by + 13, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#5A3E2B'; ctx.font = '800 15px RHR, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Runner.ev.emoji} ${Runner.ev.name}`, bx + bw + 14, by + 13);
  }

  /* 菜單黑板（menu 狀態） */
  if (Runner && Runner.state === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 316, 106, 348, 158, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 328, 118, 324, 134, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 22px RHR, sans-serif';
    ctx.fillText('🏃 今日體育', 490, 146);
    ctx.font = '700 17px RHR, sans-serif';
    SPRINT_EVENTS.forEach((e, i) => ctx.fillText(`${e.emoji} ${e.name} — ${e.coins} 元`, 470, 178 + i * 26));
  }
}

/* ══════════ 第四十輪 40-1：舞蹈課狀態機（三段 timing：拍點/舞步/收尾） ══════════ */
const DANCE_SONGS = [
  { id: 'waltz', name: 'waltz', emoji: '🎵', coins: 15, beat: 0.9, offs: [0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.0, 5.5], stages: ['🎵 三拍感', '👣 踩點舞步', '🎉 收尾！'] }, /* 47-3：3/4 拍兩小節＋後半 pickup 連踩 */
  { id: 'salsa', name: '莎莎舞', emoji: '💃', coins: 30, beat: 0.7, offs: [0, 0.7, 1.4, 1.75, 2.45, 3.15, 3.85, 4.2], stages: ['🎵 感受節奏', '🔥 旋轉舞步', '🎉 收尾！'] }, /* 47-3：長短拍對（mambo 節奏） */
  { id: 'break', name: '街舞', emoji: '🕺', coins: 50, beat: 0.45, offs: [0, 0.45, 0.9, 1.35, 2.25, 2.7, 3.6, 4.05], stages: ['🎵 感受節奏', '🌀 頂功旋轉', '🎉 收尾！'] }, /* 48-5：更快拍 0.45＋兩個 freeze 空兩拍 */
];
/* 46-5：節奏踩點——♪ 音符沿落點道掉到拍線，點按踩點（±34px 命中、±16px PERFECT）；8 拍/歌、錯 3 拍失敗 */
const DANCE_BEATS = 8;
const DANCE_LANE_X = 450;        /* 落點道中心 x（主角右側空地） */
const DANCE_BEAT_Y = 470;        /* 拍線 y */
const DANCE_SPAWN_Y = 300;       /* 音符出生 y */
const DANCE_FALL = 140;          /* 下落速度 px/s */
const DANCE_HIT = 34, DANCE_PERF = 16, DANCE_MAXMISS = 3;
let Dancer = null;
function dancerNewRun() {
  Dancer.state = 'beat';
  Dancer.t = 0;
  const T = Dancer.song.beat;
  const leadIn = (DANCE_BEAT_Y - DANCE_SPAWN_Y) / DANCE_FALL; /* 首拍到拍線前音符可見的時間 */
  Dancer.notes = [];
  for (let i = 0; i < DANCE_BEATS; i++) Dancer.notes.push({ hitTime: leadIn + (Dancer.song.offs ? Dancer.song.offs[i] : i * T), status: 'pending', perfect: false }); /* 47-3：每首自訂節奏 pattern（offs 累積秒數） */
  Dancer.misses = 0; Dancer.perfects = 0; Dancer.hitFx = [];
  setDanceUI();
}
function startDance() {
  if (Game.sub !== 'free') return;
  if (!hasCourse('dance')) { showToast('💃 先上『跳舞課』才能跳舞喔～'); sfx('buzz'); return; }
  Dancer = { state: 'menu', t: 0, song: null };
  setSub('dance'); setDanceUI();
  $('#screen-dance').classList.remove('hidden');
  sfx('clap');
}
function exitDance() {
  if (Dancer) { Dancer.state = 'menu'; Dancer = null; }
  $('#screen-dance').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setDanceUI(overrideMsg) {
  const msg = $('#dance-msg'), act = $('#dance-act'), recs = $('#dance-songs');
  if (!Dancer) return;
  if (Dancer.state === 'menu') {
    msg.textContent = '今天想跳什麼？（選歌曲）';
    recs.classList.remove('hidden');
    act.disabled = true; act.textContent = '💃 選歌曲'; act.classList.remove('hot');
  } else if (Dancer.state === 'beat') {
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot');
    act.textContent = '🎵 踩點！';
    msg.textContent = `🎵 ${Dancer.song.name}！♪ 掉到拍線時點按踩點（${DANCE_BEATS} 拍、錯 ${DANCE_MAXMISS} 拍失敗）`;
  } else {
    recs.classList.add('hidden');
    act.disabled = true; act.classList.remove('hot'); act.textContent = '🎉 完成';
    msg.textContent = `🎉 ${Dancer.song.name}跳完！+${Dancer.song.coins} 元（目前共跳 ${Game.dance.n} 首）`;
  }
  if (overrideMsg) msg.textContent = overrideMsg;
}
function dancePick(id) {
  if (!Dancer || Dancer.state !== 'menu') return;
  Dancer.song = DANCE_SONGS.find(s => s.id === id);
  if (!Dancer.song) return;
  sfx('clap'); dancerNewRun();
}
function danceAction() {
  if (!Dancer || Dancer.state !== 'beat') return;
  const now = Dancer.t;
  let best = null, bestDist = 1e9;
  for (const n of Dancer.notes) {
    if (n.status !== 'pending') continue;
    const ny = DANCE_BEAT_Y - (n.hitTime - now) * DANCE_FALL;
    const dist = Math.abs(ny - DANCE_BEAT_Y);
    if (dist < bestDist) { bestDist = dist; best = n; }
  }
  if (best && bestDist <= DANCE_HIT) {
    best.status = 'hit';
    const perfect = bestDist <= DANCE_PERF;
    best.perfect = perfect;
    if (perfect) { Dancer.perfects++; sfx('ding'); } else sfx('note');
    Dancer.hitFx.push({ t: now, perfect });
  } else {
    sfx('pop'); /* 空中空點：不罰（miss 只計漏過的音符） */
  }
  checkDanceEnd();
}
function checkDanceEnd() {
  if (!Dancer || Dancer.state !== 'beat') return;
  if (Dancer.misses >= DANCE_MAXMISS) {
    sfx('buzz');
    showToast('💫 錯過拍子太多了…再來一次～');
    Dancer.state = 'menu';
    setDanceUI('💫 錯過拍子太多了…再來一次～');
    return;
  }
  if (Dancer.notes.every(n => n.status !== 'pending')) {
    sfx('ding');
    Game.money += Dancer.song.coins;
    if (!Game.dance) Game.dance = { n: 0 };
    Game.dance.n += 1;
    Dancer.state = 'result'; Dancer.t = 0;
    saveGame(fullSave(Game.stage));
    setDanceUI();
  }
}
function updateDance(dt) {
  if (!Dancer) return;
  if (Dancer.state === 'result') {
    Dancer.t += dt;
    if (Dancer.t > 1.6) { Dancer.state = 'menu'; setDanceUI(); } /* 1.6s 自動回 menu */
    return;
  }
  if (Dancer.state !== 'beat') return;
  Dancer.t += dt;
  const now = Dancer.t;
  for (const n of Dancer.notes) { /* 漏過拍線未踩＝miss */
    if (n.status !== 'pending') continue;
    const ny = DANCE_BEAT_Y - (n.hitTime - now) * DANCE_FALL;
    if (ny > DANCE_BEAT_Y + DANCE_HIT) { n.status = 'missed'; Dancer.misses++; sfx('buzz'); }
  }
  Dancer.hitFx = Dancer.hitFx.filter(f => now - f.t < 0.6);
  checkDanceEnd();
}

/* ══════════ 第四十輪 40-2：renderDance——舞池場景 ══════════ */
function renderDance(ctx, t) {
  /* 牆：淡紫+大鏡子 */
  ctx.fillStyle = '#E3CFF2'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#B98A5C'; roundRectPath(ctx, 560, 70, 320, 200, 10); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#D6ECF5'; roundRectPath(ctx, 572, 82, 296, 176, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(620, 250); ctx.lineTo(760, 100); ctx.moveTo(680, 255); ctx.lineTo(800, 130); ctx.stroke();
  /* 射燈（左右搖擺） */
  for (const [lx, col, ph] of [[180, '#FF7EB6', 0], [800, '#6FC3E8', Math.PI]]) {
    const sway = Math.sin(t * 1.2 + ph) * 40;
    ctx.fillStyle = col; ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx - 60 + sway, 430); ctx.lineTo(lx + 60 + sway, 430); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3A3A44'; ctx.beginPath(); ctx.arc(lx, 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  /* 迪斯科球 */
  const bob = Math.sin(t * 1.5) * 3;
  const bx = 430, by = 96 + bob;
  ctx.strokeStyle = 'rgba(90,62,43,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx, by - 16); ctx.stroke();
  ctx.fillStyle = '#D9E2EA'; ctx.beginPath(); ctx.arc(bx, by, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,43,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(bx - 17, by); ctx.lineTo(bx + 17, by);
  ctx.moveTo(bx - 15, by - 8); ctx.lineTo(bx + 15, by - 8);
  ctx.moveTo(bx - 15, by + 8); ctx.lineTo(bx + 15, by + 8); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(bx, by, 17, 0, Math.PI * 2); ctx.stroke();
  const sp = 0.5 + 0.5 * Math.sin(t * 4);
  ctx.fillStyle = `rgba(255,255,255,${0.4 + sp * 0.6})`;
  for (const a of [0, Math.PI / 2]) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a + t);
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(3, 0); ctx.lineTo(0, 24); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  /* 漂浮音符 */
  ctx.font = '800 26px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const noteCols = ['#FF7EB6', '#B083E8', '#6FC3E8', '#FFB84D', '#E85A6A'];
  for (let i = 0; i < 5; i++) {
    const nx = 120 + i * 190 + Math.sin(t + i * 1.7) * 12;
    const ny = 200 + ((i * 53) % 130) + Math.sin(t * 1.4 + i) * 10;
    ctx.fillStyle = noteCols[i];
    ctx.fillText(i % 2 ? '♪' : '♫', nx, ny);
  }
  /* 地板：棋格舞池 */
  const cw = 98, ch = 130 / 3;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#D8C4F0' : '#F5EFE2';
    ctx.fillRect(i * cw, 430 + j * ch, cw, ch + 1);
  }
  ctx.strokeStyle = 'rgba(90,62,43,0.15)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 430); ctx.lineTo(980, 430); ctx.stroke();

  /* 主角（跳舞 pose） */
  const px = 300, py = 502 + Math.sin(t * 3) * 2, s = 1.15;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, py + 4, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: s, pose: { id: 'dance', t: t * 2 } });
  /* 46-5：節奏踩點——♪ 音符落點道（拍線+音符+踩點回饋+3 拍生命） */
  if (Dancer && Dancer.state === 'beat') {
    const now = Dancer.t;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRectPath(ctx, DANCE_LANE_X - 26, DANCE_SPAWN_Y - 12, 52, DANCE_BEAT_Y - DANCE_SPAWN_Y + 46, 20); ctx.fill();
    const pulse = 0.5 + 0.5 * Math.sin(now * 6);
    ctx.strokeStyle = `rgba(255,126,182,${0.5 + pulse * 0.5})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(DANCE_LANE_X - 52, DANCE_BEAT_Y); ctx.lineTo(DANCE_LANE_X + 52, DANCE_BEAT_Y); ctx.stroke();
    ctx.strokeStyle = '#FF7EB6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(DANCE_LANE_X, DANCE_BEAT_Y, 18, 0, Math.PI * 2); ctx.stroke();
    for (const n of Dancer.notes) {
      const ny = DANCE_BEAT_Y - (n.hitTime - now) * DANCE_FALL;
      if (ny < DANCE_SPAWN_Y - 14 || ny > DANCE_BEAT_Y + 60 || n.status === 'hit') continue;
      const missed = n.status === 'missed';
      ctx.globalAlpha = missed ? 0.4 : 1;
      ctx.fillStyle = missed ? '#9AA0A6' : '#FF7EB6';
      ctx.beginPath(); ctx.arc(DANCE_LANE_X, ny, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FFF8F0'; ctx.font = '800 15px RHR, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('♪', DANCE_LANE_X, ny + 1);
      ctx.globalAlpha = 1;
    }
    for (const f of Dancer.hitFx) {
      const age = now - f.t, a = Math.max(0, 1 - age / 0.6);
      ctx.strokeStyle = f.perfect ? `rgba(255,217,138,${a})` : `rgba(255,126,182,${a})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(DANCE_LANE_X, DANCE_BEAT_Y, 18 + age * 60, 0, Math.PI * 2); ctx.stroke();
      if (f.perfect) {
        ctx.fillStyle = `rgba(255,184,77,${a})`; ctx.font = '800 16px RHR, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('PERFECT!', DANCE_LANE_X, DANCE_BEAT_Y - 30 - age * 40);
      }
    }
    for (let i = 0; i < DANCE_MAXMISS; i++) { /* 3 拍生命（錯＝變灰） */
      const used = i < Dancer.misses;
      ctx.fillStyle = used ? 'rgba(120,120,130,0.5)' : '#FF7EB6';
      ctx.beginPath(); ctx.arc(382, 428 + i * 26, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    }
    const resolved = Dancer.notes.filter(n => n.status !== 'pending').length;
    ctx.fillStyle = '#5A3E2B'; ctx.font = '800 16px RHR, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`🎵 ${Math.min(resolved + 1, DANCE_BEATS)}/${DANCE_BEATS}`, DANCE_LANE_X, DANCE_SPAWN_Y - 26);
  }
  /* 完成：彩紙+音符 */
  if (Dancer && Dancer.state === 'result') {
    ctx.fillStyle = '#FFB84D';
    for (let i = 0; i < 4; i++) {
      const a = t * 3 + i * Math.PI / 2, sx2 = px + Math.cos(a) * 52, sy2 = py - 58 + Math.sin(a) * 24;
      ctx.save(); ctx.translate(sx2, sy2); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -2); ctx.lineTo(7, 0); ctx.lineTo(2, 2); ctx.lineTo(0, 7); ctx.lineTo(-2, 2); ctx.lineTo(-7, 0); ctx.lineTo(-2, -2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#FF7EB6'; ctx.font = '800 30px RHR, sans-serif';
    ctx.fillText(`🎉 ${Dancer.perfects} PERFECT!`, px, py - 110 + Math.sin(t * 4) * 4);
  }

  /* 46-5：舊 timing 棒已移除（改為上方音符落點道） */

  /* 菜單黑板（menu 狀態） */
  if (Dancer && Dancer.state === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 316, 106, 348, 158, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 328, 118, 324, 134, 8); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 22px RHR, sans-serif';
    ctx.fillText('💃 今日舞池', 490, 146);
    ctx.font = '700 17px RHR, sans-serif';
    DANCE_SONGS.forEach((sg, i) => ctx.fillText(`${sg.emoji} ${sg.name} — ${sg.coins} 元`, 470, 178 + i * 26));
  }
}

/* ══════════ 第四十一輪 41-1：小鎮任務看板（8 個一次性任務，全用現有計數器） ══════════ */
const QUESTS = [
  { id: 'build3', icon: '🪑', name: '小擺家', desc: '擺放 3 件家具', need: 3, reward: 50, get: () => Game.furniture.length },
  { id: 'fish1', icon: '🎣', name: '初出茅廬', desc: '釣到 1 條魚', need: 1, reward: 20, get: () => (Game.fish && Game.fish.caught) || 0 },
  { id: 'cook1', icon: '🍳', name: '初級料理師', desc: '做出 1 道菜', need: 1, reward: 25, get: () => (Game.cook && Game.cook.n) || 0 },
  { id: 'coffee1', icon: '☕', name: '咖啡師首秀', desc: '做出 1 杯咖啡', need: 1, reward: 30, get: () => (Game.coffee && Game.coffee.n) || 0 },
  { id: 'flower1', icon: '🌸', name: '花藝師初登場', desc: '插出 1 束花', need: 1, reward: 30, get: () => (Game.flower && Game.flower.n) || 0 },
  { id: 'sport1', icon: '⚽', name: '田徑新秀', desc: '完成 1 場比賽', need: 1, reward: 35, get: () => (Game.sport && Game.sport.n) || 0 },
  { id: 'dance1', icon: '💃', name: '新舞林', desc: '跳完 1 首歌', need: 1, reward: 35, get: () => (Game.dance && Game.dance.n) || 0 },
  { id: 'pet3', icon: '🐾', name: '貼心小主人', desc: '摸摸小貓 3 次', need: 3, reward: 40, get: () => (Game.pet && Game.pet.petN) || 0 },
  { id: 'rain1', icon: '🌧️', name: '窗邊聽雨', desc: '在家聽雨 3 小時', need: 3, reward: 30, get: () => (Game.wx && Game.wx.rainH) || 0 }, /* 第四十五輪 45-1 */
];
function questClaimed(id) { return !!(Game.quest && Game.quest.claimed && Game.quest.claimed.includes(id)); }
function startQuests() {
  if (Game.sub !== 'free') return;
  setSub('quest'); setQuestUI();
  $('#screen-quest').classList.remove('hidden');
  sfx('pop');
}
function exitQuests() {
  $('#screen-quest').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setQuestUI() {
  const list = $('#quest-list');
  if (!list) return;
  list.innerHTML = '';
  for (const q of QUESTS) {
    const prog = Math.min(q.get(), q.need);
    const claimed = questClaimed(q.id);
    const ready = !claimed && prog >= q.need;
    const card = document.createElement('div');
    card.className = 'quest-card' + (claimed ? ' claimed' : '') + (ready ? ' ready' : '');
    card.innerHTML = `<div class="quest-ic">${q.icon}</div>
      <div class="quest-body">
        <div class="quest-name">${q.name} <span class="quest-reward">+${q.reward} 元</span></div>
        <div class="quest-desc">${q.desc} · <b>${prog} / ${q.need}</b></div>
      </div>`;
    if (claimed) {
      const done = document.createElement('div');
      done.className = 'quest-done'; done.textContent = '✅';
      card.appendChild(done);
    } else if (ready) {
      const btn = document.createElement('button');
      btn.className = 'quest-claim'; btn.textContent = '領獎';
      btn.onclick = () => claimQuest(q.id);
      card.appendChild(btn);
    } else {
      const lock = document.createElement('div');
      lock.className = 'quest-lock'; lock.textContent = '🔒';
      card.appendChild(lock);
    }
    list.appendChild(card);
  }
  const left = QUESTS.filter(q => !questClaimed(q.id)).length;
  $('#quest-msg').textContent = `📋 小鎮任務看板——完成任務賺零用錢（還有 ${left} 個）`;
}
function claimQuest(id) {
  const q = QUESTS.find(x => x.id === id);
  if (!q || questClaimed(id)) return;
  if (q.get() < q.need) return;
  Game.money += q.reward;
  if (!Game.quest) Game.quest = { claimed: [] };
  Game.quest.claimed.push(id);
  saveGame(fullSave(Game.stage));
  sfx('ding');
  showToast(`🎉 任務完成！+${q.reward} 元`);
  setQuestUI();
}

/* ══════════ 第四十三輪 43-1：成就牆（榮譽展示——純從既有狀態派生，無新存檔） ══════════ */
const AWARD_STATS = {
  furniture: () => `${Game.furniture.length} 件家具`,
  cooking: () => `${(Game.cook && Game.cook.n) || 0} 道菜`,
  fishing: () => `${(Game.fish && Game.fish.caught) || 0} 條魚`,
  flower: () => `${(Game.flower && Game.flower.n) || 0} 束花`,
  coffee: () => `${(Game.coffee && Game.coffee.n) || 0} 杯咖啡`,
  sport: () => `${(Game.sport && Game.sport.n) || 0} 場比賽`,
  pet: () => (Game.pet ? `小貓親密度 ${Math.round(Game.pet.happy ?? 60)}` : '還沒領小貓'),
  dance: () => `${(Game.dance && Game.dance.n) || 0} 首歌`,
};
function awardTotal() {
  const courses = (Game.school && Game.school.selected) || [];
  const quests = (Game.quest && Game.quest.claimed) || [];
  const shops = (Game.shop && Game.shop.bought) || [];
  return courses.length + quests.length + shops.length;
}
function startAward() {
  if (Game.sub !== 'free') return;
  setSub('award'); setAwardUI();
  $('#screen-award').classList.remove('hidden');
  sfx('trophy');
}
function exitAward() {
  $('#screen-award').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setAwardUI() {
  const list = $('#award-list');
  if (!list) return;
  list.innerHTML = '';
  const sel = (Game.school && Game.school.selected) || [];
  /* 📚 課程：8 行（選課=✅+計數、未選=🔒） */
  const sec1 = document.createElement('div');
  sec1.className = 'award-section';
  sec1.innerHTML = `<div class="award-title">📚 課程（${sel.length}/8 已選）</div>`;
  for (const c of SCHOOL_COURSES) {
    const on = sel.includes(c.id);
    const row = document.createElement('div');
    row.className = 'award-row' + (on ? '' : ' off');
    row.innerHTML = `<span class="award-ic">${on ? '✅' : '🔒'}</span>
      <span class="award-name">${c.emoji} ${c.name}</span>
      <span class="award-val">${on ? AWARD_STATS[c.id]() : '未選'}</span>`;
    sec1.appendChild(row);
  }
  list.appendChild(sec1);
  /* 📋 任務：已領清單 */
  const sec2 = document.createElement('div');
  sec2.className = 'award-section';
  const claimed = (Game.quest && Game.quest.claimed) || [];
  sec2.innerHTML = `<div class="award-title">📋 任務看板（${claimed.length}/${QUESTS.length} 已領）</div>`;
  if (!claimed.length) {
    const empty = document.createElement('div');
    empty.className = 'award-empty'; empty.textContent = '還沒領過任務——去任務看板看看吧！';
    sec2.appendChild(empty);
  }
  for (const id of claimed) {
    const q = QUESTS.find(x => x.id === id);
    if (!q) continue;
    const row = document.createElement('div');
    row.className = 'award-row';
    row.innerHTML = `<span class="award-ic">${q.icon}</span>
      <span class="award-name">${q.name}</span>
      <span class="award-val">+${q.reward} 元</span>`;
    sec2.appendChild(row);
  }
  list.appendChild(sec2);
  /* 🛒 商店：已買清單 */
  const sec3 = document.createElement('div');
  sec3.className = 'award-section';
  const bought = (Game.shop && Game.shop.bought) || [];
  sec3.innerHTML = `<div class="award-title">🛒 商店家具（${bought.length} 件已買）</div>`;
  if (!bought.length) {
    const empty = document.createElement('div');
    empty.className = 'award-empty'; empty.textContent = '還沒買過家具——去麥當勞家具角逛逛！';
    sec3.appendChild(empty);
  }
  for (const id of bought) {
    const it = BUILD_ITEMS[id];
    if (!it) continue;
    const row = document.createElement('div');
    row.className = 'award-row';
    row.innerHTML = `<span class="award-ic">🛍️</span>
      <span class="award-name">${it.name}</span>
      <span class="award-val">${SHOP_FURN[id]} 元</span>`;
    sec3.appendChild(row);
  }
  list.appendChild(sec3);
  $('#award-msg').textContent = `🏆 成就牆——總榮譽 ${awardTotal()} 項（選課+領獎+購買）`;
}

/* ══════════ 第四十七輪 47-5：woodwork 木工驗收——新家具平衡挑戰（家具課小遊戲，點黑板進入）══════════ */
const WOODWORK_CHAIRS = [
  { id: 'chair', name: '小木椅', emoji: '🪑', coins: 15, kickAmp: 0.9, kickInt: 1.8 },
  { id: 'bench', name: '木長凳', emoji: '🪵', coins: 30, kickAmp: 1.3, kickInt: 1.3 },
  { id: 'rock', name: '搖搖椅', emoji: '🎠', coins: 50, kickAmp: 1.9, kickInt: 0.9 },
];
const WOOD_GOAL_T = 6; /* 驗收秒數 */
const WOOD_TIP = 0.55; /* 翻倒門檻 rad（≈31°） */
const WOOD_G = 2.8; /* 倒立擺不穩係數（越歪越倒） */
let Woodwork = null;

function startWoodwork() {
  if (Game.sub !== 'free') return;
  if (!hasCourse('furniture')) { showToast('🪑 要先上『家具課』才能做木工喔～'); sfx('buzz'); return; }
  Woodwork = { state: 'menu', t: 0, chair: null, theta: 0.12, omega: 0.3, nextKick: 1.2, pats: 0, fail: false };
  setSub('woodwork'); setWoodworkUI();
  $('#screen-woodwork').classList.remove('hidden');
  sfx('pop');
}
function exitWoodwork() {
  if (Woodwork) { Woodwork.state = 'menu'; Woodwork = null; }
  $('#screen-woodwork').classList.add('hidden');
  setSub('free'); sfx('back');
}
function setWoodworkUI(overrideMsg) {
  const msg = $('#woodwork-msg'), act = $('#woodwork-act'), recs = $('#woodwork-chairs');
  if (!Woodwork) return;
  if (Woodwork.state === 'menu') {
    msg.textContent = '今天想驗收哪件新家具？（選一件）';
    recs.classList.remove('hidden');
    act.disabled = true; act.textContent = '🪑 選一件'; act.classList.remove('hot');
  } else if (Woodwork.state === 'ready') {
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot'); act.textContent = '🔨 開始驗收！';
    msg.textContent = `選了 ${Woodwork.chair.emoji} ${Woodwork.chair.name}！點一下開始驗收`;
  } else if (Woodwork.state === 'run') {
    recs.classList.add('hidden');
    act.disabled = false; act.classList.add('hot'); act.textContent = '🫸 拍拍拍！';
    msg.textContent = '別讓新家具翻倒！歪太多會倒——撐過 6 秒就驗收通過！';
  } else {
    recs.classList.add('hidden');
    act.disabled = true; act.classList.remove('hot'); act.textContent = Woodwork.fail ? '😵 翻倒了' : '🏆 驗收通過';
    const n = (Game.woodwork && Game.woodwork.n) || 0;
    msg.textContent = Woodwork.fail
      ? `💥 ${Woodwork.chair.name} 翻倒了…再試一次～`
      : `🎉 ${Woodwork.chair.name}驗收通過！+${Woodwork.chair.coins} 元（目前共驗收 ${n} 件）`;
  }
  if (overrideMsg) msg.textContent = overrideMsg;
}
function woodworkPick(id) {
  if (!Woodwork || Woodwork.state !== 'menu') return;
  Woodwork.chair = WOODWORK_CHAIRS.find(c => c.id === id);
  if (!Woodwork.chair) return;
  Woodwork.state = 'ready'; Woodwork.t = 0; Woodwork.theta = 0.15; Woodwork.omega = 0.3;
  Woodwork.nextKick = 1.2; Woodwork.pats = 0; Woodwork.fail = false;
  sfx('click'); setWoodworkUI();
}
function woodworkAction() {
  if (!Woodwork) return;
  if (Woodwork.state === 'ready') { Woodwork.state = 'run'; Woodwork.t = 0; sfx('whistle'); setWoodworkUI(); return; }
  if (Woodwork.state !== 'run') return;
  Woodwork.omega += -2.5 * Woodwork.theta; /* 拍一下往正的方向推 */
  Woodwork.omega = Math.max(-4.5, Math.min(4.5, Woodwork.omega));
  Woodwork.pats += 1;
  sfx('click');
}
function updateWoodwork(dt) {
  if (!Woodwork) return;
  Woodwork.t += dt;
  if (Woodwork.state === 'run') {
    Woodwork.omega += WOOD_G * Math.sin(Woodwork.theta) * dt; /* 倒立擺：越歪越倒 */
    if (Woodwork.t >= Woodwork.nextKick) { /* 腳鬆了：隨機晃 */
      Woodwork.omega += (Math.random() - 0.5) * 2 * Woodwork.chair.kickAmp;
      Woodwork.nextKick = Woodwork.t + Woodwork.chair.kickInt * (0.7 + Math.random() * 0.6);
    }
    Woodwork.theta += Woodwork.omega * dt;
    if (Math.abs(Woodwork.theta) >= WOOD_TIP) { /* 翻倒 */
      Woodwork.state = 'result'; Woodwork.t = 0; Woodwork.fail = true;
      Woodwork.theta = Math.sign(Woodwork.theta) * (WOOD_TIP + 0.15);
      sfx('buzz'); setWoodworkUI();
    } else if (Woodwork.t >= WOOD_GOAL_T) { /* 驗收通過 */
      Woodwork.state = 'result'; Woodwork.t = 0; Woodwork.fail = false;
      const c = Woodwork.chair;
      Game.money += c.coins;
      Game.woodwork = Game.woodwork || { n: 0 };
      Game.woodwork.n += 1;
      saveGame(fullSave(Game.stage));
      sfx('ding'); setWoodworkUI();
    }
  } else if (Woodwork.state === 'result' && Woodwork.t >= 1.6) {
    Woodwork.state = 'menu'; Woodwork.t = 0; Woodwork.chair = null;
    Woodwork.theta = 0.12; Woodwork.omega = 0.3; Woodwork.fail = false;
    setWoodworkUI();
  }
}

/* 47-5b：renderWoodwork——木工教室場景 */
function drawWoodChair(ctx, id) {
  /* 座標：底部中心為原點，向上為 -y；木色 #C89B6A */
  const wood = '#C89B6A', woodD = '#B0835C';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (id === 'bench') { /* 木長凳：寬板凳 */
    ctx.fillStyle = woodD;
    ctx.fillRect(-48, -52, 12, 52); ctx.fillRect(36, -52, 12, 52); /* 凳腳 */
    ctx.strokeRect(-48, -52, 12, 52); ctx.strokeRect(36, -52, 12, 52);
    ctx.fillStyle = wood; roundRectPath(ctx, -60, -70, 120, 20, 6); ctx.fill(); /* 凳面 */
    ctx.stroke();
    ctx.fillStyle = '#F5A8C0'; roundRectPath(ctx, -44, -82, 88, 12, 5); ctx.fill(); /* 坐墊 */
    ctx.stroke();
    return;
  }
  /* 椅腳＋椅面（rock 共用） */
  ctx.fillStyle = woodD;
  ctx.fillRect(-30, -66, 10, 66); ctx.fillRect(20, -66, 10, 66); /* 前/後腳 */
  ctx.strokeRect(-30, -66, 10, 66); ctx.strokeRect(20, -66, 10, 66);
  ctx.fillStyle = wood; roundRectPath(ctx, -40, -84, 80, 16, 5); ctx.fill(); /* 椅面 */
  ctx.stroke();
  /* 靠背 */
  ctx.fillStyle = woodD;
  ctx.fillRect(-34, -158, 10, 76); ctx.fillRect(24, -158, 10, 76);
  ctx.strokeRect(-34, -158, 10, 76); ctx.strokeRect(24, -158, 10, 76);
  ctx.fillStyle = wood; roundRectPath(ctx, -38, -168, 76, 16, 5); ctx.fill(); /* 頂橫 */
  ctx.stroke();
  if (id === 'rock') { /* 搖搖椅：弧形搖板 */
    ctx.strokeStyle = INK; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-52, -6); ctx.quadraticCurveTo(0, 18, 52, -6); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  }
}
function renderWoodwork(ctx, t) {
  /* 背景：暖牆＋木地板 */
  ctx.fillStyle = '#F5E8D3'; ctx.fillRect(0, 0, 980, 430);
  ctx.fillStyle = '#E8C9A0'; ctx.fillRect(0, 430, 980, 130);
  ctx.strokeStyle = 'rgba(138,90,59,0.25)'; ctx.lineWidth = 2;
  for (let x = 40; x < 980; x += 90) { ctx.beginPath(); ctx.moveTo(x, 430); ctx.lineTo(x - 12, 560); ctx.stroke(); }
  /* 大黑板（左） */
  ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 100, 66, 400, 260, 12); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#3E5E4E'; roundRectPath(ctx, 116, 82, 368, 228, 8); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFF6E8'; ctx.font = '800 26px RHR, sans-serif';
  ctx.fillText('🪑 家具課・木工', 300, 116);
  ctx.font = '700 15px RHR, sans-serif';
  ctx.strokeStyle = 'rgba(255,246,232,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(150, 140); ctx.lineTo(450, 140); ctx.stroke();
  /* 粉筆小圖：椅子＋鋸子 */
  ctx.beginPath(); ctx.moveTo(170, 210); ctx.lineTo(170, 250); ctx.moveTo(206, 210); ctx.lineTo(206, 250);
  ctx.moveTo(158, 210); ctx.lineTo(218, 210); ctx.moveTo(158, 250); ctx.lineTo(218, 250); ctx.stroke();
  ctx.font = '700 14px RHR, sans-serif'; ctx.fillStyle = 'rgba(255,246,232,0.85)';
  ctx.fillText('做得穩，才收錢！', 330, 190);
  ctx.fillText('歪太多會翻倒', 330, 216);
  /* 工作台（右） */
  ctx.fillStyle = '#B0835C';
  ctx.fillRect(640, 356, 300, 18); ctx.fillRect(656, 374, 14, 56); ctx.fillRect(910, 374, 14, 56);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.strokeRect(640, 356, 300, 18); ctx.strokeRect(656, 374, 14, 56); ctx.strokeRect(910, 374, 14, 56);
  ctx.font = '20px RHR, sans-serif';
  ctx.fillText('🔨', 700, 346); ctx.fillText('🪚', 750, 346); ctx.fillText('📏', 800, 346);
  /* 刨花堆 */
  ctx.fillStyle = 'rgba(200,155,106,0.8)';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(660 + i * 16, 424, 9, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  /* 主角（左下，拿槌子） */
  const px = 240, py = 492;
  ctx.fillStyle = 'rgba(90,62,43,0.12)'; ctx.beginPath(); ctx.ellipse(px, py + 4, 38, 10, 0, 0, Math.PI * 2); ctx.fill();
  if (Game.playerCfg) drawCharacter(ctx, Game.playerCfg, { x: px, y: py, facing: 'right', t, walking: false, scale: 1.1 });
  ctx.font = '22px RHR, sans-serif';
  ctx.fillText('🔨', px + 34, py - 60);
  if (!Woodwork) return;
  const st = Woodwork.state;
  /* 待驗收的椅子（中央，繞底部中心旋轉 θ） */
  ctx.save();
  ctx.translate(490, 428);
  ctx.rotate(st === 'ready' ? Woodwork.theta : (st === 'menu' ? 0.06 : Woodwork.theta));
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  drawWoodChair(ctx, Woodwork.chair ? Woodwork.chair.id : 'chair');
  ctx.restore();
  /* 木屑（run 時在椅子腳邊） */
  if (st === 'run') {
    ctx.fillStyle = '#D8B088';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(452 + i * 26, 430, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  /* 搖擺量表（run/ready/result） */
  if (st !== 'menu') {
    const cx = 490, cy = 428, r = 150;
    ctx.strokeStyle = '#5A3E2B'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); ctx.stroke();
    ctx.strokeStyle = '#E85A6A'; ctx.lineWidth = 8; /* 危險區（|θ|>0.55） */
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 - 0.62, -Math.PI / 2 - WOOD_TIP); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 + WOOD_TIP, -Math.PI / 2 + 0.62); ctx.stroke();
    ctx.strokeStyle = '#8BC34A'; /* 安全區 */
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2 - WOOD_TIP, -Math.PI / 2 + WOOD_TIP); ctx.stroke();
    const na = -Math.PI / 2 + Woodwork.theta; /* 指標 */
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * r, cy + Math.sin(na) * r); ctx.stroke();
    ctx.fillStyle = '#FF7EB6';
    ctx.beginPath(); ctx.arc(cx + Math.cos(na) * r, cy + Math.sin(na) * r, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  /* 驗收進度條（run） */
  if (st === 'run') {
    ctx.fillStyle = '#FFF6E8'; roundRectPath(ctx, 340, 44, 300, 22, 8); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#8BC34A';
    const pw = Math.max(0, (Woodwork.t / WOOD_GOAL_T)) * 292;
    if (pw > 4) { roundRectPath(ctx, 344, 48, pw, 14, 5); ctx.fill(); }
    ctx.fillStyle = '#3E2E1E'; ctx.font = '800 13px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`🔨 驗收中 ${Math.min(Woodwork.t, WOOD_GOAL_T).toFixed(1)} / ${WOOD_GOAL_T}s`, 490, 55);
  }
  /* 快倒了警告（右上，避黑板/工作台） */
  if (st === 'run' && Math.abs(Woodwork.theta) > 0.34) {
    ctx.fillStyle = '#E85A6A'; ctx.font = '800 22px RHR, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠️ 快倒了！快拍！', 785, 140);
  }
  /* 提示牌（ready，右上工作台上方） */
  if (st === 'ready') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 620, 210, 300, 44, 10); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#FFF6E8'; ctx.font = '800 17px RHR, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🔨 點一下開始驗收！', 770, 232);
  }
  /* 結果牌（右上工作台上方） */
  if (st === 'result') {
    ctx.fillStyle = Woodwork.fail ? '#E85A6A' : '#8BC34A'; roundRectPath(ctx, 600, 180, 330, 74, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#FFF6E8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 24px RHR, sans-serif';
    ctx.fillText(Woodwork.fail ? '💥 翻倒了…' : `🎉 驗收通過！+${Woodwork.chair.coins} 元`, 765, 210);
    ctx.font = '700 15px RHR, sans-serif';
    ctx.fillText(Woodwork.fail ? '再試一次～' : `（共驗收 ${(Game.woodwork && Game.woodwork.n) || 0} 件）`, 765, 238);
    if (!Woodwork.fail) { /* 成功小星星 */
      for (let i = 0; i < 6; i++) {
        const a = t * 1.5 + i * 1.05;
        ctx.font = '16px RHR, sans-serif';
        ctx.fillText('✨', 490 + Math.cos(a) * 150, 210 + Math.sin(a * 1.3) * 44);
      }
    }
  }
  /* menu：今日驗收單（黑板右側） */
  if (st === 'menu') {
    ctx.fillStyle = '#8A5A3B'; roundRectPath(ctx, 560, 120, 330, 168, 14); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#FFF6E8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 21px RHR, sans-serif';
    ctx.fillText('🔨 今日驗收單', 725, 152);
    ctx.font = '700 17px RHR, sans-serif';
    WOODWORK_CHAIRS.forEach((c, i) => ctx.fillText(`${c.emoji} ${c.name} — ${c.coins} 元`, 725, 186 + i * 30));
  }
}
