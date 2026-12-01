// 80% 단계 "오너먼트 업그레이드"의 모양을 코드로 만드는 곳입니다. (11.28 도안: 이원효, 교체 방식)
//
// 무엇이 바뀌나요? 80%가 되면 트리의 같은 자리에 걸린 장식이 더 화려한 모양으로 "교체"됩니다.
//  - 빨간 방울 자리 → 큰 리본을 단 볼 3종 (빨간 타탄 / 금별 빨간 볼 / 거울 금색 볼)
//  - 초록 방울 자리 → 큰 리본을 단 볼 3종 (눈꽃 초록 볼 / 솔가지 크림 볼 / 타탄 띠 초록 볼)
//  - 노란 종 → 빨간 리본을 단 금색 종 (가운데 하나는 둥근 방울 종)
//  - 지팡이 사탕 → 두 개를 엇갈려 리본으로 묶은 지팡이
//  - 눈송이 → 두 겹으로 겹친 얼음 결정 눈꽃
//  - 쿠키 → 옷을 입은 쿠키 3종 (산타 / 소녀 / 겨울옷)
//  - 양말은 도안이 없어 그대로 둡니다
//
// ⚡ 왜 모델 파일이 아니라 코드로 만드나요? (렌더링 부담을 줄이기 위해)
//  - 내려받을 파일이 없습니다 (첫 화면이 늦어지지 않음)
//  - 장식 하나를 "한 덩어리 모양 + 모두가 같이 쓰는 재질 하나"로 만들어, 장식 하나당 한 번만 그립니다.
//    색은 꼭짓점마다 적어 둡니다(vertexColors). 볼의 가는 무늬(타탄·눈꽃 등)만 코드로 그린 그림 한 장(ornamentAtlas.ts)을 붙입니다.
//  - 오너먼트는 화면에서 아주 작게 보이므로, 종·쿠키 등은 사진처럼 세밀한 조각 대신 실루엣과 색으로 차이를 냅니다.
//
// 좌표 약속: 끈이 묶이는 꼭대기가 (0, 0, 0)이고 아래(-y)로 늘어집니다. +z가 트리 바깥(보는 사람 쪽)입니다.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { frac, mat, piece } from "./ornamentParts";
import { baubleBottom, fancyBauble, tintBauble, type BaubleName, type TintPattern } from "./baubleGeometry";
import { ornamentAtlas } from "./ornamentAtlas";
import { ORNAMENT_KINDS, type OrnamentKind } from "@/lib/decor/ornamentKinds";

/** 업그레이드 모양이 있는 장식 종류 */
export type UpgradeKind =
  | "red_bauble"
  | "green_bauble"
  | "yellow_bell"
  | "candy_cane"
  | "snowflake"
  | "cookie";

const UPGRADE_KINDS: readonly string[] = [
  "red_bauble",
  "green_bauble",
  "yellow_bell",
  "candy_cane",
  "snowflake",
  "cookie",
];

/** 이 종류에 업그레이드 모양이 있는지 (양말처럼 없는 종류는 원래 모델을 그대로 씁니다) */
export function hasUpgrade(kind: string): kind is UpgradeKind {
  return UPGRADE_KINDS.includes(kind);
}

// ───────── 주민이 고른 색을 입히는 부품 (11.30) ─────────
// 색 자리에 TINT 를 넘기면 그 부품은 "흰색 + 색 입힘 1"로 만들어집니다. 실제 색은 그릴 때 입혀지므로(재질 셰이더),
// 색이 서로 다른 장식도 모양 하나를 같이 씁니다. (⚡ 색마다 모양을 따로 만들지 않아 메모리가 늘지 않습니다)

const TINT = "tint";

/** piece 와 같지만 색 자리에 TINT 를 받을 수 있습니다 */
function part(
  geometry: THREE.BufferGeometry,
  paint: string,
  at?: THREE.Matrix4,
  options: Parameters<typeof piece>[3] = {},
): THREE.BufferGeometry {
  return paint === TINT ? piece(geometry, "#ffffff", at, { ...options, tint: 1 }) : piece(geometry, paint, at, options);
}

/** 면의 위치에 따라 색이 달라지는 부품 (줄무늬 등). 색 함수가 TINT 를 돌려준 면에만 고른 색을 입힙니다 */
function partBy(
  geometry: THREE.BufferGeometry,
  paint: (p: THREE.Vector3) => string,
  at?: THREE.Matrix4,
  options: Parameters<typeof piece>[3] = {},
): THREE.BufferGeometry {
  return piece(geometry, (p) => (paint(p) === TINT ? "#ffffff" : paint(p)), at, {
    ...options,
    tint: (p) => (paint(p) === TINT ? 1 : 0),
  });
}

// ───────── 리본 (종·지팡이·쿠키가 함께 씁니다) ─────────

/** 리본 매듭: 고리 두 개 + 가운데 매듭 + 늘어진 끈 두 가닥 */
function bow(
  color: string,
  at: THREE.Matrix4,
  knot: string = color,
): THREE.BufferGeometry[] {
  const put = (local: THREE.Matrix4) => at.clone().multiply(local);
  return [
    part(
      new THREE.TorusGeometry(0.1, 0.036, 6, 14),
      color,
      put(mat([-0.115, 0.01, 0], [0, 0, 0.35], [1, 0.72, 0.6])),
    ),
    part(
      new THREE.TorusGeometry(0.1, 0.036, 6, 14),
      color,
      put(mat([0.115, 0.01, 0], [0, 0, -0.35], [1, 0.72, 0.6])),
    ),
    part(new THREE.SphereGeometry(0.055, 8, 6), knot, put(mat([0, 0, 0.01]))),
    part(
      new THREE.BoxGeometry(0.065, 0.22, 0.02),
      color,
      put(mat([-0.07, -0.13, 0], [0, 0, -0.38])),
    ),
    part(
      new THREE.BoxGeometry(0.065, 0.22, 0.02),
      color,
      put(mat([0.07, -0.13, 0], [0, 0, 0.38])),
    ),
  ];
}

/** 호랑가시 잎 두 장과 빨간 열매 세 알 (리본 대신 다는 꾸미기) */
function hollySprig(at: THREE.Matrix4): THREE.BufferGeometry[] {
  const put = (local: THREE.Matrix4) => at.clone().multiply(local);
  const leaf = (side: 1 | -1) =>
    piece(new THREE.SphereGeometry(1, 8, 5), side === 1 ? "#2e7d32" : "#256b2b", put(mat([side * 0.12, 0.02, 0], [0, 0, side * 0.5], [0.15, 0.065, 0.03])), { gloss: 0.4 });
  const berry = (x: number, y: number) => piece(new THREE.SphereGeometry(0.042, 8, 6), "#d32f2f", put(mat([x, y, 0.03])), { gloss: 0.8 });
  return [leaf(1), leaf(-1), berry(-0.035, -0.02), berry(0.04, -0.015), berry(0, 0.045)];
}

// ───────── 볼 오너먼트 (참고 그림의 6종) ─────────
// 모양은 baubleGeometry.ts, 무늬 그림은 ornamentAtlas.ts 에 있습니다.

/** 금색 (종·리본 종이 씁니다) */
const GOLD_LIGHT = "#f5d77a";

/**
 * 빨간 방울 자리 3곳과 초록 방울 자리 3곳에 거는 볼 6종 (참고 그림과 같은 배치: 위줄 왼쪽부터 / 아랫줄 왼쪽부터)
 *  - 빨간 방울 자리: 빨간 타탄 볼 / 금별 빨간 볼 / 거울 금색 볼 (아래쪽에 달려 큼직하게 보입니다)
 *  - 초록 방울 자리: 눈꽃 초록 볼 / 솔가지 크림 볼 / 타탄 띠 초록 볼 (위쪽에 달립니다)
 */
const RED_BAUBLES: BaubleName[] = ["tartan", "stars", "gold"];
const GREEN_BAUBLES: BaubleName[] = ["snow", "cream", "bands"];
/** 공 반지름 (원래 방울과 같은 크기. 리본은 공 지름 정도의 너비라 이웃과 크게 겹치지 않습니다) */
const RED_BAUBLE_RADIUS = 0.48;
const GREEN_BAUBLE_RADIUS = 0.37;

// ───────── 리본 종 ─────────

const BELL_GOLD = "#e8b530";
const RIBBON_RED = "#d32f2f";

/** 종의 옆모습을 자르는 높이들. 띠의 위아래 경계가 여기에 들어 있어야 띠 가장자리가 톱니 없이 반듯합니다 */
const BELL_LEVELS = [-0.02, -0.04, -0.09, -0.14, -0.2, -0.28, -0.36, -0.4, -0.42, -0.46, -0.5, -0.54, -0.56, -0.62, -0.66, -0.7, -0.76];
/** 종 둘레를 나누는 칸 수 (세로 줄무늬는 이 칸을 하나 걸러 칠합니다) */
const BELL_SIDES = 20;

/**
 * 옆모습 선을 한 바퀴 돌려 만든 종.
 * @param adorned 꼭대기에 꾸미기(리본 또는 솔가지)를 다는지
 * @param style 무늬: classic = 80% 도안(무늬 없음) / line = 허리의 가는 한 줄 / banded = 흰 테두리가 있는 넓은 가로 띠 / striped = 세로 줄무늬
 * @param bandColor 무늬의 색 (TINT 면 주민이 고른 색)
 */
function classicBell(
  adorned = true,
  style: "classic" | "line" | "banded" | "striped" = "classic",
  bandColor: string = RIBBON_RED,
  bowColor: string = RIBBON_RED,
  topper: "bow" | "holly" = "bow",
): THREE.BufferGeometry {
  // (반지름, 높이) 점들을 이은 종의 옆모습
  const outline = [
    [0.02, -0.02],
    [0.12, -0.04],
    [0.19, -0.14],
    [0.23, -0.36],
    [0.29, -0.56],
    [0.41, -0.7],
    [0.46, -0.76],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  // 무늬를 넣는 모양은 정해 둔 높이(BELL_LEVELS)마다 잘라서, 무늬의 경계가 조각의 경계와 딱 맞게 합니다 (원래 도안은 그대로 7점)
  let profile = outline;
  if (style !== "classic") {
    const dense = new THREE.SplineCurve(outline).getPoints(200);
    profile = BELL_LEVELS.map((y) => {
      // 촘촘한 곡선에서 이 높이를 지나는 두 점을 찾아 반지름을 이어 구합니다
      const k = Math.max(1, dense.findIndex((point) => point.y <= y));
      const [a, b] = [dense[k - 1], dense[k]];
      const t = a.y === b.y ? 0 : (a.y - y) / (a.y - b.y);
      return new THREE.Vector2(a.x + (b.x - a.x) * t, y);
    });
  }
  const color = (p: THREE.Vector3) => {
    if (style === "line") return p.y < -0.46 && p.y > -0.5 ? bandColor : "#d6a02a"; // 1단계: 밝은 테두리 없이 한 가지 금색 + 가는 한 줄
    if (style === "banded" && p.y < -0.4 && p.y > -0.56) return p.y < -0.42 && p.y > -0.54 ? bandColor : "#fffaf0";
    if (style === "striped" && p.y < -0.14 && p.y > -0.62) {
      // 둘레의 몇 번째 칸인지 구해서 하나 걸러 칠합니다
      const turn = (Math.atan2(p.x, p.z) + Math.PI * 2) % (Math.PI * 2);
      if (Math.floor((turn / (Math.PI * 2)) * BELL_SIDES) % 2 === 0) return bandColor;
    }
    // 아래 테두리 쪽은 조금 더 밝은 금색으로 (빛을 받은 느낌을 색으로 흉내)
    return p.y < -0.62 ? GOLD_LIGHT : BELL_GOLD;
  };
  const top = mat([0, -0.07, 0.13], [0, 0, 0], 1.25);
  return mergeGeometries([
    partBy(new THREE.LatheGeometry(profile, BELL_SIDES), color, undefined, { gloss: style === "classic" || style === "line" ? 0 : 0.5 }),
    // 종 안쪽이 뚫려 보이지 않게 막는 어두운 바닥과 추
    piece(
      new THREE.CircleGeometry(0.43, 16),
      "#9a6f14",
      mat([0, -0.73, 0], [Math.PI / 2, 0, 0]),
    ),
    piece(new THREE.SphereGeometry(0.08, 8, 6), "#b98a1c", mat([0, -0.78, 0])),
    ...(adorned ? (topper === "holly" ? hollySprig(top) : bow(bowColor, top)) : []),
  ]);
}

/** 둥근 방울 종(징글벨) + 빨간 리본 */
function jingleBell(adorned = true): THREE.BufferGeometry {
  const r = 0.36;
  return mergeGeometries([
    piece(
      new THREE.SphereGeometry(r, 20, 14),
      (p) => (p.y > 0.05 && p.y < 0.12 ? GOLD_LIGHT : BELL_GOLD),
      mat([0, -0.1 - r, 0]),
    ),
    // 아래쪽의 길쭉한 소리 구멍
    piece(
      new THREE.BoxGeometry(0.34, 0.05, 0.05),
      "#6b4a0c",
      mat([0, -0.1 - r * 1.86, r * 0.42], [0.9, 0, 0]),
    ),
    piece(
      new THREE.SphereGeometry(0.05, 6, 5),
      "#6b4a0c",
      mat([0, -0.1 - r * 1.6, r * 0.78]),
    ),
    ...(adorned ? bow(RIBBON_RED, mat([0, -0.1, 0.1], [0, 0, 0], 1.3)) : []),
  ]);
}

// ───────── 리본으로 묶은 지팡이 사탕 ─────────

/** 지팡이 한 자루: 꼭대기가 y=0, 아래로 1.2 길이. 갈고리는 +x 쪽으로 휩니다 */
function cane(stripe: string): THREE.BufferGeometry {
  const hook = 0.15;
  const points: THREE.Vector3[] = [
    new THREE.Vector3(0, -1.2, 0),
    new THREE.Vector3(0, -0.6, 0),
    new THREE.Vector3(0, -hook, 0),
  ];
  // 갈고리: 반원을 따라 점을 찍습니다
  for (let i = 1; i <= 6; i++) {
    const a = Math.PI - (i / 6) * Math.PI;
    points.push(
      new THREE.Vector3(
        hook + Math.cos(a) * hook,
        -hook + Math.sin(a) * hook,
        0,
      ),
    );
  }
  points.push(new THREE.Vector3(hook * 2, -hook - 0.12, 0));
  const curve = new THREE.CatmullRomCurve3(points);
  // 비스듬한 줄무늬: 높이와 좌우 위치를 섞어 색을 번갈아 칠합니다
  return partBy(new THREE.TubeGeometry(curve, 36, 0.062, 7), (p) =>
    frac((p.y + p.x * 0.7) * 4.2) < 0.5 ? stripe : "#fdfdfd",
  );
}

/** 지팡이 두 자루를 묶는 자리의 높이: 엇갈린 모양은 가운데, 하트 모양은 아래쪽 */
const CANE_KNOT = { cross: -0.62, heart: -1.02 };

function candyCanePair(
  first: string,
  second: string,
  /** null이면 꾸미기 없이 두 자루만 둡니다 (주민 장식의 2단계 모양) */
  ribbon: string | null,
  /** cross = 가운데에서 엇갈리게 / heart = 아래 끝을 모으고 갈고리를 맞대어 하트 모양으로 */
  layout: "cross" | "heart" = "cross",
  topper: "bow" | "holly" = "bow",
): THREE.BufferGeometry {
  // 두 자루를 한 점(엇갈린 모양은 높이 -0.62, 하트는 맨 아래 -1.2)을 축으로 돌립니다
  const axis = layout === "heart" ? -1.2 : -0.62;
  const angle = layout === "heart" ? 0.32 : 0.42;
  const pivot = (flip: boolean, z: number) =>
    mat([0, axis, z])
      .multiply(mat([0, 0, 0], [0, flip ? Math.PI : 0, angle]))
      .multiply(mat([0, -axis, 0]));
  const a = cane(first).applyMatrix4(pivot(false, -0.045));
  const b = cane(second).applyMatrix4(pivot(true, 0.045));
  const knot = mat([0, CANE_KNOT[layout], 0.12], [0, 0, 0], 1.35);
  return mergeGeometries([
    a,
    b,
    ...(ribbon ? (topper === "holly" ? hollySprig(knot) : bow(ribbon, knot, "#f7eeda")) : []),
  ]);
}

// ───────── 얼음 결정 눈꽃 ─────────

const ICE = {
  arm: "#bfe6ff",
  branch: "#f2fbff",
  tip: "#79d2ff",
  inner: "#e4f0f8",
  core: "#ffffff",
};

/** 색을 고르는 눈꽃에서 부품마다 고른 색을 얼마나 입힐지 (나머지는 흰색: 얼음처럼 옅고 짙은 색이 섞여 보입니다) */
const ICE_TINT: Record<keyof typeof ICE, number> = { arm: 0.6, branch: 0.18, tip: 1, inner: 0.35, core: 0 };

/**
 * 두 겹 눈꽃: 긴 가지 6개(곁가지 + 끝의 보석) 뒤에, 30도 돌린 짧은 가지 6개를 한 겹 더 겹칩니다.
 * 도안의 투명한 크리스털은 휴대폰에서 무거운 재질이라, 겹친 모양과 얼음색으로 입체감을 냅니다.
 * @param variant 0~2. 가지 끝 색을 조금씩 달리합니다 (80% 도안)
 * @param detail 1 = 긴 가지만 / 2 = 곁가지와 가운데 고리 / 3 = 가지 끝 보석과 뒤 겹까지
 * @param ice 얼음 색 묶음. TINT 면 주민이 고른 색으로 물들입니다
 * @param tips 가지 끝 모양: 보석(팔면체) 또는 별
 * @param hexagon true면 곁가지를 한 쌍만 크게 달고, 가지를 잇는 육각형 테를 두릅니다
 */
function iceSnowflake(
  variant: number,
  detail: 1 | 2 | 3 = 3,
  ice: typeof ICE | typeof TINT = ICE,
  tips: "jewel" | "star" = "jewel",
  hexagon = false,
): THREE.BufferGeometry {
  const full = detail === 3;
  const cy = -0.66;
  const pieces: THREE.BufferGeometry[] = [];
  const tipColor = [ICE.tip, "#a8c8ff", "#8fe3e8"][variant % 3];
  /** 얼음 부품 하나: 색 묶음의 이름(arm·branch…)으로 색을 정합니다 */
  const shade = (g: THREE.BufferGeometry, key: keyof typeof ICE, at: THREE.Matrix4) =>
    ice === TINT ? piece(g, "#ffffff", at, { tint: ICE_TINT[key] }) : piece(g, key === "tip" ? tipColor : ice[key], at);
  const branches = detail === 1 ? [] : hexagon ? [[0.36, 0.24]] : [[0.24, 0.2], [0.4, 0.13]];
  for (let k = 0; k < 6; k++) {
    const spin = mat([0, cy, 0], [0, 0, (k * Math.PI) / 3]);
    const put = (local: THREE.Matrix4) => spin.clone().multiply(local);
    // 긴 가지
    pieces.push(shade(new THREE.BoxGeometry(0.07, 0.56, 0.055), "arm", put(mat([0, 0.28, 0]))));
    // 곁가지 (1단계 모양은 곁가지 없이 긴 가지만 있습니다)
    for (const [h, len] of branches) {
      for (const side of [-1, 1]) {
        pieces.push(
          shade(new THREE.BoxGeometry(0.05, len, 0.045), "branch", put(mat([side * len * 0.4, h + len * 0.3, 0], [0, 0, -side * 0.95]))),
        );
      }
    }
    // 여기부터는 꾸민 모양(3단계)에만 붙습니다: 가지 끝의 보석과 뒤 겹
    if (!full) continue;
    pieces.push(
      tips === "star"
        ? starPiece(put(mat([0, 0.62, 0])), 0.1, ice === TINT ? TINT : tipColor)
        : shade(new THREE.OctahedronGeometry(0.075), "tip", put(mat([0, 0.6, 0], [0, 0, 0], [1, 1.35, 0.8]))),
    );
    // 뒤 겹: 30도 돌린 짧은 가지
    const back = mat([0, cy, -0.05], [0, 0, (k * Math.PI) / 3 + Math.PI / 6]);
    pieces.push(shade(new THREE.BoxGeometry(0.06, 0.3, 0.04), "inner", back.clone().multiply(mat([0, 0.17, 0]))));
    pieces.push(shade(new THREE.OctahedronGeometry(0.05), "branch", back.clone().multiply(mat([0, 0.34, 0]))));
  }
  // 가운데: 둥근 고리, 또는 가지를 잇는 육각형 테 (꼭짓점이 가지 위에 오도록 30도 돌립니다)
  if (detail >= 2) {
    pieces.push(
      hexagon
        ? shade(new THREE.TorusGeometry(0.29, 0.024, 4, 6), "branch", mat([0, cy, 0.01], [0, 0, Math.PI / 6]))
        : shade(new THREE.TorusGeometry(0.17, 0.025, 5, 18), "branch", mat([0, cy, 0.01])),
    );
  }
  if (full) pieces.push(shade(new THREE.OctahedronGeometry(0.11), "core", mat([0, cy, 0.02], [0, 0, 0], [1, 1, 0.7])));
  // 끈을 거는 고리
  pieces.push(piece(new THREE.TorusGeometry(0.035, 0.012, 4, 10), "#dfe9f0", mat([0, -0.03, 0])));
  return mergeGeometries(pieces);
}

// ───────── 옷 입은 쿠키 ─────────

const COOKIE = {
  dough: "#c98a4b",
  dark: "#3a2414",
  icing: "#fffaf0",
  red: "#d32f2f",
  green: "#2e7d32",
  pink: "#f48fb1",
  blue: "#8fd3e8",
};
/** 쿠키 두께 */
const DEPTH = 0.1;
/** 쿠키 앞면(얼굴·옷을 붙이는 면)의 z */
const FRONT = DEPTH / 2;

/** 납작한 원판 (쿠키의 머리·몸통·단추) */
function disc(
  r: number,
  color: string,
  x: number,
  y: number,
  z = 0,
  depth = DEPTH,
  sx = 1,
  sy = 1,
): THREE.BufferGeometry {
  return part(
    new THREE.CylinderGeometry(r, r, depth, 18),
    color,
    mat([x, y, z], [Math.PI / 2, 0, 0], [sx, 1, sy]),
  );
}

/** 납작한 알약 모양 (팔·다리·아이싱 줄) */
function limb(
  r: number,
  len: number,
  color: string,
  x: number,
  y: number,
  angle: number,
  z = 0,
  flat = 0.62,
): THREE.BufferGeometry {
  return part(
    new THREE.CapsuleGeometry(r, len, 3, 8),
    color,
    mat([x, y, z], [0, 0, angle], [1, 1, flat]),
  );
}

/** 옷을 입히기 전의 쿠키 몸 (얼굴과 손목·발목의 아이싱 포함). 머리 가운데가 (0, headY)입니다 */
function cookieBody(headY: number, icing = true): THREE.BufferGeometry[] {
  const y = (dy: number) => headY + dy;
  const face = FRONT + 0.012;
  const body = [
    disc(0.21, COOKIE.dough, 0, y(0)),
    disc(0.24, COOKIE.dough, 0, y(-0.4), 0, DEPTH, 0.92, 1.2),
    limb(0.078, 0.2, COOKIE.dough, -0.27, y(-0.3), -1.05),
    limb(0.078, 0.2, COOKIE.dough, 0.27, y(-0.3), 1.05),
    limb(0.085, 0.2, COOKIE.dough, -0.12, y(-0.76), -0.16),
    limb(0.085, 0.2, COOKIE.dough, 0.12, y(-0.76), 0.16),
    // 눈, 웃는 입(반원 고리)
    piece(
      new THREE.SphereGeometry(0.026, 6, 5),
      COOKIE.dark,
      mat([-0.075, y(0.04), face]),
    ),
    piece(
      new THREE.SphereGeometry(0.026, 6, 5),
      COOKIE.dark,
      mat([0.075, y(0.04), face]),
    ),
    piece(
      new THREE.TorusGeometry(0.07, 0.013, 4, 10, Math.PI),
      COOKIE.icing,
      mat([0, y(-0.03), face], [0, 0, Math.PI]),
    ),
  ];
  // 손목·발목의 흰 아이싱 (1단계의 민무늬 쿠키에는 없습니다)
  if (icing) {
    body.push(
      limb(0.02, 0.1, COOKIE.icing, -0.33, y(-0.26), 0.55, face, 0.5),
      limb(0.02, 0.1, COOKIE.icing, 0.33, y(-0.26), -0.55, face, 0.5),
      limb(0.02, 0.12, COOKIE.icing, -0.135, y(-0.88), Math.PI / 2, face, 0.5),
      limb(0.02, 0.12, COOKIE.icing, 0.135, y(-0.88), Math.PI / 2, face, 0.5),
    );
  }
  return body;
}

/** 고깔모자: 납작한 원뿔 + 흰 테두리 + 방울 */
function hat(
  color: string,
  headY: number,
  tilt: number,
): THREE.BufferGeometry[] {
  const base = mat([0, headY + 0.15, 0], [0, 0, tilt]);
  const put = (local: THREE.Matrix4) => base.clone().multiply(local);
  return [
    part(
      new THREE.ConeGeometry(0.2, 0.3, 14),
      color,
      put(mat([0, 0.16, 0], [0, 0, 0], [1, 1, 0.55])),
    ),
    limb(0.045, 0.34, COOKIE.icing, 0, 0, Math.PI / 2, 0.02, 0.9).applyMatrix4(
      base,
    ),
    piece(
      new THREE.SphereGeometry(0.06, 8, 6),
      COOKIE.icing,
      put(mat([0, 0.33, 0])),
    ),
  ];
}

/** 산타 쿠키: 빨간 모자 + 초록 나비넥타이 + 빨간 단추 (색을 넘기면 그 색으로. TINT = 주민이 고른 색) */
function santaCookie(hatColor: string = COOKIE.red, tieColor: string = COOKIE.green): THREE.BufferGeometry {
  const head = -0.42;
  const front = FRONT + 0.02;
  return mergeGeometries([
    ...cookieBody(head),
    ...hat(hatColor, head, -0.22),
    ...bow(tieColor, mat([0, head - 0.2, front + 0.02], [0, 0, 0], 0.62)),
    disc(0.035, hatColor, 0, head - 0.4, front, 0.03),
    disc(0.035, hatColor, 0, head - 0.52, front, 0.03),
  ]);
}

/** 소녀 쿠키: 머리 리본 + 분홍 치마 + 볼 터치 */
function girlCookie(dress: string = COOKIE.pink): THREE.BufferGeometry {
  const head = -0.3;
  const front = FRONT + 0.02;
  return mergeGeometries([
    ...cookieBody(head),
    ...bow(
      dress,
      mat([0.02, head + 0.2, front], [0, 0, -0.1], 0.85),
      COOKIE.icing,
    ),
    // 치마: 아래로 퍼지는 납작한 원뿔대 + 흰 밑단
    part(
      new THREE.CylinderGeometry(0.17, 0.33, 0.24, 14),
      dress,
      mat([0, head - 0.56, 0.01], [0, 0, 0], [1, 1, 0.42]),
    ),
    limb(
      0.028,
      0.5,
      COOKIE.icing,
      0,
      head - 0.68,
      Math.PI / 2,
      front + 0.02,
      0.6,
    ),
    disc(0.03, COOKIE.icing, 0, head - 0.34, front, 0.03),
    // 볼 터치
    disc(0.032, COOKIE.pink, -0.13, head - 0.02, FRONT + 0.006, 0.012),
    disc(0.032, COOKIE.pink, 0.13, head - 0.02, FRONT + 0.006, 0.012),
  ]);
}

/** 겨울옷 쿠키: 하늘색 털모자 + 흰 목도리 + 까만 단추 */
function winterCookie(hatColor: string = COOKIE.blue, stripe: string = COOKIE.red): THREE.BufferGeometry {
  const head = -0.42;
  const front = FRONT + 0.02;
  return mergeGeometries([
    ...cookieBody(head),
    ...hat(hatColor, head, 0.18),
    // 목도리: 목을 두른 띠 + 옆으로 늘어진 자락 (끝에 빨간 줄)
    limb(0.05, 0.3, COOKIE.icing, 0, head - 0.2, Math.PI / 2, front, 0.8),
    limb(0.045, 0.16, COOKIE.icing, 0.12, head - 0.32, 0.25, front + 0.01, 0.7),
    limb(0.047, 0.01, stripe, 0.142, head - 0.4, 0.25, front + 0.015, 0.7),
    disc(0.03, COOKIE.dark, -0.02, head - 0.46, front, 0.03),
    disc(0.03, COOKIE.dark, -0.02, head - 0.58, front, 0.03),
  ]);
}

/**
 * 옷을 입기 전의 쿠키. 단추와 하트는 주민이 고른 색입니다.
 * @param iced false면 단추 하나만 단 민무늬 쿠키(1단계), true면 아이싱으로 꾸민 쿠키(2단계)
 * @param style 2단계의 꾸밈: 0 = 단추 세 개와 볼 터치 / 1 = 흰 아이싱 물결 줄과 하트
 */
function plainCookie(iced: boolean, style = 0): THREE.BufferGeometry {
  const head = -0.36;
  const front = FRONT + 0.02;
  if (!iced) return mergeGeometries([...cookieBody(head, false), disc(0.04, TINT, 0, head - 0.42, front, 0.03)]);
  if (style === 1) {
    // 물결 줄: 짧은 아이싱 조각을 번갈아 기울여 이어 붙입니다
    const wave = (y: number, width: number) =>
      [-1.5, -0.5, 0.5, 1.5].map((k, i) => limb(0.016, width, COOKIE.icing, k * width * 0.72, y, i % 2 === 0 ? 1.0 : -1.0, front, 0.5));
    return mergeGeometries([
      ...cookieBody(head),
      ...wave(head - 0.3, 0.085),
      ...wave(head - 0.56, 0.085),
      // 하트: 동그라미 두 개 + 아래 꼭짓점
      disc(0.034, TINT, -0.026, head - 0.41, front, 0.03),
      disc(0.034, TINT, 0.026, head - 0.41, front, 0.03),
      part(new THREE.BoxGeometry(0.055, 0.055, 0.03), TINT, mat([0, head - 0.44, front], [0, 0, Math.PI / 4])),
    ]);
  }
  return mergeGeometries([
    ...cookieBody(head),
    disc(0.036, TINT, 0, head - 0.32, front, 0.03),
    disc(0.036, TINT, 0, head - 0.44, front, 0.03),
    disc(0.036, TINT, 0, head - 0.56, front, 0.03),
    disc(0.032, COOKIE.pink, -0.13, head - 0.02, FRONT + 0.006, 0.012),
    disc(0.032, COOKIE.pink, 0.13, head - 0.02, FRONT + 0.006, 0.012),
  ]);
}

// ───────── 줄무늬 양말 (11.30 추가: 주민이 직접 다는 장식의 2·3단계) ─────────
// 양말은 11.28 도안이 없어서 원래 모델을 그대로 썼습니다. 단계별로 꾸미려면 모양이 필요해서 코드로 새로 만듭니다.

/** 양말의 밝은 색 (줄무늬·물방울·뒤꿈치·발끝) */
const SOCK_CREAM = "#fff3d6";
/** 양말을 앞뒤로 납작하게 누르는 정도 (쿠키처럼 납작한 장식으로 보이게) */
const SOCK_FLAT = 0.6;
/** 물방울 무늬의 점 자리 (x, y). 앞면에만 붙입니다 */
const SOCK_DOTS: [number, number][] = [
  [-0.08, -0.36],
  [0.09, -0.45],
  [-0.07, -0.57],
  [0.08, -0.66],
  [0.24, -0.8],
];

/**
 * 양말: 흰 털 목 + 다리 + 옆으로 뻗은 발 + 뒤꿈치·발끝. 몸통은 주민이 고른 색입니다.
 * @param level 1이면 무늬 없는 한 가지 색, 2면 무늬가 생기고 뒤꿈치·발끝이 밝은 색으로, 3이면 리본과 양말 속에서 삐죽 나온 것까지
 * @param pattern 2단계부터의 무늬: 줄무늬 또는 물방울
 * @param peek 3단계에서 양말 속에 든 것: 0 = 지팡이 사탕과 선물 상자 / 1 = 곰 인형
 */
function fancyStocking(level: 1 | 2 | 3, pattern: "stripes" | "dots" = "stripes", peek = 0): THREE.BufferGeometry {
  const plain = level === 1;
  const tip = plain ? TINT : SOCK_CREAM;
  const adorned = level === 3;
  const pieces: THREE.BufferGeometry[] = [
    // 끈을 거는 고리
    piece(new THREE.TorusGeometry(0.05, 0.016, 5, 12), GOLD_LIGHT, mat([0.17, -0.04, 0])),
    // 다리: 줄무늬는 높이에 따라 색을 번갈아 칠합니다
    partBy(
      new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16, 10),
      (p) => (plain || pattern === "dots" || frac(p.y * 5 + 0.25) < 0.5 ? TINT : SOCK_CREAM),
      mat([0, -0.47, 0], [0, 0, 0], [1, 1, SOCK_FLAT]),
    ),
    // 발: 옆으로 누운 알약 모양
    part(
      new THREE.CapsuleGeometry(0.19, 0.26, 4, 14),
      TINT,
      mat([0.15, -0.8, 0], [0, 0, Math.PI / 2 - 0.12], [1, 1, SOCK_FLAT]),
    ),
    // 뒤꿈치와 발끝
    part(new THREE.SphereGeometry(0.175, 12, 8), tip, mat([-0.07, -0.82, 0], [0, 0, 0], [1, 1, SOCK_FLAT * 1.06])),
    part(new THREE.SphereGeometry(0.2, 12, 8), tip, mat([0.36, -0.775, 0], [0, 0, 0], [1, 1, SOCK_FLAT * 1.06])),
    // 흰 털 목
    piece(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 16), COOKIE.icing, mat([0, -0.16, 0], [0, 0, 0], [1, 1, SOCK_FLAT * 1.15])),
  ];
  if (!plain && pattern === "dots") {
    // 물방울: 앞면에 살짝 띄운 동그란 판 (판 하나에 삼각형 12개)
    for (const [x, y] of SOCK_DOTS) pieces.push(piece(new THREE.CircleGeometry(0.048, 12), SOCK_CREAM, mat([x, y, 0.126])));
  }
  if (adorned) {
    pieces.push(
      ...bow(SOCK_CREAM, mat([0, -0.2, 0.19], [0, 0, 0], 0.95), GOLD_LIGHT),
    );
    if (peek === 1) {
      // 곰 인형: 머리 + 귀 + 주둥이 + 눈·코 + 양말 목에 걸친 두 손
      const fur = "#a8733f";
      const dark = "#3a2414";
      pieces.push(
        piece(new THREE.SphereGeometry(0.16, 14, 10), fur, mat([-0.02, 0.07, -0.02])),
        piece(new THREE.SphereGeometry(0.06, 8, 6), fur, mat([-0.14, 0.19, -0.02])),
        piece(new THREE.SphereGeometry(0.06, 8, 6), fur, mat([0.1, 0.19, -0.02])),
        piece(new THREE.SphereGeometry(0.075, 10, 8), "#e2c08f", mat([-0.02, 0.03, 0.1], [0, 0, 0], [1, 0.8, 0.7])),
        piece(new THREE.SphereGeometry(0.02, 6, 5), dark, mat([-0.08, 0.1, 0.125])),
        piece(new THREE.SphereGeometry(0.02, 6, 5), dark, mat([0.04, 0.1, 0.125])),
        piece(new THREE.SphereGeometry(0.024, 6, 5), dark, mat([-0.02, 0.05, 0.16])),
        piece(new THREE.SphereGeometry(0.055, 8, 6), fur, mat([-0.17, -0.07, 0.13])),
        piece(new THREE.SphereGeometry(0.055, 8, 6), fur, mat([0.13, -0.07, 0.13])),
      );
    } else {
      pieces.push(
        // 양말 속에서 삐죽 나온 작은 지팡이 사탕
        cane(COOKIE.red).applyMatrix4(mat([0.05, 0.2, -0.02], [0, 0, -0.2], 0.4)),
        // 작은 선물 상자와 리본 띠
        piece(new THREE.BoxGeometry(0.17, 0.17, 0.12), GOLD_LIGHT, mat([-0.11, -0.02, -0.02], [0, 0, 0.22])),
        piece(new THREE.BoxGeometry(0.04, 0.18, 0.13), RIBBON_RED, mat([-0.11, -0.02, -0.02], [0, 0, 0.22])),
      );
    }
  }
  return mergeGeometries(pieces);
}

// ───────── 꺼내 쓰기 ─────────

function build(kind: UpgradeKind, variant: number): THREE.BufferGeometry {
  if (kind === "red_bauble") return fancyBauble(RED_BAUBLES[variant], RED_BAUBLE_RADIUS);
  if (kind === "green_bauble") return fancyBauble(GREEN_BAUBLES[variant], GREEN_BAUBLE_RADIUS);
  if (kind === "yellow_bell")
    return variant === 1 ? jingleBell() : classicBell();
  if (kind === "candy_cane") {
    return variant === 1
      ? candyCanePair(COOKIE.green, COOKIE.red, RIBBON_RED)
      : candyCanePair(COOKIE.red, COOKIE.red, COOKIE.green);
  }
  if (kind === "snowflake") return iceSnowflake(variant);
  return [santaCookie, girlCookie, winterCookie][variant]();
}

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * 업그레이드 장식의 모양을 돌려줍니다. 같은 모양은 한 번만 만들어 두고 다시 씁니다.
 * @param index 같은 종류 안에서의 순번 (0·1·2가 서로 다른 모양)
 */
export function upgradedGeometry(
  kind: UpgradeKind,
  index: number,
): THREE.BufferGeometry {
  const variant = ((index % 3) + 3) % 3;
  const key = `${kind}-${variant}`;
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = build(kind, variant);
    cache.set(key, geometry);
  }
  return geometry;
}

/**
 * 주민이 직접 다는 장식의 종류 6가지. (11.30)
 * 색은 주민이 고르므로 빨간 방울·초록 방울을 나누지 않고 "방울" 하나입니다.
 */
export type StagedKind = OrnamentKind;
export const STAGED_KINDS: readonly StagedKind[] = ORNAMENT_KINDS;
/** 주민 장식의 단계 */
export type OrnamentStage = 1 | 2 | 3 | 4;
/**
 * 2·3·4단계에서 고른 모양 번호 (0부터). 단계가 오를 때마다 후보 가운데 하나를 고릅니다.
 * 후보 개수와 이름은 STAGE_OPTIONS 에 있습니다.
 */
export type StageChoices = readonly [number, number, number];

/** 단계가 오를수록 장식이 조금씩 커집니다 (1단계 → 4단계) */
export const STAGE_SCALE: Record<OrnamentStage, number> = { 1: 0.82, 2: 0.92, 3: 1, 4: 1.08 };

/**
 * 종류마다 2·3·4단계에서 고를 수 있는 모양의 이름 (고르기 창과 시안 그림이 함께 씁니다).
 * ⚠️ 색은 주민이 따로 고르므로, 여기에는 색만 다른 선택지를 넣지 않습니다. 전부 무늬·모양의 차이입니다.
 */
export const STAGE_OPTIONS: Record<StagedKind, readonly [readonly string[], readonly string[], readonly string[]]> = {
  bauble: [["물방울 무늬", "줄무늬"], ["금별 무늬", "눈꽃 무늬"], ["타탄 체크", "북유럽 뜨개 무늬"]],
  yellow_bell: [["넓은 가로 띠", "세로 줄무늬"], ["리본", "솔가지와 열매"], ["매단 금색 별", "매단 금 방울"]],
  stocking: [["줄무늬", "물방울 무늬"], ["사탕과 선물", "곰 인형"], ["금색 별", "금 방울과 금 테두리"]],
  candy_cane: [["엇갈린 두 자루", "하트 두 자루"], ["리본", "솔가지와 열매"], ["금색 별", "금 방울"]],
  snowflake: [["곁가지 눈꽃", "육각 눈꽃"], ["보석 끝", "별 끝"], ["금색 별", "금 구슬"]],
  cookie: [["단추와 볼 터치", "아이싱 물결"], ["산타 옷", "소녀 옷", "겨울옷"], ["별 지팡이", "금색 선물"]],
};

/** 종류마다 주민이 고른 색이 입혀지는 곳 (고르기 창의 안내 글에 씁니다) */
export const TINTED_PART: Record<StagedKind, string> = {
  bauble: "공",
  yellow_bell: "띠와 리본",
  stocking: "양말 몸통",
  candy_cane: "줄무늬",
  snowflake: "얼음",
  cookie: "단추와 옷",
};

/** 색을 고르는 방울의 공 반지름 */
const BAUBLE_RADIUS = 0.44;
/** 방울의 3단계 / 4단계 무늬 (고른 번호 순서) */
const BAUBLE_PATTERNS: readonly [readonly TintPattern[], readonly TintPattern[]] = [
  ["nStars", "nSnow"],
  ["nTartan", "nNordic"],
];
const GOLD = "#ffd24a";

/** 다섯 꼭지 별 조각. 가운데가 원점이고 정면(+z)을 봅니다 */
function starPiece(at: THREE.Matrix4, r: number, color: string): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i + Math.PI / 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: r * 0.3, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 1 });
  g.translate(0, 0, -r * 0.15);
  return part(g, color, at, { gloss: 1 });
}
const goldStar = (at: THREE.Matrix4, r: number) => starPiece(at, r, GOLD);
/** 금 구슬. ⚡ 작은 구슬(반지름 0.06 이하)은 화면에서 한두 픽셀이라 각을 적게 만듭니다 */
const goldBall = (x: number, y: number, z: number, r: number) =>
  piece(r > 0.06 ? new THREE.SphereGeometry(r, 10, 8) : new THREE.SphereGeometry(r, 6, 4), GOLD, mat([x, y, z]), { gloss: 1 });

/** 장식 아래에 금 구슬 줄로 매단 별: bottom 은 장식의 맨 아래 높이 */
function starCharm(bottom: number, r: number): THREE.BufferGeometry[] {
  return [goldBall(0, bottom - 0.03, 0, 0.035), goldBall(0, bottom - 0.11, 0, 0.035), goldStar(mat([0, bottom - 0.16 - r, 0]), r)];
}

/** 장식 아래에 길이가 다른 금 구슬 줄 두 가닥으로 매단 금 방울 두 개 */
function bellCharm(bottom: number): THREE.BufferGeometry[] {
  const strand = (x: number, length: number) => [
    ...Array.from({ length: Math.round(length / 0.07) }, (_, i) => goldBall(x, bottom - 0.03 - i * 0.07, 0, 0.028)),
    goldBall(x, bottom - 0.04 - length - 0.08, 0, 0.1),
    piece(new THREE.BoxGeometry(0.1, 0.025, 0.03), "#6b4a0c", mat([x, bottom - 0.04 - length - 0.13, 0.085])),
  ];
  return [...strand(-0.1, 0.14), ...strand(0.12, 0.28)];
}

/** 쿠키 옷 3종의 머리 높이 (손에 드는 물건의 자리를 맞추는 데 씁니다) */
const COOKIE_HEADS = [-0.42, -0.3, -0.42];

/** 4단계 "완성"에 더하는 금색 장식. 종류마다 두 가지 가운데 고른 것(pick)을 답니다 */
function finale(kind: StagedKind, choices: StageChoices): THREE.BufferGeometry[] {
  const pick = choices[2];
  // 방울: 4단계에서 고르는 것은 무늬이고, 금 구슬 줄(공에 두름)과 매단 별은 둘 다 같습니다
  if (kind === "bauble") return starCharm(baubleBottom(BAUBLE_RADIUS), 0.16);
  if (kind === "yellow_bell") return pick === 1 ? bellCharm(-0.82) : starCharm(-0.84, 0.16);
  if (kind === "stocking") {
    if (pick === 1) {
      // 흰 털 목의 위아래에 두른 금 구슬 줄 + 목에 매단 금 방울 두 개
      const trim = (y: number) => [-0.22, -0.11, 0, 0.11, 0.22].map((x) => goldBall(x, y, 0.17 - Math.abs(x) * 0.3, 0.03));
      return [...trim(-0.08), ...trim(-0.27), goldBall(-0.1, -0.4, 0.17, 0.075), goldBall(0.08, -0.46, 0.17, 0.075)];
    }
    return [goldStar(mat([0, -0.5, 0.15]), 0.14), ...[-0.2, -0.1, 0, 0.1, 0.2].map((x) => goldBall(x, -0.27, 0.16 - Math.abs(x) * 0.25, 0.03))];
  }
  if (kind === "candy_cane") {
    // 두 자루를 묶은 자리(엇갈린 모양은 가운데, 하트는 아래쪽)에 답니다
    const heart = choices[0] === 1;
    const knot = heart ? CANE_KNOT.heart : CANE_KNOT.cross;
    if (pick === 1) {
      return heart
        ? [goldBall(0, knot, 0.22, 0.06), goldBall(0, -0.3, 0, 0.03), goldBall(0, -0.37, 0, 0.03), goldBall(0, -0.5, 0, 0.1)]
        : [goldBall(-0.17, -0.96, 0.14, 0.085), goldBall(0.17, -0.96, 0.14, 0.085), goldBall(0, knot, 0.22, 0.06)];
    }
    return [goldStar(mat([0, knot + 0.02, 0.24]), 0.15)];
  }
  if (kind === "snowflake") {
    if (pick === 1) {
      // 가지 사이사이의 금 구슬 여섯 개 + 가운데를 따라 두른 작은 금 구슬
      const ring = (count: number, radius: number, r: number, turn: number) =>
        Array.from({ length: count }, (_, k) => {
          const a = (k * Math.PI * 2) / count + turn;
          return goldBall(Math.sin(a) * radius, -0.66 + Math.cos(a) * radius, 0.05, r);
        });
      return [...ring(6, 0.42, 0.055, Math.PI / 6), ...ring(12, 0.17, 0.028, 0), goldBall(0, -0.66, 0.1, 0.06)];
    }
    return [goldStar(mat([0, -0.66, 0.1]), 0.18)];
  }
  // 쿠키: 한 손에 든 금색 별 지팡이 또는 금색 선물 상자
  const hand = COOKIE_HEADS[choices[1]] - 0.26;
  if (pick === 1) {
    return [
      piece(new THREE.BoxGeometry(0.2, 0.18, 0.14), GOLD, mat([-0.42, hand - 0.02, 0.1], [0, 0, 0.15]), { gloss: 0.6 }),
      piece(new THREE.BoxGeometry(0.045, 0.19, 0.15), RIBBON_RED, mat([-0.42, hand - 0.02, 0.1], [0, 0, 0.15])),
      piece(new THREE.BoxGeometry(0.21, 0.04, 0.15), RIBBON_RED, mat([-0.42, hand - 0.02, 0.1], [0, 0, 0.15])),
      ...bow(RIBBON_RED, mat([-0.435, hand + 0.09, 0.1], [0, 0, 0.15], 0.5)),
    ];
  }
  return [
    piece(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), GOLD_LIGHT, mat([0.4, hand + 0.08, 0.09], [0, 0, -0.35])),
    goldStar(mat([0.45, hand + 0.24, 0.1], [0, 0, -0.2]), 0.13),
  ];
}

/** 단계에 영향을 주는 선택만 남긴 "모양의 이름표". 이름표가 같으면 모양도 같습니다 */
export function stagedKey(kind: StagedKind, stage: OrnamentStage, choices: StageChoices = [0, 0, 0]): string {
  // 아직 오지 않은 단계의 선택은 모양에 영향이 없으므로 뺍니다.
  // 방울은 단계마다 무늬가 통째로 바뀌어서, 그 단계에서 고른 것 하나만 모양을 정합니다 (앞 단계의 선택은 영향 없음)
  const used = kind === "bauble" ? choices.slice(stage - 2, stage - 1) : choices.slice(0, stage - 1);
  return `staged-${kind}-${stage}-${used.join("")}`;
}

/**
 * 주민이 직접 다는 장식의 단계별 모양을 돌려줍니다. (11.30 시안) 단계마다 앞 단계 모양에 무언가가 "더해집니다".
 *  - 1단계 "달기": 무늬 없는 한 가지 색의 소박한 모양
 *  - 2단계 "화려하게": 무늬·줄무늬·아이싱이 생깁니다
 *  - 3단계 "꾸미기 추가": 리본·솔가지·옷·보석이 붙습니다
 *  - 4단계 "완성": 금색 장식이 붙습니다 (화면에서는 여기에 반짝임 효과를 더합니다)
 * 2~4단계는 후보 가운데 고른 모양(choices)을 따릅니다. 크기는 STAGE_SCALE 만큼 단계마다 조금씩 커지게 그립니다.
 *
 * ⚡ 색은 모양에 들어 있지 않습니다. 주민이 고른 색은 그릴 때 입히므로(InstancedMesh 의 instanceColor),
 *    색이 달라도 같은 모양 하나를 같이 씁니다. 같은 모양은 한 번만 만들어 둡니다.
 */
export function stagedGeometry(kind: StagedKind, stage: OrnamentStage, choices: StageChoices = [0, 0, 0]): THREE.BufferGeometry {
  const key = stagedKey(kind, stage, choices);
  let geometry = cache.get(key);
  if (!geometry) {
    geometry =
      stage === 4
        ? mergeGeometries([buildStage(kind, 3, choices, true), ...finale(kind, choices)])
        : buildStage(kind, stage, choices);
    cache.set(key, geometry);
  }
  return geometry;
}

/** @param finished 4단계용으로 만드는지 (방울은 무늬가 한 번 더 바뀌고 금색 리본과 금 구슬 줄을 두릅니다) */
function buildStage(kind: StagedKind, stage: 1 | 2 | 3, [second, third, fourth]: StageChoices, finished = false): THREE.BufferGeometry {
  if (kind === "bauble") {
    // 방울은 단계마다 무늬 자체가 바뀝니다: 단색 → 물방울·줄무늬 → 금별·눈꽃 → 타탄·북유럽 무늬 + 금 구슬 줄
    if (stage === 1) return tintBauble(BAUBLE_RADIUS);
    if (stage === 2) return tintBauble(BAUBLE_RADIUS, { pattern: second === 1 ? "stripes" : "dots" });
    if (!finished) return tintBauble(BAUBLE_RADIUS, { pattern: BAUBLE_PATTERNS[0][third] ?? "nStars", ribbon: "cream" });
    return tintBauble(BAUBLE_RADIUS, { pattern: BAUBLE_PATTERNS[1][fourth] ?? "nTartan", ribbon: "gold", garland: true });
  }
  if (kind === "yellow_bell") {
    return classicBell(stage === 3, stage === 1 ? "line" : second === 1 ? "striped" : "banded", TINT, TINT, third === 1 ? "holly" : "bow");
  }
  if (kind === "stocking") return fancyStocking(stage, second === 1 ? "dots" : "stripes", third);
  if (kind === "candy_cane") {
    // 1단계는 한 자루만 (갈고리가 가운데 오도록 옆으로 조금 옮깁니다)
    if (stage === 1) return cane(TINT).applyMatrix4(mat([-0.15, 0, 0]));
    return candyCanePair(TINT, TINT, stage === 3 ? SOCK_CREAM : null, second === 1 ? "heart" : "cross", third === 1 ? "holly" : "bow");
  }
  if (kind === "snowflake") return iceSnowflake(0, stage, TINT, third === 1 ? "star" : "jewel", second === 1);
  if (stage === 3) {
    if (third === 1) return girlCookie(TINT);
    if (third === 2) return winterCookie(TINT, TINT);
    return santaCookie(TINT, SOCK_CREAM);
  }
  return plainCookie(stage === 2, second);
}

let sharedMaterial: THREE.MeshStandardMaterial | null = null;

/**
 * 꼭짓점 색을 정하는 셰이더 조각 (three.js 의 color_vertex 를 대신합니다).
 * 기본 동작과 다른 점은 한 줄: 장식마다 넘긴 색(instanceColor)을 전체에 곱하지 않고, 꼭짓점의 tint 만큼만 입힙니다.
 */
const TINT_COLOR_VERTEX = `
  #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
    vColor = vec4( 1.0 );
  #endif
  #ifdef USE_COLOR
    vColor.rgb *= color;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, tint );
  #endif
  #ifdef USE_BATCHING_COLOR
    // 트리의 장식 40개를 한 번에 그릴 때(BatchedMesh, TreeOrnaments.tsx)의 장식별 색. 입히는 방법은 위와 같습니다
    vColor.rgb *= mix( vec3( 1.0 ), getBatchingColor( getIndirectIndex( gl_DrawID ) ).rgb, tint );
  #endif
`;

/**
 * 무늬 그림을 섞는 셰이더 조각. 무늬 그림은 "색 × 불투명도"로 올려 둔 그림입니다(ornamentAtlas.ts).
 *  - 보통 부품(tint 0): 바탕색 × 무늬 (예전과 같은 결과. 리본의 명암이 타탄 무늬에 그대로 곱해집니다)
 *  - 색을 입힌 부품(tint 1): 바탕색 위에 무늬를 얹음 (투명한 곳은 고른 색, 금색 선은 금색 그대로)
 */
const PATTERN_FRAGMENT = `
  #ifdef USE_MAP
  {
    vec4 pattern = texture2D( map, vMapUv );
    vec3 uncovered = diffuseColor.rgb * ( 1.0 - pattern.a );
    diffuseColor.rgb = mix( diffuseColor.rgb * pattern.rgb, pattern.rgb, vTint ) + uncovered;
  }
  #endif
`;

/**
 * 가짜 윤기(하이라이트)를 더하는 셰이더 조각. 진짜 조명을 쓰지 않고, "카메라 기준 고정된 방향의 빛"이
 * 공 표면에서 반짝이는 자리를 계산으로 그려 넣습니다.
 *  - 꼭짓점의 gloss 값(0~1+)이 클수록 많이 반짝입니다. gloss 가 0인 부품(쿠키·종·눈꽃 등)은 이전과 똑같습니다.
 *  - 림 다크닝: 시선과 비스듬한 가장자리를 어둡게 해서 공이 둥글게 보이게 합니다
 *  - 창문 반사 + 점: 왼쪽 위의 길쭉한 흰 반사광과 작은 점 (그림의 광택 표현)
 *  - 번들거림·바닥 되비침 띠·윤곽 반짝임: 은은하게 더합니다
 *  - 밤에는 emissive(스스로 빛남)가 켜지므로 그때는 반짝임을 절반으로 줄입니다. 밤에 하얗게 타서 번짐(Bloom)이 과해지는 것을 막습니다.
 */
const GLOSS_FRAGMENT = `
  {
    vec3 glossN = normalize( normal );
    vec3 glossV = normalize( vViewPosition );
    float glossNV = max( dot( glossN, glossV ), 0.0 );
    float glossK = vGloss * mix( 1.0, 0.5, clamp( emissive.r * 2.0, 0.0, 1.0 ) );
    // 가장자리 어둡게(림 다크닝): 둥근 공이 입체로 보이게 합니다. gloss 가 0인 부품은 영향 없음
    outgoingLight *= 1.0 - 0.42 * min( vGloss, 1.0 ) * pow( 1.0 - glossNV, 2.2 );
    // 또렷한 창문 모양 반사광: 왼쪽 위에 길쭉하고 비스듬한 사각형 + 작은 점
    vec2 gp = glossN.xy - vec2( -0.36, 0.5 );
    vec2 gq = vec2( gp.x * 0.88 + gp.y * 0.48, -gp.x * 0.48 + gp.y * 0.88 );
    float gd = max( abs( gq.x ) / 0.085, abs( gq.y ) / 0.2 );
    float glossWindow = ( 1.0 - smoothstep( 0.75, 1.0, gd ) ) * step( 0.0, glossN.z );
    float glossDot = 1.0 - smoothstep( 0.6, 1.0, length( glossN.xy - vec2( -0.12, 0.26 ) ) / 0.045 );
    // 넓게 퍼진 번들거림 + 아래쪽의 은은한 되비침 띠(바닥 눈빛)
    vec3 glossL1 = normalize( vec3( -0.42, 0.62, 0.66 ) );
    float glossNH1 = max( dot( glossN, normalize( glossL1 + glossV ) ), 0.0 );
    float glossBroad = pow( glossNH1, 12.0 ) * 0.2 + pow( glossNH1, 80.0 ) * 0.6;
    float glossBounce = exp( -pow( ( glossN.y + 0.72 ) / 0.1, 2.0 ) ) * 0.2 * step( 0.0, glossN.z );
    float glossRim = pow( 1.0 - glossNV, 5.0 ) * 0.12;
    // 금속처럼 보이도록 반짝임에 바탕색을 살짝 섞습니다 (흰 반짝임 60% + 바탕색 40%)
    vec3 glossTint = mix( vec3( 1.0 ), diffuseColor.rgb / max( max( diffuseColor.r, diffuseColor.g ), max( diffuseColor.b, 0.001 ) ), 0.4 );
    outgoingLight += glossK * ( glossWindow * 0.8 + glossDot * 0.95 + glossBroad + glossBounce + glossRim ) * glossTint;
  }
`;

/**
 * 모든 업그레이드 장식이 함께 쓰는 재질 하나.
 *  - 색: 꼭짓점 색 × 무늬 그림(아틀라스). 무늬 없는 부품은 아틀라스의 투명한 칸을 가리켜 꼭짓점 색 그대로 나옵니다.
 *  - 고른 색(11.30): 장식별 색 칸(InstancedMesh 의 instanceColor, BatchedMesh 의 색 칸)에 넣은 색을, 꼭짓점의 tint 값만큼만 입힙니다.
 *    (three.js 기본 동작은 장식 전체에 색을 곱하는 것이라, "tint 가 있는 부품에만" 입히도록 셰이더 한 줄을 바꿉니다)
 *    색을 입힌 부품 위의 무늬는 곱하지 않고 "얹습니다": 금색 별은 어떤 공 색 위에서도 금색으로 보입니다.
 *  - 윤기: 위의 GLOSS_FRAGMENT (꼭짓점마다 적은 gloss 값만큼)
 *  - 밤: emissiveIntensity 를 올려 "자기 색으로" 은은하게 빛나게 합니다 (진짜 조명을 쓰지 않는 가짜 빛).
 * 브라우저에서 처음 부를 때 무늬 그림을 한 번만 그립니다.
 */
export function upgradedMaterial(): THREE.MeshStandardMaterial {
  if (!sharedMaterial) {
    sharedMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: ornamentAtlas(),
      roughness: 0.42,
      metalness: 0,
      // 종 안쪽이나 납작하게 누른 부품의 뒷면도 보이게
      side: THREE.DoubleSide,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0,
    });
    sharedMaterial.onBeforeCompile = (shader) => {
      // gloss·tint 값을 꼭짓점 셰이더에서 조각 셰이더로 넘깁니다
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float gloss;\nattribute float tint;\nvarying float vGloss;\nvarying float vTint;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGloss = gloss;\nvTint = tint;")
        .replace("#include <color_vertex>", TINT_COLOR_VERTEX);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGloss;\nvarying float vTint;")
        // 무늬 그림을 섞는 자리를 "꼭짓점 색을 곱한 뒤"로 옮깁니다 (고른 색 위에 무늬를 얹으려면 바탕색이 먼저 정해져야 합니다)
        .replace("#include <map_fragment>", "")
        .replace("#include <color_fragment>", `#include <color_fragment>\n${PATTERN_FRAGMENT}`)
        // 빛나는 색 × (꼭짓점 색 × 무늬 그림): 흰색으로 뜨지 않고 무늬 색대로 빛납니다 (GiantTree의 잎과 같은 방법)
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= diffuseColor.rgb;",
        )
        .replace("#include <opaque_fragment>", `${GLOSS_FRAGMENT}\n  #include <opaque_fragment>`);
    };
  }
  return sharedMaterial;
}
