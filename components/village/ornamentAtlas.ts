// 업그레이드 볼(오너먼트)의 "무늬 그림"을 한 장(아틀라스)에 모아 그리는 곳입니다.
//
// 🎨 왜 그림(텍스처)으로 그리나요?
//  - 타탄 체크·눈꽃·별·솔가지처럼 가는 무늬는 "면마다 색칠"로는 거칠어서 흉내 낼 수 없습니다.
//  - 그래서 브라우저의 2D 캔버스에 무늬를 직접 그리고, 그 그림을 공에 감싸 붙입니다.
//
// 🗂 아틀라스(한 장에 여러 칸)
//  - 공 6종 + 리본 타탄 + 흰 칸을 큰 그림 한 장에 칸을 나눠 그립니다.
//  - 공이 아닌 부품(꼭지·솔가지·다른 오너먼트)은 "흰 칸"을 가리켜서 꼭짓점 색 그대로 나옵니다.
//    → 모든 업그레이드 오너먼트가 재질 하나를 같이 쓰고, 오너먼트 하나는 그리기 한 번으로 끝납니다.
//
// 🌐 공에 붙이는 방법(위도·경도 그림)
//  - 지구본 지도처럼, 그림의 가로 = 공의 둘레 한 바퀴, 세로 = 위(북극)에서 아래(남극)까지입니다.
//  - 칸의 가로세로 비가 2:1 이라서 공 한가운데(적도)에서는 무늬가 찌그러지지 않습니다.
//  - 위·아래로 갈수록 가로가 좁아지므로, 그 근처 무늬는 가로로 넓게 그려 보정합니다(lonLat 도우미).
//  - 칸 가장자리에는 PAD 만큼 여백을 두고 무늬를 이어 그려, 멀리서 볼 때(mipmap) 옆 칸 색이 번지지 않게 합니다.
//
// ⚠️ 캔버스는 브라우저에만 있습니다. 그래서 모듈이 불러와질 때가 아니라 "처음 필요할 때" 만들고, 한 번만 만들어 둡니다(SSR 안전).

import * as THREE from "three";

/**
 * 아틀라스의 가로·세로 픽셀 수.
 * (11.30: 주민이 색을 고르는 볼의 무늬 네 칸을 더하려고 세로를 두 줄(1024) 늘렸습니다.
 *  ⚡ 80% 업그레이드 도안(위쪽 여섯 칸)을 더 쓰지 않게 되면 그 칸들을 지워서 2048×1536 으로 줄입니다. 원래 크기보다 작아집니다)
 */
const ATLAS_W = 2048;
const ATLAS_H = 3072;
/** 칸 하나의 크기 (가로:세로 = 2:1, 공의 둘레:반 둘레와 맞춤) */
const CELL_W = 1024;
const CELL_H = 512;
/** 칸 가장자리 여백. 이 안쪽(IW×IH)이 공의 uv 0~1 에 대응합니다 */
const PAD = 24;
const IW = CELL_W - PAD * 2;
const IH = CELL_H - PAD * 2;

/** 리본 무늬를 붙일 때 "길이 1(공 반지름)"이 몇 픽셀인지 */
const RIBBON_PX_PER_UNIT = 280;

/** 칸 이름 → (가로 몇 번째, 세로 몇 번째) */
const CELLS = {
  tartan: [0, 0],
  snow: [1, 0],
  gold: [0, 1],
  cream: [1, 1],
  stars: [0, 2],
  bands: [1, 2],
  white: [0, 3],
  ribbonTartan: [1, 3],
  // 색과 상관없는 무늬 (투명 바탕에 금색·흰색·반투명 띠로만 그려서, 어떤 공 색 위에도 얹을 수 있습니다)
  nNordic: [0, 4],
  nTartan: [1, 4],
  nStars: [0, 5],
  nSnow: [1, 5],
} as const;
export type AtlasCell = keyof typeof CELLS;

/** 픽셀 좌표(캔버스 기준, 위가 0) → uv (아래가 0) */
const toUV = (px: number, py: number): [number, number] => [px / ATLAS_W, 1 - py / ATLAS_H];

/** 흰 칸의 한가운데 uv: 무늬 없는 부품이 가리키는 곳 */
export const WHITE_UV: [number, number] = toUV(
  CELLS.white[0] * CELL_W + CELL_W / 2,
  CELLS.white[1] * CELL_H + CELL_H / 2,
);

/**
 * 공(SphereGeometry)의 uv(u: 둘레 0~1, v: 아래 0~위 1)를 그 공의 칸 안의 uv 로 바꾸는 함수를 줍니다.
 * (공의 정면(+z)이 칸의 가로 한가운데에 오도록 공을 만드는 쪽에서 맞춰 둡니다)
 */
export function sphereUV(cell: AtlasCell) {
  const [cx, cy] = CELLS[cell];
  return (u: number, v: number): [number, number] =>
    toUV(cx * CELL_W + PAD + u * IW, cy * CELL_H + PAD + (1 - v) * IH);
}

/**
 * 리본처럼 평평한 부품의 uv: 부품의 (x, y)를 그림 칸의 한가운데를 중심으로 그대로 펼쳐 붙입니다.
 * x, y 는 공 반지름을 1 로 본 길이입니다. 칸 안(가로 ±1.7, 세로 ±0.8)에 들어오게 쓰세요.
 */
export function ribbonUV(x: number, y: number): [number, number] {
  const [cx, cy] = CELLS.ribbonTartan;
  return toUV(
    cx * CELL_W + CELL_W / 2 + x * RIBBON_PX_PER_UNIT,
    cy * CELL_H + CELL_H / 2 - y * RIBBON_PX_PER_UNIT,
  );
}

// ───────── 그리기 도구 ─────────

type Ctx = CanvasRenderingContext2D;

/** 그림 색 모음 */
const C = {
  tartanRed: "#b8121e",
  tartanDarkRed: "#6e0912",
  tartanGreen: "#0d5b2d",
  gold: "#e9c45c",
  goldLight: "#fbe9a6",
  goldDark: "#a97c1c",
  goldDeep: "#7a5410",
};

/** 같은 그림이 매번 똑같이 나오도록 씨앗이 있는 난수 (mulberry32) */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 위도(도)·경도(도) → 칸 안쪽 픽셀 좌표. 경도 0 이 공의 정면(칸 가로 한가운데)입니다 */
const lonLat = (lon: number, lat: number): [number, number] => [
  IW * (0.5 + lon / 360),
  IH * (0.5 - lat / 180),
];

/** 위도에서 가로를 얼마나 넓게 그려야 둥글게 보이는지 (북극·남극 근처는 너무 커지지 않게 제한) */
const stretchAt = (lat: number) => 1 / Math.max(Math.cos((lat * Math.PI) / 180), 0.4);

/**
 * 칸 하나를 그립니다. draw 는 "칸 안쪽(0~IW × 0~IH)" 좌표로 그리면 됩니다.
 * 가로로 이어지는 공이라서, 같은 그림을 좌우로 한 칸씩 옮겨 한 번씩 더 그려 여백 쪽까지 무늬가 이어지게 합니다.
 */
function paintCell(ctx: Ctx, cell: AtlasCell, draw: () => void) {
  const [cx, cy] = CELLS[cell];
  for (const shift of [-IW, 0, IW]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx * CELL_W, cy * CELL_H, CELL_W, CELL_H);
    ctx.clip();
    ctx.translate(cx * CELL_W + PAD + shift, cy * CELL_H + PAD);
    draw();
    ctx.restore();
  }
}

/** 칸 전체(여백 포함)를 한 가지 모양으로 채웁니다. 여백까지 같은 바탕색이어야 가장자리가 어색하지 않습니다 */
function fillCell(ctx: Ctx, cell: AtlasCell, fill: string | CanvasGradient | ((ctx: Ctx) => CanvasGradient)) {
  const [cx, cy] = CELLS[cell];
  ctx.save();
  ctx.translate(cx * CELL_W + PAD, cy * CELL_H + PAD);
  ctx.fillStyle = typeof fill === "function" ? fill(ctx) : fill;
  ctx.fillRect(-PAD, -PAD, CELL_W, CELL_H);
  ctx.restore();
}

/** 위(0)에서 아래(IH)로 가는 색 그라데이션 */
const vGradient = (ctx: Ctx, stops: [number, string][]) => {
  const g = ctx.createLinearGradient(0, -PAD, 0, IH + PAD);
  for (const [t, color] of stops) g.addColorStop(t, color);
  return g;
};

// ───────── 타탄 체크 ─────────

/**
 * 타탄 체크를 (x0, y0, w, h) 영역에 그립니다. 세로 줄(pv 간격)과 가로 줄(ph 간격)을 반투명으로 겹쳐서
 * 줄이 겹친 곳이 더 짙어지는 "천" 느낌을 냅니다. 금색 가는 줄과 은은한 능직(비스듬한 결)도 더합니다.
 */
function tartan(ctx: Ctx, x0: number, y0: number, w: number, h: number, pv: number, ph: number, greenW = 0.26) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, w, h);
  ctx.clip();
  ctx.fillStyle = C.tartanRed;
  ctx.fillRect(x0, y0, w, h);
  const s = pv / 82; // 줄 굵기의 기준 배율
  // 세로 줄
  for (let x = x0 - pv; x < x0 + w + pv; x += pv) {
    ctx.fillStyle = "rgba(70,0,10,0.38)";
    ctx.fillRect(x + pv * 0.06, y0, pv * 0.2, h);
    ctx.fillStyle = "rgba(13,91,45,0.9)";
    ctx.fillRect(x + pv * (0.5 - greenW / 2), y0, pv * greenW, h);
    ctx.fillStyle = "rgba(4,38,18,0.55)";
    ctx.fillRect(x + pv * 0.5, y0, pv * 0.045, h);
    ctx.fillStyle = "rgba(240,205,100,0.95)";
    ctx.fillRect(x + pv * 0.3, y0, 2.2 * s, h);
    ctx.fillRect(x + pv * 0.7, y0, 2.2 * s, h);
  }
  // 가로 줄 (세로보다 살짝 옅게 → 겹치는 곳이 격자처럼 보임)
  for (let y = y0 - ph; y < y0 + h + ph; y += ph) {
    ctx.fillStyle = "rgba(70,0,10,0.3)";
    ctx.fillRect(x0, y + ph * 0.06, w, ph * 0.2);
    ctx.fillStyle = "rgba(13,91,45,0.78)";
    ctx.fillRect(x0, y + ph * (0.5 - greenW / 2), w, ph * greenW);
    ctx.fillStyle = "rgba(4,38,18,0.45)";
    ctx.fillRect(x0, y + ph * 0.5, w, ph * 0.045);
    ctx.fillStyle = "rgba(240,205,100,0.95)";
    ctx.fillRect(x0, y + ph * 0.3, w, 2.2 * s);
    ctx.fillRect(x0, y + ph * 0.7, w, 2.2 * s);
  }
  // 능직: 아주 옅은 비스듬한 결
  ctx.lineWidth = 1;
  for (let d = -h; d < w; d += 5) {
    ctx.strokeStyle = (d / 5) % 2 === 0 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.05)";
    ctx.beginPath();
    ctx.moveTo(x0 + d, y0);
    ctx.lineTo(x0 + d + h, y0 + h);
    ctx.stroke();
  }
  ctx.restore();
}

// ───────── 금색 무늬 도우미 ─────────

/** 입체감 있는 금색 선: 어두운 금을 살짝 비껴 깔고, 밝은 금을 그 위에 얹습니다 */
function goldStroke(ctx: Ctx, width: number, path: () => void) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = C.goldDeep;
  ctx.lineWidth = width * 1.5;
  ctx.save();
  ctx.translate(width * 0.35, width * 0.4);
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = width;
  ctx.beginPath();
  path();
  ctx.stroke();
  ctx.strokeStyle = C.goldLight;
  ctx.lineWidth = width * 0.35;
  ctx.beginPath();
  path();
  ctx.stroke();
}

/** 눈꽃: 여섯 갈래 + 곁가지 + 끝 장식. R = 반지름(픽셀) */
function snowflake(ctx: Ctx, x: number, y: number, R: number, lat: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(stretchAt(lat), 1);
  goldStroke(ctx, Math.max(R * 0.075, 2.2), () => {
    for (let k = 0; k < 6; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI) / 3);
      // 긴 가지
      ctx.moveTo(0, -R * 0.12);
      ctx.lineTo(0, -R);
      // 곁가지 세 쌍 (안쪽이 길고 바깥은 짧게)
      for (const [t, len] of [
        [0.36, 0.34],
        [0.58, 0.28],
        [0.8, 0.17],
      ]) {
        for (const side of [-1, 1]) {
          ctx.moveTo(0, -R * t);
          ctx.lineTo(side * R * len * 0.74, -R * t - R * len * 0.74);
        }
      }
      // 끝의 작은 마름모
      ctx.moveTo(0, -R * 1.0);
      ctx.lineTo(R * 0.07, -R * 1.1);
      ctx.lineTo(0, -R * 1.2);
      ctx.lineTo(-R * 0.07, -R * 1.1);
      ctx.closePath();
      ctx.restore();
    }
    // 가운데 육각 고리
    for (let k = 0; k <= 6; k++) {
      const a = (k * Math.PI) / 3;
      const px = Math.sin(a) * R * 0.16;
      const py = -Math.cos(a) * R * 0.16;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  });
  ctx.restore();
}

/** 금색 점 하나 (살짝 볼록한 느낌) */
function goldDot(ctx: Ctx, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, C.goldLight);
  g.addColorStop(0.55, C.gold);
  g.addColorStop(1, C.goldDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 금색 별. 뾰족한 끝(바깥점)과 들어간 곳(안쪽점)을 번갈아 이은 16각형을 가운데에서 삼각형으로 쪼개고,
 * 삼각형마다 밝은 금·짙은 금을 번갈아 칠해서 면이 접힌 듯한 입체감을 냅니다.
 */
function goldStar(ctx: Ctx, x: number, y: number, R: number, lat: number, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(stretchAt(lat), 1);
  ctx.rotate(tilt);
  const pts: [number, number][] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    // 짝수: 뾰족한 끝 (상하좌우는 길게, 대각선은 짧게), 홀수: 들어간 곳
    const r = k % 2 === 1 ? R * 0.17 : k % 4 === 0 ? R : R * 0.5;
    pts.push([Math.sin(a) * r, -Math.cos(a) * r]);
  }
  for (let k = 0; k < 16; k++) {
    const [ax, ay] = pts[k];
    const [bx, by] = pts[(k + 1) % 16];
    ctx.fillStyle = k % 2 === 0 ? "#fbe08a" : "#c08c20";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(122,84,16,0.7)";
  ctx.lineWidth = Math.max(R * 0.02, 1);
  ctx.beginPath();
  pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

// ───────── 솔가지·열매·솔방울 (크림 볼) ─────────

const NEEDLE_COLORS = ["#1b5a2a", "#26763a", "#14451f", "#2f8442"];

/** 솔가지 하나: 줄기를 따라 양쪽으로 바늘잎을 촘촘히 냅니다 */
function sprig(ctx: Ctx, x: number, y: number, angle: number, length: number, rnd: () => number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#4a2f16";
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  ctx.stroke();
  ctx.lineWidth = 4.6;
  for (let t = 0.04; t <= 1.001; t += 0.055) {
    const len = (1 - t * 0.55) * 40;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = NEEDLE_COLORS[Math.floor(rnd() * NEEDLE_COLORS.length)];
      const a = side * (0.85 + rnd() * 0.25);
      ctx.beginPath();
      ctx.moveTo(t * length, 0);
      ctx.lineTo(t * length + Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 빨간 열매 한 알 (하이라이트 포함) */
function berry(ctx: Ctx, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#ff6a6a");
  g.addColorStop(0.45, "#cf1522");
  g.addColorStop(1, "#6e0912");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

/** 솔방울: 갈색 타원 위에 비늘을 겹쳐 그립니다 */
function pineCone(ctx: Ctx, x: number, y: number, size: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#5a3418";
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.55, size, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let row = -3; row <= 3; row++) {
    for (let col = -1; col <= 1; col++) {
      const px = col * size * 0.42 + (row % 2) * size * 0.2;
      const py = row * size * 0.3;
      if ((px / (size * 0.55)) ** 2 + (py / size) ** 2 > 0.9) continue;
      ctx.fillStyle = row % 2 === 0 ? "#9a6a36" : "#7c4f26";
      ctx.beginPath();
      ctx.ellipse(px, py, size * 0.26, size * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(40,20,5,0.6)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 금색 마름모 그물: 비스듬한 선 두 방향을 겹쳐 그립니다. (y0~y1 구간만) */
function goldLattice(ctx: Ctx, y0: number, y1: number, count: number) {
  const step = IW / count;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-PAD, y0, IW + PAD * 2, y1 - y0);
  ctx.clip();
  const slope = (y1 - y0) * 0.5; // 선이 한 번 기울 때 가로로 가는 거리
  const draw = (width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = -slope - step; x < IW + slope + step; x += step) {
      ctx.moveTo(x, y0);
      ctx.lineTo(x + slope, y1);
      ctx.moveTo(x + slope, y0);
      ctx.lineTo(x, y1);
    }
    ctx.stroke();
  };
  draw(3.4, "rgba(168,124,28,0.95)");
  draw(1.3, "rgba(250,224,140,0.95)");
  ctx.restore();
}

// ───────── 칸별 그림 ─────────

function drawTartanBall(ctx: Ctx) {
  const cell: AtlasCell = "tartan";
  fillCell(ctx, cell, C.tartanRed);
  // 세로 8칸이 둘레를 정확히 한 바퀴 돌아야 이음매가 안 보입니다(앞면에 큰 칸이 가로 3~4개). 가로는 반 바퀴에 4칸. 초록 띠는 넓게
  paintCell(ctx, cell, () => tartan(ctx, 0, -PAD, IW, IH + PAD * 2, IW / 8, IH / 4, 0.4));
}

function drawSnowBall(ctx: Ctx) {
  const cell: AtlasCell = "snow";
  fillCell(ctx, cell, (c) =>
    vGradient(c, [
      [0, "#0a3a20"],
      [0.5, "#0e5a30"],
      [1, "#093a20"],
    ]),
  );
  const rnd = seeded(11);
  paintCell(ctx, cell, () => {
    // 금색 점: 위도에 따라 가로로 넓혀 둥글게
    for (let i = 0; i < 90; i++) {
      const lon = rnd() * 360 - 180;
      const lat = rnd() * 150 - 75;
      const [x, y] = lonLat(lon, lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(stretchAt(lat), 1);
      goldDot(ctx, 0, 0, 2 + rnd() * 2.6);
      ctx.restore();
    }
    // 눈꽃: [경도, 위도, 반지름]
    const flakes: [number, number, number][] = [
      [0, 4, 78],
      [-62, -8, 42],
      [64, -16, 46],
      [-118, 14, 50],
      [122, 6, 46],
      [180, 0, 62],
      [-28, -56, 26],
      [36, -52, 28],
      [-36, 54, 24],
      [34, 56, 22],
    ];
    for (const [lon, lat, R] of flakes) {
      const [x, y] = lonLat(lon, lat);
      snowflake(ctx, x, y, R, lat);
    }
  });
}

function drawGoldBall(ctx: Ctx) {
  const cell: AtlasCell = "gold";
  // 거울 같은 금: 위는 밝은 하늘 반사, 가운데는 짙은 갈색 수평선 띠, 아래는 따뜻한 반사 → 대비를 크게
  fillCell(ctx, cell, (c) =>
    vGradient(c, [
      [0, "#fff6c0"],
      [0.1, "#fbe27a"],
      [0.24, "#e9b83a"],
      [0.36, "#b87a14"],
      [0.45, "#55300a"],
      [0.54, "#6e4209"],
      [0.64, "#e3a830"],
      [0.8, "#ffe590"],
      [0.92, "#cf9524"],
      [1, "#5a3406"],
    ]),
  );
  paintCell(ctx, cell, () => {
    const blob = (lon: number, lat: number, rx: number, ry: number, color: string, alpha: number) => {
      const [x, y] = lonLat(lon, lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color.replace("A", String(alpha)));
      g.addColorStop(1, color.replace("A", "0"));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    // 어두운 반사(방 안의 어두운 곳이 비친 모양)
    blob(-28, 6, 70, 40, "rgba(50,28,3,A)", 0.9);
    blob(30, 14, 56, 34, "rgba(60,34,4,A)", 0.85);
    blob(2, -12, 110, 22, "rgba(45,25,3,A)", 0.7);
    // 밝은 반사(창문처럼 환한 곳)
    blob(-16, 42, 60, 22, "rgba(255,252,210,A)", 0.95);
    blob(36, 30, 24, 14, "rgba(255,248,200,A)", 0.8);
    blob(-4, -50, 80, 18, "rgba(255,238,160,A)", 0.8);
    blob(150, 8, 60, 36, "rgba(50,28,3,A)", 0.7);
    blob(-150, 20, 50, 30, "rgba(255,250,200,A)", 0.8);
    // 양각처럼 옅게 새긴 눈꽃 (그림의 금색 볼에도 희미하게 있습니다)
    ctx.globalAlpha = 0.4;
    for (const [lon, lat, R] of [
      [-58, -22, 44],
      [64, -30, 40],
      [0, -36, 30],
      [150, -16, 46],
      [-140, 0, 40],
    ] as [number, number, number][]) {
      const [x, y] = lonLat(lon, lat);
      snowflake(ctx, x, y, R, lat);
    }
    ctx.globalAlpha = 1;
  });
}

function drawCreamBall(ctx: Ctx) {
  const cell: AtlasCell = "cream";
  fillCell(ctx, cell, (c) =>
    vGradient(c, [
      [0, "#f8edd2"],
      [0.5, "#f3e4bb"],
      [1, "#ead7a6"],
    ]),
  );
  const rnd = seeded(7);
  paintCell(ctx, cell, () => {
    // 위·아래의 금색 그물 (위는 리본에 가려지는 부분이 많습니다)
    goldLattice(ctx, 0, IH * 0.32, 22);
    goldLattice(ctx, IH * 0.7, IH, 22);
    // 그물 구간 경계의 금색 줄 두 가닥
    for (const y of [IH * 0.32, IH * 0.7]) {
      goldStroke(ctx, 3, () => {
        ctx.moveTo(-PAD, y);
        ctx.lineTo(IW + PAD, y);
      });
    }
    // 가운데 솔가지 띠: 솔가지를 이어 붙인 화환
    const baseY = IH * 0.52;
    const sprigCount = 17;
    for (let i = 0; i < sprigCount; i++) {
      const x = (i / sprigCount) * IW;
      const wob = Math.sin((i / sprigCount) * Math.PI * 6) * 14;
      sprig(ctx, x, baseY + wob, (i % 2 === 0 ? -0.22 : 0.2) + (rnd() - 0.5) * 0.15, IW / sprigCount * 1.9, rnd);
    }
    // 솔방울 (곳곳에 세 개)
    for (const [lon, dy, size, a] of [
      [-112, 12, 26, 0.9],
      [20, 22, 24, -0.6],
      [118, 8, 26, 0.5],
    ]) {
      const [x] = lonLat(lon, 0);
      pineCone(ctx, x, baseY + dy, size, a);
    }
    // 빨간 열매 무리 (한 무리 = 세~네 알)
    for (const lon of [-150, -88, -42, 8, 64, 104, 150]) {
      const [x] = lonLat(lon, 0);
      const cy = baseY + (rnd() - 0.5) * 30;
      const n = 3 + Math.floor(rnd() * 2);
      for (let k = 0; k < n; k++) berry(ctx, x + (rnd() - 0.5) * 46, cy + (rnd() - 0.5) * 40, 10 + rnd() * 4);
    }
  });
}

function drawStarBall(ctx: Ctx) {
  const cell: AtlasCell = "stars";
  fillCell(ctx, cell, (c) =>
    vGradient(c, [
      [0, "#c4141f"],
      [0.5, "#b1121b"],
      [1, "#8d0b14"],
    ]),
  );
  paintCell(ctx, cell, () => {
    // 별: [경도, 위도, 반지름, 기울기]
    const stars: [number, number, number, number][] = [
      [10, -2, 70, 0.05],
      [-40, -22, 46, -0.1],
      [-52, 26, 28, 0.2],
      [46, 34, 26, 0.1],
      [66, -6, 40, -0.15],
      [-4, -62, 30, 0],
      [-90, 4, 36, 0.1],
      [96, 20, 32, 0],
      [148, 6, 52, 0.1],
      [-148, -20, 46, -0.1],
      [180, 42, 28, 0],
      [118, -48, 30, 0],
      [-120, 46, 28, 0],
      [-96, -46, 24, 0.2],
    ];
    for (const [lon, lat, R, tilt] of stars) {
      const [x, y] = lonLat(lon, lat);
      goldStar(ctx, x, y, R, lat, tilt);
    }
    // 작은 금 점
    const rnd = seeded(5);
    for (let i = 0; i < 40; i++) {
      const lon = rnd() * 360 - 180;
      const lat = rnd() * 140 - 70;
      const [x, y] = lonLat(lon, lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(stretchAt(lat), 1);
      goldDot(ctx, 0, 0, 1.8 + rnd() * 1.8);
      ctx.restore();
    }
  });
}

function drawBandsBall(ctx: Ctx) {
  const cell: AtlasCell = "bands";
  fillCell(ctx, cell, (c) =>
    vGradient(c, [
      [0, "#0a4426"],
      [0.5, "#0f5e32"],
      [1, "#0a4024"],
    ]),
  );
  paintCell(ctx, cell, () => {
    const spacing = IW / 6; // 둘레에 6가닥 (60도 간격): 앞면에는 3가닥이 보임
    const bw = spacing * 0.36; // 띠 너비 < 띠 사이 초록 면 너비
    for (let k = 0; k < 6; k++) {
      const x0 = IW * 0.5 + k * spacing - bw / 2 - spacing * 4.5 + spacing * 4.5;
      const left = ((x0 % IW) + IW) % IW;
      // 같은 줄을 한 번 더 그려 오른쪽 끝에서 넘치는 부분을 이어 줍니다 (paintCell 의 좌우 복사가 처리)
      tartan(ctx, left, -PAD, bw, IH + PAD * 2, bw * 0.95, 56);
      // 줄 양쪽 가장자리의 금색 테두리
      ctx.fillStyle = "rgba(240,205,100,0.95)";
      ctx.fillRect(left, -PAD, 3, IH + PAD * 2);
      ctx.fillRect(left + bw - 3, -PAD, 3, IH + PAD * 2);
      // 초록 틈 가운데의 금색 점선
      ctx.save();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([3, 8]);
      ctx.beginPath();
      const gx = left + bw + (spacing - bw) / 2;
      ctx.moveTo(gx, -PAD);
      ctx.lineTo(gx, IH + PAD);
      ctx.stroke();
      ctx.restore();
    }
  });
}

// ───────── 색과 상관없는 무늬 (주민이 색을 고르는 볼, 11.30) ─────────
// 바탕을 칠하지 않고(투명) 무늬만 그립니다. 재질 셰이더가 "공의 색 위에 무늬를 얹는" 식으로 섞습니다.

/** 북유럽 뜨개 무늬: 위아래 금색 그물 + 흰 지그재그 두 줄 + 가운데 흰 마름모와 금 점 */
function drawNeutralNordic(ctx: Ctx) {
  paintCell(ctx, "nNordic", () => {
    goldLattice(ctx, 0, IH * 0.22, 22);
    goldLattice(ctx, IH * 0.78, IH, 22);
    // 흰 지그재그: 위쪽 줄과, 위아래를 뒤집은 아래쪽 줄
    const zigzag = (y0: number, y1: number) => {
      const step = IW / 24;
      ctx.strokeStyle = "#fff7ea";
      ctx.lineWidth = 9;
      ctx.lineJoin = "miter";
      ctx.beginPath();
      for (let i = -1; i <= 25; i++) {
        const x = i * step;
        const y = i % 2 === 0 ? y0 : y1;
        if (i === -1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    zigzag(IH * 0.27, IH * 0.36);
    zigzag(IH * 0.73, IH * 0.64);
    // 금색 가는 줄 두 개 사이에 흰 마름모와 금 점을 번갈아 놓습니다
    ctx.fillStyle = "rgba(240,205,100,0.95)";
    ctx.fillRect(-PAD, IH * 0.4, IW + PAD * 2, 4);
    ctx.fillRect(-PAD, IH * 0.6 - 4, IW + PAD * 2, 4);
    const count = 12;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) * IW) / count;
      const y = IH * 0.5;
      const r = 26;
      ctx.fillStyle = "#fff7ea";
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fill();
      goldDot(ctx, x, y, 7);
      goldDot(ctx, (i * IW) / count, y, 6);
    }
  });
}

/**
 * 타탄 체크: 반투명한 어두운 띠를 가로세로로 겹치고(겹친 곳은 더 짙어짐), 밝은 가는 줄과 금색 줄을 얹습니다.
 * 색을 직접 칠하지 않으므로 어떤 공 색에서도 "그 색의 체크무늬"로 보입니다.
 */
function drawNeutralTartan(ctx: Ctx) {
  paintCell(ctx, "nTartan", () => {
    const pv = IW / 8; // 세로 띠 간격: 둘레에 8칸 (이음매가 안 보이게 딱 떨어집니다)
    const ph = IH / 4; // 가로 띠 간격
    const top = -PAD;
    const tall = IH + PAD * 2;
    for (let x = -pv; x < IW + pv; x += pv) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(x, top, pv * 0.42, tall);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(x + pv * 0.68, top, 6, tall);
      ctx.fillStyle = "rgba(240,205,100,0.95)";
      ctx.fillRect(x + pv * 0.21 - 2, top, 4, tall);
    }
    for (let y = -ph; y < IH + ph; y += ph) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(-PAD, y, IW + PAD * 2, ph * 0.42);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(-PAD, y + ph * 0.68, IW + PAD * 2, 6);
      ctx.fillStyle = "rgba(240,205,100,0.95)";
      ctx.fillRect(-PAD, y + ph * 0.21 - 2, IW + PAD * 2, 4);
    }
  });
}

/** 금별 무늬: 크고 작은 금색 별과 금 점 */
function drawNeutralStars(ctx: Ctx) {
  paintCell(ctx, "nStars", () => {
    // 별: [경도, 위도, 반지름, 기울기]
    const stars: [number, number, number, number][] = [
      [10, -2, 70, 0.05],
      [-40, -22, 46, -0.1],
      [-52, 26, 28, 0.2],
      [46, 34, 26, 0.1],
      [66, -6, 40, -0.15],
      [-4, -62, 30, 0],
      [-90, 4, 36, 0.1],
      [96, 20, 32, 0],
      [148, 6, 52, 0.1],
      [-148, -20, 46, -0.1],
      [180, 42, 28, 0],
      [118, -48, 30, 0],
      [-120, 46, 28, 0],
      [-96, -46, 24, 0.2],
    ];
    for (const [lon, lat, R, tilt] of stars) {
      const [x, y] = lonLat(lon, lat);
      goldStar(ctx, x, y, R, lat, tilt);
    }
    const rnd = seeded(5);
    for (let i = 0; i < 40; i++) {
      const lon = rnd() * 360 - 180;
      const lat = rnd() * 140 - 70;
      const [x, y] = lonLat(lon, lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(stretchAt(lat), 1);
      goldDot(ctx, 0, 0, 1.8 + rnd() * 1.8);
      ctx.restore();
    }
  });
}

/** 눈꽃 무늬: 크고 작은 금색 눈꽃과 금 점 */
function drawNeutralSnow(ctx: Ctx) {
  const rnd = seeded(11);
  paintCell(ctx, "nSnow", () => {
    for (let i = 0; i < 90; i++) {
      const lon = rnd() * 360 - 180;
      const lat = rnd() * 150 - 75;
      const [x, y] = lonLat(lon, lat);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(stretchAt(lat), 1);
      goldDot(ctx, 0, 0, 2 + rnd() * 2.6);
      ctx.restore();
    }
    // 눈꽃: [경도, 위도, 반지름]
    const flakes: [number, number, number][] = [
      [0, 4, 78],
      [-62, -8, 42],
      [64, -16, 46],
      [-118, 14, 50],
      [122, 6, 46],
      [180, 0, 62],
      [-28, -56, 26],
      [36, -52, 28],
      [-36, 54, 24],
      [34, 56, 22],
    ];
    for (const [lon, lat, R] of flakes) {
      const [x, y] = lonLat(lon, lat);
      snowflake(ctx, x, y, R, lat);
    }
  });
}

function drawRibbonTartan(ctx: Ctx) {
  const cell: AtlasCell = "ribbonTartan";
  fillCell(ctx, cell, C.tartanRed);
  const [cx, cy] = CELLS[cell];
  ctx.save();
  ctx.translate(cx * CELL_W, cy * CELL_H);
  // 리본은 천이 가늘어서 공보다 잔 무늬로 (한 줄 40 픽셀 = 리본 길이 단위로 0.14, 리본 폭에 줄이 3~4개)
  tartan(ctx, 0, 0, CELL_W, CELL_H, 40, 40);
  ctx.restore();
}

// ───────── 아틀라스 만들기 ─────────

let atlas: THREE.CanvasTexture | null = null;

/**
 * 무늬 그림 한 장(아틀라스)을 돌려줍니다. 처음 부를 때 한 번만 그리고, 이후엔 같은 것을 돌려줍니다.
 * 브라우저가 아니면(서버) null 을 줍니다.
 */
export function ornamentAtlas(): THREE.CanvasTexture | null {
  if (atlas) return atlas;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // "white" 칸: 무늬 없는 부품이 가리키는 곳. 아무것도 칠하지 않고 투명하게 둡니다
  // (11.30: 셰이더가 "무늬의 불투명한 만큼만 바탕색 위에 얹는" 방식으로 바뀌어서, 투명 = 꼭짓점 색 그대로입니다)
  drawTartanBall(ctx);
  drawSnowBall(ctx);
  drawGoldBall(ctx);
  drawCreamBall(ctx);
  drawStarBall(ctx);
  drawBandsBall(ctx);
  drawNeutralNordic(ctx);
  drawNeutralTartan(ctx);
  drawNeutralStars(ctx);
  drawNeutralSnow(ctx);
  drawRibbonTartan(ctx);
  atlas = new THREE.CanvasTexture(canvas);
  // 색 그림이므로 sRGB 로 해석해야 화면에서 색이 바래지 않습니다
  atlas.colorSpace = THREE.SRGBColorSpace;
  // 반투명 무늬의 가장자리에 검은 테가 생기지 않도록, 색에 불투명도를 미리 곱한 값으로 올립니다 (셰이더도 그렇게 섞습니다)
  atlas.premultiplyAlpha = true;
  // 비스듬히 보일 때도 선명하게 (기기가 지원하는 만큼까지만 적용됩니다)
  atlas.anisotropy = 8;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}
