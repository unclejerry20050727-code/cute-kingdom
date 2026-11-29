/* ══════════ 等距世界：房間、家具 ══════════ */
'use strict';

const N = 10;          /* 房間 10x10 格 */
const TW = 64, TH = 32; /* 等距格 2:1 */
const WALL_H = 300;     /* 牆高(px)：對照小森風參考圖，房子要像方盒子 */

const C_BG = { base: '#EDD3AE', dot: '#5A3E2B' };
const C_ROOM = {
  floorA: '#FBEDD9', floorB: '#F6E1C6', floorLine: 'rgba(122,82,54,0.10)',
  wall: '#FDF2DF', wallTop: '#F3DDBC', baseboard: '#E9CDA9',
  windowFrame: '#FFF7EA', sky: '#CBE9F8', sun: '#FFD98A',
  doorFrame: '#FFF7EA', door: '#F5A8C0', doorKnob: '#FFF7EA',
};

/* ══════════ 第四十五輪 45-1：日/夜與天氣（建於第二十八輪時鐘） ══════════
   時段依 Game.clock.hour：黎明 05-08 / 白天 08-17 / 黃昏 17-20 / 夜晚 20-05。
   updateDaylight() 由 renderGame 每幀呼叫：把窗景天色寫入 C_ROOM.sky/sun，
   並產出全局 DAYLIGHT（時段/疊色/雨/夜/天氣）——game.js 房間疊色、mapscene.js 戶外雨都讀它。 */
const DAYLIGHT_PHASES = {
  dawn:  { sky: '#FFD9A8', sun: '#FF9E5E', tint: 'rgba(255,176,120,0.10)' },
  day:   { sky: '#CBE9F8', sun: '#FFD98A', tint: 'rgba(0,0,0,0)' }, /* 白天 sunny = 原色（回歸安全） */
  dusk:  { sky: '#FF9E7A', sun: '#FF7E4D', tint: 'rgba(255,140,90,0.13)' },
  night: { sky: '#31406E', sun: '#F7F3DC', tint: 'rgba(35,45,95,0.24)' }, /* 太陽位變月亮 */
};
function daylightPhase(h) {
  return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night';
}
function mixHex(a, b, t) { /* 線性混合兩色（#RRGGBB） */
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
let DAYLIGHT = { phase: 'day', tint: 'rgba(0,0,0,0)', rain: false, night: false, w: 'sunny' };
function updateDaylight() {
  const c = (typeof Game !== 'undefined' && Game && Game.clock) ? Game.clock : { hour: 12, min: 0 };
  const w = (typeof Game !== 'undefined' && Game && Game.weather) || 'sunny';
  const phase = daylightPhase(c.hour + c.min / 60);
  const base = DAYLIGHT_PHASES[phase];
  let sky = base.sky;
  if (w === 'cloudy') sky = mixHex(sky, '#9FB4C4', 0.55);
  else if (w === 'rainy') sky = mixHex(sky, '#7E93A8', 0.7);
  const tint = (phase === 'night' && w === 'rainy') ? 'rgba(25,35,70,0.30)' : base.tint;
  C_ROOM.sky = sky;
  C_ROOM.sun = base.sun;
  DAYLIGHT = { phase, tint, rain: w === 'rainy', night: phase === 'night', w };
}

/* ══════════ 手繪風工具（種子化抖動，預渲染不會閃爍） ══════════ */
const INK = '#7A5236';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* 手繪多邊形（anchor 點 + 每邊細分抖動） */
function handPoly(ctx, pts, seed = 1, amp = 2.5, segs = 3) {
  const rnd = mulberry32(seed);
  const n = pts.length;
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let s = 0; s <= segs; s++) {
      if (i === n - 1 && s === segs) break;
      const t = s / segs;
      p.push([
        lerp(a[0], b[0], t) + (rnd() - 0.5) * amp * 2,
        lerp(a[1], b[1], t) + (rnd() - 0.5) * amp * 2,
      ]);
    }
  }
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
  ctx.closePath();
}

/* 手繪形狀：填色 + 描邊 */
function handShape(ctx, pts, opt = {}) {
  const { fill, stroke = INK, lw = 3, seed = 1, amp = 2.5, segs = 3 } = opt;
  handPoly(ctx, pts, seed, amp, segs);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) {
    ctx.strokeStyle = stroke; ctx.lineWidth = lw;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/* 手繪橢圓/圓 */
function handEllipse(ctx, x, y, rx, ry, opt = {}) {
  const { fill, stroke = INK, lw = 3, seed = 2, amp = 2, n = 26 } = opt;
  const rnd = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const j = 1 + (rnd() - 0.5) * (amp / Math.max(rx, ry)) * 2;
    pts.push([x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j]);
  }
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/* 手繪直線（微抖動） */
function handLine(ctx, x1, y1, x2, y2, opt = {}) {
  const { stroke = INK, lw = 3, seed = 3, amp = 2, segs = 4 } = opt;
  const rnd = mulberry32(seed);
  ctx.beginPath();
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const x = lerp(x1, x2, t) + (s === 0 || s === segs ? 0 : (rnd() - 0.5) * amp * 2);
    const y = lerp(y1, y2, t) + (s === 0 || s === segs ? 0 : (rnd() - 0.5) * amp * 2);
    s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.stroke();
}

/* 長距離手繪直線（自動分段，避免抖動太稀） */
function handLineLong(ctx, x1, y1, x2, y2, opt = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(1, Math.round(len / 240));
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n;
    handLine(ctx, lerp(x1, x2, a), lerp(y1, y2, a), lerp(x1, x2, b), lerp(y1, y2, b),
      { ...opt, seed: (opt.seed || 1) + i * 97 });
  }
}

/* 手繪圓的 SVG path（loading 圈圈用） */
function handCirclePathD(cx, cy, r, seed = 1, amp = 3, n = 42) {
  const rnd = mulberry32(seed);
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + (rnd() - 0.5) * amp * 2;
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
  }
  return d + 'Z';
}

/* 虛擬視口（世界座標），由 game.js 縮放貼合視窗 */
const VW = 980, VH = 660;
let OX = VW / 2, OY = 0;
function initWorldOrigin() {
  OX = VW / 2;
  OY = (VH - (N * TH + WALL_H)) / 2 + WALL_H + 16;
}
initWorldOrigin();

/* 格座標 → 世界座標（oy 為往上偏移的像素）
   第十輪：ROT_FN 非空時先把 tile 座標重新映射（繪製旋轉 90° 的地板品項用） */
let ROT_FN = null;
function P(tx, ty, oy = 0) {
  if (ROT_FN) { const r = ROT_FN(tx, ty); tx = r[0]; ty = r[1]; }
  return [OX + (tx - ty) * TW / 2, OY + (tx + ty) * TH / 2 + oy];
}
/* 第十輪：90° 旋轉座標映射——原足跡 (tx,ty) w×d 的繪製座標 → 旋轉後足跡 (tx,ty) d×w
   做法：以「原足跡中心」為中心在 tile 空間轉 90°，再平移到「旋轉後足跡中心」，兩個長方形正好重疊 */
function rot90Fn(tx, ty, w, d) {
  const cx = tx + w / 2, cy = ty + d / 2;
  const nx = tx + d / 2, ny = ty + w / 2;
  return (x, y) => [nx - (y - cy), ny + (x - cx)];
}
/* 以 90° 旋轉方式執行 drawFn()（只用於 floor 品項、w≠d） */
function drawRot90(tx, ty, it, drawFn) {
  ROT_FN = rot90Fn(tx, ty, it.w, it.d);
  try { drawFn(); } finally { ROT_FN = null; }
}
/* 世界座標 → 格座標 */
function screenToTile(wx, wy) {
  const dx = wx - OX, dy = wy - OY;
  return [(dy / (TH / 2) + dx / (TW / 2)) / 2, (dy / (TH / 2) - dx / (TW / 2)) / 2];
}

/* ── 波點背景（screen 座標，蓋滿整個視窗） ── */
function drawPolkaBg(ctx, w, h) {
  ctx.fillStyle = C_BG.base;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = C_BG.dot;
  const gap = 64, r = 9;
  for (let row = 0, y = -gap / 2; y < h + gap; row++, y += gap) {
    const off = (row % 2) * gap / 2;
    for (let x = -gap / 2 + off; x < w + gap; x += gap) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* ── 房間 ── */
function drawRoom(ctx) {
  const c = C_ROOM;
  const floorA = roomFloorTint || c.floorA;
  const floorB = roomFloorTint ? shade(roomFloorTint, -0.05) : c.floorB;
  /* 地板大菱形（帶柔和陰影） */
  const [ax, ay] = P(0, 0), [bx, by] = P(N, 0), [cx2, cy2] = P(N, N), [dx, dy] = P(0, N);
  ctx.save();
  ctx.shadowColor = 'rgba(90,62,43,0.35)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = floorB;
  ctx.beginPath();
  ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx2, cy2); ctx.lineTo(dx, dy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  /* 地板磚 */
  for (let ty = 0; ty < N; ty++) {
    for (let tx = 0; tx < N; tx++) {
      const [x0, y0] = P(tx, ty), [x1, y1] = P(tx + 1, ty), [x2, y2] = P(tx + 1, ty + 1), [x3, y3] = P(tx, ty + 1);
      ctx.fillStyle = (tx + ty) % 2 === 0 ? floorA : floorB;
      ctx.strokeStyle = c.floorLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  /* 後緣陰影（牆腳） */
  drawWallEdgeShadow(ctx, 0, N, 0, 0);      /* ty=0 邊（右後牆下） */
  drawWallEdgeShadow(ctx, 0, 0, 0, N);      /* tx=0 邊（左後牆下） */

  /* 牆 A：ty=0 邊（往右後延伸） */
  drawWallA(ctx);
  /* 牆 B：tx=0 邊（往左後延伸） */
  drawWallB(ctx);

  /* 內角 */
  ctx.strokeStyle = 'rgba(122,82,54,0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(OX, OY - WALL_H);
  ctx.lineTo(OX, OY);
  ctx.stroke();
}

function drawWallEdgeShadow(ctx, tx0, tx1, ty0, ty1) {
  const [x0, y0] = P(tx0, ty0, 0), [x1, y1] = P(tx1, ty1, 0);
  const [x2, y2] = P(tx1, ty1, 3), [x3, y3] = P(tx0, ty0, 3);
  ctx.fillStyle = 'rgba(90,62,43,0.08)';
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
}

/* 右後牆（沿 ty=0，從 P(0,0) 到 P(N,0)）：窗戶在這面 */
function drawWallA(ctx) {
  const c = C_ROOM;
  const wallC = roomWallTint || c.wall;
  const [ax, ay] = P(0, 0), [bx, by] = P(N, 0);
  /* 牆面 */
  ctx.fillStyle = wallC;
  ctx.beginPath();
  ctx.moveTo(ax, ay - WALL_H); ctx.lineTo(bx, by - WALL_H);
  ctx.lineTo(bx, by); ctx.lineTo(ax, ay);
  ctx.closePath();
  ctx.fill();
  /* 頂緣 */
  ctx.fillStyle = c.wallTop;
  ctx.beginPath();
  ctx.moveTo(ax, ay - WALL_H); ctx.lineTo(bx, by - WALL_H);
  ctx.lineTo(bx, by - WALL_H + 14); ctx.lineTo(ax, ay - WALL_H + 14);
  ctx.closePath();
  ctx.fill();
  /* 牆裙 */
  ctx.fillStyle = c.baseboard;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 14); ctx.lineTo(bx, by - 14);
  ctx.lineTo(bx, by); ctx.lineTo(ax, ay);
  ctx.closePath();
  ctx.fill();

  /* 窗戶（tx 2.7~5.7，距頂 52~184） */
  const w0 = 2.7, w1 = 5.7, top = -WALL_H + 52, bot = -WALL_H + 184;
  const [wx0, wy0] = P(w0, 0, bot), [wx1, wy1] = P(w1, 0, bot), [wx2, wy2] = P(w1, 0, top), [wx3, wy3] = P(w0, 0, top);
  ctx.fillStyle = c.windowFrame;
  poly(ctx, [wx0, wy0], [wx1, wy1], [wx2, wy2], [wx3, wy3]);
  ctx.fillStyle = c.sky;
  const in0 = 5;
  poly(ctx,
    [wx0 + in0, wy0 + in0 * 0.42], [wx1 - in0, wy1 - in0 * 0.42],
    [wx2 - in0, wy2 - in0 * 0.42], [wx3 + in0, wy3 + in0 * 0.42]);
  /* 45-1：星星（夜晚固定 4 顆） */
  if (DAYLIGHT.night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [stx, soy, sr] of [[3.1, -WALL_H + 75, 1.6], [4.6, -WALL_H + 140, 1.3], [5.4, -WALL_H + 100, 1.5], [3.7, -WALL_H + 160, 1.2]]) {
      const [px, py] = P(stx, 0, soy);
      ctx.beginPath(); ctx.arc(px, py, sr, 0, Math.PI * 2); ctx.fill();
    }
  }
  /* 太陽 / 月亮（夜晚 c.sun 為月色） */
  const [sx, sy] = P(3.4, 0, -WALL_H + 106);
  ctx.fillStyle = c.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
  /* 小雲（夜晚變淡；多雲/下雨轉灰＋加一組） */
  ctx.fillStyle = DAYLIGHT.night ? 'rgba(190,200,225,0.5)' : (DAYLIGHT.w !== 'sunny' ? 'rgba(150,165,182,0.9)' : 'rgba(255,255,255,0.9)');
  const [cx1, cy1] = P(4.9, 0, -WALL_H + 81);
  ellipse(ctx, cx1, cy1, 15, 8);
  ellipse(ctx, cx1 + 11, cy1 - 4, 10, 6);
  if (DAYLIGHT.w !== 'sunny') {
    const [cx2, cy2] = P(3.5, 0, -WALL_H + 150);
    ellipse(ctx, cx2, cy2, 14, 7);
    ellipse(ctx, cx2 + 10, cy2 - 4, 9, 5);
  }
  /* 45-1：雨絲（下雨：clip 到窗玻璃內，隨 Game.t 動畫） */
  if (DAYLIGHT.rain) {
    ctx.save();
    ctx.beginPath(); /* 手動 path（不能用 poly——它会 fill 蓋掉天空） */
    ctx.moveTo(wx0 + in0, wy0 + in0 * 0.42);
    ctx.lineTo(wx1 - in0, wy1 - in0 * 0.42);
    ctx.lineTo(wx2 - in0, wy2 - in0 * 0.42);
    ctx.lineTo(wx3 + in0, wy3 + in0 * 0.42);
    ctx.closePath();
    ctx.clip();
    const rxs = [wx0, wx1, wx2, wx3], rys = [wy0, wy1, wy2, wy3];
    const rminX = Math.min(...rxs) - 4, rmaxX = Math.max(...rxs) + 4;
    const rminY = Math.min(...rys) - 16, rmaxY = Math.max(...rys) + 4;
    ctx.strokeStyle = 'rgba(205,228,255,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const sp = 55 + (i % 3) * 25;
      const bx = rminX + ((i * 53.7 + 20) % (rmaxX - rminX));
      const by = rminY + ((Game.t * sp + i * 61) % (rmaxY - rminY));
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 2, by + 9); ctx.stroke();
    }
    ctx.restore();
  }
  /* 窗框十字 */
  ctx.strokeStyle = c.windowFrame;
  ctx.lineWidth = 6;
  const [mx0, my0] = P(4.2, 0, bot), [mx1, my1] = P(4.2, 0, top);
  ctx.beginPath(); ctx.moveTo(mx0, my0); ctx.lineTo(mx1, my1); ctx.stroke();
  const [my0a, my0b] = [bot, top];
  const [hz0, hz1] = P(w0, 0, (bot + top) / 2), [hz2, hz3] = P(w1, 0, (bot + top) / 2);
  ctx.beginPath(); ctx.moveTo(hz0, hz1); ctx.lineTo(hz2, hz3); ctx.stroke();
  /* 窗台 */
  ctx.fillStyle = c.baseboard;
  const [sb0, sb1] = P(w0 - 0.15, 0, bot), [sb2, sb3] = P(w1 + 0.15, 0, bot);
  ctx.beginPath();
  ctx.moveTo(sb0, sb1); ctx.lineTo(sb2, sb3);
  ctx.lineTo(sb2, sb3 + 10); ctx.lineTo(sb0, sb1 + 10);
  ctx.closePath();
  ctx.fill();

  /* 小愛心畫框 */
  const [hx, hy] = P(7.6, 0, -WALL_H + 132);
  ctx.fillStyle = c.windowFrame;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(0.265);
  ctx.fillRect(-16, -21, 32, 42);
  ctx.fillStyle = '#FF8FB2';
  drawHeartPath(ctx, 0, 0, 11);
  ctx.fill();
  ctx.restore();
}

/* 左後牆（沿 tx=0，從 P(0,0) 到 P(0,N)）：門在這面 */
function drawWallB(ctx) {
  const c = C_ROOM;
  const wallC = roomWallTint || c.wall;
  const [ax, ay] = P(0, 0), [bx, by] = P(0, N);
  ctx.fillStyle = wallC;
  ctx.beginPath();
  ctx.moveTo(ax, ay - WALL_H); ctx.lineTo(bx, by - WALL_H);
  ctx.lineTo(bx, by); ctx.lineTo(ax, ay);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.wallTop;
  ctx.beginPath();
  ctx.moveTo(ax, ay - WALL_H); ctx.lineTo(bx, by - WALL_H);
  ctx.lineTo(bx, by - WALL_H + 14); ctx.lineTo(ax, ay - WALL_H + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.baseboard;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 14); ctx.lineTo(bx, by - 14);
  ctx.lineTo(bx, by); ctx.lineTo(ax, ay);
  ctx.closePath();
  ctx.fill();

  /* 門（ty 6.2~8.2） */
  const d0 = 6.2, d1 = 8.2, doorH = 168;
  const [dx0, dy0] = P(0, d0, 0), [dx1, dy1] = P(0, d1, 0);
  /* 門框 */
  ctx.fillStyle = c.doorFrame;
  ctx.beginPath();
  ctx.moveTo(dx0, dy0 - doorH - 12); ctx.lineTo(dx1, dy1 - doorH - 12);
  ctx.lineTo(dx1, dy1); ctx.lineTo(dx0, dy0);
  ctx.closePath();
  ctx.fill();
  /* 門板 */
  ctx.fillStyle = c.door;
  const m = 9;
  ctx.beginPath();
  ctx.moveTo(dx0 + m, dy0 - doorH); ctx.lineTo(dx1 - m, dy1 - doorH);
  ctx.lineTo(dx1 - m, dy1 - 2); ctx.lineTo(dx0 + m, dy0 - 2);
  ctx.closePath();
  ctx.fill();
  /* 門上的小窗 + 把手 */
  const [px, py] = P(0, 7.2, -doorH + 44);
  ctx.fillStyle = c.doorFrame;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.265);
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const [kx, ky] = P(0, 7.85, -doorH * 0.42);
  ctx.fillStyle = '#FFD98A';
  ellipse(ctx, kx, ky, 4.5, 4.5);
  /* 門檻小地毯 */
  const [rx0, ry0] = P(0.15, d0 + 0.15, 2), [rx1, ry1] = P(0.15, d1 - 0.15, 2);
  ctx.fillStyle = 'rgba(255,182,205,0.85)';
  ctx.beginPath();
  ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1);
  ctx.lineTo(rx1 - 14, ry1 + 8); ctx.lineTo(rx0 - 14, ry0 + 8);
  ctx.closePath();
  ctx.fill();
}

function poly(ctx, ...pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}
function drawHeartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.5, y - s * 1.1, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s, y - s * 0.5, x, y + s * 0.35);
  ctx.closePath();
}

/* ══════════ 家具：床 ══════════ */
const BED = { id: 'bed', name: '床', w: 2, d: 1, h: 26 };

function drawBed(ctx, tx, ty, o = {}) {
  const { w, d, h } = BED;
  const A = P(tx, ty, -h), B = P(tx + w, ty, -h), C2 = P(tx + w, ty + d, -h), D = P(tx, ty + d, -h);
  const A0 = P(tx, ty), B0 = P(tx + w, ty), C0 = P(tx + w, ty + d), D0 = P(tx, ty + d);

  const savedAlpha = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;

  /* 側面（29-2b：依螢幕最底角選兩個可見面，旋轉安全；長邊 AB/CD 深色、端頭 BC/DA 淺色）*/
  const longC = o.tint === 'bad' ? '#DE8794' : '#E2AE7C';
  const endC = o.tint === 'bad' ? '#E89AA6' : '#F0C08F';
  const T = [A, B, C2, D], Bt = [A0, B0, C0, D0];
  let bi = 0; for (let i = 1; i < 4; i++) if (T[i][1] > T[bi][1]) bi = i;
  for (const f of [bi, (bi + 3) % 4]) {
    const a = T[f], b = T[(f + 1) % 4], a0 = Bt[f], b0 = Bt[(f + 1) % 4];
    ctx.fillStyle = (f === 0 || f === 2) ? longC : endC;
    poly(ctx, a0, b0, b, a);
  }

  /* 床面 */
  ctx.fillStyle = o.tint === 'bad' ? '#F3B7C1' : '#FFF6E9';
  poly(ctx, [A[0], A[1]], [B[0], B[1]], [C2[0], C2[1]], [D[0], D[1]]);

  if (!o.ghost) {
    /* 被單（靠 B/C 那側 62%） */
    const s = 0.38;
    const E1 = [lerp(A[0], B[0], s), lerp(A[1], B[1], s)];
    const E2 = [lerp(D[0], C2[0], s), lerp(D[1], C2[1], s)];
    ctx.fillStyle = '#FFC2D4';
    poly(ctx, [E1[0], E1[1]], [B[0], B[1]], [C2[0], C2[1]], [E2[0], E2[1]]);
    ctx.strokeStyle = 'rgba(240,98,146,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(E1[0], E1[1]); ctx.lineTo(E2[0], E2[1]); ctx.stroke();
    /* 小愛心在被單上 */
    const [hxx, hyy] = P(tx + 1.45, ty + 0.5, -h);
    ctx.fillStyle = '#FF8FB2';
    drawHeartPath(ctx, hxx, hyy, 6);
    ctx.fill();
    /* 枕頭 */
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#F2D5DE';
    ctx.lineWidth = 2;
    const p0 = 0.06, p1 = 0.26;
    const F1 = [lerp(A[0], B[0], p0), lerp(A[1], B[1], p0)];
    const F2 = [lerp(A[0], B[0], p1), lerp(A[1], B[1], p1)];
    const F3 = [lerp(D[0], C2[0], p1), lerp(D[1], C2[1], p1)];
    const F4 = [lerp(D[0], C2[0], p0), lerp(D[1], C2[1], p0)];
    ctx.beginPath();
    ctx.moveTo(F1[0], F1[1]); ctx.lineTo(F2[0], F2[1]); ctx.lineTo(F3[0], F3[1]); ctx.lineTo(F4[0], F4[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    /* 床沿高光 */
    ctx.strokeStyle = 'rgba(122,82,54,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C2[0], C2[1]); ctx.lineTo(D[0], D[1]);
    ctx.closePath();
    ctx.stroke();
  }

  if (o.ghost) {
    /* 有效範圍提示 */
    ctx.globalAlpha *= 0.25;
    ctx.fillStyle = o.tint === 'bad' ? '#E05A6A' : '#58C27D';
    const g0 = P(tx, ty), g1 = P(tx + w, ty), g2 = P(tx + w, ty + d), g3 = P(tx, ty + d);
    poly(ctx, [g0[0], g0[1]], [g1[0], g1[1]], [g2[0], g2[1]], [g3[0], g3[1]]);
  }
  ctx.globalAlpha = savedAlpha;
}

/* 家具佔用格 */
function bedTiles(tx, ty) {
  const out = [];
  for (let dx = 0; dx < BED.w; dx++)
    for (let dy = 0; dy < BED.d; dy++)
      out.push([Math.floor(tx) + dx, Math.floor(ty) + dy]);
  return out;
}

/* ══════════ 建造系統：目錄、放置、家具繪製 ══════════ */

/* 房間換色（0＝原色） */
const WALL_TINTS = [null, '#FCE4EC', '#DDEEF9', '#E5F2DF', '#FBF0CE'];
const FLOOR_TINTS = [null, '#FBE3EA', '#E7F0F8', '#ECF3E3', '#F9EFD0'];
let roomWallTint = null, roomFloorTint = null;
function setRoomTints(w, f) {
  roomWallTint = WALL_TINTS[w] || null;
  roomFloorTint = FLOOR_TINTS[f] || null;
}

/* 等距箱子（顶面＋前右面＋前左面）：h0/h1 為離地高度 */
function isoBox(ctx, tx, ty, w, d, h0, h1, opt = {}) {
  const { top = '#FFF6E9', right = '#F0C08F', left = '#E2AE7C', stroke = INK, lw = 3 } = opt;
  const A = P(tx, ty, -h1), B = P(tx + w, ty, -h1), C = P(tx + w, ty + d, -h1), D = P(tx, ty + d, -h1);
  const A0 = P(tx, ty, -h0), B0 = P(tx + w, ty, -h0), C0 = P(tx + w, ty + d, -h0), D0 = P(tx, ty + d, -h0);
  /* 29-2b：依螢幕位置找出兩個「前面」（與菱形最底角相鄰的兩邊），90° 旋轉時也能畫對側面 */
  const T = [A, B, C, D], Bt = [A0, B0, C0, D0];
  let bi = 0; for (let i = 1; i < 4; i++) if (T[i][1] > T[bi][1]) bi = i;
  const midX = (A[0] + B[0] + C[0] + D[0]) / 4;
  for (const k of [(bi + 3) % 4, (bi + 1) % 4]) {
    ctx.fillStyle = (T[k][0] + T[bi][0]) / 2 > midX ? right : left;
    poly(ctx, T[k], T[bi], Bt[bi], Bt[k]);
  }
  ctx.fillStyle = top;
  poly(ctx, A, B, C, D);
  if (stroke) {
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
    poly(ctx, A, B, C, D);
    ctx.stroke();
    ctx.beginPath();
    for (const k of [bi, (bi + 1) % 4, (bi + 3) % 4]) { ctx.moveTo(Bt[k][0], Bt[k][1]); ctx.lineTo(T[k][0], T[k][1]); }
    ctx.stroke();
  }
}

/* 立面空間：which='tx' → +tx 面（B-C 邊，朝前右）；'ty' → +ty 面（D-C 邊，朝前左）。
   進入後用 2D 座標繪製（x 沿面向右、y 向下），自動帶上等距斜度。
   29-2b：w/d 為物品尺寸（'tx' 面原點在 B=(tx+w,ty)；'ty' 面原點在 D=(tx,ty+1)）；
   旋轉時對應到另一個「朝向鏡頭」的邊繼續顯示（避免內容畫到隱面） */
function faceSpace(ctx, tx, ty, h, which, w = 1, d = 1) {
  let px, py, ux, uy;
  if (!ROT_FN) {
    if (which === 'tx') { [px, py] = P(tx + w, ty, -h); ux = -0.8944; uy = 0.4472; } /* B→C */
    else { [px, py] = P(tx, ty + 1, -h); ux = 0.8944; uy = 0.4472; }                 /* D→C */
  } else if (which === 'tx') {
    [px, py] = P(tx + w, ty + 1, -h); ux = 0.8944; uy = 0.4472;   /* 旋轉後 → 前左窄面（原點 f(tx+w,ty+1)）*/
  } else {
    [px, py] = P(tx, ty, -h); ux = -0.8944; uy = 0.4472;          /* 旋轉後 → 前右長面（原點 f(tx,ty)）*/
  }
  ctx.transform(ux, uy, 0, 1, px, py);
}

/* 幽靈放置足跡提示 */
function ghostFootprint(ctx, tx, ty, w, d, o) {
  ctx.globalAlpha *= 0.25;
  ctx.fillStyle = o.tint === 'bad' ? '#E05A6A' : '#58C27D';
  const g0 = P(tx, ty), g1 = P(tx + w, ty), g2 = P(tx + w, ty + d), g3 = P(tx, ty + d);
  poly(ctx, [g0[0], g0[1]], [g1[0], g1[1]], [g2[0], g2[1]], [g3[0], g3[1]]);
}

/* ── 家具：書桌 ── */
function drawDesk(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx + 0.12, ty + 0.18, 0.3, 0.64, 0, 21, { top: '#E2AE7C', right: '#D8A26F', left: '#C8905C' });
  isoBox(ctx, tx + 1.58, ty + 0.18, 0.3, 0.64, 0, 21, { top: '#E2AE7C', right: '#D8A26F', left: '#C8905C' });
  isoBox(ctx, tx, ty, 2, 1, 21, 26, { top: '#FBE3BC', right: '#E9C28F', left: '#DBB27E' });
  if (!o.ghost) {
    isoBox(ctx, tx + 0.32, ty + 0.22, 0.5, 0.5, 26, 29.5, { top: '#FF9FBE', right: '#F287A9', left: '#E27399', lw: 2 });
    isoBox(ctx, tx + 1.28, ty + 0.28, 0.36, 0.36, 26, 33, { top: '#BFE3F2', right: '#A8D8EC', left: '#93CBDF', lw: 2 });
    ctx.fillStyle = '#FF8FB2';
    const [hx, hy] = P(tx + 1.46, ty + 0.46, -33.5);
    drawHeartPath(ctx, hx, hy, 3.4);
    ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：椅子 ── */
function drawChair(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 靠背（後側直板） */
  const b1 = P(tx + 0.12, ty + 0.08, -42), b2 = P(tx + 0.88, ty + 0.08, -42);
  const b3 = P(tx + 0.88, ty + 0.08, -17), b4 = P(tx + 0.12, ty + 0.08, -17);
  ctx.fillStyle = o.tint === 'bad' ? '#DE8794' : '#FF9FBE';
  poly(ctx, [b1[0], b1[1]], [b2[0], b2[1]], [b3[0], b3[1]], [b4[0], b4[1]]);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  ctx.stroke();
  /* 四腳 */
  for (const [lx, lz] of [[0.12, 0.14], [0.74, 0.14], [0.12, 0.72], [0.74, 0.72]]) {
    isoBox(ctx, tx + lx, ty + lz, 0.12, 0.12, 0, 15, { top: '#E2AE7C', right: '#D8A26F', left: '#C8905C', lw: 1.6 });
  }
  /* 坐墊 */
  isoBox(ctx, tx + 0.06, ty + 0.1, 0.88, 0.84, 14, 18, { top: '#FFD3E0', right: '#F5A9C2', left: '#EA94B0' });
  if (!o.ghost) {
    ctx.fillStyle = '#FF8FB2';
    const [hx, hy] = P(tx + 0.5, ty + 0.52, -18.5);
    drawHeartPath(ctx, hx, hy, 3.2);
    ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：沙發 ── */
function drawSofa(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 底座 */
  isoBox(ctx, tx, ty, 2, 1, 0, 13, { top: '#F5A9C3', right: bad ? '#DE8794' : '#E88FAC', left: bad ? '#D47A88' : '#D97B9A' });
  /* 後背 */
  isoBox(ctx, tx, ty, 2, 0.42, 0, 32, { top: '#F7B7CC', right: bad ? '#DE8794' : '#E88FAC', left: bad ? '#D47A88' : '#D97B9A' });
  /* 坐墊 ×2 */
  isoBox(ctx, tx + 0.1, ty + 0.42, 0.84, 0.52, 13, 19, { top: '#FFD3E0', right: '#F5A9C2', left: '#EA94B0', lw: 2 });
  isoBox(ctx, tx + 1.06, ty + 0.42, 0.84, 0.52, 13, 19, { top: '#FFD3E0', right: '#F5A9C2', left: '#EA94B0', lw: 2 });
  /* 扶手 ×2 */
  isoBox(ctx, tx - 0.06, ty + 0.3, 0.3, 0.64, 13, 27, { top: '#FFD3E0', right: '#F5A9C2', left: '#EA94B0' });
  isoBox(ctx, tx + 1.76, ty + 0.3, 0.3, 0.64, 13, 27, { top: '#FFD3E0', right: '#F5A9C2', left: '#EA94B0' });
  if (!o.ghost) {
    ctx.fillStyle = '#FF8FB2';
    const [hx, hy] = P(tx + 0.52, ty + 0.68, -19.5);
    drawHeartPath(ctx, hx, hy, 3.4);
    ctx.fill();
    const [hx2, hy2] = P(tx + 1.48, ty + 0.68, -19.5);
    drawHeartPath(ctx, hx2, hy2, 3.4);
    ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：書架 ── */
function drawShelf(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx, ty, 1, 1, 0, 58, { top: '#F0C08F', right: '#E2AE7C', left: '#D8A26F' });
  if (!o.ghost) {
    /* 前右面：書格 ×2 + 小書本 */
    ctx.save();
    faceSpace(ctx, tx, ty, 58, 'tx', 1, 1);
    const W = 35.78; /* 1 格 ≈ 35.8px */
    ctx.fillStyle = '#FFF6E9';
    ctx.fillRect(3, 8, W - 6, 20);
    ctx.fillRect(3, 32, W - 6, 20);
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.strokeRect(3, 8, W - 6, 20);
    ctx.strokeRect(3, 32, W - 6, 20);
    const books = ['#FF8FB2', '#7EC8E3', '#FFD98A', '#9F8FEF', '#7BC8A4'];
    for (let r = 0; r < 2; r++) {
      const y0 = 8 + r * 24;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = books[(i + r * 2) % books.length];
        ctx.fillRect(6 + i * 7, y0 + 20 - 14 - ((i * 13 + r * 7) % 5), 5, 14 + ((i * 13 + r * 7) % 5));
      }
    }
    ctx.restore();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：五斗櫃 ── */
function drawDresser(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  isoBox(ctx, tx, ty, 1, 1, 0, 44, { top: '#FBE3BC', right: bad ? '#DE8794' : '#EFC99A', left: bad ? '#D47A88' : '#E2B483' });
  if (!o.ghost) {
    ctx.save();
    faceSpace(ctx, tx, ty, 44, 'ty', 1, 1);
    const W = 35.78;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let r = 0; r < 3; r++) {
      ctx.strokeRect(4, 5 + r * 13, W - 8, 10);
      ctx.fillStyle = '#B98A5C';
      ctx.beginPath();
      ctx.arc(W / 2, 10 + r * 13, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    /* 頂上小盆栽 */
    isoBox(ctx, tx + 0.32, ty + 0.24, 0.3, 0.3, 44, 48, { top: '#D98E6A', right: '#C97E5B', left: '#B96E4C', lw: 1.6 });
    ctx.fillStyle = '#7BC8A4';
    const [cx, cy] = P(tx + 0.47, ty + 0.39, -48);
    ellipse(ctx, cx, cy - 4, 5, 6);
    ellipse(ctx, cx - 4, cy - 1, 3.4, 4);
    ellipse(ctx, cx + 4, cy - 1, 3.4, 4);
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：落地燈 ── */
function drawLamp(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const c = P(tx + 0.5, ty + 0.5);
  /* 底座 */
  ctx.fillStyle = '#D98E6A';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(c[0], c[1] - 2, 12, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  /* 燈杆 */
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c[0], c[1] - 3); ctx.lineTo(c[0], c[1] - 58); ctx.stroke();
  /* 光暈 */
  ctx.fillStyle = 'rgba(255,217,138,0.30)';
  ctx.beginPath(); ctx.ellipse(c[0], c[1] - 44, 22, 20, 0, 0, Math.PI * 2); ctx.fill();
  /* 燈罩 */
  ctx.fillStyle = o.tint === 'bad' ? '#DE8794' : '#FFD98A';
  ctx.beginPath();
  ctx.moveTo(c[0] - 17, c[1] - 56);
  ctx.quadraticCurveTo(c[0], c[1] - 62, c[0] + 17, c[1] - 56);
  ctx.lineTo(c[0] + 11, c[1] - 78);
  ctx.quadraticCurveTo(c[0], c[1] - 83, c[0] - 11, c[1] - 78);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
  /* 燈罩頂緣 */
  ctx.fillStyle = '#FFF3D6';
  ctx.beginPath(); ctx.ellipse(c[0], c[1] - 78, 11, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 家具：直立式鋼琴 ── */
function drawPiano(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 琴身 */
  isoBox(ctx, tx, ty, 2, 1, 0, 52, { top: '#F7B7CC', right: bad ? '#DE8794' : '#EFA0BC', left: bad ? '#D47A88' : '#E28BA9' });
  /* 琴鍵（前左面下緣） */
  ctx.save();
  faceSpace(ctx, tx, ty, 52, 'ty', 2, 1);
  const W = 71.56;
  ctx.fillStyle = '#2E2018';
  ctx.fillRect(6, 34, W - 12, 11);
  ctx.fillStyle = '#FFF8EC';
  for (let i = 0; i < 9; i++) ctx.fillRect(8 + i * 7, 36, 4.6, 8);
  ctx.restore();
  /* 琴頂蓋板 */
  isoBox(ctx, tx - 0.05, ty - 0.04, 2.1, 1.08, 52, 56, { top: '#FFF0F6', right: '#F5A9C2', left: '#EA94B0' });
  if (!o.ghost) {
    ctx.fillStyle = '#FF8FB2';
    const [hx, hy] = P(tx + 1, ty + 0.5, -40);
    drawHeartPath(ctx, hx, hy, 5);
    ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：盆栽 ── */
function drawPlant(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx + 0.3, ty + 0.3, 0.4, 0.4, 0, 14, { top: '#EDB289', right: o.tint === 'bad' ? '#DE8794' : '#DE9C6C', left: o.tint === 'bad' ? '#D47A88' : '#C98A58', lw: 2.4 });
  const [bx, by] = P(tx + 0.5, ty + 0.5, -13);
  const leaf = (ang, len, wid, col) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, -len * 0.55, 0, -len);
    ctx.quadraticCurveTo(-wid, -len * 0.55, 0, 0);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  };
  leaf(-0.62, 30, 8, '#8CCB7E');
  leaf(0.62, 30, 8, '#8CCB7E');
  leaf(-0.3, 38, 8.5, '#79BE6C');
  leaf(0.3, 38, 8.5, '#79BE6C');
  leaf(0, 44, 9, '#9AD88B');
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：花瓶 ── */
function drawVase(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const [cx, cy] = P(tx + 0.5, ty + 0.5, -17);
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy + 17);
  ctx.bezierCurveTo(cx - 12, cy + 10, cx - 11, cy - 4, cx - 3.5, cy - 12);
  ctx.lineTo(cx - 4.5, cy - 16);
  ctx.lineTo(cx + 4.5, cy - 16);
  ctx.lineTo(cx + 3.5, cy - 12);
  ctx.bezierCurveTo(cx + 11, cy - 4, cx + 12, cy + 10, cx + 4, cy + 17);
  ctx.closePath();
  ctx.fillStyle = o.tint === 'bad' ? '#DE8794' : '#A9D3E8';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy - 16, 4.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7FB8D4';
  ctx.fill(); ctx.stroke();
  if (!o.ghost) {
    ctx.fillStyle = '#FFF6E9';
    for (const [dx, dy, r] of [[-5, 2, 1.7], [5, 6, 1.7], [0, -6, 1.7], [-6, -8, 1.4], [6, -3, 1.4]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#B08D5F'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx - 1, cy - 16); ctx.quadraticCurveTo(cx - 5, cy - 26, cx - 3, cy - 31); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 2, cy - 16); ctx.quadraticCurveTo(cx + 6, cy - 25, cx + 4, cy - 30); ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.beginPath(); ctx.arc(cx - 3, cy - 32, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4, cy - 31, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：黑板（第二十九輪 29-2：家具課解鎖；2x1 立式黑板，粉筆塗鴉） ── */
function drawBoard(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const w = 2, d = 1; /* 29-2：尺寸常數（旋轉由 ROT_FN 處理）*/
  const wood = bad ? '#DE8794' : '#B57C42', woodDk = bad ? '#D47A88' : '#9A6430';
  /* 四腳（h12） */
  for (const [lx, ly] of [[0.1, 0.1], [1.6, 0.1], [0.1, 0.6], [1.6, 0.6]])
    isoBox(ctx, tx + lx, ty + ly, 0.2, 0.2, 0, 12, { top: woodDk, right: wood, left: wood, stroke: INK, lw: 2 });
  /* 板身（木框，h12~46） */
  isoBox(ctx, tx, ty, 2, 1, 12, 46, { top: woodDk, right: wood, left: wood, stroke: INK, lw: 2.5 });
  /* 綠色板面（29-2b：永遠畫在「朝向鏡頭的長邊」——rot0=前左 D-C、rot1=前右——旋轉後仍可見；內縮 0.14 格為木框）*/
  const cs = [P(tx, ty, -44), P(tx + w, ty, -44), P(tx + w, ty + 1, -44), P(tx, ty + 1, -44)];
  let bi = 0; for (let i = 1; i < 4; i++) if (cs[i][1] > cs[bi][1]) bi = i;
  const e1 = (bi + 3) % 4, e2 = (bi + 1) % 4;
  const L1 = Math.hypot(cs[e1][0] - cs[bi][0], cs[e1][1] - cs[bi][1]);
  const L2 = Math.hypot(cs[e2][0] - cs[bi][0], cs[e2][1] - cs[bi][1]);
  let p1 = L1 > L2 ? cs[e1] : cs[bi], p2 = L1 > L2 ? cs[bi] : cs[e2];
  if (p1[0] > p2[0]) [p1, p2] = [p2, p1]; /* 內容左→右閱讀 */
  const eL = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const ux = (p2[0] - p1[0]) / eL, uy = (p2[1] - p1[1]) / eL, inset = 0.14 * 35.78;
  const g1 = [p1[0] + ux * inset, p1[1] + uy * inset], g2 = [p2[0] - ux * inset, p2[1] - uy * inset];
  const g3 = [g2[0], g2[1] + 30], g4 = [g1[0], g1[1] + 30];
  ctx.fillStyle = bad ? '#C98F9B' : '#5E8C6A';
  poly(ctx, g1, g2, g3, g4);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(g1[0], g1[1]); ctx.lineTo(g2[0], g2[1]); ctx.lineTo(g3[0], g3[1]); ctx.lineTo(g4[0], g4[1]); ctx.closePath();
  ctx.stroke();
  /* 粉筆塗鴉（板面 local 座標：x 沿板面長邊、y 向下；local 寬 L≈61.5、高 30） */
  const L = Math.hypot(g2[0] - g1[0], g2[1] - g1[1]);
  ctx.save();
  ctx.transform((g2[0] - g1[0]) / L, (g2[1] - g1[1]) / L, 0, 1, g1[0], g1[1]);
  const chalk = '#FFF6E9';
  ctx.strokeStyle = chalk; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  /* 「A+」 */
  ctx.beginPath();
  ctx.moveTo(L * 0.10, 20); ctx.lineTo(L * 0.155, 5); ctx.lineTo(L * 0.21, 20);
  ctx.moveTo(L * 0.132, 15); ctx.lineTo(L * 0.178, 15);
  ctx.moveTo(L * 0.29, 7); ctx.lineTo(L * 0.29, 19);
  ctx.moveTo(L * 0.24, 13); ctx.lineTo(L * 0.34, 13);
  ctx.stroke();
  /* 波浪線 */
  ctx.beginPath();
  ctx.moveTo(L * 0.44, 10);
  ctx.quadraticCurveTo(L * 0.52, 16, L * 0.60, 10);
  ctx.quadraticCurveTo(L * 0.68, 4, L * 0.76, 10);
  ctx.stroke();
  /* 小愛心 */
  ctx.fillStyle = chalk;
  drawHeartPath(ctx, L * 0.17, 23.5, 3.5);
  ctx.fill();
  /* 小太陽 */
  ctx.beginPath(); ctx.arc(L * 0.72, 21, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const an = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(L * 0.72 + Math.cos(an) * 4, 21 + Math.sin(an) * 4);
    ctx.lineTo(L * 0.72 + Math.cos(an) * 6, 21 + Math.sin(an) * 6);
    ctx.stroke();
  }
  /* 粉筆槽 + 粉筆 */
  ctx.fillStyle = woodDk;
  ctx.fillRect(L * 0.05, 27, L * 0.9, 3);
  ctx.fillStyle = chalk;
  ctx.fillRect(L * 0.30, 24.5, 5, 2.8);
  ctx.fillStyle = bad ? '#DE8794' : '#F3B8C6';
  ctx.fillRect(L * 0.55, 24.5, 5, 2.8);
  ctx.restore();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：泰迪熊 ── */
function drawTeddy(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const fur = bad ? '#DE8794' : '#D9A066', furL = bad ? '#F2B4C0' : '#F0D5B0';
  const [cx, cy] = P(tx + 0.5, ty + 0.5, -10);
  ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * 6.5, cy + 6, 4.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + s * 6.5, cy + 6.5, 2.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = furL; ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(cx, cy, 10, 8.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy + 2, 5.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = furL; ctx.fill();
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * 10, cy - 3, 3.8, 5, s * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
  }
  const [hx, hy] = P(tx + 0.5, ty + 0.5, -22);
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(hx + s * 6, hy - 6.5, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + s * 6, hy - 6.5, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = furL; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2);
  ctx.fillStyle = fur; ctx.fill(); ctx.stroke();
  if (!o.ghost) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(hx - 2.8, hy - 1.5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 2.8, hy - 1.5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx, hy + 2.2, 3, 2.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = furL; ctx.fill();
    ctx.beginPath(); ctx.arc(hx, hy + 1.6, 1, 0, Math.PI * 2);
    ctx.fillStyle = INK; ctx.fill();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(hx, hy + 3, 1.6, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：氣球 ── */
function drawBalloon(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const [bx, by] = P(tx + 0.5, ty + 0.5, -68);
  const [sx, sy] = P(tx + 0.5, ty + 0.5, 0);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(sx, sy);
  ctx.bezierCurveTo(sx - 5, sy - 20, sx + 5, sy - 42, bx, by + 13);
  ctx.stroke();
  ctx.beginPath(); ctx.ellipse(bx, by, 12.5, 14, 0, 0, Math.PI * 2);
  ctx.fillStyle = o.tint === 'bad' ? '#DE8794' : '#FF9FBE';
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 3, by + 13); ctx.lineTo(bx + 3, by + 13); ctx.lineTo(bx, by + 17);
  ctx.closePath();
  ctx.fillStyle = o.tint === 'bad' ? '#D47A88' : '#F27DA4';
  ctx.fill(); ctx.stroke();
  if (!o.ghost) {
    ctx.beginPath(); ctx.ellipse(bx - 4.5, by - 5.5, 3, 4.2, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.fillStyle = '#FFF0F5';
    drawHeartPath(ctx, bx + 1.5, by + 0.5, 4.5);
    ctx.fill();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 地飾：地毯（貼地層） ── */
function drawRug(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  isoBox(ctx, tx + 0.08, ty + 0.08, 1.84, 1.84, 0, 4, {
    top: bad ? '#E3AEBB' : '#CDE8D5',
    right: bad ? '#DE8794' : '#AFCFBB',
    left: bad ? '#D47A88' : '#9FC0AB',
    stroke: null,
  });
  const i0 = 0.34;
  const r0 = P(tx + i0, ty + i0, -4), r1 = P(tx + 2 - i0, ty + i0, -4), r2 = P(tx + 2 - i0, ty + 2 - i0, -4), r3 = P(tx + i0, ty + 2 - i0, -4);
  ctx.strokeStyle = bad ? '#C96A7A' : '#8FBCA4'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.lineTo(r3[0], r3[1]);
  ctx.closePath(); ctx.stroke();
  if (!o.ghost) {
    ctx.fillStyle = bad ? '#E05A6A' : '#7FB89A';
    const [hx, hy] = P(tx + 1, ty + 1, -4.5);
    drawHeartPath(ctx, hx, hy, 5);
    ctx.fill();
    for (const [dx, dy] of [[0.55, 0.55], [1.45, 0.55], [0.55, 1.45], [1.45, 1.45]]) {
      const [px, py] = P(tx + dx, ty + dy, -4);
      ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 2, o);
  ctx.globalAlpha = saved;
}

/* ── 地飾：門墊（貼地層） ── */
function drawDoormat(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  isoBox(ctx, tx + 0.1, ty + 0.1, 0.8, 0.8, 0, 2.5, {
    top: bad ? '#E3AEBB' : '#EBCFA4',
    right: bad ? '#DE8794' : '#D8B586',
    left: bad ? '#D47A88' : '#C7A26F',
    lw: 2.2,
  });
  ctx.strokeStyle = bad ? '#C96A7A' : '#B08D5F'; ctx.lineWidth = 1.6;
  for (const k of [0.32, 0.5, 0.68]) {
    const a = P(tx + 0.2, ty + k, -2.5), b = P(tx + 0.8, ty + k, -2.5);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 地飾：地板貼（貼地層） ── */
function drawDecal(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const d0 = P(tx + 0.16, ty + 0.16), d1 = P(tx + 0.84, ty + 0.16), d2 = P(tx + 0.84, ty + 0.84), d3 = P(tx + 0.16, ty + 0.84);
  ctx.strokeStyle = bad ? '#E05A6A' : '#F0A9C2'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.lineTo(d2[0], d2[1]); ctx.lineTo(d3[0], d3[1]); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = bad ? '#E05A6A' : '#FF9FBE';
  const [hx, hy] = P(tx + 0.5, ty + 0.5, -1);
  drawHeartPath(ctx, hx, hy, 4.5);
  ctx.fill();
  if (!o.ghost) {
    ctx.fillStyle = '#FFC9D8';
    for (const [dx, dy] of [[0.5, 0.3], [0.5, 0.7], [0.3, 0.5], [0.7, 0.5]]) {
      const [px, py] = P(tx + dx, ty + dy, -0.5);
      ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 地飾：小花叢 ── */
function drawFlower(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const blooms = [
    { x: 0.32, y: 0.62, h: 10, c: bad ? '#E3AEBB' : '#FFD3E0' },
    { x: 0.58, y: 0.34, h: 14, c: bad ? '#E3AEBB' : '#CDB7F0' },
    { x: 0.5, y: 0.72, h: 8, c: bad ? '#E3AEBB' : '#FFE3B8' },
  ];
  for (const b of blooms) {
    const [bx, by] = P(tx + b.x, ty + b.y, 0);
    const [tx2, ty2] = P(tx + b.x, ty + b.y, -b.h);
    ctx.strokeStyle = bad ? '#C96A7A' : '#7FB89A'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 2, by - b.h * 0.6, tx2, ty2); ctx.stroke();
    if (!o.ghost) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath(); ctx.arc(tx2 + Math.cos(a) * 3.4, ty2 + Math.sin(a) * 3.4, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = b.c; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(tx2, ty2, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFD166'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(tx2, ty2, 2, 0, Math.PI * 2); ctx.stroke();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 第十四輪c：節慶地面裝飾（tab:'fest' 🎉 頁；onFurn＝可放家具上，重用 11b surfaceHAt/drawLifted） ── */

/* 生日蛋糕（onFurn） */
function drawCake(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const [cx, cy] = P(tx + 0.5, ty + 0.5, 0);
  /* 盤子 */
  ctx.beginPath(); ctx.ellipse(cx, cy - 1.5, 15.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = bad ? '#E7B9C3' : '#FFFFFF'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  /* 下層 / 上層 */
  isoBox(ctx, tx + 0.15, ty + 0.15, 0.7, 0.7, 1.5, 14, {
    top: bad ? '#E3AEBB' : '#FFD3E2', right: bad ? '#DE8794' : '#F5A9C4', left: bad ? '#D47A88' : '#E88FB0', lw: 2,
  });
  isoBox(ctx, tx + 0.26, ty + 0.26, 0.48, 0.48, 14, 24, {
    top: bad ? '#EFD6DD' : '#FFF0F5', right: bad ? '#DE8794' : '#F7BFD2', left: bad ? '#D47A88' : '#EEA3BE', lw: 2,
  });
  /* 櫻桃裝飾（下層前緣） */
  if (!o.ghost) {
    for (const [dx, dy] of [[0.32, 0.8], [0.5, 0.84], [0.68, 0.8]]) {
      const [px, py] = P(tx + dx, ty + dy, -14.5);
      ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = bad ? '#D47A88' : '#E85A6A'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  /* 蠟燭＋火苗 */
  for (const [dx, dy, c] of [
    [0.38, 0.38, bad ? '#E3AEBB' : '#F9E04E'],
    [0.56, 0.5, bad ? '#DE8794' : '#7EC8E3'],
    [0.44, 0.62, bad ? '#D47A88' : '#FF9FBE'],
  ]) {
    const [px, py] = P(tx + dx, ty + dy, -24);
    roundRectPath(ctx, px - 1.6, py - 8, 3.2, 8, 1.4);
    ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    if (!o.ghost) {
      const [fx, fy] = P(tx + dx, ty + dy, -34);
      ctx.beginPath(); ctx.ellipse(fx, fy, 2, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFC94E'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(fx, fy + 0.8, 0.9, 1.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF3C4'; ctx.fill();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 禮盒（onFurn） */
function drawGiftBox(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 盒身＋盒蓋 */
  isoBox(ctx, tx + 0.2, ty + 0.2, 0.6, 0.6, 0, 15, {
    top: bad ? '#E3AEBB' : '#F08A9A', right: bad ? '#DE8794' : '#E86A80', left: bad ? '#D47A88' : '#D95570', lw: 2,
  });
  isoBox(ctx, tx + 0.13, ty + 0.13, 0.74, 0.74, 15, 20, {
    top: bad ? '#EFD6DD' : '#F5A3B1', right: bad ? '#DE8794' : '#E87C92', left: bad ? '#D47A88' : '#DA627C', lw: 2,
  });
  /* 絲帶（頂面十字＋兩正面垂落） */
  const rb = bad ? '#E7B9C3' : '#FFD166';
  ctx.strokeStyle = rb; ctx.lineWidth = 4;
  for (const [a, b] of [
    [P(tx + 0.5, ty + 0.13, -20.5), P(tx + 0.5, ty + 0.87, -20.5)],
    [P(tx + 0.13, ty + 0.5, -20.5), P(tx + 0.87, ty + 0.5, -20.5)],
    [P(tx + 0.5, ty + 0.87, -20), P(tx + 0.5, ty + 0.87, -1)],
    [P(tx + 0.87, ty + 0.5, -20), P(tx + 0.87, ty + 0.5, -1)],
  ]) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  /* 蝴蝶結 */
  const [bx, by] = P(tx + 0.5, ty + 0.5, -22);
  ctx.fillStyle = rb; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(bx + s * 5.5, by - 2, 4.5, 3.4, s * 0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 聖誕樹 */
function drawXmasTree(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const [cx] = P(tx + 0.5, ty + 0.5, 0);
  const yAt = z => P(tx + 0.5, ty + 0.5, -z)[1];
  /* 樹幹 */
  isoBox(ctx, tx + 0.4, ty + 0.4, 0.2, 0.2, 0, 7, {
    top: bad ? '#DE8794' : '#A9744F', right: bad ? '#D47A88' : '#96653F', left: bad ? '#C96A7A' : '#83573A', lw: 1.8,
  });
  /* 三層葉片 */
  for (const t of [
    { w: 19, z0: 5, z1: 30, c: bad ? '#DE8794' : '#5FA463', seed: 41 },
    { w: 14, z0: 24, z1: 46, c: bad ? '#E3AEBB' : '#6FB573', seed: 42 },
    { w: 9, z0: 40, z1: 59, c: bad ? '#EFD6DD' : '#7FC483', seed: 43 },
  ]) {
    handShape(ctx, [[cx - t.w, yAt(t.z0)], [cx + t.w, yAt(t.z0)], [cx, yAt(t.z1)]], {
      fill: t.c, stroke: INK, lw: 2, seed: t.seed, amp: 1.8,
    });
  }
  /* 頂星（重用既有 starPath） */
  const [sx, sy] = P(tx + 0.5, ty + 0.5, -62);
  starPath(ctx, sx, sy, 7.5);
  ctx.fillStyle = bad ? '#E7B9C3' : '#FFD166'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  /* 裝飾球 */
  if (!o.ghost) {
    for (const [dx, z, c] of [[-8, 19, '#E85A6A'], [7, 17, '#FFD166'], [-4, 37, '#7EC8E3'], [3, 41, '#FF9FBE']]) {
      ctx.beginPath(); ctx.arc(cx + dx, yAt(z), 2.3, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 南瓜 */
function drawPumpkin(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const [cx, c12] = P(tx + 0.5, ty + 0.5, -12);
  ctx.lineWidth = 2.2; ctx.strokeStyle = INK;
  /* 側瓣→中央瓣 */
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * 8.5, c12, 8, 10.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = bad ? '#D47A88' : '#E0742E'; ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(cx, c12, 11.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = bad ? '#DE8794' : '#F5883C'; ctx.fill(); ctx.stroke();
  /* 瓜蒂 */
  const [sx, sy] = P(tx + 0.5, ty + 0.5, -21);
  roundRectPath(ctx, sx - 2, sy - 6, 4.4, 7, 1.6);
  ctx.fillStyle = bad ? '#DE8794' : '#7FB89A'; ctx.fill(); ctx.stroke();
  /* 表情 */
  if (!o.ghost) {
    ctx.fillStyle = '#5C3A1E';
    ctx.beginPath(); ctx.arc(cx - 4, c12 - 1.5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4, c12 - 1.5, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5C3A1E'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, c12 + 2.5, 3.2, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 紅燈籠 */
function drawLantern(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 木座 */
  isoBox(ctx, tx + 0.32, ty + 0.32, 0.36, 0.36, 0, 4, {
    top: bad ? '#DE8794' : '#C7A26F', right: bad ? '#D47A88' : '#B08D5F', left: bad ? '#C96A7A' : '#9A7A4E', lw: 1.8,
  });
  /* 燈身＋縱肋 */
  const [lx, ly] = P(tx + 0.5, ty + 0.5, -18);
  handEllipse(ctx, lx, ly, 12, 13.5, { fill: bad ? '#DE8794' : '#E84A3C', stroke: INK, lw: 2.2, seed: 7 });
  ctx.strokeStyle = bad ? '#C96A7A' : '#C93A2E'; ctx.lineWidth = 1.1;
  for (const rx of [4.5, 8.5]) {
    ctx.beginPath(); ctx.ellipse(lx, ly, rx, 13.2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  /* 上下金箍＋絨球流蘇 */
  const [tcx, tcy] = P(tx + 0.5, ty + 0.5, -31);
  ctx.fillStyle = bad ? '#E7B9C3' : '#FFD166'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(tcx, tcy, 5.5, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const [bcx, bcy] = P(tx + 0.5, ty + 0.5, -5.5);
  ctx.beginPath(); ctx.ellipse(bcx, bcy, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = bad ? '#C96A7A' : '#E84A3C'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(bcx, bcy + 1); ctx.lineTo(bcx, bcy + 4.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(bcx, bcy + 6, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = bad ? '#E7B9C3' : '#FFD166'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 鞭炮 */
function drawFirecracker(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const [cx, cy] = P(tx + 0.5, ty + 0.5, 0);
  const red = bad ? '#DE8794' : '#E84A3C', gold = bad ? '#E7B9C3' : '#FFD166';
  const knot = P(tx + 0.5, ty + 0.5, -17);
  /* 引線（兩條） */
  ctx.strokeStyle = bad ? '#C96A7A' : '#B08D5F'; ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(knot[0], knot[1] + 2);
    ctx.quadraticCurveTo(cx + s * 6, cy - 9, cx + s * 13, cy - 4);
    ctx.stroke();
  }
  /* 鞭炮（每側 4 枚） */
  const drawOne = (x, y, ang) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    roundRectPath(ctx, -3.4, -5, 6.8, 10, 2);
    ctx.fillStyle = red; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = gold; ctx.fillRect(-3.4, -1.2, 6.8, 2.4);
    ctx.restore();
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 1) / 4.6;
      const x = cx + s * (4 + t * 11);
      const y = P(tx + 0.5, ty + 0.5, -(17 - t * 12))[1] - 1;
      drawOne(x, y, s * 0.38);
    }
  }
  /* 節結 */
  ctx.beginPath(); ctx.arc(knot[0], knot[1], 2.8, 0, Math.PI * 2);
  ctx.fillStyle = gold; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  /* 火花 */
  if (!o.ghost) {
    ctx.fillStyle = gold;
    for (const [dx, dy] of [[-15, -3], [15, -4], [-10, -1], [10, -2]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 一束氣球 */
function drawBalloonBunch(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  const knotP = P(tx + 0.5, ty + 0.5, -4);
  const balloons = [
    { dx: -13, z: 52, rx: 10, ry: 12, c: bad ? '#DE8794' : '#FF9FBE', d: bad ? '#D47A88' : '#F27DA4' },
    { dx: 1, z: 64, rx: 11, ry: 13, c: bad ? '#E3AEBB' : '#7EC8E3', d: bad ? '#D47A88' : '#5FB0CC' },
    { dx: 13, z: 49, rx: 9, ry: 11, c: bad ? '#EFD6DD' : '#FFD166', d: bad ? '#DE8794' : '#E8B94E' },
  ];
  /* 繩子 */
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  for (const b of balloons) {
    const [bxc, by] = P(tx + 0.5, ty + 0.5, -b.z);
    const bx = bxc + b.dx; /* 第十四輪c修：氣球本體要帶 dx 偏移（之前 3 顆疊在同一 x） */
    ctx.beginPath(); ctx.moveTo(knotP[0], knotP[1] - 2);
    ctx.quadraticCurveTo((knotP[0] + bx) / 2, (knotP[1] + by) / 2, bx, by + b.ry);
    ctx.stroke();
  }
  /* 氣球 */
  for (const b of balloons) {
    const [bxc, by] = P(tx + 0.5, ty + 0.5, -b.z);
    const bx = bxc + b.dx; /* 第十四輪c修：同繩子迴圈 */
    ctx.beginPath(); ctx.ellipse(bx, by, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = b.c; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 2.6, by + b.ry); ctx.lineTo(bx + 2.6, by + b.ry); ctx.lineTo(bx, by + b.ry + 4);
    ctx.closePath();
    ctx.fillStyle = b.d; ctx.fill(); ctx.stroke();
    if (!o.ghost) {
      ctx.beginPath(); ctx.ellipse(bx - b.rx * 0.38, by - b.ry * 0.4, b.rx * 0.3, b.ry * 0.38, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    }
  }
  /* 蝴蝶結（結點） */
  ctx.fillStyle = bad ? '#DE8794' : '#E85A6A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(knotP[0] + s * 3.6, knotP[1] - 4, 3.2, 2.4, s * 0.4, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(knotP[0], knotP[1] - 3, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：爐子（第三十輪 30-2：烹飪課解鎖）── */
function drawStove(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 爐身（白灰 1×1 h22） */
  isoBox(ctx, tx, ty, 1, 1, 0, 22, { top: '#F8F4EC', right: bad ? '#DE8794' : '#E6DCCB', left: bad ? '#D47A88' : '#F0E9DC', lw: 2.4 });
  /* 爐面（深色菱面） */
  const g0 = P(tx + 0.1, ty + 0.1, -22.5), g1 = P(tx + 0.9, ty + 0.1, -22.5), g2 = P(tx + 0.9, ty + 0.9, -22.5), g3 = P(tx + 0.1, ty + 0.9, -22.5);
  ctx.fillStyle = bad ? '#6A5A62' : '#3A3A44';
  poly(ctx, [g0[0], g0[1]], [g1[0], g1[1]], [g2[0], g2[1]], [g3[0], g3[1]]);
  /* 兩爐頭 */
  for (const [fx, fy] of [[0.33, 0.33], [0.67, 0.67]]) {
    const [bx, by] = P(tx + fx, ty + fy, -22.5);
    ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#23232B'; ctx.fill();
    ctx.strokeStyle = '#55555F'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  /* 前爐門（faceSpace 前右面） */
  ctx.save();
  faceSpace(ctx, tx, ty, 22, 'tx', 1, 1);
  ctx.fillStyle = bad ? '#D8A8B0' : '#EFE7D8';
  roundRectPath(ctx, 6, 5, 23, 13, 3); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = bad ? '#B4707E' : '#C9BBA0';
  roundRectPath(ctx, 9, 8, 17, 2.6, 1.3); ctx.fill();
  ctx.restore();
  /* 鍋（後爐頭上方、畫面空間畫） */
  const [px, py] = P(tx + 0.33, ty + 0.33, -22.5);
  ctx.fillStyle = bad ? '#8A6A74' : '#55607A';
  roundRectPath(ctx, px - 11, py - 14, 22, 13, 3); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(px, py - 14, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = bad ? '#9A7A84' : '#6B7690'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py - 18, 2.4, 0, Math.PI * 2);
  ctx.fillStyle = INK; ctx.fill();
  /* 鍋耳 */
  ctx.fillStyle = bad ? '#8A6A74' : '#55607A';
  for (const s of [-1, 1]) { roundRectPath(ctx, px + s * 11 - 2, py - 11, 4, 3, 1.5); ctx.fill(); ctx.stroke(); }
  /* 蒸汽（非 ghost 時微動） */
  if (!o.ghost) {
    const t = (typeof Game !== 'undefined' && Game) ? Game.t : 0;
    ctx.strokeStyle = 'rgba(150,152,165,0.55)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const s of [-4, 3]) {
      const sw = Math.sin(t * 2.2 + s) * 2.5;
      ctx.beginPath();
      ctx.moveTo(px + s, py - 24);
      ctx.quadraticCurveTo(px + s + sw, py - 31, px + s - sw * 0.6, py - 38);
      ctx.stroke();
    }
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 擺飾：咖啡機（第三十輪 30-3：咖啡課解鎖）── */
function drawCoffeeMaker(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  const bad = o.tint === 'bad';
  /* 機身（奶油銀 1×1 h30） */
  isoBox(ctx, tx, ty, 1, 1, 0, 30, { top: '#F2EDE4', right: bad ? '#DE8794' : '#CFC6B8', left: bad ? '#D47A88' : '#DED6C8', lw: 2.4 });
  /* 前面板（前左面：視窗＋按鈕＋滴水盤） */
  ctx.save();
  faceSpace(ctx, tx, ty, 30, 'ty', 1, 1);
  ctx.fillStyle = bad ? '#6A5A62' : '#3A3A44';
  roundRectPath(ctx, 5, 5, 25, 10, 2.5); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = bad ? '#C49AA4' : '#8A8F9A';
  ctx.fillRect(8, 8, 12, 4);
  ctx.fillStyle = bad ? '#B4707E' : '#E85A6A';
  ctx.beginPath(); ctx.arc(11, 21, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#D8A8B0' : '#FFD98A';
  ctx.beginPath(); ctx.arc(20, 21, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#D8A8B0' : '#B8AE9E';
  roundRectPath(ctx, 4, 25.5, 27, 2.8, 1.4); ctx.fill();
  ctx.restore();
  /* 玻璃咖啡壺（頂面後方） */
  const [cx, cy] = P(tx + 0.38, ty + 0.38, -30);
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 13); ctx.lineTo(cx + 8, cy - 13); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 6, cy); ctx.closePath();
  ctx.fillStyle = bad ? 'rgba(240,200,210,0.55)' : 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 6.6, cy - 7.5); ctx.lineTo(cx + 6.6, cy - 7.5); ctx.lineTo(cx + 5.6, cy - 0.5); ctx.lineTo(cx - 5.6, cy - 0.5); ctx.closePath();
  ctx.fillStyle = bad ? '#8A6A74' : '#6B4226';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 13); ctx.lineTo(cx + 8, cy - 13); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 6, cy); ctx.closePath();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.fillStyle = bad ? '#B4707E' : '#8A7358';
  roundRectPath(ctx, cx - 9, cy - 16.5, 18, 3.6, 1.8); ctx.fill(); ctx.stroke();
  /* 杯子（頂面前方） */
  const [ux, uy] = P(tx + 0.66, ty + 0.66, -30);
  ctx.beginPath(); ctx.arc(ux + 6.5, uy - 5, 3, -1.25, 1.25);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  roundRectPath(ctx, ux - 6, uy - 10, 12, 10, 2.5);
  ctx.fillStyle = bad ? '#F0D0D6' : '#FFFFFF'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(ux, uy - 10, 5.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = bad ? '#8A6A74' : '#6B4226'; ctx.fill(); ctx.stroke();
  /* 蒸汽 */
  if (!o.ghost) {
    const t = (typeof Game !== 'undefined' && Game) ? Game.t : 0;
    ctx.strokeStyle = 'rgba(150,152,165,0.55)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    const sw = Math.sin(t * 2.4) * 2.2;
    ctx.beginPath();
    ctx.moveTo(ux + 1, uy - 15);
    ctx.quadraticCurveTo(ux + 1 + sw, uy - 21, ux + 1 - sw * 0.6, uy - 27);
    ctx.stroke();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 第三十八輪 38-1：花架（木桌+花瓶+3朵） */
function drawFlowerStand(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 木桌（1×1 h24） */
  isoBox(ctx, tx, ty, 1, 1, 0, 24, { top: '#D8B48C', right: '#B98A5C', left: '#C89B6A', lw: 2.4 });
  const [vx, vy] = P(tx + 0.5, ty + 0.5, -24);
  /* 花瓶 */
  ctx.fillStyle = '#F5EFE2';
  ctx.beginPath(); ctx.ellipse(vx, vy - 14, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  /* 3 朵花（莖+5 花瓣） */
  const cols = ['#E85A6A', '#FFD98A', '#F5A8C0'];
  for (let i = 0; i < 3; i++) {
    const fx = vx + (i - 1) * 9, fy = vy - 32 + Math.abs(i - 1) * 3;
    ctx.strokeStyle = '#5F8A4C'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(vx, vy - 18); ctx.lineTo(fx, fy + 3); ctx.stroke();
    for (let pI = 0; pI < 5; pI++) {
      const a = pI * Math.PI * 2 / 5 + i * 0.5;
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 4.2, fy + Math.sin(a) * 4.2, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#FFD98A';
    ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 第三十九輪 39-1：跑道（2×1 紅跑道+白車道線+3跨欄） */
function drawTrack(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 跑道底板（2×1 h10） */
  isoBox(ctx, tx, ty, 2, 1, 0, 10, { top: '#D86A5A', right: '#B85048', left: '#C85A4E', lw: 2.4 });
  /* 白色車道線（沿長邊） */
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
  for (const f of [0.33, 0.66]) {
    const [ax, ay] = P(tx, ty + f, -10), [bx, by] = P(tx + 2, ty + f, -10);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  ctx.setLineDash([]);
  /* 3 個跨欄（A 型白欄） */
  for (let i = 0; i < 3; i++) {
    const [hx, hy] = P(tx + 0.45 + i * 0.55, ty + 0.5, -10);
    ctx.strokeStyle = '#F5F0E8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx - 6, hy); ctx.lineTo(hx, hy - 14); ctx.lineTo(hx + 6, hy); ctx.stroke();
    ctx.strokeStyle = '#F5F0E8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(hx - 5, hy - 11); ctx.lineTo(hx + 5, hy - 11); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(hx - 5, hy - 11); ctx.lineTo(hx + 5, hy - 11); ctx.stroke();
  }
  /* 起點線 */
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
  { const [ax, ay] = P(tx + 0.08, ty, -10), [bx, by] = P(tx + 0.08, ty + 1, -10);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* 第四十輪 40-1：舞池地板（2×2 棋格+2音箱+迪斯科球） */
function drawDanceFloor(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 棋格地板（2×2 h8，4×4 小格） */
  isoBox(ctx, tx, ty, 2, 2, 0, 8, { top: '#B9A0D8', right: '#8F76B8', left: '#A68CC8', lw: 2.4 });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#D8C4F0' : '#F5EFE2';
    ctx.beginPath();
    const [ax, ay] = P(tx + i, ty + j, -8), [bx, by] = P(tx + i + 1, ty + j, -8);
    const [cx2, cy2] = P(tx + i + 1, ty + j + 1, -8), [dx, dy] = P(tx + i, ty + j + 1, -8);
    ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx2, cy2); ctx.lineTo(dx, dy); ctx.closePath(); ctx.fill();
  }
  /* 後方兩音箱 */
  for (const [sx, sy] of [[0.12, 0.12], [1.38, 0.12]]) {
    isoBox(ctx, tx + sx, ty + sy, 0.5, 0.5, -8, 14, { top: '#3A3A44', right: '#2A2A32', left: '#33333C', lw: 1.8 });
    const [ux, uy] = P(tx + sx + 0.25, ty + sy + 0.42, -8 - 7);
    ctx.fillStyle = '#5A5A66'; ctx.beginPath(); ctx.arc(ux, uy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  }
  /* 迪斯科球（浮空中心） */
  const [bx2, by2] = P(tx + 1, ty + 1, -8);
  const ph = (typeof Game !== 'undefined' && Game.t) ? Game.t : 0;
  const bob = Math.sin(ph * 1.5) * 2;
  const cx2 = bx2, cy2 = by2 - 44 + bob;
  ctx.strokeStyle = 'rgba(90,62,43,0.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx2, by2 - 78); ctx.lineTo(cx2, cy2 - 12); ctx.stroke();
  ctx.fillStyle = '#D9E2EA'; ctx.beginPath(); ctx.arc(cx2, cy2, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,43,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx2, cy2, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx2 - 13, cy2); ctx.lineTo(cx2 + 13, cy2);
  ctx.moveTo(cx2 - 11, cy2 - 6); ctx.lineTo(cx2 + 11, cy2 - 6);
  ctx.moveTo(cx2 - 11, cy2 + 6); ctx.lineTo(cx2 + 11, cy2 + 6); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx2, cy2, 13, 0, Math.PI * 2); ctx.stroke();
  /* 閃光十字 */
  const sp = 0.5 + 0.5 * Math.sin(ph * 4);
  ctx.fillStyle = `rgba(255,255,255,${0.5 + sp * 0.5})`;
  for (const a of [0, Math.PI / 2]) {
    ctx.save(); ctx.translate(cx2, cy2); ctx.rotate(a + ph);
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(2.5, 0); ctx.lineTo(0, 18); ctx.lineTo(-2.5, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 2, o);
  ctx.globalAlpha = saved;
}

/* 第四十一輪 41-1：任務看板（2×1 木腳+白板+紙條+紅圖釘） */
function drawQuestBoard(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 兩木腳 */
  for (const lx of [tx + 0.12, tx + 1.5]) {
    isoBox(ctx, lx, ty + 0.3, 0.2, 0.4, 0, 12, { top: '#8A5A3B', right: '#6E452C', left: '#7C4E33', lw: 1.8 });
  }
  /* 白板（2×1 h6 @z12，頂面 z-18） */
  isoBox(ctx, tx, ty, 2, 1, 12, 6, { top: '#FFFBF0', right: '#B98A5C', left: '#C89A6C', lw: 2.4 });
  /* 紙條文字線 */
  ctx.strokeStyle = 'rgba(90,62,43,0.4)'; ctx.lineWidth = 2;
  for (const f of [0.28, 0.5, 0.72]) {
    const [ax, ay] = P(tx + 0.22, ty + f, -18), [bx, by] = P(tx + 1.78, ty + f, -18);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  /* 紅圖釘 */
  const [px2, py2] = P(tx + 1, ty + 0.16, -18);
  ctx.fillStyle = '#E85A6A'; ctx.beginPath(); ctx.arc(px2, py2, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* 第四十二輪 42-1：扶手椅（1×1 粉藍，商店家具） */
function drawArmchair(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx + 0.08, ty + 0.08, 0.84, 0.84, 0, 7, { top: '#E8D9C0', right: '#C9B494', left: '#D6C3A4', lw: 1.8 });
  isoBox(ctx, tx, ty, 1, 1, 7, 10, { top: '#A8D8EC', right: '#8FC4E0', left: '#9BCBE6', lw: 2.2 });
  isoBox(ctx, tx, ty, 1, 0.16, 10, 22, { top: '#A8D8EC', right: '#8FC4E0', left: '#9BCBE6', lw: 2.2 });
  if (!o.ghost) {
    isoBox(ctx, tx + 0.22, ty + 0.24, 0.56, 0.62, 10, 12, { top: '#C4E6F4', right: '#A8D8EC', left: '#B4DFF0', lw: 1.6 });
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 第四十二輪 42-1：書架（1×1 h34 木框+3層彩書） */
function drawBookshelf(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx, ty, 1, 1, 0, 34, { top: '#8A5A3B', right: '#6E452C', left: '#7C4E33', lw: 2.2 });
  if (!o.ghost) {
    /* 前左面（ty 面）三層書：1 tile 寬≈35.8px，y 1:1 */
    ctx.save();
    faceSpace(ctx, tx, ty, 34, 'ty', 1, 1);
    const cols = ['#E85A6A', '#5FA8C4', '#F0C05A', '#7BC47F', '#B083E8'];
    for (let row = 0; row < 3; row++) {
      const y0 = 3 + row * 10.5;
      ctx.fillStyle = '#5A3A24';
      ctx.fillRect(2.5, y0, 30.8, 9);
      let x = 4;
      for (let b = 0; b < 4; b++) {
        const bh = 5.5 + ((row * 4 + b) % 3);
        ctx.fillStyle = cols[(row * 3 + b) % cols.length];
        ctx.fillRect(x, y0 + 9 - bh, 5.6, bh);
        x += 7.2;
      }
    }
    ctx.restore();
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 1, 1, o);
  ctx.globalAlpha = saved;
}

/* 第四十二輪 42-1：雙人沙發（2×1 粉橘+靠背+扶手+坐墊，商店家具） */
function drawLoveseat(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  isoBox(ctx, tx, ty, 2, 1, 0, 8, { top: '#F2A0B5', right: '#E08AA4', left: '#EA97AF', lw: 2.4 });
  isoBox(ctx, tx, ty, 2, 0.22, 8, 16, { top: '#F2A0B5', right: '#E08AA4', left: '#EA97AF', lw: 2.4 });
  isoBox(ctx, tx, ty, 0.22, 1, 8, 14, { top: '#F7B7CC', right: '#E598B0', left: '#EFABC0', lw: 2.2 });
  isoBox(ctx, tx + 1.78, ty, 0.22, 1, 8, 14, { top: '#F7B7CC', right: '#E598B0', left: '#EFABC0', lw: 2.2 });
  if (!o.ghost) {
    isoBox(ctx, tx + 0.28, ty + 0.26, 0.64, 0.6, 8, 10.5, { top: '#FFD1DC', right: '#F2A0B5', left: '#F7B7CC', lw: 1.8 });
    isoBox(ctx, tx + 1.08, ty + 0.26, 0.64, 0.6, 8, 10.5, { top: '#FFD1DC', right: '#F2A0B5', left: '#F7B7CC', lw: 1.8 });
  }
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* 第四十三輪 43-1：成就牆（2×1 木腳+金框+3 金杯+金星，點開榮譽面板） */
function drawAwardWall(ctx, tx, ty, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  /* 兩木腳 */
  for (const lx of [tx + 0.12, tx + 1.5]) {
    isoBox(ctx, lx, ty + 0.3, 0.2, 0.4, 0, 12, { top: '#8A5A3B', right: '#6E452C', left: '#7C4E33', lw: 1.8 });
  }
  /* 金框展示板（2×1 h6 @z12，頂面 z-18） */
  isoBox(ctx, tx, ty, 2, 1, 12, 6, { top: '#F6C445', right: '#C8952F', left: '#DAA53D', lw: 2.4 });
  /* 3 座金杯（底座/柱/杯） */
  for (const f of [0.28, 0.5, 0.72]) {
    isoBox(ctx, tx + f - 0.09, ty + 0.3, 0.18, 0.18, 18, 3, { top: '#E8B830', right: '#B07E1E', left: '#C08E26', lw: 1.4 });
    isoBox(ctx, tx + f - 0.04, ty + 0.35, 0.08, 0.08, 21, 3, { top: '#F0C040', right: '#B8862A', left: '#C89430', lw: 1.2 });
    isoBox(ctx, tx + f - 0.12, ty + 0.27, 0.24, 0.24, 24, 4, { top: '#FFD75E', right: '#C8952F', left: '#DAA53D', lw: 1.4 });
  }
  /* 金星（板面前緣） */
  const [sx, sy] = P(tx + 1, ty + 0.14, -18);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? 7.5 : 3.4;
    const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr * 0.82;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFC93C'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  if (o.ghost) ghostFootprint(ctx, tx, ty, 2, 1, o);
  ctx.globalAlpha = saved;
}

/* ── 建造品項目錄（floor 類：w/d 為佔格、h 為高度、max 上限、block 是否擋路、layer:'floor' 貼地層） ── */
const BUILD_ITEMS = {
  bed:     { name: '床',     tab: 'furniture', w: 2, d: 1, h: 30, max: 1, block: true,  draw: drawBed },
  desk:    { name: '書桌',   tab: 'furniture', w: 2, d: 1, h: 34, max: 2, block: true,  draw: drawDesk },
  chair:   { name: '椅子',   tab: 'furniture', w: 1, d: 1, h: 42, max: 4, block: true,  draw: drawChair },
  sofa:    { name: '沙發',   tab: 'furniture', w: 2, d: 1, h: 32, max: 2, block: true,  draw: drawSofa },
  shelf:   { name: '書架',   tab: 'furniture', w: 1, d: 1, h: 58, max: 3, block: true,  draw: drawShelf },
  dresser: { name: '五斗櫃', tab: 'furniture', w: 1, d: 1, h: 48, max: 2, block: true,  draw: drawDresser },
  lamp:    { name: '落地燈', tab: 'furniture', w: 1, d: 1, h: 83, max: 3, block: true,  draw: drawLamp },
  piano:   { name: '鋼琴',   tab: 'furniture', w: 2, d: 1, h: 56, max: 1, block: true,  draw: drawPiano },
  /* 第九輪c：擺飾（不擋路） */
  plant:   { name: '盆栽',   tab: 'decor', w: 1, d: 1, h: 57, max: 3, block: false, draw: drawPlant },
  vase:    { name: '花瓶',   tab: 'decor', w: 1, d: 1, h: 34, max: 3, block: false, draw: drawVase },
  teddy:   { name: '泰迪熊', tab: 'decor', w: 1, d: 1, h: 30, max: 2, block: false, draw: drawTeddy },
  balloon: { name: '氣球',   tab: 'decor', w: 1, d: 1, h: 82, max: 2, block: false, pv: 63, draw: drawBalloon },
  /* 第二十九輪 29-2：黑板（家具課解鎖；2x1 立式、擋路） */
  board:     { name: '黑板', tab: 'decor', w: 2, d: 1, h: 50, max: 1, block: true, needsCourse: 'furniture', draw: drawBoard },
  /* 第三十輪 30-2：爐子（烹飪課解鎖） */
  stove:     { name: '爐子', tab: 'decor', w: 1, d: 1, h: 26, max: 2, block: true, needsCourse: 'cooking', draw: drawStove },
  /* 第三十輪 30-3：咖啡機（咖啡課解鎖） */
  coffee:    { name: '咖啡機', tab: 'decor', w: 1, d: 1, h: 36, max: 1, block: true, needsCourse: 'coffee', draw: drawCoffeeMaker },
  flowerStand: { name: '花架', tab: 'decor', w: 1, d: 1, h: 24, max: 1, block: true, needsCourse: 'flower', draw: drawFlowerStand },
  track:     { name: '跑道', tab: 'decor', w: 2, d: 1, h: 10, max: 1, block: true, needsCourse: 'sport', draw: drawTrack },
  danceFloor: { name: '舞池地板', tab: 'decor', w: 2, d: 2, h: 8, max: 1, block: true, needsCourse: 'dance', draw: drawDanceFloor },
  questBoard: { name: '任務看板', tab: 'decor', w: 2, d: 1, h: 18, max: 1, block: true, draw: drawQuestBoard },
  armchair:  { name: '扶手椅', tab: 'decor', w: 1, d: 1, h: 22, max: 2, block: true, needsShop: 'armchair', draw: drawArmchair },
  bookshelf: { name: '書架', tab: 'decor', w: 1, d: 1, h: 34, max: 2, block: true, needsShop: 'bookshelf', draw: drawBookshelf },
  loveseat:  { name: '雙人沙發', tab: 'decor', w: 2, d: 1, h: 16, max: 1, block: true, needsShop: 'loveseat', draw: drawLoveseat },
  awardWall: { name: '成就牆', tab: 'decor', w: 2, d: 1, h: 18, max: 1, block: true, draw: drawAwardWall },
  /* 第九輪c：地飾（layer:'floor' 貼地層繪製） */
  rug:     { name: '地毯',   tab: 'floor', w: 2, d: 2, h: 6,  max: 2, block: false, layer: 'floor', draw: drawRug },
  doormat: { name: '門墊',   tab: 'floor', w: 1, d: 1, h: 3,  max: 1, block: false, layer: 'floor', draw: drawDoormat },
  decal:   { name: '地板貼', tab: 'floor', w: 1, d: 1, h: 2,  max: 4, block: false, layer: 'floor', draw: drawDecal },
  flower:  { name: '小花叢', tab: 'floor', w: 1, d: 1, h: 16, max: 3, block: false, draw: drawFlower },
  /* 第十四輪c：節慶裝飾（tab:'fest' 🎉 頁；onFurn＝可放家具上，高度跟 surfaceHAt） */
  cake:         { name: '生日蛋糕', tab: 'fest', w: 1, d: 1, h: 38, max: 1, block: false, onFurn: true, draw: drawCake },
  giftBox:      { name: '禮物盒', tab: 'fest', w: 1, d: 1, h: 28, max: 3, block: false, onFurn: true, draw: drawGiftBox },
  xmasTree:     { name: '聖誕樹', tab: 'fest', w: 1, d: 1, h: 70, max: 1, block: false, draw: drawXmasTree },
  pumpkin:      { name: '南瓜', tab: 'fest', w: 1, d: 1, h: 27, max: 2, block: false, draw: drawPumpkin },
  lantern:      { name: '紅燈籠', tab: 'fest', w: 1, d: 1, h: 34, max: 2, block: false, draw: drawLantern },
  firecracker:  { name: '爆竹', tab: 'fest', w: 1, d: 1, h: 20, max: 2, block: false, draw: drawFirecracker },
  balloonBunch: { name: '氣球束', tab: 'fest', w: 1, d: 1, h: 78, max: 2, block: false, draw: drawBalloonBunch },
};

/* 品項佔用格 */
function itemTiles(id, tx, ty, rot = 0) {
  const it = BUILD_ITEMS[id];
  if (!it) return [];
  const w = rot ? it.d : it.w, d = rot ? it.w : it.d; /* 第十輪：rot=1 時 w/d 互換 */
  const out = [];
  for (let dx = 0; dx < w; dx++)
    for (let dy = 0; dy < d; dy++)
      out.push([tx + dx, ty + dy]);
  return out;
}

/* 地板品項可否放在 (tx,ty)（rot=1 時用旋轉後的 w/d） */
function floorValid(id, tx, ty, rot = 0) {
  const it = BUILD_ITEMS[id];
  if (!it) return false;
  const w = rot ? it.d : it.w, d = rot ? it.w : it.d;
  if (tx < 0 || ty < 0 || tx + w > N || ty + d > N) return false;
  for (const [x, y] of itemTiles(id, tx, ty, rot)) {
    if (x < 0 || y < 0 || x >= N || y >= N) return false;
    if (Game.blocked.has(x + ',' + y) && it.tab !== 'decor' && !it.onFurn) return false; /* 第十一輪b：擺飾可放家具上；第十四輪c：onFurn（蛋糕/禮盒）同理（高度由 surfaceHAt 處理） */
    if (Math.floor(Game.player.x) === x && Math.floor(Game.player.y) === y) return false;
    if (Game.npc.visible && Math.floor(Game.npc.x) === x && Math.floor(Game.npc.y) === y) return false;
  }
  /* 同類品項不可重疊（第十一輪b：三類 floor/decor/furniture；擺飾可與家具同格＝站上去） */
  const cls = x => (x.layer === 'floor' ? 2 : ((x.tab === 'decor' || x.onFurn) ? 1 : 0)); /* 第十四輪c：onFurn 與擺飾同類（可上家具、彼此不可重疊） */
  const myL = cls(it);
  const mine = new Set(itemTiles(id, tx, ty, rot).map(([x, y]) => x + ',' + y));
  for (const f of Game.furniture) {
    const oit = BUILD_ITEMS[f.id];
    if (!oit || cls(oit) !== myL) continue;
    for (const [x, y] of itemTiles(f.id, f.tx, f.ty, f.rot)) if (mine.has(x + ',' + y)) return false;
  }
  return true;
}

/* 第十一輪b：該格上方最高家具的頂面高度（擺飾放家具上用；地層/擺飾不算支撐） */
function surfaceHAt(tx, ty) {
  let h = 0;
  for (const f of Game.furniture) {
    const it = BUILD_ITEMS[f.id];
    if (!it || it.layer === 'floor' || it.tab === 'decor') continue;
    const w = f.rot ? it.d : it.w, d = f.rot ? it.w : it.d;
    if (tx >= f.tx && tx < f.tx + w && ty >= f.ty && ty < f.ty + d) h = Math.max(h, it.h);
  }
  return h;
}

/* 第十一輪b：整體上移 lift px 繪製（OY 暫時平移，finally 還原） */
function drawLifted(lift, drawFn) {
  if (!lift) { drawFn(); return; }
  const saved = OY;
  OY -= lift;
  try { drawFn(); } finally { OY = saved; }
}

/* 第十一輪b：深度（含「站在家具上」——取支撐家具 depth+0.1，確保畫在家具之後） */
function itemDepthAt(id, tx, ty, rot = 0) {
  const it = BUILD_ITEMS[id];
  if (!it) return tx + ty;
  let depth = tx + ty + (rot ? it.d : it.w) + (rot ? it.w : it.d) - 1;
  if (it.tab === 'decor' || it.onFurn) { /* 第十四輪c：onFurn 同樣畫在承托家具之後 */
    for (const g of Game.furniture) {
      const git = BUILD_ITEMS[g.id];
      if (!git || git.layer === 'floor' || git.tab === 'decor') continue;
      const gw = g.rot ? git.d : git.w, gd = g.rot ? git.w : git.d;
      if (tx >= g.tx && tx < g.tx + gw && ty >= g.ty && ty < g.ty + gd && git.h > 0)
        depth = Math.max(depth, g.tx + g.ty + gw + gd - 1 + 0.1);
    }
  }
  return depth;
}
function itemDepth(f) { return itemDepthAt(f.id, f.tx, f.ty, f.rot); }

function countItem(id) {
  return Game.furniture.filter(f => f.id === id).length;
}

/* ── 牆飾（第九輪d）＋槽位規則 ──
   牆 A：ty=0 右後牆（窗戶 2.7~5.7、心形框 7.6）
   牆 B：tx=0 左後牆（門 6.2~8.2）
   draw(ctx, wall, pos, o)：pos = 跨幅中心座標（左槽+0.5*span）；
   用 wallSpace 進本地 2D（x 沿牆向右 px、y 向下、原點 = 離地 hMid） */
function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawWallHeartFrame(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 170); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  ctx.fillStyle = bad ? '#DE8794' : '#FFF6FA';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.rect(-17, -23, 34, 46); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = bad ? '#C96A7A' : '#FF9FBE'; ctx.lineWidth = 3;
  ctx.strokeRect(-12.5, -18.5, 25, 37);
  ctx.fillStyle = bad ? '#DE8794' : '#FF6E97';
  drawHeartPath(ctx, 0, 0, 10);
  ctx.fill();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

function drawWallStarFrame(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 165); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  ctx.fillStyle = bad ? '#DE8794' : '#FFFDF4';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.rect(-16, -22, 32, 44); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = bad ? '#C96A7A' : '#9FD8E8'; ctx.lineWidth = 3;
  ctx.strokeRect(-11.5, -17.5, 23, 35);
  ctx.fillStyle = bad ? '#DE8794' : '#FFC94D';
  starPath(ctx, 0, 0, 10.5);
  ctx.fill();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}
function drawWallClock(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 185); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  ctx.fillStyle = bad ? '#DE8794' : '#FFF8E7';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = bad ? '#C96A7A' : '#E8B4B8'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12.5, Math.sin(a) * 12.5);
    ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
    ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, -4.5); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

function drawWallPoster(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 150); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  ctx.save();
  ctx.rotate(-0.05);
  ctx.fillStyle = bad ? '#DE8794' : '#FFFDF4';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.rect(-15, -21, 30, 42); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? 'rgba(222,135,148,.85)' : 'rgba(255,214,230,.95)';
  ctx.fillRect(-12, -24, 10, 6);
  ctx.fillRect(3, -24, 10, 6);
  ctx.fillStyle = bad ? '#C96A7A' : '#FF6E97';
  drawHeartPath(ctx, 0, -6, 7);
  ctx.fill();
  ctx.strokeStyle = bad ? '#C96A7A' : '#E8B4B8';
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(9, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, 14); ctx.lineTo(4, 14); ctx.stroke();
  ctx.restore();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

function drawWallShelf(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 105); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.fillStyle = bad ? '#DE8794' : '#FF9FBE';
  ctx.beginPath(); ctx.rect(-15, -16, 7, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#DE8794' : '#9FD8E8';
  ctx.beginPath(); ctx.rect(-7, -19, 7, 19); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(4, 0); ctx.rotate(0.18);
  ctx.fillStyle = bad ? '#DE8794' : '#B8E0C0';
  ctx.beginPath(); ctx.rect(-3, -15, 7, 15); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = bad ? '#DE8794' : '#E8A87C';
  ctx.beginPath(); ctx.rect(11, -8, 9, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#C96A7A' : '#7FC98F';
  ellipse(ctx, 15.5, -11, 4, 5.5);
  ctx.fillStyle = bad ? '#DE8794' : '#D9A05B';
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.rect(-19, 0, 38, 5); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, 5); ctx.lineTo(-14, 11); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, 5); ctx.lineTo(14, 11); ctx.stroke();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

function drawWallGarland(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 232); /* 第十一輪c：高度可調 */
  const bad = o.tint === 'bad';
  const P0 = [-36, -10], P1 = [0, 12], P2 = [36, -10];
  ctx.strokeStyle = bad ? '#C96A7A' : INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(P0[0], P0[1]);
  ctx.quadraticCurveTo(P1[0], P1[1], P2[0], P2[1]);
  ctx.stroke();
  const cols = bad
    ? ['#DE8794', '#DE8794', '#DE8794', '#DE8794', '#DE8794']
    : ['#FF9FBE', '#FFF6E5', '#A8DFC0', '#9FD8E8', '#FF9FBE'];
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t ** 2 * P2[0];
    const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t ** 2 * P2[1];
    ctx.fillStyle = cols[i - 1];
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 5.5, y);
    ctx.lineTo(x + 5.5, y);
    ctx.lineTo(x, y + 11);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = bad ? '#C96A7A' : '#B08968';
  ctx.beginPath(); ctx.arc(P0[0], P0[1], 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(P2[0], P2[1], 1.8, 0, Math.PI * 2); ctx.fill();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* ═════════ 第十四輪d：節慶牆飾 draw×6（手繪風、ghost/bad tint 支援） ═════════ */

/* 春聯：紅底直長條＋上下金箍＋3 個金色字塊（聯文） */
function drawWallCouplet(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 175);
  const bad = o.tint === 'bad';
  const red = bad ? '#DE8794' : '#E84A3C', gold = bad ? '#E7B9C3' : '#FFD166';
  handShape(ctx, [[-8, -30], [8, -30], [8, 30], [-8, 30]], { fill: red, lw: 2.2, seed: 31, amp: 1.2 });
  ctx.fillStyle = gold; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.rect(-9.5, -33, 19, 5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(-9.5, 28, 19, 5); ctx.fill(); ctx.stroke();
  for (let i = -1; i <= 1; i++) {
    ctx.fillStyle = gold;
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    roundRectPath(ctx, -4.5, i * 17 - 4.5, 9, 9, 2);
    ctx.fill(); ctx.stroke();
  }
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 福字：紅菱（rotate 45°）＋金內框＋福字倒貼（rotate PI） */
function drawWallFuChar(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 160);
  const bad = o.tint === 'bad';
  ctx.save();
  ctx.rotate(Math.PI / 4);
  handShape(ctx, [[-10.5, -10.5], [10.5, -10.5], [10.5, 10.5], [-10.5, 10.5]], {
    fill: bad ? '#DE8794' : '#E84A3C', lw: 2.2, seed: 33, amp: 1.1,
  });
  ctx.strokeStyle = bad ? '#C96A7A' : '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-7.4, -7.4, 14.8, 14.8);
  ctx.restore();
  ctx.save();
  ctx.rotate(Math.PI);
  ctx.fillStyle = bad ? '#F6DCE2' : '#FFF6E5';
  ctx.font = '900 16px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, 1);
  ctx.restore();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 冬青花環：12 片交替葉＋紅果×3＋底部紅蝴蝶結 */
function drawWallWreath(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 185);
  const bad = o.tint === 'bad';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = bad ? '#DE8794' : (i % 2 ? '#7FC98F' : '#5FAE74');
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 3, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = bad ? '#C96A7A' : '#E84A3C';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (const [bx, by] of [[-4.5, -2.5], [0, -4.5], [4.5, -2.5]]) {
    ctx.beginPath(); ctx.arc(bx, by, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = bad ? '#DE8794' : '#FF6E97';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-7, 9.5); ctx.lineTo(-7, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(7, 9.5); ctx.lineTo(7, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#C96A7A' : '#E84A3C';
  ctx.beginPath(); ctx.arc(0, 12, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 第二十九輪 29-3：花藝課→花環（春花環：綠葉環＋5 朵彩色小花＋頂部粉紅蝴蝶結＋中心小愛心；花角度偏移 36° 讓頂部空出放結） */
function drawWallFlowerWreath(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 170);
  const bad = o.tint === 'bad';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = bad ? '#DE8794' : (i % 2 ? '#8FD49B' : '#63B57B');
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 3, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  const fCols = bad
    ? [['#DE8794', '#C96A7A'], ['#DE8794', '#C96A7A'], ['#DE8794', '#C96A7A'], ['#DE8794', '#C96A7A'], ['#DE8794', '#C96A7A']]
    : [['#FF8FAB', '#FFD166'], ['#FFD166', '#FFF6E9'], ['#9FD8E8', '#FFD166'], ['#FFB27A', '#FFF6E9'], ['#FF8FAB', '#FFD166']];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + Math.PI / 5 + (i * Math.PI * 2) / 5;
    const fx = Math.cos(a) * 12, fy = Math.sin(a) * 12;
    const [petalC, centerC] = fCols[i];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(pa);
      ctx.fillStyle = petalC;
      ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, -2.5, 1.7, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = centerC;
    ctx.strokeStyle = INK; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(fx, fy, 1.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  /* 頂部粉紅蝴蝶結 */
  ctx.fillStyle = bad ? '#DE8794' : '#FF9FBE';
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(-8.5, -17, -7, -10.5); ctx.quadraticCurveTo(-3.5, -8.5, 0, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(8.5, -17, 7, -10.5); ctx.quadraticCurveTo(3.5, -8.5, 0, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = bad ? '#C96A7A' : '#FF6E97';
  ctx.beginPath(); ctx.arc(0, -12, 1.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  /* 中心小愛心 */
  ctx.fillStyle = bad ? '#C96A7A' : '#FF8FAB';
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 2.4);
  ctx.bezierCurveTo(-3.4, -0.4, -1.8, -3.4, 0, -1.2);
  ctx.bezierCurveTo(1.8, -3.4, 3.4, -0.4, 0, 2.4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 彩燈串：綢帶同款弧線＋5 顆彩色圓燈泡（span 2，local 0 為中心 ±36） */
function drawWallLights(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 235);
  const bad = o.tint === 'bad';
  const P0 = [-36, -10], P1 = [0, 14], P2 = [36, -10];
  ctx.strokeStyle = bad ? '#C96A7A' : INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(P0[0], P0[1]);
  ctx.quadraticCurveTo(P1[0], P1[1], P2[0], P2[1]);
  ctx.stroke();
  const cols = bad
    ? ['#DE8794', '#DE8794', '#DE8794', '#DE8794', '#DE8794']
    : ['#FF9FBE', '#FFD166', '#A8DFC0', '#9FD8E8', '#FF9FBE'];
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t ** 2 * P2[0];
    const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t ** 2 * P2[1];
    ctx.fillStyle = bad ? '#C96A7A' : '#B08968';
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.rect(x - 1.8, y, 3.6, 3.4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = cols[i - 1];
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y + 9, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!bad) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(x - 1.4, y + 7.6, 1.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = bad ? '#C96A7A' : '#B08968';
  ctx.beginPath(); ctx.arc(P0[0], P0[1], 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(P2[0], P2[1], 1.8, 0, Math.PI * 2); ctx.fill();
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 蜘蛛網：左上扇形網（灰調，奶油牆對比）＋小蜘蛛 */
function drawWallCobweb(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 245);
  const bad = o.tint === 'bad';
  const webC = bad ? 'rgba(201,106,122,.95)' : 'rgba(140,150,180,.9)';
  const C = [-15, -15], R = 30;
  ctx.strokeStyle = webC; ctx.lineWidth = 1.2;
  for (const a of [0, Math.PI / 6, Math.PI / 3, Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(C[0], C[1]);
    ctx.lineTo(C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R);
    ctx.stroke();
  }
  for (const r of [10, 19, 28]) {
    ctx.beginPath(); ctx.arc(C[0], C[1], r, 0, Math.PI / 2); ctx.stroke();
  }
  ctx.fillStyle = webC;
  ctx.beginPath(); ctx.arc(C[0], C[1], 1.8, 0, Math.PI * 2); ctx.fill();
  /* 小蜘蛛（45° 線末端垂下） */
  const sx = C[0] + Math.cos(Math.PI / 4) * R, sy = C[1] + Math.sin(Math.PI / 4) * R;
  ctx.strokeStyle = bad ? '#C96A7A' : INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.lineTo(sx, sy - 1.5); ctx.stroke();
  ctx.fillStyle = bad ? '#DE8794' : '#7A5236';
  ctx.beginPath(); ctx.arc(sx, sy + 1, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 1;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + s * 4, sy - 2.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + 1.8); ctx.lineTo(sx + s * 4.5, sy + 2.4); ctx.stroke();
  }
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 歲數氣球：3 顆氣球＋中央數字（o.num 1-9、預設 8；RHR 900） */
function drawWallNumBalloon(ctx, wall, pos, o = {}) {
  const saved = ctx.globalAlpha;
  if (o.ghost) ctx.globalAlpha *= 0.62;
  wallSpace(ctx, wall, pos, o.h ?? 185);
  const bad = o.tint === 'bad';
  const num = (o.num >= 1 && o.num <= 9) ? o.num : 8; /* 14d：防 NaN/undefined → 預設 8 */
  ctx.strokeStyle = bad ? '#C96A7A' : '#B08968'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-9, 6); ctx.quadraticCurveTo(-4, 11, 0, 14.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, 6); ctx.quadraticCurveTo(4, 11, 0, 14.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 14.5); ctx.stroke();
  ctx.fillStyle = bad ? '#C96A7A' : '#B08968';
  ctx.beginPath(); ctx.arc(0, 15.5, 1.6, 0, Math.PI * 2); ctx.fill();
  handEllipse(ctx, -10, 1, 5.5, 6.8, { fill: bad ? '#DE8794' : '#9FD8E8', lw: 1.6, seed: 41, amp: 1.2 });
  handEllipse(ctx, 10, 1, 5.5, 6.8, { fill: bad ? '#DE8794' : '#A8DFC0', lw: 1.6, seed: 43, amp: 1.2 });
  handEllipse(ctx, 0, -3, 8.5, 10.5, { fill: bad ? '#DE8794' : '#FF9FBE', lw: 2, seed: 47, amp: 1.4 });
  ctx.fillStyle = bad ? '#F6DCE2' : '#FFFDF4';
  ctx.font = '900 14px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 0, -2.5);
  wallSpaceEnd(ctx);
  ctx.globalAlpha = saved;
}

/* 第十一輪c：牆飾高度可調範圍（離地 px） */
const WALL_H_MIN = 50, WALL_H_MAX = 262;
function clampWallH(h) { return Math.max(WALL_H_MIN, Math.min(WALL_H_MAX, h)); }

/* id → { name, tab:'wall', max, span, hMid, hitW, draw(ctx, wall, pos, o) } */
const WALL_ITEMS = {
  heartFrame: { name: '心形框', tab: 'wall', max: 2, span: 1, hMid: 170, hitW: 17, sizeH: 46, draw: drawWallHeartFrame },
  starFrame:  { name: '星星框', tab: 'wall', max: 2, span: 1, hMid: 165, hitW: 16, sizeH: 44, draw: drawWallStarFrame },
  clock:      { name: '時鐘',   tab: 'wall', max: 1, span: 1, hMid: 185, hitW: 17, sizeH: 34, draw: drawWallClock },
  poster:     { name: '海報',   tab: 'wall', max: 2, span: 1, hMid: 150, hitW: 15, sizeH: 46, draw: drawWallPoster },
  wallShelf:  { name: '牆架',   tab: 'wall', max: 2, span: 1, hMid: 105, hitW: 19, sizeH: 30, draw: drawWallShelf },
  garland:    { name: '彩旗',   tab: 'wall', max: 1, span: 2, hMid: 232, hitW: 36, sizeH: 24, draw: drawWallGarland },
  flowerWreath: { name: '花環', tab: 'wall', max: 2, span: 1, hMid: 170, hitW: 17, sizeH: 36, needsCourse: 'flower', draw: drawWallFlowerWreath },
  /* 第十四輪d：節慶牆飾（🎉 分頁；numBalloon 可換數字 1-9） */
  couplet:    { name: '春聯',   tab: 'fest', max: 2, span: 1, hMid: 175, hitW: 14, sizeH: 66, draw: drawWallCouplet },
  fuChar:     { name: '福字',   tab: 'fest', max: 1, span: 1, hMid: 160, hitW: 15, sizeH: 30, draw: drawWallFuChar },
  wreath:     { name: '冬青花環', tab: 'fest', max: 2, span: 1, hMid: 185, hitW: 17, sizeH: 36, draw: drawWallWreath },
  lights:     { name: '彩燈串', tab: 'fest', max: 1, span: 2, hMid: 235, hitW: 36, sizeH: 26, draw: drawWallLights },
  cobweb:     { name: '蜘蛛網', tab: 'fest', max: 2, span: 1, hMid: 245, hitW: 16, sizeH: 32, draw: drawWallCobweb },
  numBalloon: { name: '歲數氣球', tab: 'fest', max: 1, span: 1, hMid: 185, hitW: 16, sizeH: 32, numSelectable: true, draw: drawWallNumBalloon },
};

const WALL_FORBID = { A: [2, 3, 4, 5, 7], B: [6, 7, 8] };

/* 16b：同槽可多件（上下錯開）——只拒「垂直範圍重疊」；excludeIdx 供 wallAdj 排除自己 */
function wallSlotValid(id, wall, pos, h, excludeIdx = -1) {
  const it = WALL_ITEMS[id];
  if (!it) return false;
  const span = it.span || 1;
  if (pos < 0 || pos + span > N) return false;
  const hNew = h != null ? h : it.hMid;
  for (let p = pos; p < pos + span; p++) {
    if (WALL_FORBID[wall].includes(p)) return false;
    for (let i = 0; i < Game.wallItems.length; i++) {
      const w = Game.wallItems[i];
      if (i === excludeIdx || w.wall !== wall) continue;
      const wIt = WALL_ITEMS[w.id];
      const wSpan = (wIt && wIt.span) || 1;
      if (w.pos <= p && p < w.pos + wSpan) {
        const wH = w.h != null ? w.h : (wIt ? wIt.hMid : 160);
        const wSize = (wIt && wIt.sizeH) || 40;
        if (Math.abs(wH - hNew) < ((wSize + it.sizeH) / 2) + 2) return false; /* 留 2px 縫 */
      }
    }
  }
  return true;
}

function countWallItem(id) {
  return Game.wallItems.filter(w => w.id === id).length;
}

/* 滑鼠世界座標 → 牆槽（游標在地板線以上才算在牆上） */
function wallSlotFromMouse() {
  const mx = Game.mouse.wx, my = Game.mouse.wy;
  const [ax, ay] = P(0, 0);
  const [bx, by] = P(N, 0);
  const [cx, cy] = P(0, N);
  /* 槽位由 x 座標決定（P 的 z 偏移只動 y，不影響 x）；高度不影響投影 */
  if (mx >= ax && mx <= bx && my < ay + (mx - ax) * 0.5 + 8) {
    const u = (mx - ax) / (bx - ax) * N;
    return { wall: 'A', pos: clamp(Math.round(u - 0.5), 0, N - 1) };
  }
  if (mx >= cx && mx <= ax && my < ay + (ax - mx) * 0.5 + 8) {
    const u = (ax - mx) / (ax - cx) * N;
    return { wall: 'B', pos: clamp(Math.round(u - 0.5), 0, N - 1) };
  }
  return null;
}

/* 牆面 2D 繪製空間：local x 沿牆向右（px）、y 向下；原點 = (pos, 離地 hBase) */
function wallSpace(ctx, wall, pos, hBase) {
  const [px, py] = P(wall === 'A' ? pos : 0, wall === 'A' ? 0 : pos, -hBase);
  const ux = wall === 'A' ? 0.8944 : -0.8944;
  ctx.save();
  ctx.transform(ux, 0.4472, 0, 1, px, py);
}
function wallSpaceEnd(ctx) { ctx.restore(); }

/* 牆飾點選命中 */
function wallItemHit(w, mx, my) {
  const it = WALL_ITEMS[w.id];
  const hMid = w.h != null ? w.h : (it ? (it.hMid ?? 110) : 110); /* 第十一輪c：用已存高度 */
  const span = it ? (it.span || 1) : 1;
  const [cx, cy] = P(w.wall === 'A' ? w.pos + 0.5 * span : 0, w.wall === 'A' ? 0 : w.pos + 0.5 * span, -hMid);
  const ux = w.wall === 'A' ? 0.8944 : -0.8944;
  const relx = mx - cx, rely = my - cy;
  const along = relx * ux + rely * 0.4472;
  const vert = rely - along * 0.4472;
  const hw = it ? (it.hitW ?? 30) : 30;
  return Math.abs(along) <= hw && Math.abs(vert) <= 48;
}

/* ══════════ 第三十輪 30-5：寵物課——橘色虎斑小貓（正面、約30px、腳底=tile 中心）══════════ */
function drawCat(ctx, tx, ty, t, walking, fx, happy) { /* 36-3：fx={hearts,eat}、happy=親密 0~100 */
  const [sx, sy] = tileScreen(tx, ty);
  const bob = walking ? Math.abs(Math.sin(t * 10)) * 2.2 : Math.sin(t * 2.2) * 1.1;
  const by = sy - bob;
  ctx.save();
  ctx.lineCap = 'round';
  /* 尾巴（環尾擺動，先畫=在身體後） */
  const sw = Math.sin(t * 3) * 2.5;
  ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(sx + 8, by - 10);
  ctx.quadraticCurveTo(sx + 17, by - 13, sx + 14 + sw, by - 23);
  ctx.stroke();
  ctx.strokeStyle = '#FFB35C'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(sx + 8, by - 10);
  ctx.quadraticCurveTo(sx + 17, by - 13, sx + 14 + sw, by - 23);
  ctx.stroke();
  /* 小腳（走路交替） */
  const step = walking ? Math.sin(t * 10) * 1.6 : 0;
  for (const sd of [-4.5, 4.5]) {
    ctx.fillStyle = '#FFB35C';
    ctx.beginPath(); ctx.ellipse(sx + sd, sy - 1.5 + (sd < 0 ? step : -step) * 0.4, 3.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  }
  /* 鵝蛋身 */
  ctx.fillStyle = '#FFB35C';
  ctx.beginPath(); ctx.ellipse(sx, by - 12, 10, 10.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  /* 虎斑紋 */
  ctx.strokeStyle = '#E8933C'; ctx.lineWidth = 2.2;
  for (const [ox, oy] of [[-5, -18], [0, -20], [5, -18]]) {
    ctx.beginPath(); ctx.moveTo(sx + ox, by + oy - 1.5);
    ctx.quadraticCurveTo(sx + ox + 1, by + oy, sx + ox, by + oy + 2);
    ctx.stroke();
  }
  /* 胸前白 */
  ctx.fillStyle = '#FFF6EA';
  ctx.beginPath(); ctx.ellipse(sx, by - 8, 5.2, 6, 0, 0, Math.PI * 2); ctx.fill();
  /* 頭 */
  const hy = by - 26;
  for (const sd of [-1, 1]) {
    /* 三角耳 */
    ctx.fillStyle = '#FFB35C';
    ctx.beginPath();
    ctx.moveTo(sx + sd * 3.5, hy - 6.5);
    ctx.lineTo(sx + sd * 9.5, hy - 11.5);
    ctx.lineTo(sx + sd * 9.5, hy - 3.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    /* 內耳粉 */
    ctx.fillStyle = '#FFC2D4';
    ctx.beginPath();
    ctx.moveTo(sx + sd * 5.5, hy - 7);
    ctx.lineTo(sx + sd * 8.3, hy - 9.6);
    ctx.lineTo(sx + sd * 8.3, hy - 4.6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#FFB35C';
  ctx.beginPath(); ctx.arc(sx, hy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  /* 額頭斑紋 */
  ctx.strokeStyle = '#E8933C'; ctx.lineWidth = 1.8;
  for (const ox of [-3, 0, 3]) {
    ctx.beginPath(); ctx.moveTo(sx + ox, hy - 8.5); ctx.lineTo(sx + ox, hy - 5.5); ctx.stroke();
  }
  /* 臉：依親密分支（36-3）——≥60 開心閉眼∩+w嘴；30~60 圓眼平嘴；<30 圓眼撇嘴 */
  const h = happy ?? 60;
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  if (h >= 60) {
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.arc(sx + sd * 3.6, hy + 1.5, 2.1, Math.PI, 0); ctx.stroke();
    }
  } else {
    ctx.fillStyle = INK;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sx + sd * 3.6, hy + 1.2, 1.5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#F08A9B';
  ctx.beginPath(); ctx.arc(sx, hy + 4.2, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  if (h >= 60) {
    ctx.beginPath(); ctx.arc(sx - 1.4, hy + 6, 1.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx + 1.4, hy + 6, 1.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (h >= 30) {
    ctx.beginPath(); ctx.moveTo(sx - 1.6, hy + 6.2); ctx.lineTo(sx + 1.6, hy + 6.2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(sx, hy + 8.2, 1.8, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,143,178,0.5)';
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sx + sd * 6.6, hy + 4, 1.9, 0, Math.PI * 2); ctx.fill(); }
  /* 愛心（36-3）：升起淡出 */
  if (fx && fx.hearts) for (const hh of fx.hearts) {
    if (hh.t < 0) continue;
    const k = hh.t / 1.2;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = '#FF6B8A';
    drawHeartShape(ctx, tileScreen(hh.x, hh.y)[0], hy - 12 - k * 20, 3 + k * 2.5);
    ctx.globalAlpha = 1;
  }
  /* 進食（36-3）：貓前小盤+菜縮小+啃咬 */
  if (fx && fx.eat) {
    const e = fx.eat;
    const k = Math.min(1, e.t / 1.4);
    const px = sx - 16, py = sy - 3;
    ctx.fillStyle = '#FFF6EA';
    ctx.beginPath(); ctx.ellipse(px, py, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save();
    ctx.translate(px, py - 3);
    const sc = 0.5 * (1 - k * 0.45);
    ctx.scale(sc, sc);
    drawDish(ctx, 0, 0, COOK_RECIPES.find(r => r.id === e.id), t);
    ctx.restore();
    if (e.t < 1.2 && Math.sin(e.t * 16) > 0) {
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(sx - 11, hy + 3); ctx.lineTo(sx - 8, hy + 5); ctx.stroke();
    }
  }
  ctx.restore();
}
/* 36-3：小愛心 */
function drawHeartShape(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s, y + s * 0.2, x - s * 0.7, y - s * 0.9, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 0.9, x + s, y + s * 0.2, x, y + s * 0.9);
  ctx.fill();
}
