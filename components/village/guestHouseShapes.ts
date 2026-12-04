// 마을 밖 편지로 꾸며지는 "내 집"의 꾸밈 모양을 "단계마다 한 덩어리"로 만드는 곳입니다. (12.4 사용자 지정 4차 디자인, 같은 날 5·6차 다듬기)
// 그리는 곳: GuestHouseDecor.tsx / 단계·자리 값: lib/guest/houseLooks.ts
//
//  - Lv1: 대문 앞 나무 데크 마당 (앞면 전체 계단, 양옆 낮은 난간·가랜드·리본) + 창문 불빛
//  - Lv2: 처마·박공을 따라 살짝 처진 전선에 큼직한 알록달록 파티 전구 (가로등 사이 전등줄과 같은 모양·색)
//  - Lv3: 처마에 걸터앉은 엘프 한 쌍 (모델은 GuestHouseDecor의 ElfPairs·elfPair.ts, 자리는 아래 elfMatrix)
//  - Lv4: 통나무 2층집 (집 모양 houseGeometry.ts) — 지붕 전구·별·엘프·2층 창문 불빛이 한 층 위로
//  - Lv5: 앞 박공 꼭대기의 각진 입체 오각 별 (이름표가 금색으로 바뀌는 것은 NameTag.tsx)
//
// ⚡ 대왕 트리 장식(TreeOrnaments.tsx)에서 쓴 방법을 그대로 가져왔습니다.
//  1) 모양이 달라도 한 번에 그리기: 한 단계의 꾸밈 전부(전선·전구…)를 집 안쪽 좌표로 미리 합쳐
//     "단계 모양" 하나로 만들고, BatchedMesh 한 개에 담습니다. 집이 몇 채든, 단계가 섞여 있든 그리기 명령은 1번입니다.
//     💡 단계 모양에는 그 단계까지의 꾸밈이 모두 들어 있습니다(쌓인 모습). 집 하나에 모양 하나만 그립니다.
//  2) 재질 하나를 모두가 같이 쓰기: 색은 꼭짓점마다 적어 둡니다(vertexColors). 그림(텍스처)은 쓰지 않습니다.
//     💡 모든 꾸밈을 기본 도형(공·상자·원기둥·원뿔)으로 직접 만들어, 모델 파일을 따로 내려받지 않습니다.
//  3) 같은 점 합치기: 위치·방향·색이 모두 같은 점은 하나로 합칩니다(mergeVertices). 모양은 그대로입니다.
//  4) 쓰는 단계 모양만 만듭니다 (처음 필요할 때 한 번 만들고 다시 씁니다).
//  5) 빛나는 것(창문·전구·별)은 빛 안 받는 재질의 다른 묶음 하나에 모읍니다. 진짜 조명은 없습니다.
//     허공에 떠 있는 반짝이·불티는 두지 않습니다 (사용자 피드백 12.3).
//
// 💡 "집 안쪽 좌표": 집 가운데가 0, 앞면(광장 쪽)이 +z, 오른쪽이 +x. 집 크기 배율(1.9)을 곱한 실제 크기입니다.

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GUEST_DECK, GUEST_LOOK_LEVEL, UPPER_FLOOR_LIFT, UPPER_STORY, isTwoStory } from "@/lib/guest/houseLooks";
import { BULB_COLORS, festoonBulbGeometry } from "./BulbString";
import { HOUSE_SCALE } from "./House";
import { placement } from "./InstancedKit";
import { NIGHT_GLOW } from "./nightContext";
import { SNOW } from "./PlazaFloor";

// ───────── ⚠️ 임시: 시안 고르기 (12.4 7차) ─────────

/**
 * 주소에 ?star=c|a|b 를 붙이면 그 별 시안으로 그립니다. 사용자가 고르면 하나만 남기고 지웁니다.
 *  - star c: 모서리 깎은 두꺼운 별 + 둘레 전구 / a: 통통하게 부푼 별 / b: 모서리 깎은 두꺼운 별 + 가운데 작은 별
 */
export type StarLook = "c" | "a" | "b";
function readMock(): { star: StarLook } {
  const q = typeof window === "undefined" ? null : new URLSearchParams(window.location.search);
  const star = q?.get("star");
  return {
    star: star === "a" || star === "b" ? star : "c",
  };
}
export const MOCK = readMock();

// ───────── 자리 (집 안쪽 좌표) ─────────

/** 창문 3개 (앞·뒤·오른쪽). 벽 부품 한 칸 안에서 창 가운데는 높이 0.5, 벽 바깥면은 칸 가운데에서 0.62 */
export const WINDOW = { w: 0.44 * HOUSE_SCALE, h: 0.42 * HOUSE_SCALE, y: 0.52 * HOUSE_SCALE, out: 1.13 * HOUSE_SCALE };
export const WINDOWS: THREE.Matrix4[] = [
  placement([0.5 * HOUSE_SCALE, WINDOW.y, WINDOW.out], 0),
  placement([0.5 * HOUSE_SCALE, WINDOW.y, -WINDOW.out], Math.PI),
  placement([WINDOW.out, WINDOW.y, 0.5 * HOUSE_SCALE], Math.PI / 2),
];
/** 4단계 2층집의 2층 창문 5개 (앞 2·뒤·왼쪽·오른쪽). houseGeometry.ts의 TALL_PIECES와 짝 */
// 2층 벽은 위아래로 UPPER_STORY배 줄여 쌓았으므로, 창문 판도 같은 비율로 낮추고 줄입니다
const UPPER_Y = HOUSE_SCALE + WINDOW.y * UPPER_STORY;
const upper = (p: V3, turn: number) => placement(p, turn).multiply(new THREE.Matrix4().makeScale(1, UPPER_STORY, 1));
const UPPER_WINDOWS: THREE.Matrix4[] = [
  upper([-0.5 * HOUSE_SCALE, UPPER_Y, WINDOW.out], 0),
  upper([0.5 * HOUSE_SCALE, UPPER_Y, WINDOW.out], 0),
  upper([0.5 * HOUSE_SCALE, UPPER_Y, -WINDOW.out], Math.PI),
  upper([-WINDOW.out, UPPER_Y, 0.5 * HOUSE_SCALE], -Math.PI / 2),
  upper([WINDOW.out, UPPER_Y, 0.5 * HOUSE_SCALE], Math.PI / 2),
];
/** 창문 안 따뜻한 실내 불빛 색 */
const WINDOW_COLOR = new THREE.Color("#ffc46b");

/**
 * 지붕 테두리. 지붕 부품을 재서 얻은 값 (11.25 시안):
 * 처마 끝 x ±2.45·높이 1.75, 용마루(꼭대기) 높이 4.3, 지붕 앞뒤 끝 z ±2.3
 */
const EAVE = { x: 2.45, y: 1.75 };
const RIDGE_Y = 4.3;
const ROOF_Z = 2.3;
type V3 = [number, number, number];
/** 박공(앞뒤 세모 벽 위 지붕 끝선) 4변 + 양쪽 처마 2변. out: 가지를 지붕 바깥쪽으로 살짝 내미는 방향 */
const ROOF_EDGES: { from: V3; to: V3; out: V3; gable: boolean }[] = [
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [0, RIDGE_Y, ROOF_Z], out: [0, 0, 1], gable: true },
  { from: [0, RIDGE_Y, ROOF_Z], to: [EAVE.x, EAVE.y, ROOF_Z], out: [0, 0, 1], gable: true },
  { from: [-EAVE.x, EAVE.y, -ROOF_Z], to: [0, RIDGE_Y, -ROOF_Z], out: [0, 0, -1], gable: true },
  { from: [0, RIDGE_Y, -ROOF_Z], to: [EAVE.x, EAVE.y, -ROOF_Z], out: [0, 0, -1], gable: true },
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [-EAVE.x, EAVE.y, -ROOF_Z], out: [-1, 0, 0], gable: false },
  { from: [EAVE.x, EAVE.y, ROOF_Z], to: [EAVE.x, EAVE.y, -ROOF_Z], out: [1, 0, 0], gable: false },
];

/** 파티 전구 줄: 전구 크기(BulbString과 같은 모양의 배율), 간격, 지붕 끝에서 바깥으로, 줄이 처지는 깊이·한 마디 길이 */
const LIGHTS = { size: 0.09, step: 0.42, out: 0.14, drop: 0.07, sag: 0.17, span: 1.25 };
/** Lv5 지붕 끝 크리스마스 별: 자리, 바깥·안쪽 꼭짓점 반지름, 앞뒤로 솟은 높이, 위를 보게 살짝 뒤로 젖힌 각도 */
const STAR = { pos: new THREE.Vector3(0, 5.15, 2.25), outer: 0.9, inner: 0.38, depth: 0.26, tilt: -0.15 };
/**
 * 별을 놓을 마을 좌표 행렬: 앞 박공 꼭대기에서 집 앞면(대문 쪽)과 나란히 섭니다 → 집 앞에서 보면 별 모양
 * (12.4 6차 사용자 결정: 카메라 쪽으로 돌리는 대신 집 앞면 기준). 별 둘레 빛 번짐도 이 자리에 둡니다 (GuestHouseDecor)
 */
export function starMatrix(house: THREE.Matrix4, level: number): THREE.Matrix4 {
  const pos = STAR.pos.clone().setY(STAR.pos.y + roofLift(level));
  return house.clone().multiply(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(STAR.tilt, 0, 0)), new THREE.Vector3(1, 1, 1)));
}

/** 장식 묶음의 재질 (모든 집·모든 단계가 하나를 같이 씀). 빛을 받는 재질 */
let propsMaterial: THREE.MeshStandardMaterial | null = null;
export function guestPropsMaterial(): THREE.MeshStandardMaterial {
  return (propsMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 }));
}

/** 빛나는 것 묶음의 재질 (빛을 받지 않고 적힌 색 그대로. 밤에는 색을 밝혀 빛 번짐이 퍼짐) */
let glowMaterial: THREE.MeshBasicMaterial | null = null;
export function guestGlowMaterial(): THREE.MeshBasicMaterial {
  return (glowMaterial ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}

// ───────── 조각 만들기 도우미 ─────────

type ColorFn = (p: THREE.Vector3) => THREE.Color;

/**
 * 모양 하나를 "합칠 수 있는 조각"으로 바꿉니다. 모든 조각이 같은 속성(위치·방향·색)을 가져야 합칠 수 있습니다.
 * withNormal: 빛 받는 묶음은 방향(normal)이 필요하고, 빛나는 묶음은 필요 없습니다
 */
function piece(source: THREE.BufferGeometry, matrix: THREE.Matrix4, color: THREE.Color | ColorFn, withNormal = true): THREE.BufferGeometry {
  const g = (source.index ? source.toNonIndexed() : source.clone()) as THREE.BufferGeometry;
  const pos = g.getAttribute("position");
  const local = new THREE.Vector3();
  const colors = new Float32Array(pos.count * 3);
  // 원래 모양에 꼭짓점 색이 있으면(파티 전구: 소켓은 어둡게) 그 밝기를 곱합니다
  const shade = g.getAttribute("color");
  for (let i = 0; i < pos.count; i++) {
    local.fromBufferAttribute(pos, i);
    const c = typeof color === "function" ? color(local) : color;
    const k = shade ? shade.getX(i) : 1;
    colors.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", pos.clone());
  if (withNormal) {
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    out.setAttribute("normal", g.getAttribute("normal").clone());
  }
  out.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  out.applyMatrix4(matrix);
  g.dispose();
  return out;
}

/** 여러 조각을 하나로 합치고, 완전히 같은 점을 하나로 합칩니다 (트리 장식과 같은 방법) */
function finish(pieces: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (pieces.length === 0) return null;
  const merged = mergeGeometries(pieces)!;
  pieces.forEach((p) => p.dispose());
  const indexed = mergeVertices(merged, 1e-6);
  merged.dispose();
  indexed.computeBoundingBox();
  indexed.computeBoundingSphere();
  return indexed;
}

/** 자리 + 크기 행렬 (x·y·z 크기를 따로 줄 수 있음) */
function at(p: THREE.Vector3 | V3, sx: number, sy = sx, sz = sx, rotation?: THREE.Euler): THREE.Matrix4 {
  const v = Array.isArray(p) ? new THREE.Vector3(...p) : p;
  return new THREE.Matrix4().compose(v, new THREE.Quaternion().setFromEuler(rotation ?? new THREE.Euler()), new THREE.Vector3(sx, sy, sz));
}

// ───────── 모양 재료 (모든 단계가 같이 씀) ─────────

const lowBall = new THREE.SphereGeometry(1, 8, 6);
const box = new THREE.BoxGeometry(1, 1, 1);
const stick = new THREE.CylinderGeometry(1, 1, 1, 8);
/** 전선용 가는 막대(뚜껑 없음) */
const thinStick = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);

/** 두 점을 잇는 가는 막대 (빛 선·고드름 줄용) */
function wire(a: THREE.Vector3, b: THREE.Vector3, radius: number, color: THREE.Color, withNormal: boolean): THREE.BufferGeometry {
  const dir = b.clone().sub(a);
  const m = new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
    new THREE.Vector3(radius, dir.length(), radius),
  );
  return piece(thinStick, m, color, withNormal);
}

/** 변 위의 점: t(0~1) 자리 + 바깥 방향 out만큼 + 아래로 drop만큼 */
function edgePoint(edge: (typeof ROOF_EDGES)[number], t: number, out: number, drop: number): THREE.Vector3 {
  const { from, to } = edge;
  return new THREE.Vector3(
    from[0] + (to[0] - from[0]) * t + edge.out[0] * out,
    from[1] + (to[1] - from[1]) * t - drop,
    from[2] + (to[2] - from[2]) * t + edge.out[2] * out,
  );
}
const edgeLength = (e: (typeof ROOF_EDGES)[number]) => Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1], e.to[2] - e.from[2]);

// ───────── Lv2 알록달록 파티 전구 줄 ─────────

/**
 * 지붕 테두리 6변을 따라 처진 전선(장식 묶음)을 만듭니다. 한 마디(span)마다 위로 붙고 가운데가 처집니다.
 * 같은 식으로 전구 자리(lightBulbPieces)도 계산해, 전구가 전선에 정확히 매달립니다.
 */
function sagPoint(edge: (typeof ROOF_EDGES)[number], t: number): THREE.Vector3 {
  const len = edgeLength(edge);
  const spans = Math.max(1, Math.round(len / LIGHTS.span));
  const local = (t * spans) % 1;
  return edgePoint(edge, t, LIGHTS.out, LIGHTS.drop + LIGHTS.sag * 4 * local * (1 - local));
}

function lightWirePieces(): THREE.BufferGeometry[] {
  const dark = new THREE.Color("#1f2420");
  const list: THREE.BufferGeometry[] = [];
  for (const edge of ROOF_EDGES) {
    const count = Math.ceil(edgeLength(edge) / 0.14);
    for (let i = 0; i < count; i++) list.push(wire(sagPoint(edge, i / count), sagPoint(edge, (i + 1) / count), 0.012, dark, true));
  }
  return list;
}

/** 전선에 매달린 전구 (빛나는 것 묶음). 색은 가로등 사이 전등줄과 같은 BULB_COLORS 순서대로, 밤엔 밝힘 */
function lightBulbPieces(glow: number): THREE.BufferGeometry[] {
  const bulb = festoonBulbGeometry();
  const list: THREE.BufferGeometry[] = [];
  let k = 0;
  for (const edge of ROOF_EDGES) {
    const count = Math.max(2, Math.round(edgeLength(edge) / LIGHTS.step));
    for (let i = 0; i < count; i++) {
      const pos = sagPoint(edge, (i + 0.5) / count);
      const color = new THREE.Color(BULB_COLORS[k++ % BULB_COLORS.length]).multiplyScalar(glow);
      list.push(piece(bulb, at(pos, LIGHTS.size), color, false));
    }
  }
  return list;
}

// ───────── Lv5 크리스마스 별 ─────────

/**
 * 오각 별 윤곽 (가운데 0). round: 꼭짓점을 둥글게 깎는 정도(0 뾰족 ~ 0.5 아주 둥글게)
 */
function starOutline(outer: number, inner: number, round: number): THREE.Shape {
  const v: THREE.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    v.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const sh = new THREE.Shape();
  v.forEach((p, i) => {
    const prev = v[(i + 9) % 10];
    const next = v[(i + 1) % 10];
    const pin = p.clone().lerp(prev, round);
    const pout = p.clone().lerp(next, round);
    if (i === 0) sh.moveTo(pin.x, pin.y);
    else sh.lineTo(pin.x, pin.y);
    sh.quadraticCurveTo(p.x, p.y, pout.x, pout.y);
  });
  sh.closePath();
  return sh;
}

/** 별 판을 두께만큼 밀어낸 입체 (가운데가 z 0) */
function starSolid(outer: number, inner: number, round: number, depth: number, bevel: number, bevelSegments: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(starOutline(outer, inner, round), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments,
    curveSegments: 4,
  });
  g.translate(0, 0, -depth / 2);
  g.deleteAttribute("uv");
  return g;
}

/**
 * 면 방향으로 밝기를 미리 구워 넣습니다 (빛나는 묶음은 빛을 받지 않아서, 그냥 두면 입체 별도 납작한 스티커처럼 보임).
 * 왼쪽 위 앞에서 비추는 해 + 뒤에서 은은한 빛 → 면마다 밝기가 달라 입체로 보입니다. 색 속성(밝기)으로 넣어 piece가 곱합니다
 */
function bakeShade(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const src = (g.index ? g.toNonIndexed() : g) as THREE.BufferGeometry;
  src.computeVertexNormals();
  const n = src.getAttribute("normal");
  const key = new THREE.Vector3(-0.45, 0.65, 0.6).normalize();
  const back = new THREE.Vector3(0.3, 0.5, -0.8).normalize();
  const v = new THREE.Vector3();
  const shade = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    const k = 0.42 + 0.7 * Math.max(0, v.dot(key)) + 0.3 * Math.max(0, v.dot(back)) + 0.35 * Math.max(0, v.dot(key)) ** 12;
    shade.set([k, k, k], i * 3);
  }
  src.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return src;
}

const STAR_GOLD = new THREE.Color("#f2be36");
const STAR_LIGHT_GOLD = new THREE.Color("#ffdf78");

/** 시안별 별 조각 (별 기준 좌표). 모두 빛나는 묶음에 들어가고, 밝기를 구워 넣어 입체로 보입니다 */
function starLookPieces(look: StarLook, glow: number): THREE.BufferGeometry[] {
  const gold = STAR_GOLD.clone().multiplyScalar(glow);
  const id = new THREE.Matrix4();
  if (look === "a") {
    // 통통한 별: 꼭짓점을 둥글게, 둘레를 크게 부풀림
    return [piece(bakeShade(starSolid(STAR.outer, STAR.outer * 0.48, 0.22, 0.04, 0.16, 6)), id, gold, false)];
  }
  // 모서리를 비스듬히 깎은 두꺼운 별 + 앞·뒤 가운데에 도드라진 작은 별
  const list = [piece(bakeShade(starSolid(STAR.outer, STAR.inner, 0.04, 0.12, 0.06, 1)), id, gold, false)];
  const inlay = bakeShade(starSolid(STAR.outer * 0.52, STAR.inner * 0.52, 0.04, 0.02, 0.025, 1));
  const light = STAR_LIGHT_GOLD.clone().multiplyScalar(glow);
  list.push(piece(inlay, new THREE.Matrix4().makeTranslation(0, 0, 0.13), light, false));
  list.push(piece(inlay, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -0.13), light, false));
  if (look === "c") {
    // 둘레를 따라 촘촘히 박힌 따뜻한 전구 (앞·뒤). 밤에는 테두리가 반짝입니다
    const bulb = new THREE.Color("#fff0c2").multiplyScalar(glow * 1.15);
    const v: THREE.Vector3[] = [];
    for (let i = 0; i < 10; i++) {
      const r = (i % 2 === 0 ? STAR.outer : STAR.inner) * 0.84;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      v.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    for (let i = 0; i < 10; i++) {
      const p = v[i];
      const q = v[(i + 1) % 10];
      const count = Math.max(2, Math.round(p.distanceTo(q) / 0.13));
      for (let k = 0; k < count; k++) {
        const pos = p.clone().lerp(q, k / count);
        for (const z of [0.125, -0.125]) list.push(piece(lowBall, at(pos.clone().setZ(z), 0.038), bulb, false));
      }
    }
  }
  return list;
}

/** Lv5 지붕 끝 별 모양 (별 기준 좌표, 빛나는 것 묶음에 starMatrix 자리로 따로 놓음). 밤에는 색을 밝혀 굽습니다 */
export function starShape(night: boolean): THREE.BufferGeometry {
  return finish(starLookPieces(MOCK.star, night ? NIGHT_GLOW * 0.75 : 1))!;
}

/** Lv1 창문 판: 벽 바로 바깥(0.01)에 붙입니다. 밤에는 빛 번짐이 창 둘레로 퍼질 만큼 밝게, 낮에는 은은하게 */
function windowPieces(windows: THREE.Matrix4[], night: boolean): THREE.BufferGeometry[] {
  const color = WINDOW_COLOR.clone().multiplyScalar(night ? NIGHT_GLOW * 0.7 : 1.15);
  const plane = new THREE.PlaneGeometry(1, 1);
  const list = windows.map((win) => piece(plane, win.clone().multiply(new THREE.Matrix4().makeScale(WINDOW.w, WINDOW.h, 1).setPosition(0, 0, 0.01)), color, false));
  plane.dispose();
  return list;
}

// ───────── Lv1 대문 앞 나무 데크 마당 ─────────

const WOOD_DARK = new THREE.Color("#5e3b22");
const WOOD_LIGHT = new THREE.Color("#94643c");
const GARLAND = new THREE.Color("#2c6a43");
const GARLAND_LIGHT = new THREE.Color("#3f8a57");
const BOW = new THREE.Color("#cf2236");

/** 두 점 사이 굵은 막대 (빛 받는 묶음용) */
const bar = (a: THREE.Vector3, b: THREE.Vector3, radius: number, color: THREE.Color) => {
  const dir = b.clone().sub(a);
  const m = new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
    new THREE.Vector3(radius, dir.length(), radius),
  );
  return piece(stick, m, color);
};

/** 빨간 리본 매듭 (가운데 + 양쪽 고리 + 늘어진 끈). yaw: 리본이 보는 방향 */
function bowPieces(p: THREE.Vector3, yaw: number, size = 1): THREE.BufferGeometry[] {
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(0.07 * size);
  return [
    piece(lowBall, at(p.clone().add(side), 0.07 * size, 0.045 * size, 0.03 * size, new THREE.Euler(0, yaw, 0.5)), BOW),
    piece(lowBall, at(p.clone().sub(side), 0.07 * size, 0.045 * size, 0.03 * size, new THREE.Euler(0, yaw, -0.5)), BOW),
    piece(lowBall, at(p, 0.035 * size), BOW),
    piece(box, at(p.clone().add(new THREE.Vector3(0, -0.09 * size, 0)), 0.03 * size, 0.14 * size, 0.01 * size, new THREE.Euler(0, yaw, 0)), BOW),
  ];
}

/** 두 점 사이를 따라 처진 전나무 가랜드 (초록 덩이를 촘촘히) */
function garlandPieces(a: THREE.Vector3, b: THREE.Vector3, sag: number): THREE.BufferGeometry[] {
  const list: THREE.BufferGeometry[] = [];
  const n = Math.max(3, Math.round(a.distanceTo(b) / 0.12));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= sag * 4 * t * (1 - t);
    list.push(piece(lowBall, at(p, 0.075, 0.065, 0.075, new THREE.Euler(i, i * 0.7, 0)), i % 2 ? GARLAND : GARLAND_LIGHT));
  }
  return list;
}

/**
 * 대문 앞 나무 데크 (집 안쪽 좌표, 크기는 lib/guest/houseLooks.ts의 GUEST_DECK):
 * 받침 틀 + 판자 바닥 + 앞면 전체에 걸친 계단 한 칸 + 양옆 낮은 난간(눈 얹음·가랜드·리본).
 * 💡 우체통이 데크 위에 있어서 앞쪽에는 난간이 없습니다 (어디서든 올라서서 편지를 쓰러 갈 수 있게, 12.4 사용자 결정)
 */
function deckPieces(): THREE.BufferGeometry[] {
  const list: THREE.BufferGeometry[] = [];
  const { x0, x1, z0, z1, h, step, railH } = GUEST_DECK;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const tones = [WOOD_LIGHT, new THREE.Color("#a5744a"), new THREE.Color("#8a5c36")];
  // 받침 틀 + 판자 (좌우로 길게, 앞뒤로 한 줄씩). 받침은 땅속(SINK)까지 내려, 비탈에 얹혀도 아래 틈이 보이지 않게 합니다
  const SINK = 0.8;
  list.push(piece(box, at([cx, (h - 0.04 - SINK) / 2, (z0 + z1) / 2], w, h - 0.04 + SINK, z1 - z0), WOOD_DARK));
  for (let z = z0 + 0.11, i = 0; z < z1; z += 0.22, i++) list.push(piece(box, at([cx, h - 0.02, z], w + 0.06, 0.04, 0.2), tones[i % 3]));
  // 앞면 전체 계단 한 칸 (받침 + 판자 두 장)
  list.push(piece(box, at([cx, (h / 2 - 0.02 - SINK) / 2, z1 + step / 2], w, h / 2 - 0.02 + SINK, step), WOOD_DARK));
  for (const [k, dz] of [0.1, 0.3].entries()) list.push(piece(box, at([cx, h / 2 - 0.02, z1 + dz], w + 0.04, 0.04, 0.19), tones[(k + 1) % 3]));
  // 양옆 난간: 기둥 3개 + 위 손잡이(눈 얹음) + 가운데 가로대 + 가랜드 + 앞 기둥 리본
  const snow = new THREE.Color(SNOW);
  const top = h + railH;
  for (const x of [x0, x1]) {
    for (const z of [z0, (z0 + z1) / 2, z1]) {
      list.push(piece(box, at([x, h + railH / 2, z], 0.11, railH, 0.11), WOOD_DARK));
      list.push(piece(lowBall, at([x, top + 0.03, z], 0.08, 0.04, 0.08), snow));
    }
    const a = new THREE.Vector3(x, top, z0);
    const b = new THREE.Vector3(x, top, z1);
    list.push(bar(a, b, 0.045, WOOD_DARK));
    list.push(bar(a.clone().setY(top - 0.42), b.clone().setY(top - 0.42), 0.03, WOOD_DARK));
    list.push(piece(lowBall, at([x, top + 0.045, (z0 + z1) / 2], 0.06, 0.025, (z1 - z0) / 2), snow));
    list.push(...garlandPieces(a.clone().setY(top - 0.05), b.clone().setY(top - 0.05), 0.16));
    list.push(...bowPieces(new THREE.Vector3(x, top - 0.12, z1 + 0.07), 0, 1.2));
  }
  return list;
}

// ───────── 단계 모양 ─────────

/**
 * 3단계 지붕 위 엘프 한 쌍 (12.4 사용자 피드백 "산타가 기괴함" → 우리 캐릭터 그림체로 직접 만든 엘프 둘)
 * 카메라 쪽 처마 가까이에 걸터앉아, 비탈 아래(처마 바깥)를 보며 다리를 흔듭니다.
 * 💡 비탈 한쪽은 집 방향에 따라 용마루에 가리므로, 집마다 "카메라 쪽을 향한 비탈"(roofSide)을 골라 그쪽에 앉힙니다.
 *    카메라는 늘 마을 +z 쪽에서 -z 쪽을 봅니다 (FollowCamera)
 * 모델: public/models/handmade/elf_pair.glb (scripts/blender/make_chibi.py --elf, 직접 만든 것이라 출처 표시 필요 없음)
 * inset: 처마 끝에서 용마루 쪽으로 들어온 거리(m) — 다리가 처마 끝에 닿을 만큼 / z: 집 앞뒤 자리(굴뚝 z -1.14을 피해 앞쪽)
 * scale: 모델 크기 배율 (앉은 키 약 1.9m) / lift: 엉덩이를 비탈 윗면보다 조금 띄움(눈 두께)
 */
// 처마 끝에 걸터앉아 다리를 처마 아래로 늘어뜨린 자리 (12.4 확정. 비탈 위쪽으로 올린 시안과 비교 후 이 자리로)
const ELF = { inset: 0.12, z: 0.35, scale: 1.8, lift: 0.2 };

/**
 * 카메라 쪽 비탈: 집 오른쪽(+x)이 마을 +z(카메라 쪽)를 향하면 +1, 아니면 -1.
 * 집 안쪽 +x 방향을 마을 좌표로 돌리면 (cos r, -sin r)이므로, z 성분 -sin r 의 부호로 정합니다
 */
export function roofSide(rotation: number): 1 | -1 {
  return -Math.sin(rotation) >= 0 ? 1 : -1;
}

/**
 * 엘프 한 쌍이 앉는 자리·크기 (집 안쪽 좌표 행렬). 고른 비탈의 처마 가까이, 2층집이면 한 층 위.
 * 모델은 +z를 보고 있으므로, 비탈 바깥(+x 또는 -x)을 보게 돌립니다
 */
export function elfMatrix(level: number, rotation: number): THREE.Matrix4 {
  const side = roofSide(rotation);
  const x = EAVE.x - ELF.inset;
  // 비탈 윗면 높이 (용마루에서 처마로 곧게 내려감)
  const roofY = RIDGE_Y - ((RIDGE_Y - EAVE.y) * x) / EAVE.x;
  return placement([x * side, roofY + roofLift(level) + ELF.lift, ELF.z], (side * Math.PI) / 2, ELF.scale);
}

/** 그 단계의 지붕이 올라간 높이 (2층집이면 한 층) */
function roofLift(level: number): number {
  return isTwoStory(level) ? UPPER_FLOOR_LIFT : 0;
}

/** 지붕에 붙는 조각들을 2층집 지붕 높이로 올립니다 */
const lifted = (pieces: THREE.BufferGeometry[], level: number) => {
  const y = roofLift(level);
  if (y) pieces.forEach((g) => g.translate(0, y, 0));
  return pieces;
};

/** 그 단계까지의 "빛 받는 꾸밈"을 모두 합친 한 덩어리 (데크·별은 따로 놓음. 없으면 null) */
export function propsShape(level: number): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  if (level >= GUEST_LOOK_LEVEL.lights) pieces.push(...lifted(lightWirePieces(), level));
  return finish(pieces);
}

/**
 * 그 단계까지의 "빛나는 것"을 모두 합친 한 덩어리. 밤에는 색을 밝혀 굽습니다
 * (밤·낮이 바뀔 때만 다시 만듭니다. 장면마다 계산하지 않음)
 */
export function glowShape(level: number, night: boolean): THREE.BufferGeometry | null {
  if (level < GUEST_LOOK_LEVEL.path) return null;
  const glow = night ? NIGHT_GLOW : 1;
  const pieces: THREE.BufferGeometry[] = [...windowPieces(litWindows(level), night)];
  if (level >= GUEST_LOOK_LEVEL.lights) pieces.push(...lifted(lightBulbPieces(glow), level));
  return finish(pieces);
}

/** 창 빛 번짐을 둘 창문 자리 (집 안쪽 좌표). 1단계(데크)부터 창에 불이 켜집니다 */
export function litWindows(level: number): THREE.Matrix4[] {
  if (level < GUEST_LOOK_LEVEL.path) return [];
  return isTwoStory(level) ? [...WINDOWS, ...UPPER_WINDOWS] : WINDOWS;
}

/**
 * 대문 앞 데크 모양 (집 안쪽 좌표, 바닥 0). 집마다 얹는 높이가 달라서(deckBaseY) 단계 모양과 따로 놓습니다 (같은 묶음)
 */
export function deckShape(): THREE.BufferGeometry {
  return finish(deckPieces())!;
}
