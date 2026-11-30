// 업그레이드 "볼 오너먼트" 6종의 모양을 코드로 만드는 곳입니다. (참고 그림: 일러스트풍 크리스마스 볼 6개)
//
// 한 개의 볼은 아래 부품을 하나로 합친 모양입니다 (그리기 한 번 = 합친 모양 하나).
//   ① 공        : 무늬는 ornamentAtlas.ts 의 그림을 붙입니다 (타탄·눈꽃·별·솔가지 띠 등)
//   ② 꼭지      : 세로 홈이 파인 금색 마개 + 금색 고리
//   ③ 큰 리본   : 고리(날개) 두 개 + 매듭 + 끝이 V 자로 갈라진 꼬리 두 가닥. 가장자리에는 금색 테두리
//   ④ 솔가지·열매: 리본 뒤로 삐져나온 솔가지와 빨간 호랑가시 열매
//
// 길이는 모두 "공 반지름 = 1"일 때의 값으로 적고, 맨 마지막에 실제 반지름만큼 한꺼번에 키웁니다.
// 좌표 약속: 고리 맨 위가 (0, 0, 0)이고 아래(-y)로 매달립니다. +z가 보는 사람 쪽(트리 바깥)입니다.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mat, piece } from "./ornamentParts";
import { ribbonUV, sphereUV, WHITE_UV, type AtlasCell } from "./ornamentAtlas";

type V3 = [number, number, number];

// ───────── 치수 (공 반지름 = 1) ─────────

/** 금색 고리: 반지름·굵기, 그리고 고리 한가운데의 높이 */
const RING = { radius: 0.17, tube: 0.034, y: -0.205 };
/** 꼭지(마개)의 위·아래 높이 */
const CAP = { top: -0.34, bottom: -0.62, flutes: 8 };
/** 공 한가운데의 높이 (공 맨 위가 꼭지 아래쪽에 살짝 들어가게) */
const BALL_Y = CAP.bottom - 0.96;
/** 리본 매듭의 위치: 꼭지 바로 아래, 공 맨 위 앞쪽 */
const KNOT: V3 = [0, -0.76, 0.62];

const GOLD = "#e0b23e";
const GOLD_DEEP = "#9b6d14";
const GOLD_LIGHT = "#fbe7a0";

// ───────── 리본 색 ─────────

type RibbonStyle = {
  /** 타탄 무늬 리본인지 (무늬 그림을 붙이고, 색은 명암만 곱합니다) */
  tartan?: boolean;
  /** 그늘진 곳·보통·빛받는 곳의 색 (새틴 느낌을 색 변화로 냅니다) */
  dark: string;
  light: string;
  /** 윤기 정도 */
  gloss: number;
};

const RIBBONS = {
  tartan: { tartan: true, dark: "#8c8c8c", light: "#ffffff", gloss: 0.3 },
  red: { dark: "#750d17", light: "#f2565c", gloss: 0.75 },
  green: { dark: "#08351c", light: "#3cb072", gloss: 0.75 },
  cream: { dark: "#bf9f62", light: "#f6e9c4", gloss: 0.7 },
  // 주민 장식 4단계의 금색 리본 (11.30)
  gold: { dark: "#a57418", light: "#fbe08a", gloss: 0.9 },
} satisfies Record<string, RibbonStyle>;

// ───────── 볼 6종의 설정 ─────────

export type BaubleName = "tartan" | "snow" | "gold" | "cream" | "stars" | "bands";

const BAUBLES: Record<BaubleName, { cell: AtlasCell; ribbon: RibbonStyle; gloss: number }> = {
  tartan: { cell: "tartan", ribbon: RIBBONS.tartan, gloss: 0.7 },
  snow: { cell: "snow", ribbon: RIBBONS.green, gloss: 1 },
  gold: { cell: "gold", ribbon: RIBBONS.red, gloss: 1.2 },
  cream: { cell: "cream", ribbon: RIBBONS.cream, gloss: 0.8 },
  stars: { cell: "stars", ribbon: RIBBONS.red, gloss: 1 },
  bands: { cell: "bands", ribbon: RIBBONS.tartan, gloss: 1 },
};

// ───────── 곡면 만들기 도구 ─────────

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * 격자로 만든 곡면(리본 날개·꼬리). u, v 는 격자 위치(u: 0~1, v: -1~1)이고 at 이 3D 위치를 정합니다.
 * 꼭짓점마다 색(명암)·그림 좌표·윤기를 적습니다. 법선은 모양에서 계산해 매끈하게 보입니다.
 */
function surface(
  nu: number,
  nv: number,
  at: (u: number, v: number) => V3,
  shade: (u: number, v: number) => THREE.Color,
  uvAt: (p: V3) => [number, number],
  gloss: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = -1 + (2 * j) / nv;
      const p = at(u, v);
      positions.push(...p);
      shade(u, v).toArray(colors, colors.length);
      uvs.push(...uvAt(p));
    }
  }
  const index: number[] = [];
  const row = nu + 1;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const flat = g.toNonIndexed();
  flat.setAttribute("gloss", new THREE.BufferAttribute(new Float32Array(flat.getAttribute("position").count).fill(gloss), 1));
  // 리본에는 주민이 고른 색을 입히지 않습니다 (다른 부품과 합치려면 속성 이름은 같아야 해서 0으로 채웁니다)
  flat.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(flat.getAttribute("position").count), 1));
  return flat;
}

/** 리본 천의 색: 타탄이면 명암(회색~흰색)만, 새틴이면 그늘~빛 사이를 섞어 줍니다 */
function ribbonShade(style: RibbonStyle, m: number): THREE.Color {
  return new THREE.Color(style.dark).lerp(new THREE.Color(style.light), clamp01(m));
}

/** 타탄 리본의 그림 좌표 / 무늬 없는 리본은 흰 칸 */
function ribbonUv(style: RibbonStyle, p: V3): [number, number] {
  // 리본은 매듭에서 아래로 길게 늘어지므로, 그림 칸의 가운데가 리본 전체의 가운데(매듭보다 0.18 아래)에 오게 맞춥니다
  return style.tartan ? ribbonUV(p[0] - KNOT[0], p[1] - KNOT[1] + 0.18) : WHITE_UV;
}

// ───────── 큰 리본: 날개(고리) ─────────

/**
 * 리본 날개 한 쪽: 매듭에서는 좁고 바깥으로 갈수록 넓어지다가 둥글게 말리는 "볼록한 고리"입니다.
 *  - 가운데가 앞으로 볼록하고, 위·아래 가장자리는 뒤로 말려서 입체 고리처럼 보입니다.
 *  - 색(명암): 안쪽 골(가운데)은 어둡게, 가장자리 가까이에는 밝은 띠(새틴의 빛줄기)를 넣습니다.
 * 전체 너비는 볼 지름과 비슷하고(양쪽 합쳐 약 2.2), 높이는 볼 지름의 1/3 안팎입니다.
 * @param grow 0이면 천, 0보다 크면 그만큼 더 큰 금색 테두리판(천 바로 뒤에 깔아 가장자리만 보이게)
 */
function wing(side: 1 | -1, style: RibbonStyle, grow: number): THREE.BufferGeometry {
  const halfAt = (u: number) => {
    const base = 0.12 + 0.42 * Math.pow(u, 0.9);
    // 끝(u=0.62~1)은 둥글게 닫습니다
    const round = u < 0.62 ? 1 : Math.pow(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2), 0.55);
    return base * round;
  };
  const at = (u: number, v: number): V3 => {
    // 테두리판은 천보다 조금 더 멀리·넓게 뻗습니다. 높이·휨은 "바깥으로 얼마나 갔는지(uu)"로 정해서
    // 같은 자리에서는 천과 테두리판의 깊이가 같게(테두리판이 천을 가리지 않게) 합니다
    const g = grow > 0 ? 1 + grow : 1;
    const uu = u * g;
    const x = (0.06 + 1.04 * uu) * side;
    const half = halfAt(Math.min(uu, 1)) * g;
    const y = 0.14 * uu + v * half;
    // 가운데는 앞으로 볼록(+), 바깥과 위·아래 가장자리는 뒤로 말림(-)
    const z = 0.2 * Math.sin(Math.PI * Math.min(uu, 1) * 0.85) * (1 - v * v) - 0.45 * uu * uu - 0.12 * v * v - (grow > 0 ? 0.03 : 0);
    return [KNOT[0] + x, KNOT[1] + y, KNOT[2] + z];
  };
  const shade = (u: number, v: number) => {
    if (grow > 0) return new THREE.Color(u > 0.5 ? GOLD : GOLD_DEEP).lerp(new THREE.Color(GOLD_LIGHT), 0.25 * Math.abs(Math.sin(u * 9)));
    const a = Math.abs(v);
    // 기본 + 가장자리 쪽 밝은 띠(a≈0.55) - 안쪽 골(가운데, 매듭 쪽일수록 더 어둡게)
    const m = 0.42 + 0.5 * Math.exp(-(((a - 0.55) / 0.2) ** 2)) - 0.3 * (1 - a) * (1 - 0.5 * u) + 0.08 * Math.sin(u * 7);
    return ribbonShade(style, m);
  };
  return surface(
    14,
    10,
    at,
    shade,
    (p) => (grow > 0 ? WHITE_UV : ribbonUv(style, p)),
    grow > 0 ? 0.9 : style.gloss,
  );
}

// ───────── 큰 리본: 꼬리 ─────────

/**
 * 매듭에서 공의 어깨를 따라 좌우 아래로(수직에서 약 40도) 흘러내리는 꼬리 한 가닥.
 * 두 꼬리는 서로 떨어져 있고, 길이는 공 높이의 1/3 이내이며, 끝이 V 자로 갈라집니다(제비꼬리).
 * 공 표면을 따라 놓아서(공 둘레의 높이 계산) 공에 착 붙어 보입니다.
 */
function tail(side: 1 | -1, style: RibbonStyle, grow: number): THREE.BufferGeometry {
  const LENGTH = 0.62;
  const NOTCH = 0.3;
  const at = (u: number, v: number): V3 => {
    const g = grow > 0 ? 1 + grow : 1;
    // 끝을 V 자로 파기: 가운데(v=0)일수록 일찍 끝납니다
    const s = u * (1 - NOTCH * (1 - Math.abs(v))) * (grow > 0 ? 1.03 : 1);
    // 가운데 선: 매듭 옆에서 시작해 바깥·아래로 (수직에서 약 40도)
    const cx = (0.1 + 0.46 * s + 0.06 * s * s) * side;
    const cy = -LENGTH * s * 0.92;
    // 가운데 선의 진행 방향에 수직인 방향으로 폭을 줍니다
    const tx = (0.46 + 0.12 * s) * side;
    const ty = -LENGTH * 0.92;
    const len = Math.hypot(tx, ty);
    const half = (0.1 + 0.07 * s) * g;
    const x = cx + (-ty / len) * v * half;
    const y = cy + (tx / len) * v * half;
    const wx = KNOT[0] + x;
    const wy = KNOT[1] + y;
    // 공 표면의 높이(앞쪽 z)에 맞추고 살짝 띄웁니다
    const dy = wy - BALL_Y;
    const sphereZ = Math.sqrt(Math.max(0, 1 - wx * wx - dy * dy));
    return [wx, wy, sphereZ + 0.07 - (grow > 0 ? 0.014 : 0)];
  };
  const shade = (u: number, v: number) => {
    if (grow > 0) return new THREE.Color(GOLD).lerp(new THREE.Color(GOLD_DEEP), 0.3 * u);
    const m = 0.38 + 0.4 * Math.exp(-((Math.abs(v) - 0.5) ** 2) / 0.05) + 0.12 * Math.sin(u * 5);
    return ribbonShade(style, m);
  };
  return surface(
    grow > 0 ? 12 : 12,
    grow > 0 ? 10 : 10,
    at,
    shade,
    (p) => (grow > 0 ? WHITE_UV : ribbonUv(style, p)),
    grow > 0 ? 0.9 : style.gloss,
  );
}

/** 큰 리본 전체: 금색 테두리 + 날개 2 + 꼬리 2 + 매듭 */
function bigBow(style: RibbonStyle): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    parts.push(wing(side, style, 0.045), wing(side, style, 0), tail(side, style, 0.14), tail(side, style, 0));
  }
  // 매듭: 살짝 눌린 타원체. 가운데가 밝은 띠
  parts.push(
    piece(
      new THREE.SphereGeometry(0.15, 12, 9),
      (p) => ribbonShade(style, 0.35 + 0.5 * Math.abs(Math.sin(p.x * 22))),
      mat(KNOT, [0, 0, 0], [1.05, 1.12, 0.85]),
      {
        gloss: style.gloss,
        uv: style.tartan ? (u, v) => ribbonUV((u - 0.5) * 0.4, (v - 0.5) * 0.3) : undefined,
      },
    ),
  );
  return parts;
}

// ───────── 솔가지와 열매 ─────────

/** 씨앗이 있는 난수(같은 모양이 항상 나오게) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 바늘잎 색: 밝고 따뜻한 초록. 가지 끝으로 갈수록 연두 */
const NEEDLE_COLORS = ["#2a7a3a", "#348a45", "#2f8a3c", "#3f9a48"];
const NEEDLE_TIP = "#86bf4a";

/**
 * 솔가지 하나(깃털 모양): 가운데 줄기에 양쪽으로 짧고 촘촘한 바늘잎(가늘고 뾰족한 원뿔)을 달았습니다.
 * @param angle 위(+y)에서 왼쪽으로 기운 각도(라디안). 음수면 오른쪽
 */
function sprig(origin: V3, angle: number, length: number, seed: number): THREE.BufferGeometry[] {
  const rnd = rng(seed);
  const base = mat(origin, [0, 0, angle]);
  const parts: THREE.BufferGeometry[] = [];
  // 줄기
  parts.push(
    piece(
      new THREE.CylinderGeometry(0.01, 0.016, length, 4, 1),
      "#5a3a1c",
      base.clone().multiply(mat([0, length / 2, 0])),
    ),
  );
  const steps = 12;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    // 아래는 길고 끝으로 갈수록 짧아지는 깃털 모양
    const needle = (1 - t * 0.6) * 0.2 + 0.05;
    for (const side of [-1, 1]) {
      const spread = 0.8 + rnd() * 0.25;
      const roll = (rnd() - 0.5) * 0.5;
      const stem = new THREE.Vector3(0, t * length, 0);
      const dir = new THREE.Vector3(Math.sin(spread) * side, Math.cos(spread), 0);
      const center = stem.clone().addScaledVector(dir, needle / 2);
      const local = mat([center.x, center.y, center.z], [roll, 0, -side * spread]);
      parts.push(
        piece(
          new THREE.ConeGeometry(0.026, needle, 3, 1, true),
          t > 0.78 ? NEEDLE_TIP : NEEDLE_COLORS[Math.floor(rnd() * NEEDLE_COLORS.length)],
          base.clone().multiply(local),
          { gloss: 0.1 },
        ),
      );
    }
  }
  // 줄기 끝 바늘
  parts.push(
    piece(
      new THREE.ConeGeometry(0.026, 0.14, 3, 1, true),
      NEEDLE_TIP,
      base.clone().multiply(mat([0, length + 0.06, 0])),
      { gloss: 0.1 },
    ),
  );
  return parts;
}

/** 빨간 호랑가시 열매 무리 (한쪽에 4알) */
function berries(center: V3, seed: number): THREE.BufferGeometry[] {
  const rnd = rng(seed);
  const spots: V3[] = [
    [0, 0, 0],
    [0.15, -0.06, 0.02],
    [0.06, 0.12, 0.03],
    [0.2, 0.08, 0.0],
  ];
  return spots.map(([dx, dy, dz]) =>
    piece(
      new THREE.SphereGeometry(0.085 + rnd() * 0.012, 8, 6),
      (p) => (p.y > 0.03 ? "#e02a38" : "#b8101c"),
      mat([center[0] + dx, center[1] + dy, center[2] + dz]),
      { gloss: 1 },
    ),
  );
}

/** 리본 뒤로 살짝 삐져나오는 작은 솔가지·열매의 배치 (공 반지름 1 기준) */
function foliage(seed: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  // [시작 위치, 기울기, 길이]: 좌우에 두세 개씩, 리본 날개 뒤에서 위·옆으로 조금만
  const sprigs: [V3, number, number][] = [
    [[-0.5, -0.7, 0.04], 0.85, 0.9],
    [[-0.62, -0.8, 0.02], 1.35, 0.5],
    [[0.5, -0.7, 0.04], -0.85, 0.9],
    [[0.65, -0.82, 0.02], -1.35, 0.5],
    [[0.1, -0.62, 0.0], -0.3, 0.7],
  ];
  sprigs.forEach(([origin, angle, length], i) => parts.push(...sprig(origin, angle, length, seed + i * 17)));
  // 열매: 오른쪽 날개 아래 옆에 모아서
  parts.push(...berries([0.78, -0.98, 0.3], seed + 3));
  return parts;
}

// ───────── 꼭지와 고리 ─────────

/** 세로 홈이 있는 금색 마개: 옆모습을 한 바퀴 돌려 만들고, 둘레에 파도 모양 홈을 팝니다 */
function cap(): THREE.BufferGeometry {
  // (반지름, 높이): 위의 좁은 목 → 계단 → 아래로 퍼지는 치마
  const profile: [number, number][] = [
    [0.1, CAP.top],
    [0.125, CAP.top - 0.025],
    [0.125, CAP.top - 0.075],
    [0.19, CAP.top - 0.095],
    [0.2, CAP.top - 0.15],
    [0.25, CAP.top - 0.2],
    [0.32, CAP.bottom + 0.02],
    [0.33, CAP.bottom],
  ];
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    32,
  );
  // 마개 아랫부분(넓은 곳)에만 홈을 팝니다
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > CAP.top - 0.09) continue;
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const k = 1 + 0.06 * Math.cos(a * CAP.flutes);
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  return piece(
    g,
    // 홈의 볼록한 곳은 밝게, 오목한 곳은 어둡게 칠해서 멀리서도 홈이 보이게
    (p) => {
      const f = 0.5 + 0.5 * Math.cos(Math.atan2(p.z, p.x) * CAP.flutes);
      return new THREE.Color(GOLD_DEEP).lerp(new THREE.Color(GOLD_LIGHT), 0.25 + 0.6 * f);
    },
    undefined,
    { gloss: 1 },
  );
}

/** 끈을 거는 금색 고리 (정면을 보는 둥근 고리) */
function ring(): THREE.BufferGeometry {
  return piece(
    new THREE.TorusGeometry(RING.radius, RING.tube, 7, 20),
    (p) => new THREE.Color(GOLD_DEEP).lerp(new THREE.Color(GOLD_LIGHT), clamp01(0.5 + p.y * 2.2)),
    mat([0, RING.y, 0]),
    { gloss: 1 },
  );
}

// ───────── 볼 하나 ─────────

/**
 * 볼 오너먼트 한 개의 모양.
 * @param name 어떤 무늬의 볼인지
 * @param radius 공의 실제 반지름 (끈 묶는 점 기준으로 이만큼 키웁니다)
 */
export function fancyBauble(name: BaubleName, radius: number): THREE.BufferGeometry {
  const { cell, ribbon, gloss } = BAUBLES[name];
  // 공: 둘레의 이음매가 뒤(-z)에 오도록 시작 각도를 돌려, 그림의 한가운데가 정면(+z)에 오게 합니다
  const ball = piece(
    new THREE.SphereGeometry(1, 36, 24, -Math.PI / 2, Math.PI * 2),
    "#ffffff",
    mat([0, BALL_Y, 0]),
    { gloss, uv: sphereUV(cell) },
  );
  const merged = mergeGeometries([
    ball,
    cap(),
    ring(),
    ...foliage(name.length * 31 + 5),
    ...bigBow(ribbon),
  ]);
  merged.applyMatrix4(new THREE.Matrix4().makeScale(radius, radius, radius));
  return merged;
}

// ───────── 색을 고르는 볼 (11.30: 주민이 직접 다는 장식) ─────────
// 공의 색은 모양에 굽지 않습니다. 공을 흰색 + "색 입힘(tint) 1"로 만들어 두면, 그릴 때 주민이 고른 색이 입혀집니다.
// 무늬는 색과 상관없는 것만 씁니다: 모양으로 만든 물방울·줄무늬(크림색)와, 투명 바탕에 금색·흰색으로 그린 무늬 그림.

/** 공의 맨 아래 높이 (끈 묶는 점 기준). 공 아래에 장식을 매달 때 씁니다 */
export const baubleBottom = (radius: number) => (BALL_Y - 1) * radius;

/** 무늬의 크림색 (어떤 공 색 위에서도 보이는 밝은 색) */
const PATTERN_CREAM = "#fff6e3";

/** 물방울 무늬의 점 자리: [위도(도), 그 줄의 점 개수, 첫 점을 돌려 놓는 각도(도)] */
const DOT_ROWS: [number, number, number][] = [
  [0, 8, 0],
  [34, 6, 30],
  [-34, 6, 30],
  [62, 3, 0],
  [-62, 3, 60],
];

/**
 * 물방울 무늬: 공 표면에 살짝 띄워 붙인 동그란 판들. 그림 없이 모양으로 만들어 가장자리가 또렷합니다.
 * ⚡ 판 하나가 삼각형 16개라서 26개를 붙여도 가볍습니다.
 */
function polkaDots(): THREE.BufferGeometry[] {
  const dots: THREE.BufferGeometry[] = [];
  const front = new THREE.Vector3(0, 0, 1);
  for (const [latDeg, count, offsetDeg] of DOT_ROWS) {
    const lat = (latDeg * Math.PI) / 180;
    for (let i = 0; i < count; i++) {
      const lon = ((offsetDeg + (i * 360) / count) * Math.PI) / 180;
      const out = new THREE.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
      // 판의 앞면이 공 바깥을 보도록 돌려서 표면에 붙입니다
      const at = new THREE.Matrix4().compose(
        out.clone().multiplyScalar(1.006).add(new THREE.Vector3(0, BALL_Y, 0)),
        new THREE.Quaternion().setFromUnitVectors(front, out),
        new THREE.Vector3(1, 1, 1),
      );
      dots.push(piece(new THREE.CircleGeometry(0.15, 16), PATTERN_CREAM, at, { gloss: 0.35 }));
    }
  }
  return dots;
}

/** 줄무늬: 공 둘레를 감는 띠 세 줄. 공보다 아주 조금 큰 띠 조각을 덧씌워서 가장자리가 또렷합니다 */
function stripeBands(): THREE.BufferGeometry[] {
  // [띠 가운데의 각도(꼭대기에서 잰 비율), 띠 너비(비율)]
  const bands: [number, number][] = [
    [0.3, 0.07],
    [0.5, 0.11],
    [0.7, 0.07],
  ];
  return bands.map(([center, width]) =>
    piece(
      new THREE.SphereGeometry(1.008, 36, 4, 0, Math.PI * 2, Math.PI * (center - width / 2), Math.PI * width),
      PATTERN_CREAM,
      mat([0, BALL_Y, 0]),
      { gloss: 0.35 },
    ),
  );
}

/**
 * 공 아랫부분에 물결 모양으로 두른 금 구슬 줄과, 물결의 낮은 곳마다 박은 붉은 보석 (4단계).
 * ⚡ 구슬은 트리에서 한두 픽셀로 보이므로 각을 적게(구슬 하나에 삼각형 24개) 만듭니다.
 */
function garland(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const swags = 6;
  const count = 30;
  const onBall = (lon: number, lat: number, out: number): [number, number, number] => [
    Math.sin(lon) * Math.cos(lat) * out,
    BALL_Y + Math.sin(lat) * out,
    Math.cos(lon) * Math.cos(lat) * out,
  ];
  for (let i = 0; i < count; i++) {
    const lon = (i / count) * Math.PI * 2;
    // 물결: 여섯 번 오르내립니다 (위도 -8도 ~ -30도)
    const lat = -0.14 - 0.38 * Math.abs(Math.sin((lon * swags) / 2));
    parts.push(piece(new THREE.SphereGeometry(0.055, 6, 4), "#ffd24a", mat(onBall(lon, lat, 1.02)), { gloss: 1 }));
  }
  for (let k = 0; k < swags; k++) {
    const lon = ((k + 0.5) / swags) * Math.PI * 2;
    parts.push(piece(new THREE.OctahedronGeometry(0.09), "#ff5a5a", mat(onBall(lon, -0.62, 1.03), [0, lon, 0], [1, 1.25, 0.7]), { gloss: 1 }));
  }
  return parts;
}

/** 색을 고르는 볼의 무늬: 모양으로 만든 두 가지 + 무늬 그림 네 가지 */
export type TintPattern = "dots" | "stripes" | "nStars" | "nSnow" | "nTartan" | "nNordic";

/**
 * 색을 고르는 볼 한 개의 모양. 공의 색은 그릴 때 입힙니다(tint).
 * @param look.pattern 무늬. 안 주면 무늬 없는 한 가지 색
 * @param look.ribbon 주면 그 리본과 솔가지를 답니다
 * @param look.garland true면 금 구슬 줄과 보석을 두릅니다
 */
export function tintBauble(
  radius: number,
  look: { pattern?: TintPattern; ribbon?: "cream" | "gold"; garland?: boolean } = {},
): THREE.BufferGeometry {
  const { pattern } = look;
  const pictured = pattern && pattern !== "dots" && pattern !== "stripes";
  const merged = mergeGeometries([
    piece(new THREE.SphereGeometry(1, 36, 24, -Math.PI / 2, Math.PI * 2), "#ffffff", mat([0, BALL_Y, 0]), {
      gloss: pattern ? 0.9 : 0.5,
      tint: 1,
      uv: pictured ? sphereUV(pattern) : undefined,
    }),
    cap(),
    ring(),
    ...(pattern === "dots" ? polkaDots() : pattern === "stripes" ? stripeBands() : []),
    ...(look.ribbon ? [...foliage(77), ...bigBow(RIBBONS[look.ribbon])] : []),
    ...(look.garland ? garland() : []),
  ]);
  merged.applyMatrix4(new THREE.Matrix4().makeScale(radius, radius, radius));
  return merged;
}
