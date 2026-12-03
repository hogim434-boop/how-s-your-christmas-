// 마을 밖 편지로 꾸며지는 집(안 B "과자집")의 장식 모양을 "단계마다 한 덩어리"로 만드는 곳입니다. (12.3)
// 그리는 곳: GuestHouseDecor.tsx
//
// ⚡ 대왕 트리 장식(TreeOrnaments.tsx)에서 쓴 방법을 그대로 가져왔습니다.
//  1) 모양이 달라도 한 번에 그리기: 한 단계에서 생기는 장식(리스·랜턴·젤리·지팡이 사탕…)을 집 안쪽 좌표로 미리 합쳐
//     "단계 모양" 하나로 만들고, BatchedMesh 한 개에 담습니다. 집이 몇 채든, 단계가 섞여 있든 그리기 명령은 1번입니다.
//  2) 재질 하나를 모두가 같이 쓰기: 색은 꼭짓점마다 적어 두고(vertexColors), 줄무늬·소용돌이 같은 무늬만
//     작은 그림 한 장(아틀라스)의 칸을 가리킵니다. 무늬 없는 부분은 흰 칸을 가리켜 꼭짓점 색 그대로 나옵니다.
//     💡 KayKit 모델은 원래 "색 견본 그림"을 붙여 색을 내는데, 견본에서 꼭짓점 자리의 색을 한 번 읽어 꼭짓점 색으로 옮겨 둡니다.
//  3) 같은 점 합치기: 위치·방향·색이 모두 같은 점은 하나로 합칩니다(mergeVertices). 모양은 그대로입니다.
//  4) 쓰는 단계 모양만 만듭니다 (처음 필요할 때 한 번 만들고 다시 씁니다).
//  5) 빛나는 것(창문·전구·랜턴 유리·큰 별)은 빛 안 받는 재질의 다른 묶음 하나에 모읍니다. 진짜 조명은 없습니다.
//
// 💡 "집 안쪽 좌표": 집 가운데가 0, 앞면(광장 쪽)이 +z. 집 크기 배율(1.9)을 곱한 실제 크기입니다.

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GUEST_COLORS } from "@/lib/guest/houseLooks";
import { BULB_COLORS, festoonBulbGeometry } from "./BulbString";
import { HOUSE_SCALE } from "./House";
import { placement } from "./InstancedKit";
import { NIGHT_GLOW } from "./nightContext";

// ───────── 자리 (집 안쪽 좌표) ─────────

/** 현관문(왼쪽 칸) 위의 리스 */
const DOOR_WREATH = placement([-0.95, 1.7, 2.35], 0, 0.55);
/** 현관 왼쪽 땅에 놓는 작은 랜턴 (오른쪽은 우체통 자리라 비워 둠) */
const DOOR_LANTERN = placement([-1.85, 0, 2.6], 0, 1.9);
/** 현관문 가운데 x와 집 앞면 z, 문틀 아치의 기둥 높이·반지름 */
const DOOR = { x: -0.95, z: 2.2, top: 1.0, radius: 0.52 };
/** 문 양옆 지팡이 사탕 (모델 원점이 가운데라 0.77만큼 올림) */
const CANDY_CANES = [placement([DOOR.x - 0.78, 0.77, 2.45], 0.3, 2.2), placement([DOOR.x + 0.78, 0.77, 2.45], -0.3, 2.2)];
/** 집 오른쪽 앞에 서 있는 진저브레드 맨 (누워 있는 모델을 세웁니다) */
const GINGERBREAD = new THREE.Matrix4()
  .compose(new THREE.Vector3(1.55, 0.02, 2.75), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1.7, 1.7, 1.7))
  .premultiply(new THREE.Matrix4().makeTranslation(0, 0.68, 0));
/** 롤리팝 정원 (집 오른쪽): x, z, 높이 */
const LOLLIPOPS: [number, number, number][] = [
  [3.2, 1.6, 1.5],
  [3.7, 0.4, 1.9],
  [3.1, -0.9, 1.3],
  [3.9, -1.9, 1.7],
];
/** 랜턴 길: 현관에서 광장 쪽으로 두 줄 (우체통을 피해 바깥쪽에) */
const LANTERN_PATH = [
  placement([-1.95, 0, 3.7], 0, 0.36),
  placement([-1.95, 0, 4.8], 0, 0.36),
  placement([1.95, 0, 3.7], 0, 0.36),
  placement([1.95, 0, 4.8], 0, 0.36),
];
/** 지붕 꼭대기 큰 별 (Lv5) */
export const STAR_POS = new THREE.Vector3(0, 4.95, 2.0);

/** 창문 3개 (앞·뒤·오른쪽). 벽 부품 한 칸 안에서 창 가운데는 높이 0.5, 벽 바깥면은 칸 가운데에서 0.62 */
export const WINDOW = { w: 0.44 * HOUSE_SCALE, h: 0.42 * HOUSE_SCALE, y: 0.52 * HOUSE_SCALE, out: 1.13 * HOUSE_SCALE };
export const WINDOWS: THREE.Matrix4[] = [
  placement([0.5 * HOUSE_SCALE, WINDOW.y, WINDOW.out], 0),
  placement([0.5 * HOUSE_SCALE, WINDOW.y, -WINDOW.out], Math.PI),
  placement([WINDOW.out, WINDOW.y, 0.5 * HOUSE_SCALE], Math.PI / 2),
];
/** 창문 안 따뜻한 실내 불빛 색 */
const WINDOW_COLOR = new THREE.Color("#ffc46b");

/**
 * 지붕 테두리 (11.25 시안). 지붕 부품을 재서 얻은 값:
 * 처마 끝 x ±2.45·높이 1.75, 용마루(꼭대기) 높이 4.3, 지붕 앞뒤 끝 z ±2.3
 */
const EAVE = { x: 2.45, y: 1.75 };
const RIDGE_Y = 4.3;
const ROOF_Z = 2.3;
const ROOF_EDGES: { from: [number, number, number]; to: [number, number, number]; count: number }[] = [
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [0, RIDGE_Y, ROOF_Z], count: 9 },
  { from: [0, RIDGE_Y, ROOF_Z], to: [EAVE.x, EAVE.y, ROOF_Z], count: 9 },
  { from: [-EAVE.x, EAVE.y, ROOF_Z], to: [-EAVE.x, EAVE.y, -ROOF_Z], count: 11 },
  { from: [EAVE.x, EAVE.y, ROOF_Z], to: [EAVE.x, EAVE.y, -ROOF_Z], count: 11 },
];
const ROOF_BULB_SIZE = 0.075;
const ROOF_BULB_SAG = 0.08;
const GUMDROP_COUNT = 7;

// ───────── 무늬 그림 한 장 (아틀라스) ─────────
// 가로로 64×64 칸 4개: [흰 칸][사탕 줄무늬][롤리팝 소용돌이][비어 있음]

const CELL = 64;
const CELLS = 4;
/** 칸 가장자리 여백 (멀리서 볼 때 옆 칸 색이 번지지 않게) */
const PAD = 6 / (CELL * CELLS);
const ATLAS_CELL = { white: 0, stripe: 1, swirl: 2 } as const;

/** 칸 안의 (0~1, 0~1) 자리를 아틀라스 전체 좌표로 바꿉니다 */
function atlasUv(cell: number, u: number, v: number): [number, number] {
  const w = 1 / CELLS;
  return [cell * w + PAD + Math.min(1, Math.max(0, u)) * (w - 2 * PAD), 0.1 + Math.min(1, Math.max(0, v)) * 0.8];
}

let atlas: THREE.CanvasTexture | null = null;
function guestAtlas(): THREE.CanvasTexture {
  if (atlas) return atlas;
  const canvas = document.createElement("canvas");
  canvas.width = CELL * CELLS;
  canvas.height = CELL;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // 사탕 줄무늬: 빨강·하양 세로 띠 (문틀을 따라 감기면 비스듬한 줄무늬로 보임)
  const x0 = ATLAS_CELL.stripe * CELL;
  ctx.fillStyle = "#e23a52";
  for (let i = 0; i < 10; i++) if (i % 2 === 0) ctx.fillRect(x0 + (i * CELL) / 10, 0, CELL / 10, CELL);
  // 롤리팝 소용돌이: 흰 바탕에 회색 나선 (꼭짓점의 사탕 색이 곱해져 진한 줄이 됨)
  const sx = ATLAS_CELL.swirl * CELL + CELL / 2;
  ctx.strokeStyle = "#b9b9c9";
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 8; a += 0.1) {
    const r = (a / (Math.PI * 8)) * (CELL / 2 - 4);
    ctx.lineTo(sx + Math.cos(a) * r, CELL / 2 + Math.sin(a) * r);
  }
  ctx.stroke();
  atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  return atlas;
}

/** 장식 묶음의 재질 (모든 집·모든 단계가 하나를 같이 씀). 빛을 받는 재질 */
let propsMaterial: THREE.MeshStandardMaterial | null = null;
export function guestPropsMaterial(): THREE.MeshStandardMaterial {
  return (propsMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, map: guestAtlas(), roughness: 0.45, metalness: 0 }));
}

/** 빛나는 것 묶음의 재질 (빛을 받지 않고 적힌 색 그대로. 밤에는 색을 밝혀 빛 번짐이 퍼짐) */
let glowMaterial: THREE.MeshBasicMaterial | null = null;
export function guestGlowMaterial(): THREE.MeshBasicMaterial {
  return (glowMaterial ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}

// ───────── 조각 만들기 도우미 ─────────

type ColorFn = (p: THREE.Vector3) => THREE.Color;

/**
 * 모양 하나를 "합칠 수 있는 조각"으로 바꿉니다. 모든 조각이 같은 속성(위치·방향·uv·색)을 가져야 합칠 수 있습니다.
 * @param uvOf 꼭짓점마다 아틀라스 좌표 (없으면 흰 칸)
 */
function piece(
  source: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  color: THREE.Color | ColorFn,
  uvOf?: (p: THREE.Vector3, i: number) => [number, number],
  withNormal = true,
): THREE.BufferGeometry {
  const g = (source.index ? source.toNonIndexed() : source.clone()) as THREE.BufferGeometry;
  const pos = g.getAttribute("position");
  const local = new THREE.Vector3();
  const colors = new Float32Array(pos.count * 3);
  const uvs = new Float32Array(pos.count * 2);
  const white = atlasUv(ATLAS_CELL.white, 0.5, 0.5);
  for (let i = 0; i < pos.count; i++) {
    local.fromBufferAttribute(pos, i);
    const c = typeof color === "function" ? color(local) : color;
    colors.set([c.r, c.g, c.b], i * 3);
    uvs.set(uvOf ? uvOf(local, i) : white, i * 2);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", pos.clone());
  if (withNormal) {
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    out.setAttribute("normal", g.getAttribute("normal").clone());
    out.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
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

// ───────── KayKit 모델 → 꼭짓점 색 조각 ─────────

/** 그림에서 색을 읽는 도구 (그림마다 한 번만 픽셀을 꺼내 둡니다) */
const pixelCache = new WeakMap<object, { data: Uint8ClampedArray; w: number; h: number }>();
function sampleTexture(texture: THREE.Texture | null, u: number, v: number, out: THREE.Color): THREE.Color {
  const image = texture?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!image) return out.set(1, 1, 1);
  let px = pixelCache.get(image);
  if (!px) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    px = { data: ctx.getImageData(0, 0, image.width, image.height).data, w: image.width, h: image.height };
    pixelCache.set(image, px);
  }
  // glTF 그림은 뒤집지 않으므로(flipY false) v가 그대로 위에서부터의 줄입니다
  const x = Math.min(px.w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * px.w)));
  const y = Math.min(px.h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * px.h)));
  const k = (y * px.w + x) * 4;
  return out.setRGB(px.data[k] / 255, px.data[k + 1] / 255, px.data[k + 2] / 255, THREE.SRGBColorSpace);
}

/**
 * 모델 안의 부품을 꼭짓점 색 조각으로 바꿉니다.
 * part "solid": 보통 부품 (견본 그림 색 × 재질 색) / "glow": 스스로 빛나는 부품 (랜턴 유리. 빛나는 색 × 세기)
 */
function modelPieces(scene: THREE.Object3D, matrix: THREE.Matrix4, part: "solid" | "glow", glowScale = 1): THREE.BufferGeometry[] {
  scene.updateMatrixWorld(true);
  const list: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    const glows = material.emissiveIntensity > 0 && material.emissive.getHex() !== 0 && !!material.emissiveMap;
    if ((part === "glow") !== glows) return;
    const uv = mesh.geometry.getAttribute("uv");
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const srcUv = src.getAttribute("uv") ?? uv;
    let i = 0;
    const colorOf = () => {
      const u = srcUv ? srcUv.getX(i) : 0;
      const v = srcUv ? srcUv.getY(i) : 0;
      i++;
      if (part === "glow") {
        return sampleTexture(material.emissiveMap, u, v, c).multiply(material.emissive).multiplyScalar(material.emissiveIntensity * glowScale);
      }
      return sampleTexture(material.map, u, v, c).multiply(material.color);
    };
    list.push(piece(src, matrix.clone().multiply(mesh.matrixWorld), colorOf, undefined, part === "solid"));
    if (src !== mesh.geometry) src.dispose();
  });
  return list;
}

// ───────── 코드로 만드는 작은 장식 ─────────

const icingDot = new THREE.SphereGeometry(1, 7, 5);
const gumdrop = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const lollipopStick = new THREE.CylinderGeometry(0.04, 0.04, 1, 6).translate(0, 0.5, 0);
const lollipopCandy = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 20).rotateX(Math.PI / 2);

/** 사탕 문틀: 반원 + 양쪽 기둥. 줄무늬가 위아래로 감기도록 아틀라스 줄무늬 칸을 문틀 길이에 펼칩니다 */
function candyArchPieces(): THREE.BufferGeometry[] {
  const tube = 0.075;
  const parts = [
    new THREE.TorusGeometry(DOOR.radius, tube, 8, 24, Math.PI).translate(0, DOOR.top, 0),
    new THREE.CylinderGeometry(tube, tube, DOOR.top, 8).translate(-DOOR.radius, DOOR.top / 2, 0),
    new THREE.CylinderGeometry(tube, tube, DOOR.top, 8).translate(DOOR.radius, DOOR.top / 2, 0),
  ];
  // 줄무늬 위치 = 높이 + 옆으로 간 만큼 (비스듬히 감김). 전체 범위를 칸 너비 하나에 펼칩니다
  const s = (p: THREE.Vector3) => p.y + p.x * 0.6;
  let min = Infinity;
  let max = -Infinity;
  for (const g of parts) {
    const pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const v = s(new THREE.Vector3().fromBufferAttribute(pos, i));
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  }
  const at = new THREE.Matrix4().makeTranslation(DOOR.x, 0, DOOR.z);
  const white = new THREE.Color(1, 1, 1);
  return parts.map((g) => {
    const p = piece(g, at, white, (q) => atlasUv(ATLAS_CELL.stripe, (s(q) - min) / (max - min), 0.5));
    g.dispose();
    return p;
  });
}

/** 지붕 테두리 선 위의 점들 (전구·아이싱 방울 자리) */
function edgePoints(perEdge: (count: number) => number, drop: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (const { from, to, count } of ROOF_EDGES) {
    const n = perEdge(count);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      points.push(
        new THREE.Vector3(
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t - drop,
          from[2] + (to[2] - from[2]) * t,
        ),
      );
    }
  }
  return points;
}

/** 다섯 뿔 큰 별 모양 */
function bigStarGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.62 : 0.27;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.07);
}

// ───────── 단계 모양 ─────────

/** KayKit 모델 장면들 (이름 → 장면) */
export type GuestModelScenes = Record<"wreath" | "lanternMini" | "lantern" | "candyCane" | "gingerbread", THREE.Object3D>;

const scaleAt = (p: THREE.Vector3, s: number) => new THREE.Matrix4().makeScale(s, s, s).setPosition(p);

/**
 * 한 단계에서 새로 생기는 "빛 받는 장식"을 한 덩어리로 만듭니다 (그 단계에 장식이 없으면 null).
 * 앞 단계 장식은 앞 단계 덩어리가 그리므로 여기에는 그 단계 것만 넣습니다.
 */
export function propsShape(level: number, models: GuestModelScenes): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  if (level === 1) {
    pieces.push(...modelPieces(models.wreath, DOOR_WREATH, "solid"));
    pieces.push(...modelPieces(models.lanternMini, DOOR_LANTERN, "solid"));
  } else if (level === 3) {
    const icing = new THREE.Color(GUEST_COLORS.icing);
    for (const p of edgePoints((n) => n * 2, 0.16)) pieces.push(piece(icingDot, scaleAt(p, 0.1), icing));
    for (let i = 0; i < GUMDROP_COUNT; i++) {
      const p = new THREE.Vector3(0, RIDGE_Y + 0.05, -1.9 + (3.8 * i) / (GUMDROP_COUNT - 1));
      pieces.push(piece(gumdrop, scaleAt(p, 0.2), new THREE.Color(GUEST_COLORS.candies[i % GUEST_COLORS.candies.length])));
    }
    pieces.push(...candyArchPieces());
    for (const m of CANDY_CANES) pieces.push(...modelPieces(models.candyCane, m, "solid"));
    pieces.push(...modelPieces(models.gingerbread, GINGERBREAD, "solid"));
  } else if (level === 4) {
    const stick = new THREE.Color("#fffaf0");
    LOLLIPOPS.forEach(([x, z, height], k) => {
      pieces.push(piece(lollipopStick, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(new THREE.Matrix4().makeScale(1, height, 1)), stick));
      // 사탕판: 앞면에 소용돌이 칸을 평평하게 붙입니다 (색은 꼭짓점 색으로 롤리팝마다 다르게)
      pieces.push(
        piece(
          lollipopCandy,
          new THREE.Matrix4().makeTranslation(x, height + 0.25, z),
          new THREE.Color(GUEST_COLORS.candies[(k * 2 + 1) % GUEST_COLORS.candies.length]),
          (q) => atlasUv(ATLAS_CELL.swirl, q.x / 0.64 + 0.5, q.y / 0.64 + 0.5),
        ),
      );
    });
    for (const m of LANTERN_PATH) pieces.push(...modelPieces(models.lantern, m, "solid"));
  }
  return finish(pieces);
}

/**
 * 한 단계에서 새로 생기는 "빛나는 것"을 한 덩어리로 만듭니다. 밤에는 색을 밝혀 굽습니다
 * (밤·낮이 바뀔 때만 다시 만듭니다. 장면마다 계산하지 않음)
 */
export function glowShape(level: number, night: boolean, models: GuestModelScenes): THREE.BufferGeometry | null {
  const pieces: THREE.BufferGeometry[] = [];
  if (level === 1) {
    // 창문 판: 벽 바로 바깥(0.01)에 붙입니다. 밤에는 빛 번짐이 창 둘레로 퍼질 만큼 밝게, 낮에는 은은하게
    const color = WINDOW_COLOR.clone().multiplyScalar(night ? NIGHT_GLOW * 0.7 : 1.15);
    const plane = new THREE.PlaneGeometry(1, 1);
    for (const win of WINDOWS) {
      pieces.push(piece(plane, win.clone().multiply(new THREE.Matrix4().makeScale(WINDOW.w, WINDOW.h, 1).setPosition(0, 0, 0.01)), color, undefined, false));
    }
    plane.dispose();
    pieces.push(...modelPieces(models.lanternMini, DOOR_LANTERN, "glow"));
  } else if (level === 2) {
    // 지붕 테두리 전구 줄: 전구 모양에 칠해 둔 명암(검은 소켓) × 전구 색
    const bulb = festoonBulbGeometry();
    const shade = bulb.getAttribute("color");
    const glow = night ? NIGHT_GLOW : 1;
    for (const edge of ROOF_EDGES) {
      for (let i = 0; i < edge.count; i++) {
        const t = (i + 0.5) / edge.count;
        const droop = ROOF_BULB_SAG * 4 * t * (1 - t);
        const p = new THREE.Vector3(
          edge.from[0] + (edge.to[0] - edge.from[0]) * t,
          edge.from[1] + (edge.to[1] - edge.from[1]) * t - droop,
          edge.from[2] + (edge.to[2] - edge.from[2]) * t,
        );
        const base = new THREE.Color(BULB_COLORS[i % BULB_COLORS.length]).multiplyScalar(glow);
        let k = 0;
        pieces.push(
          piece(bulb, scaleAt(p, ROOF_BULB_SIZE), () => {
            const s = shade.getX(bulb.index ? bulb.index.getX(k++) : k++);
            return base.clone().multiplyScalar(s);
          }, undefined, false),
        );
      }
    }
  } else if (level === 4) {
    for (const m of LANTERN_PATH) pieces.push(...modelPieces(models.lantern, m, "glow"));
  } else if (level === 5) {
    const star = bigStarGeometry();
    pieces.push(piece(star, new THREE.Matrix4().setPosition(STAR_POS), new THREE.Color(GUEST_COLORS.gold).multiplyScalar(night ? NIGHT_GLOW : 1.1), undefined, false));
    star.dispose();
  }
  return finish(pieces);
}
