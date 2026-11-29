/* ══════════ 地圖：直直往下的步道 + 麥當勞 ══════════
 * 世界 = 980×660 單屏（與房間同座標系）。
 * 靜態部分預渲染到離屏畫布，動態（脈衝點、招牌、玩家）每幀畫。
 */
'use strict';

const MAPW = VW, MAPH = VH;
const ROAD = { x: 490, halfW: 95, top: 128, bot: 660 };
const ROAD_L = ROAD.x - ROAD.halfW, ROAD_R = ROAD.x + ROAD.halfW;
const MC = { x: 490, y: 432 };      /* 麥當勞的點 */
const MC_SHOP = { x0: 612, y0: 332 }; /* 小舖 */
const PK = { x: 490, y: 300 };        /* 第十八輪：遊樂園脈衝點（路中，麥當勞上方） */
const SC = { x: 420, y: 600 };        /* 第二十八輪：學校脈衝點（路左側底端，學校門前） */

const POND = { x: 770, y: 185, rx: 62, ry: 34 }; /* 第三十輪 30-4：湖（釣魚課；右上角麥當勞上方草地） */

let mapCanvas = null;

/* 字體載入後重建（招牌要用手寫體） */
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.ready.then(() => { mapCanvas = null; });
}

function ensureMap() {
  if (mapCanvas) return;
  const c = document.createElement('canvas');
  c.width = MAPW; c.height = MAPH;
  const ctx = c.getContext('2d');

  /* ── 草坪 ── */
  ctx.fillStyle = '#9CCB87';
  ctx.fillRect(0, 0, MAPW, MAPH);
  const prnd = mulberry32(11);
  ctx.fillStyle = 'rgba(143,196,126,0.55)';
  for (let i = 0; i < 7; i++) {
    const x = prnd() * MAPW, y = prnd() * MAPH;
    if (x > ROAD_L - 60 && x < ROAD_R + 60) continue;
    ctx.beginPath(); ctx.ellipse(x, y, 90 + prnd() * 80, 40 + prnd() * 30, prnd() * 3, 0, Math.PI * 2); ctx.fill();
  }
  /* 草紋小筆觸 */
  ctx.strokeStyle = '#7FB86B'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 80; i++) {
    let x = prnd() * MAPW, y = prnd() * MAPH;
    if (x > ROAD_L - 30 && x < ROAD_R + 30) x = prnd() < 0.5 ? prnd() * (ROAD_L - 60) : ROAD_R + 40 + prnd() * (MAPW - ROAD_R - 40);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - 6, x + (prnd() - 0.5) * 8, y - 11);
    ctx.stroke();
  }

  /* ── 道路（米白，兩邊手繪波邊） ── */
  handShape(ctx, [[ROAD_L + 4, ROAD.top], [ROAD_R - 4, ROAD.top], [ROAD_R - 4, MAPH], [ROAD_L + 4, MAPH]],
    { fill: '#F5EBD3', stroke: INK, lw: 3, seed: 5, amp: 3, segs: 6 });
  /* 中線虛線 */
  for (let y = 170; y < 640; y += 52)
    handLine(ctx, 490, y, 490, y + 26, { stroke: '#D9BE93', lw: 6, seed: y, amp: 1.5, segs: 2 });
  /* 小石頭 */
  const srnd = mulberry32(23);
  ctx.fillStyle = '#E4D2AF';
  for (let i = 0; i < 9; i++) {
    const x = ROAD_L + 20 + srnd() * (ROAD.halfW * 2 - 40), y = 180 + srnd() * 460;
    ctx.beginPath(); ctx.ellipse(x, y, 4 + srnd() * 4, 3 + srnd() * 2, srnd() * 3, 0, Math.PI * 2); ctx.fill();
  }

  /* ── 家（地圖頂端） ── */
  ctx.fillStyle = 'rgba(90,62,43,0.15)';
  ctx.beginPath(); ctx.ellipse(490, 156, 92, 16, 0, 0, Math.PI * 2); ctx.fill();
  handShape(ctx, [[424, 98], [556, 98], [556, 154], [424, 154]], { fill: '#FDF2DF', seed: 31 });
  handShape(ctx, [[404, 102], [490, 42], [576, 102]], { fill: '#B98A5F', seed: 32 });
  handShape(ctx, [[476, 118], [504, 118], [504, 154], [476, 154]], { fill: '#F5A8C0', seed: 33 });
  handEllipse(ctx, 490, 141, 3, 3, { fill: '#FFD98A', lw: 2, seed: 331 });
  handShape(ctx, [[516, 118], [544, 118], [544, 142], [516, 142]], { fill: '#CBE9F8', stroke: '#FFF7EA', lw: 3, seed: 34 });
  /* 小木牌「我的家」 */
  handLine(ctx, 352, 182, 352, 214, { stroke: '#B98A5F', lw: 5, seed: 35 });
  handShape(ctx, [[316, 158], [388, 158], [388, 188], [316, 188]], { fill: '#E9CDA9', seed: 36 });
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '700 24px RHR'; /* 第十三輪a：Long Cang(CDN) → 本地 RHR 圓體 */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('我的家', 352, 175);

  /* ── 麥當勞小舖（路右側） ── */
  /* 第三十輪 30-4：湖（右上角草地） */
  drawPond(ctx);

  const S = MC_SHOP;
  ctx.fillStyle = 'rgba(90,62,43,0.15)';
  ctx.beginPath(); ctx.ellipse(709, 490, 108, 14, 0, 0, Math.PI * 2); ctx.fill();
  /* 牆面 */
  handShape(ctx, [[S.x0, 372], [S.x0 + 194, 372], [S.x0 + 194, 488], [S.x0, 488]], { fill: '#F7EBD3', seed: 41 });
  /* 条纹雨篷（5 條 + 扇形邊） */
  const stripeW = 43.6, cols = ['#E2574C', '#FFF7EA'];
  for (let i = 0; i < 5; i++) {
    const x0 = 600 + stripeW * i;
    handShape(ctx, [[x0, 334], [x0 + stripeW, 334], [x0 + stripeW, 378], [x0, 378]],
      { fill: cols[i % 2], stroke: null, seed: 42 + i, amp: 1.5, segs: 2 });
    ctx.beginPath();
    ctx.arc(x0 + stripeW / 2, 378, stripeW / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = cols[i % 2]; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  }
  handLineLong(ctx, 600, 334, 818, 334, { seed: 43, amp: 1.5, lw: 3 });
  /* M 圓牌 */
  handEllipse(ctx, 709, 432, 34, 34, { fill: '#FFF8EC', lw: 3.5, seed: 44 });
  drawMLogo(ctx, 709, 432, 30);
  /* 門 */
  handShape(ctx, [[628, 434], [666, 434], [666, 488], [628, 488]], { fill: '#B98A5F', seed: 45 });
  handEllipse(ctx, 659, 462, 3, 3, { fill: '#FFD98A', lw: 2, seed: 451 });

  /* ── 樹 ── */
  drawMapTree(ctx, 838, 540, 1.15);
  drawMapTree(ctx, 128, 565, 0.9);
  drawMapTree(ctx, 95, 470, 0.9); /* 第十八輪：原 (150,250) 移來，避開遊樂園 */

  /* ── 第十八輪：遊樂園（路左側）── */
  drawPark(ctx);

  /* ── 小花 ── */
  const frnd = mulberry32(57);
  const petalCols = ['#FFC2D4', '#FFF7EA', '#F7C948'];
  for (let i = 0; i < 14; i++) {
    let x = frnd() * MAPW, y = 160 + frnd() * 480;
    if (x > ROAD_L - 40 && x < ROAD_R + 40) x = frnd() < 0.5 ? frnd() * (ROAD_L - 70) : ROAD_R + 60 + frnd() * (MAPW - ROAD_R - 60);
    if (x > 590 && y > 300 && x < 840 && y < 520) continue; /* 避開小舖 */
    const pc = petalCols[i % 3];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.fillStyle = pc;
      ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#E8A93C';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }

  /* ── 路邊草叢 ── */
  ctx.strokeStyle = '#6FA85E'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? ROAD_L - 14 : ROAD_R + 14;
    const y = 200 + i * 60;
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.quadraticCurveTo(side + b * 4, y - 8, side + b * 7, y - 13);
      ctx.stroke();
    }
  }

  /* ── 第二十八輪：學校（路左側底端，遊樂園下方）── */
  drawSchool(ctx);

  mapCanvas = c;
}

/* 第三十輪 30-4：湖（點開釣魚小遊戲；有釣魚課才能點） */
function drawPond(ctx) {
  const P = POND;
  /* 地影 */
  ctx.fillStyle = 'rgba(90,62,43,0.15)';
  ctx.beginPath(); ctx.ellipse(P.x, P.y + P.ry * 0.55, P.rx + 10, P.ry + 8, 0, 0, Math.PI * 2); ctx.fill();
  /* 湖岸石圈 */
  handEllipse(ctx, P.x, P.y, P.rx + 7, P.ry + 6, { fill: '#E9CDA9', stroke: null, seed: 71 });
  /* 湖水 */
  handEllipse(ctx, P.x, P.y, P.rx, P.ry, { fill: '#8FD3E8', stroke: INK, lw: 3, seed: 72 });
  /* 波光 */
  handLine(ctx, P.x - 30, P.y - 6, P.x - 8, P.y - 12, { stroke: 'rgba(255,255,255,0.75)', lw: 2.5, seed: 73, amp: 1.5, segs: 2 });
  handLine(ctx, P.x + 6, P.y + 8, P.x + 30, P.y + 3, { stroke: 'rgba(255,255,255,0.6)', lw: 2.5, seed: 74, amp: 1.5, segs: 2 });
  /* 睡蓮 */
  handEllipse(ctx, P.x - 32, P.y + 10, 9, 5, { fill: '#7BC8A4', stroke: INK, lw: 1.6, seed: 75 });
  handEllipse(ctx, P.x + 38, P.y - 10, 8, 4.5, { fill: '#8FC47E', stroke: INK, lw: 1.6, seed: 76 });
  /* 小碼頭（湖左側伸入）+ 釣竿 */
  handShape(ctx, [[P.x - P.rx - 6, P.y - 8], [P.x - P.rx + 26, P.y - 4], [P.x - P.rx + 26, P.y + 10], [P.x - P.rx - 6, P.y + 6]], { fill: '#D9B98C', stroke: INK, lw: 2.5, seed: 77, amp: 1.5, segs: 2 });
  handLine(ctx, P.x - P.rx + 22, P.y - 2, P.x - P.rx + 44, P.y - 26, { stroke: '#8A5A3B', lw: 3, seed: 78, amp: 1, segs: 2 });
  handLine(ctx, P.x - P.rx + 44, P.y - 26, P.x - P.rx + 40, P.y + 2, { stroke: '#FFF7EA', lw: 1.5, seed: 79, amp: 0.6, segs: 2 });
  /* 「釣」木牌 */
  handLine(ctx, P.x + P.rx + 16, P.y + 26, P.x + P.rx + 16, P.y + 4, { stroke: '#B98A5F', lw: 4, seed: 80 });
  handShape(ctx, [[P.x + P.rx + 2, P.y - 16], [P.x + P.rx + 30, P.y - 16], [P.x + P.rx + 30, P.y + 4], [P.x + P.rx + 2, P.y + 4]], { fill: '#E9CDA9', stroke: INK, lw: 2, seed: 81 });
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '700 16px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('釣', P.x + P.rx + 16, P.y - 6);
}

function drawMapTree(ctx, x, y, s) {
  handShape(ctx, [[x - 7 * s, y], [x + 7 * s, y], [x + 5 * s, y - 40 * s], [x - 5 * s, y - 40 * s]],
    { fill: '#B98A5F', seed: Math.round(x + y), amp: 1.5 });
  handEllipse(ctx, x - 16 * s, y - 58 * s, 22 * s, 19 * s, { fill: '#7FB86B', stroke: null, seed: Math.round(x) });
  handEllipse(ctx, x + 16 * s, y - 60 * s, 22 * s, 19 * s, { fill: '#8FC47E', stroke: null, seed: Math.round(x) + 1 });
  handEllipse(ctx, x, y - 78 * s, 26 * s, 22 * s, { fill: '#6FA85E', stroke: null, seed: Math.round(x) + 2 });
}

/* 第十八輪：遊樂園（路左側：摩天輪＋雲霄飛車＋大門口） */
function drawPark(ctx) {
  /* 地影 */
  ctx.fillStyle = 'rgba(90,62,43,0.15)';
  ctx.beginPath(); ctx.ellipse(155, 378, 88, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(315, 338, 80, 10, 0, 0, Math.PI * 2); ctx.fill();

  /* ── 摩天輪（中心 155,270 R=70）── */
  const W = { x: 155, y: 270, r: 70 };
  /* 支架 A 字 */
  ctx.strokeStyle = '#B98A5F'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(W.x - 32, 375); ctx.lineTo(W.x, W.y); ctx.lineTo(W.x + 32, 375); ctx.stroke();
  /* 外環 */
  ctx.strokeStyle = '#E2574C'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(W.x, W.y, W.r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#F7C948'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(W.x, W.y, W.r - 6, 0, Math.PI * 2); ctx.stroke();
  /* 輻條 8 根＋座艙 6 個 */
  const gondolaCols = ['#FF9EC4', '#7FC8F8', '#B6E388', '#F7C948', '#C9A6F0', '#FFB27A'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    ctx.strokeStyle = 'rgba(255,247,234,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(W.x, W.y);
    ctx.lineTo(W.x + Math.cos(a) * W.r, W.y + Math.sin(a) * W.r); ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const gx = W.x + Math.cos(a) * W.r, gy = W.y + Math.sin(a) * W.r;
    ctx.fillStyle = gondolaCols[i];
    handShape(ctx, [[gx - 8, gy], [gx + 8, gy], [gx + 8, gy + 14], [gx - 8, gy + 14]], { fill: gondolaCols[i], seed: 70 + i, amp: 1 });
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(gx - 8, gy, 16, 14);
  }
  /* 軸心＋頂端小旗 */
  handEllipse(ctx, W.x, W.y, 8, 8, { fill: '#FFF8EC', lw: 3, seed: 71 });
  ctx.strokeStyle = '#B98A5F'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W.x, W.y - W.r); ctx.lineTo(W.x, W.y - W.r - 18); ctx.stroke();
  ctx.fillStyle = '#E2574C';
  ctx.beginPath(); ctx.moveTo(W.x, W.y - W.r - 18); ctx.lineTo(W.x + 16, W.y - W.r - 13); ctx.lineTo(W.x, W.y - W.r - 8); ctx.closePath(); ctx.fill();

  /* ── 雲霄飛車（x 245~388, y 200~335）── */
  /* 支柱 */
  ctx.strokeStyle = '#C9A27C'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const posts = [[258, 330, 320], [283, 245, 320], [305, 205, 320], [330, 285, 320], [355, 300, 320], [378, 230, 320]];
  for (const [px, py, py2] of posts) {
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py2); ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(px - 8, py2); ctx.lineTo(px + 8, py); ctx.moveTo(px + 8, py2); ctx.lineTo(px - 8, py); ctx.stroke();
    ctx.lineWidth = 4;
  }
  /* 軌道（兩條鐵軌） */
  const track = (off) => {
    ctx.beginPath();
    ctx.moveTo(245, 330 - off);
    ctx.bezierCurveTo(262, 218 - off, 288, 200 - off, 305, 205 - off);
    ctx.bezierCurveTo(322, 210 - off, 330, 300 - off, 352, 300 - off);
    ctx.bezierCurveTo(368, 300 - off, 372, 228 - off, 388, 232 - off);
    ctx.stroke();
  };
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  track(0);
  ctx.strokeStyle = '#E2574C'; ctx.lineWidth = 2;
  track(7);
  /* 小列車（停在頂峰） */
  ctx.fillStyle = '#7FC8F8';
  handShape(ctx, [[292, 188], [318, 188], [318, 202], [292, 202]], { fill: '#7FC8F8', seed: 72, amp: 1 });
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(292, 188, 26, 14);
  ctx.fillStyle = '#F7C948';
  handShape(ctx, [[320, 190], [338, 194], [336, 207], [319, 203]], { fill: '#F7C948', seed: 73, amp: 1 });
  ctx.strokeRect(320, 190, 18, 13);

  /* ── 大門口（310~370）── */
  /* 兩根柱＋拱頂 */
  handShape(ctx, [[310, 340], [320, 340], [320, 408], [310, 408]], { fill: '#E2574C', seed: 74 });
  handShape(ctx, [[360, 340], [370, 340], [370, 408], [360, 408]], { fill: '#E2574C', seed: 75 });
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(315, 342); ctx.quadraticCurveTo(340, 318, 365, 342); ctx.stroke();
  ctx.strokeStyle = '#F7C948'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(315, 338); ctx.quadraticCurveTo(340, 314, 365, 338); ctx.stroke();
  /* 招牌「遊樂園」 */
  handShape(ctx, [[296, 344], [384, 344], [384, 372], [296, 372]], { fill: '#FFF8EC', seed: 76, amp: 2 });
  ctx.fillStyle = '#E2574C';
  ctx.font = '900 26px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('遊樂園', 340, 359);
  /* 門口小氣球 */
  for (const [bx, by, bc] of [[300, 396, '#FF9EC4'], [380, 392, '#7FC8F8']]) {
    ctx.strokeStyle = 'rgba(90,62,43,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx, by + 10); ctx.lineTo(bx, by + 22); ctx.stroke();
    handEllipse(ctx, bx, by, 7, 8, { fill: bc, lw: 2, seed: bx });
  }
}

/* 黃色 M 拱（麥當勞風，純圖形） */
/* 第二十八輪：學校（路左側底端：塔樓時鐘+紅旗+「學校」招牌+雙窗雙簕） */
function drawSchool(ctx) {
  const L = 120, R = 375, wallTop = 545, base = 648;
  /* 地影 */
  ctx.fillStyle = 'rgba(90,62,43,0.15)';
  ctx.beginPath(); ctx.ellipse(247, base + 6, 150, 14, 0, 0, Math.PI * 2); ctx.fill();
  /* 主屋頂（中央塔從中間竄出） */
  handShape(ctx, [[L - 15, wallTop], [245, 462], [R + 15, wallTop]], { fill: '#B98A5F', seed: 94 });
  /* 中央塔 */
  handShape(ctx, [[215, 480], [275, 480], [275, 550], [215, 550]], { fill: '#FDF2DF', seed: 90 });
  handShape(ctx, [[208, 480], [245, 442], [282, 480]], { fill: '#B98A5F', seed: 91 });
  /* 塔上時鐘 */
  handEllipse(ctx, 245, 512, 15, 15, { fill: '#FFF8EC', lw: 3, seed: 92 });
  ctx.strokeStyle = '#5A3E2B'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(245, 512); ctx.lineTo(245, 502); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(245, 512); ctx.lineTo(252, 516); ctx.stroke();
  /* 旗杆+紅旗 */
  handLine(ctx, 245, 442, 245, 420, { stroke: '#B98A5F', lw: 3, seed: 93 });
  ctx.fillStyle = '#E2574C';
  ctx.beginPath(); ctx.moveTo(245, 420); ctx.lineTo(268, 426); ctx.lineTo(245, 432); ctx.closePath(); ctx.fill();
  /* 牆面 */
  handShape(ctx, [[L, wallTop], [R, wallTop], [R, base], [L, base]], { fill: '#FFF8EC', seed: 95 });
  /* 輕磚線 */
  for (const yy of [575, 605, 630])
    handLine(ctx, L + 6, yy, R - 6, yy, { stroke: 'rgba(122,82,54,0.15)', lw: 2, seed: yy });
  /* 招牌「學校」 */
  handShape(ctx, [[175, 552], [315, 552], [315, 584], [175, 584]], { fill: '#FFF8EC', seed: 96, amp: 2 });
  ctx.fillStyle = '#E2574C';
  ctx.font = '900 28px RHR';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('學 校', 245, 569);
  /* 門簷+門 */
  handShape(ctx, [[215, 588], [275, 588], [275, 596], [215, 596]], { fill: '#E2574C', seed: 98 });
  handShape(ctx, [[225, 596], [265, 596], [265, 648], [225, 648]], { fill: '#B98A5F', seed: 97 });
  handEllipse(ctx, 258, 622, 3, 3, { fill: '#FFD98A', lw: 2, seed: 971 });
  /* 窗（左右各一） */
  for (const wx of [152, 338])
    handShape(ctx, [[wx - 15, 596], [wx + 15, 596], [wx + 15, 626], [wx - 15, 626]], { fill: '#CBE9F8', stroke: '#FFF7EA', lw: 3, seed: wx });
  /* 門前階梯 */
  handShape(ctx, [[216, 648], [274, 648], [274, 655], [216, 655]], { fill: '#E4D2AF', seed: 99 });
  /* 小簕×2 */
  handEllipse(ctx, 134, 640, 16, 12, { fill: '#7FB86B', stroke: null, seed: 991 });
  handEllipse(ctx, 360, 640, 16, 12, { fill: '#8FC47E', stroke: null, seed: 992 });
}

function drawMLogo(ctx, x, y, s) {
  ctx.save();
  ctx.strokeStyle = '#F7C948';
  ctx.lineWidth = s * 0.24;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const w = s * 0.53;
  const arch = (x0) => {
    ctx.beginPath();
    ctx.moveTo(x0, y + s * 0.55);
    ctx.lineTo(x0, y - s * 0.12);
    ctx.quadraticCurveTo(x0, y - s * 0.6, x0 + w / 2, y - s * 0.6);
    ctx.quadraticCurveTo(x0 + w, y - s * 0.12, x0 + w, y + s * 0.55);
    ctx.stroke();
  };
  arch(x - w);
  arch(x);
  ctx.restore();
}

/* 動態層：脈衝點 + 招牌 + 玩家 */
function renderMap(ctx, t, player) {
  ensureMap();
  ctx.drawImage(mapCanvas, 0, 0);

  /* 麥當勞脈衝圈 */
  for (let i = 0; i < 2; i++) {
    const pr = ((t * 0.55) + i * 0.5) % 1;
    ctx.strokeStyle = `rgba(122,82,54,${(0.55 * (1 - pr)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(MC.x, MC.y, 16 + pr * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  handEllipse(ctx, MC.x, MC.y, 13, 13, { fill: INK, lw: 3, seed: 61 });
  handEllipse(ctx, MC.x, MC.y, 5, 5, { fill: '#FFF8EC', stroke: null, seed: 62 });

  /* 第十八輪：遊樂園脈衝圈（粉紅系，區分麥當勞） */
  for (let i = 0; i < 2; i++) {
    const pr = ((t * 0.5) + i * 0.5) % 1;
    ctx.strokeStyle = `rgba(226,87,164,${(0.55 * (1 - pr)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(PK.x, PK.y, 14 + pr * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  handEllipse(ctx, PK.x, PK.y, 11, 11, { fill: '#E2574C', lw: 3, seed: 65 });
  ctx.fillStyle = '#FFF8EC';
  ctx.font = '900 13px RHR'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('玩', PK.x, PK.y + 1);

  /* 第二十八輪：學校脈衝圈（紫色系，區分麥當勞棕/遊樂園粉） */
  for (let i = 0; i < 2; i++) {
    const pr = ((t * 0.5) + i * 0.5) % 1;
    ctx.strokeStyle = `rgba(155,110,196,${(0.55 * (1 - pr)).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(SC.x, SC.y, 14 + pr * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  handEllipse(ctx, SC.x, SC.y, 11, 11, { fill: '#9B6EC4', lw: 3, seed: 66 });
  ctx.fillStyle = '#FFF8EC';
  ctx.font = '900 13px RHR'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('學', SC.x, SC.y + 1);

  /* 招牌（輕輕上下浮動） */
  const bob = Math.sin(t * 1.8) * 4;
  handShape(ctx, [[MC.x - 75, 322 + bob], [MC.x + 75, 322 + bob], [MC.x + 75, 376 + bob], [MC.x - 75, 376 + bob]],
    { fill: '#FFF8EC', seed: 63, amp: 2 });
  handShape(ctx, [[MC.x - 13, 376 + bob], [MC.x + 13, 376 + bob], [MC.x, 394 + bob]],
    { fill: '#FFF8EC', seed: 64, amp: 1 });
  ctx.fillStyle = '#5A3E2B';
  ctx.font = '900 40px RHR'; /* 第十三輪a：招牌加粗更活潑 */
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('麥當勞', MC.x, 352 + bob);

  /* 玩家 */
  const m = player;
  drawCharacter(ctx, Game.playerCfg, {
    x: m.x, y: m.y,
    facing: m.facing, t: m.walkT,
    walking: m.walking,
    scale: 1,
    pose: m.pose || undefined, /* 16a：地圖擺拍 */
  });

  /* 第四十五輪 45-1：戶外天氣（雨/夜陰暗＋雨絲動畫） */
  if (DAYLIGHT.night || DAYLIGHT.rain) {
    ctx.fillStyle = DAYLIGHT.rain ? 'rgba(45,60,90,0.16)' : 'rgba(35,45,95,0.20)';
    ctx.fillRect(0, 0, 980, 660);
    if (DAYLIGHT.rain) {
      ctx.strokeStyle = 'rgba(150,185,230,0.4)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 26; i++) {
        const sp = 220 + (i % 4) * 60;
        const bx = ((i * 137.5 + t * 30) % 1000) - 10;
        const by = ((i * 211.3 + t * sp) % 700) - 20;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 6, by + 16); ctx.stroke();
      }
    }
  }
}
