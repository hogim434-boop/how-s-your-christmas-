"use client";

// 대왕 트리에 달린 장식 40개를 그리는 곳입니다. (11.30, Task 027-5)
// 장식은 마을 단계에 따라 자동으로 달리고, 주민 누구나 눌러서 디자인(종류·색)을 바꿀 수 있습니다.
//
// ⚡ 무거워지지 않게 지키는 것
//  - 장식 40개를 모양이 달라도 "한 번에" 그립니다(BatchedMesh). 그리기 횟수는 꾸민 가짓수와 상관없이 장식 1번 + 끈 1번 + 반짝임 3번입니다.
//    💡 12.1 휴대폰 측정: 예전에는 모양마다 따로 그려서(InstancedMesh 묶음 여러 개), 쿠키처럼 고를 것이 많은 장식을
//       여러 가지로 꾸미면 모양 수만큼 그리기 주문과 위치 올리기가 늘어 아이폰에서 60 → 30 FPS로 떨어졌습니다
//  - 색은 모양에 들어 있지 않습니다. 장식마다 색 칸에 넣어, 색이 달라도 같은 모양 하나를 같이 씁니다
//  - 흔들림은 이 파일의 useFrame 한 곳에서 40개의 위치를 한꺼번에 고칩니다 (장식마다 따로 돌리지 않음)
//  - 완성(4단계) 장식의 반짝임은 전부 합쳐 점 덩어리 3개로 그립니다 (장식마다 그림을 따로 붙이지 않음)
//  - 모양은 이 마을에서 실제로 쓰인 것만 만듭니다
//  - ⚡ 12.1: 모양 안의 "완전히 같은 점"(위치·방향·색이 모두 같은 점)을 하나로 합쳐 통에 넣습니다.
//    장식 모양은 같은 점을 평균 3.8번씩 따로 적고 있어서, 그래픽 칩이 같은 점 계산을 여러 번 했습니다 (모양은 그대로)
//  - 진짜 조명은 쓰지 않습니다. 밤에는 재질이 자기 색으로 은은하게 빛나고(Decorations.tsx), 반짝임은 빛 번짐 그림입니다

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ORNAMENT_COLORS } from "@/lib/decor/ornamentColors";
import { TREE_TOTAL, UPGRADE_LEVELS, addedLevel, type TreeOrnament } from "@/lib/decor/treeOrnaments";
import { HANG_OUT, TREE_SLOTS, sizeAtHeight, slotTransform } from "@/lib/village/treeSlots";
import { softDot } from "./particles";
import { blinkScale, emitSparkle, popScale } from "./reveal";
import { STAGE_SCALE, stagedGeometry, stagedKey, upgradedMaterial, type OrnamentStage } from "./upgradedOrnaments";

/** 끈 길이와 굵기, 색 */
const CORD = { length: 0.28, radius: 0.014, color: "#d9b25a" };
/** 흔들림: 좌우·앞뒤로 기우는 최대 각도(라디안)와 빠르기 */
const SWAY = { side: 0.09, front: 0.05, speed: 1.2 };
/** 게이지에서 눌렀을 때 깜빡임을 얼마나 크게 할지 (장식이 작아서 다른 장식보다 조금 더 크게 부풀립니다) */
const BLINK_BOOST = 1.6;
/** 새로 달리거나 모양이 바뀐 장식이 "톡" 나타나는 데 걸리는 시간(초)과, 차례로 나타나는 간격 */
const POP = { seconds: 0.45, gap: 0.08 };
/** 완성 장식의 반짝임: 뒤의 빛 번짐 크기·밝기, 빛살의 크기와 장식 가운데에서의 자리(x, y) */
const GLOW = { halo: 1.7, haloOpacity: 0.3, glint: 0.42 };
const GLINTS: [number, number][] = [
  [-0.5, 0.34],
  [0.52, 0.12],
  [-0.4, -0.42],
  [0.4, -0.5],
];

const COLOR_HEX: Record<string, string> = Object.fromEntries(ORNAMENT_COLORS.map((c) => [c.key, c.hex]));

/** 십자 모양 빛살 그림 (✦). 한 번만 만들어 둡니다 */
let glintTexture: THREE.CanvasTexture | null = null;
function glint(): THREE.CanvasTexture {
  if (glintTexture) return glintTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  for (const [sx, sy] of [
    [1, 0.08],
    [0.08, 1],
  ]) {
    ctx.save();
    ctx.translate(c, c);
    ctx.scale(sx, sy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.6)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  glintTexture = new THREE.CanvasTexture(canvas);
  return glintTexture;
}

/** 장식 하나를 그리는 데 필요한 값 (자리에서 미리 계산해 둡니다) */
type Placed = {
  ornament: TreeOrnament;
  /** 모양이 같으면 같은 이름표 */
  shape: string;
  /** 자리 + 모양 이름표. 모양이 바뀌면 "새로 달린 장식"으로 보고 톡 나타나게 합니다 (장면마다 새로 만들지 않게 미리 만들어 둠) */
  id: string;
  /** 끈을 묶는 점 */
  position: THREE.Vector3;
  /** 장식 앞면이 트리 바깥을 보게 돌리는 각도 */
  rotationY: number;
  /** 높이에 따른 크기 배율 */
  size: number;
  /** 흔들리는 박자 (장식마다 다르게) */
  phase: number;
  /** 진행률 게이지에서 이 단계들을 누르면 깜빡입니다: 처음 달린 단계(20·40·60%) + 화려해지는 단계(50·80·100%) */
  blinkStages: readonly number[];
};

function place(ornament: TreeOrnament): Placed {
  const slot = TREE_SLOTS[ornament.slot];
  const { position, rotationY } = slotTransform(slot);
  const shape = stagedKey(ornament.kind, ornament.stage as OrnamentStage, ornament.picks);
  return {
    ornament,
    shape,
    id: `${ornament.slot}:${shape}`,
    position: new THREE.Vector3(...position),
    rotationY,
    size: sizeAtHeight(slot.t),
    phase: slot.angle * 3.1 + slot.t * 17 + ornament.slot,
    blinkStages: [addedLevel(ornament.slot) ?? 0, ...UPGRADE_LEVELS],
  };
}

// 매 장면 계산에 다시 쓰는 임시 값들 (매번 새로 만들지 않아 메모리 청소가 일어나지 않습니다)
const hang = new THREE.Matrix4();
const local = new THREE.Matrix4();
const result = new THREE.Matrix4();
const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3();
const offset = new THREE.Vector3();
const point = new THREE.Vector3();
const edge = new THREE.Vector3();
const tint = new THREE.Color();
const now = () => performance.now() / 1000;

/** 반짝임 점 덩어리 하나 (그리기 1번). 점의 자리는 처음에 한 번만 정합니다 */
function GlowPoints({ positions, map, size, opacity, color, pulse }: {
  positions: Float32Array;
  map: THREE.Texture;
  size: number;
  opacity: number;
  color: string;
  /** 깜빡이는 박자. 주면 밝기가 천천히 오르내립니다 */
  pulse?: number;
}) {
  const material = useRef<THREE.PointsMaterial>(null);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    if (pulse === undefined || !material.current) return;
    material.current.opacity = opacity * (0.55 + 0.45 * Math.sin(clock.elapsedTime * 2.2 + pulse));
  });
  if (positions.length === 0) return null;
  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={material}
        map={map}
        size={size}
        sizeAttenuation
        color={color}
        opacity={opacity}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

// ───────── 장식 40개를 한 번에 그리는 묶음 (BatchedMesh) ─────────
// 💡 BatchedMesh 는 "모양이 서로 다른 물체 여러 개"를 그래픽 칩에 한 번에 주문하는 three.js 도구입니다.
//    모양들의 꼭짓점을 큰 통 하나에 이어 담아 두고, 장식마다 "통의 어느 구간을, 어디에, 무슨 색으로"만 적어 둡니다.

/** 처음 준비하는 꼭짓점 통의 크기. 모자라면 그때 늘립니다 (기본 트리는 약 12만 개를 씁니다) */
// 통의 처음 크기. 꼭짓점(점)과 "점 번호 목록"(삼각형마다 어느 점 3개를 잇는지) 두 가지를 담습니다
const START_VERTICES = 60_000;
const START_INDICES = 150_000;

/**
 * 같은 점을 하나로 합친 모양 (모양마다 한 번만 만들어 둡니다).
 * 💡 합치기 전: 삼각형마다 점 3개를 따로 적음 → 합친 뒤: 점은 한 번만 적고, 삼각형은 "몇 번 점"인지 번호만 적음.
 *    그래픽 칩은 같은 번호의 점을 한 번만 계산하고 다시 씁니다. 모든 값이 같은 점만 합치므로 모양·색은 그대로입니다
 */
const indexedCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function indexedShape(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  let indexed = indexedCache.get(geometry);
  if (!indexed) {
    // 허용 오차를 아주 작게(0.000001) 두어, 사실상 똑같은 값인 점만 합칩니다
    indexed = mergeVertices(geometry, 1e-6);
    indexedCache.set(geometry, indexed);
  }
  return indexed;
}

type Size = { vertices: number; indices: number };

type Batch = {
  mesh: THREE.BatchedMesh;
  /** 통에 들어 있는 모양: 모양 이름표 → 묶음 안의 모양 번호 */
  shapes: Map<string, number>;
  /** 통에 들어 있는 모양들의 점 수·번호 수 (모양 이름표 → 개수) */
  sizes: Map<string, Size>;
  /** 통의 앞에서부터 쓴 칸 수. 지운 모양의 칸도 정리(optimize)하기 전까지는 쓴 칸으로 남습니다 */
  used: Size;
  /** 통의 크기 */
  capacity: Size;
};

/** 정리(dispose)를 미뤄 둔 묶음 → 그 예약 번호. 다시 화면에 붙으면 예약을 취소합니다 */
const pendingDispose = new WeakMap<Batch, ReturnType<typeof setTimeout>>();

function createBatch(): Batch {
  const mesh = new THREE.BatchedMesh(TREE_TOTAL, START_VERTICES, START_INDICES, upgradedMaterial());
  // 예전과 같게: 화면 밖 장식 건너뛰기·앞뒤 정렬은 하지 않습니다 (장식이 트리 전체에 흩어져 있어 이득이 거의 없고, 장면마다 계산만 늘어납니다)
  mesh.frustumCulled = false;
  mesh.perObjectFrustumCulled = false;
  mesh.sortObjects = false;
  return {
    mesh,
    shapes: new Map(),
    sizes: new Map(),
    used: { vertices: 0, indices: 0 },
    capacity: { vertices: START_VERTICES, indices: START_INDICES },
  };
}

/**
 * 묶음 안의 모양·장식을 지금 목록(placed)에 맞춥니다. 장식 목록이 바뀔 때만 부릅니다 (장면마다 부르지 않음).
 * @param previous 지난번에 돌려준 장식 번호들 (모두 빼고 다시 넣습니다)
 * @returns placed 의 i번째 장식이 묶음 안에서 쓰는 번호
 */
function syncBatch(batch: Batch, placed: readonly Placed[], previous: readonly number[]): number[] {
  const { mesh, shapes, sizes } = batch;
  // 1) 지난 장식을 모두 뺍니다 (장식은 40개뿐이라 다시 넣는 것이 간단하고 빠릅니다)
  for (const id of previous) mesh.deleteInstance(id);
  // 2) 더는 쓰지 않는 모양을 통에서 지웁니다
  const needed = new Map(placed.map((item) => [item.shape, item.ornament]));
  for (const [shape, geometryId] of shapes) {
    if (needed.has(shape)) continue;
    mesh.deleteGeometry(geometryId);
    shapes.delete(shape);
    sizes.delete(shape);
  }
  // 3) 새 모양을 통에 넣습니다. 자리가 모자라면 지운 칸을 정리하고, 그래도 모자라면 통을 늘립니다
  const fresh = [...needed].filter(([shape]) => !shapes.has(shape));
  if (fresh.length > 0) {
    const geometries = fresh.map(([shape, o]) => [shape, indexedShape(stagedGeometry(o.kind, o.stage as OrnamentStage, o.picks))] as const);
    const adding = geometries.reduce((sum, [, g]) => add(sum, sizeOf(g)), { vertices: 0, indices: 0 });
    if (!fits(add(batch.used, adding), batch.capacity)) {
      mesh.optimize();
      batch.used = [...sizes.values()].reduce(add, { vertices: 0, indices: 0 });
      const need = add(batch.used, adding);
      if (!fits(need, batch.capacity)) {
        batch.capacity = {
          vertices: Math.max(batch.capacity.vertices, Math.ceil(need.vertices * 1.5)),
          indices: Math.max(batch.capacity.indices, Math.ceil(need.indices * 1.5)),
        };
        mesh.setGeometrySize(batch.capacity.vertices, batch.capacity.indices);
      }
    }
    for (const [shape, geometry] of geometries) {
      shapes.set(shape, mesh.addGeometry(geometry));
      const size = sizeOf(geometry);
      sizes.set(shape, size);
      batch.used = add(batch.used, size);
    }
  }
  // 4) 장식을 자리 순서대로 넣습니다
  return placed.map((item) => mesh.addInstance(shapes.get(item.shape)!));
}

function sizeOf(geometry: THREE.BufferGeometry): Size {
  return { vertices: geometry.getAttribute("position").count, indices: geometry.index?.count ?? 0 };
}
function add(a: Size, b: Size): Size {
  return { vertices: a.vertices + b.vertices, indices: a.indices + b.indices };
}
function fits(need: Size, capacity: Size): boolean {
  return need.vertices <= capacity.vertices && need.indices <= capacity.indices;
}

/** 누른 곳에서 이 거리(픽셀) 안에 있는 장식 가운데 가장 가까운 것을 고릅니다. 장식이 작아도 손가락으로 누르기 쉽게 넉넉히 둡니다 */
const TAP_RADIUS = 30;
/** 손가락이 이만큼(픽셀) 넘게 움직였으면 누르기가 아니라 끌기로 봅니다 */
const TAP_MOVE = 10;

interface TreeOrnamentsProps {
  ornaments: readonly TreeOrnament[];
  /** 장식을 눌렀을 때 (자리 번호). 없으면 누르기를 받지 않습니다 */
  onPick?: (slot: number) => void;
}

export function TreeOrnaments({ ornaments, onPick }: TreeOrnamentsProps) {
  // 그릴 목록: 자리 번호가 범위 안인 것만, 자리 순서대로
  const placed = useMemo(
    () => ornaments.filter((o) => TREE_SLOTS[o.slot] && o.stage >= 1 && o.stage <= 4).map(place).sort((a, b) => a.ornament.slot - b.ornament.slot),
    [ornaments],
  );
  // 장식 40개를 한 번에 그리는 묶음 하나 (처음에 한 번만 만듭니다)
  const [batch] = useState(createBatch);
  useEffect(() => {
    // 💡 개발 모드(StrictMode)는 화면을 "붙였다 → 뗐다 → 다시 붙이기"를 한 번 해 봅니다.
    //    뗄 때 바로 정리(dispose)하면 다시 붙었을 때 이미 망가진 묶음을 쓰다가 멈춥니다.
    //    그래서 정리를 잠깐 미루고, 그사이 다시 붙으면 정리를 취소합니다 (진짜로 사라질 때만 정리)
    clearTimeout(pendingDispose.get(batch));
    return () => {
      pendingDispose.set(
        batch,
        setTimeout(() => batch.mesh.dispose()),
      );
    };
  }, [batch]);
  /** placed 의 i번째 장식이 묶음 안에서 쓰는 번호 */
  const instanceIds = useRef<number[]>([]);

  // 장식 누르기: 3D 모양을 정확히 맞히는 대신, 화면에서 "누른 곳과 가장 가까운 장식"을 찾습니다.
  // ⚡ 누른 순간에만 장식 40개의 화면 자리를 계산하므로, 그리기에는 부담이 없습니다
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    if (!onPick) return;
    const element = gl.domElement;
    /** 누른 화면 자리에서 가장 가까운(앞쪽에 보이는) 장식 */
    const findAt = (clientX: number, clientY: number): Placed | null => {
      const rect = element.getBoundingClientRect();
      let best: Placed | null = null;
      let bestDistance = Infinity;
      for (const item of placed) {
        // 장식의 가운데쯤 (끈 아래)
        point.set(item.position.x, item.position.y - (CORD.length + 0.5) * item.size, item.position.z);
        // 트리에 가려 보이지 않는 장식은 고르지 않습니다.
        // facing: 장식이 바깥을 보는 방향과 카메라 방향이 얼마나 같은지 (1 = 정면, 0 = 옆, -1 = 정반대 뒤)
        const toCameraX = camera.position.x - point.x;
        const toCameraZ = camera.position.z - point.z;
        const facing = (Math.sin(item.rotationY) * toCameraX + Math.cos(item.rotationY) * toCameraZ) / (Math.hypot(toCameraX, toCameraZ) || 1);
        if (facing < 0) {
          // 뒤쪽이어도, 트리 옆으로 삐져나와 보이는 장식은 고를 수 있어야 합니다 (트리 위쪽은 좁아서 뒤쪽 장식이 옆으로 잘 보입니다).
          // 카메라에서 볼 때 장식이 트리 가운데에서 옆으로 떨어진 거리가, 그 높이의 트리 반지름보다 크면 보이는 것입니다
          const fromAxis = Math.hypot(item.position.x, item.position.z);
          const sideways = fromAxis * Math.sqrt(1 - facing * facing);
          if (sideways < (fromAxis - HANG_OUT) * 0.9) continue;
        }
        // 화면에서 이 장식이 얼마나 크게 보이는지: 장식 가운데와, 거기서 위로 0.6만큼 떨어진 점의 화면 거리
        edge.copy(point).setY(point.y + 0.6 * item.size).project(camera);
        point.project(camera);
        if (point.z > 1) continue;
        const x = rect.left + ((point.x + 1) / 2) * rect.width;
        const y = rect.top + ((1 - point.y) / 2) * rect.height;
        const shown = (Math.abs(edge.y - point.y) / 2) * rect.height;
        // 누를 수 있는 범위: 가까이서 크게 보이면 보이는 크기만큼, 멀어서 작게 보여도 손가락 크기(TAP_RADIUS)만큼은 됩니다
        const radius = Math.max(TAP_RADIUS, shown * 1.15);
        // 범위 안에 든 장식이 여럿이면 "누른 곳과 가운데가 가장 가까운 것"을 고릅니다
        // (크게 보이는 옆 장식이 범위가 넓다는 이유로 대신 골라지지 않게)
        const distance = Math.hypot(clientX - x, clientY - y);
        if (distance <= radius && distance < bestDistance) {
          bestDistance = distance;
          best = item;
        }
      }
      return best;
    };
    let down: { x: number; y: number; slot: number } | null = null;
    const handleDown = (e: PointerEvent) => {
      down = null;
      // 3D 화면을 직접 누른 것만 봅니다 (버튼·창 같은 HTML을 누른 것은 건드리지 않음)
      if (e.target !== element) return;
      const hit = findAt(e.clientX, e.clientY);
      if (!hit) return;
      down = { x: e.clientX, y: e.clientY, slot: hit.ornament.slot };
      // 💡 장식을 누른 것이면 여기서 누르기를 멈춥니다. 그러지 않으면 "땅을 눌렀다"로도 처리되어 캐릭터가 걸어가 버립니다
      e.stopPropagation();
    };
    // 💡 창은 "click"에서 엽니다 (손가락을 뗀 순간인 pointerup이 아니라).
    //    휴대폰은 손가락을 뗀 조금 뒤에 click을 한 번 더 보내는데, pointerup에서 창을 열면
    //    그 click이 방금 열린 창의 "바깥 누르기(닫기)"로 들어가 창이 열리자마자 닫혀 버립니다
    const handleClick = (e: MouseEvent) => {
      const start = down;
      down = null;
      if (!start || e.target !== element || Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_MOVE) return;
      onPick(start.slot);
    };
    // capture(세 번째 값 true): 3D 화면의 "땅 누르기"보다 먼저 받기 위해 맨 앞에서 듣습니다
    window.addEventListener("pointerdown", handleDown, true);
    window.addEventListener("click", handleClick, true);
    return () => {
      window.removeEventListener("pointerdown", handleDown, true);
      window.removeEventListener("click", handleClick, true);
    };
  }, [onPick, placed, gl, camera]);

  const cords = useRef<THREE.InstancedMesh>(null);

  // 장식 목록이 바뀌면 묶음 안의 모양과 장식을 맞춥니다. 장식마다 색도 넣습니다 (모양이 아니라 "장식별 색 칸"에)
  useLayoutEffect(() => {
    instanceIds.current = syncBatch(batch, placed, instanceIds.current);
    placed.forEach((item, i) => batch.mesh.setColorAt(instanceIds.current[i], tint.set(COLOR_HEX[item.ornament.color] ?? "#ffffff")));
  }, [batch, placed]);

  // 새로 달렸거나 모양이 바뀐 장식을 기억합니다: 그 장식만 "톡" 하고 나타나며 반짝임이 터집니다.
  // 💡 마을에 처음 들어왔을 때 이미 달려 있던 장식은 연출하지 않습니다
  const born = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    const first = born.current === null;
    const previous = born.current ?? new Map<string, number>();
    const next = new Map<string, number>();
    let order = 0;
    for (const item of placed) {
      const id = item.id;
      const known = previous.get(id);
      if (known !== undefined || first) {
        next.set(id, known ?? -Infinity);
        continue;
      }
      next.set(id, now() + order++ * POP.gap);
    }
    born.current = next;
  }, [placed]);
  /** 이미 반짝임을 터뜨린 장식 (한 번만 터지게) */
  const sparkled = useRef(new Set<string>());

  useFrame(({ clock }) => {
    const time = clock.elapsedTime * SWAY.speed;
    const t = now();
    const ids = instanceIds.current;
    placed.forEach((item, i) => {
      const instance = ids[i];
      if (instance === undefined) return;
      const id = item.id;
      const start = born.current?.get(id) ?? -Infinity;
      const blink = blinkScale(item.blinkStages);
      const grow = popScale((t - start) / POP.seconds) * (blink === null ? 1 : 1 + (blink - 1) * BLINK_BOOST);
      const cord = CORD.length * item.size;
      // 끈을 묶은 점을 축으로 진자처럼 흔들립니다
      euler.set(Math.sin(time * 0.73 + item.phase * 1.7) * SWAY.front, item.rotationY, Math.sin(time + item.phase) * SWAY.side, "YXZ");
      hang.compose(item.position, quaternion.setFromEuler(euler), scale.set(1, 1, 1));
      // 장식: 끈 아래 끝에 꼭대기가 오게 내려 달고, 살짝 틀어서 손으로 단 느낌을 냅니다
      const s = item.size * STAGE_SCALE[item.ornament.stage as OrnamentStage] * grow;
      euler.set(0, Math.sin(item.phase) * 0.35, 0);
      local.compose(offset.set(0, -cord, 0), quaternion.setFromEuler(euler), scale.set(s, s, s));
      // 💡 묶음은 40개의 위치를 그림 한 장(텍스처)에 모아 두고, 장면마다 그 한 장만 그래픽 칩에 올립니다
      batch.mesh.setMatrixAt(instance, result.multiplyMatrices(hang, local));
      // 끈
      if (cords.current) {
        local.compose(offset.set(0, 0, 0), quaternion.identity(), scale.set(grow, cord * grow, grow));
        cords.current.setMatrixAt(i, result.multiplyMatrices(hang, local));
      }
      // 나타나는 순간에 반짝임을 한 번 터뜨립니다
      if (start !== -Infinity && t >= start && !sparkled.current.has(id)) {
        sparkled.current.add(id);
        emitSparkle(point.copy(item.position).setY(item.position.y - cord - 0.4 * item.size), 0.8 * item.size);
      }
    });
    if (cords.current) cords.current.instanceMatrix.needsUpdate = true;
  });

  // 끈 모양: 위쪽 끝이 원점이고 아래로 길이 1 (세로로 늘려 길이를 맞춥니다)
  const cordGeometry = useMemo(() => new THREE.CylinderGeometry(CORD.radius, CORD.radius, 1, 5).translate(0, -0.5, 0), []);
  useEffect(() => () => cordGeometry.dispose(), [cordGeometry]);

  // 완성(4단계) 장식의 반짝임 자리: 장식 가운데의 조금 바깥쪽
  const [halos, glintsA, glintsB] = useMemo(() => {
    const finished = placed.filter((item) => item.ornament.stage === 4);
    const halo: number[] = [];
    const a: number[] = [];
    const b: number[] = [];
    finished.forEach((item, n) => {
      const s = item.size * STAGE_SCALE[4];
      const out = new THREE.Vector3(Math.sin(item.rotationY), 0, Math.cos(item.rotationY));
      const side = new THREE.Vector3(Math.cos(item.rotationY), 0, -Math.sin(item.rotationY));
      const center = item.position.clone().setY(item.position.y - CORD.length * item.size - 0.65 * s);
      halo.push(...center.clone().addScaledVector(out, -0.25).toArray());
      GLINTS.forEach(([x, y], k) => {
        const at = center.clone().addScaledVector(side, x * s).setY(center.y + y * s).addScaledVector(out, 0.5 * s);
        // 빛살을 두 덩어리로 나눠 서로 엇박자로 깜빡이게 합니다
        ((n + k) % 2 === 0 ? a : b).push(...at.toArray());
      });
    });
    return [new Float32Array(halo), new Float32Array(a), new Float32Array(b)];
  }, [placed]);
  const [haloMap, glintMap] = useMemo(() => [softDot(), glint()], []);

  if (placed.length === 0) return null;
  return (
    <group>
      <primitive object={batch.mesh} />
      <instancedMesh ref={cords} args={[cordGeometry, undefined, TREE_TOTAL]} count={placed.length} frustumCulled={false}>
        <meshStandardMaterial color={CORD.color} roughness={0.6} />
      </instancedMesh>
      <GlowPoints positions={halos} map={haloMap} size={GLOW.halo} opacity={GLOW.haloOpacity} color="#ffd98a" />
      <GlowPoints positions={glintsA} map={glintMap} size={GLOW.glint} opacity={1} color="#fff3c4" pulse={0} />
      <GlowPoints positions={glintsB} map={glintMap} size={GLOW.glint} opacity={1} color="#fff3c4" pulse={Math.PI} />
    </group>
  );
}
