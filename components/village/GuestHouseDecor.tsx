"use client";

// 마을 밖 편지로 바뀌는 "내 집" 꾸미기입니다. (12.4 사용자 지정 4차 디자인: 최대한 크리스마스 분위기로)
// 받은 편지 수(마을 밖 편지 + 마을 사람 편지, 12.4 미팅) 3·5·7·9·10통에서 집이 한 단계씩 화려해집니다 (단계 계산: lib/guest/levels.ts).
// 앞 단계의 꾸밈은 다음 단계에도 남습니다.
//  - Lv1: 대문 앞 나무 데크 마당 (올라서는 높이·난간 충돌은 lib/guest/houseLooks.ts) · 창문 불빛(밝힌 색 + 빛 번짐, 진짜 조명 없음)
//  - Lv2: 처마·박공을 따라 처진 큼직한 알록달록 파티 전구 줄
//  - Lv3: 굴뚝 옆에서 손 흔드는 산타 (BlendSwap Low Poly Santa, CC BY 3.0) / Lv4: 통나무 2층집(House.tsx·houseGeometry.ts, 고급 원목)
//  - Lv5: 지붕 끝 각진 입체 오각 별(밤엔 둘레 빛) + 금색 이름표(NameTag.tsx)
// 굴뚝 연기는 원래 그대로이고, 허공에 떠 있는 반짝이·불티·오로라는 두지 않습니다 (사용자 피드백 12.3).
// 단계가 오르는 순간의 통 튀기 + 반짝임 한 번은 House.tsx에 있습니다.
// 장식 모양은 guestHouseShapes.ts, 단계·자리 값은 lib/guest/houseLooks.ts에 있습니다.
// 2D 짝 그림: components/guest/HouseLevelPicture.tsx
//
// ⚡ 대왕 트리 장식과 같은 방법으로 가볍게 그립니다 (자세한 설명은 guestHouseShapes.ts 맨 위)
//  - 집이 몇 채든, 단계가 어떻게 섞여 있든 그리기 명령은 많아야 3번입니다:
//      장식 묶음 1 (BatchedMesh: 데크·전선) + 빛나는 것 묶음 1 (BatchedMesh: 창·전구·별)
//      + 빛 번짐 1 (창 둘레·별 둘레, InstancedMesh) + 3단계 집이 있으면 산타 1 (InstancedMesh)
//  - 묶음에는 "단계 모양"만 넣고, 집마다 "어느 단계 모양을 어디에"만 적습니다. 실제로 쓰인 단계 모양만 만듭니다.

import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GUEST_LOOK_LEVEL, deckBaseY } from "@/lib/guest/houseLooks";
import type { HouseSlot } from "@/lib/village/layout";
import { placement } from "./InstancedKit";
import { useNight } from "./nightContext";
import { softDot } from "./particles";
import {
  deckShape,
  WINDOW,
  glowShape,
  guestGlowMaterial,
  guestPropsMaterial,
  litWindows,
  propsShape,
  SANTA_MODEL_URL,
  santaMatrix,
  starMatrix,
  starShape,
} from "./guestHouseShapes";

interface GuestHouseDecorProps {
  /** 집 자리 (주민 순서대로) */
  slots: HouseSlot[];
  /** 집마다의 단계 (slots와 같은 순서, 0~5) */
  levels: readonly number[];
  /** 땅 높이 (데크를 아래 땅 중 가장 높은 곳에 얹을 때 씀) */
  heightAt: (x: number, z: number) => number;
}

// ───────── 단계 모양 묶음 (BatchedMesh) ─────────

/** 단계 모양은 처음 필요할 때 한 번 만들어 둡니다 (빛나는 것은 밤·낮 따로) */
const shapeCache = new Map<string, THREE.BufferGeometry | null>();
function cachedShape(key: string, make: () => THREE.BufferGeometry | null): THREE.BufferGeometry | null {
  if (!shapeCache.has(key)) shapeCache.set(key, make());
  return shapeCache.get(key)!;
}

/** 묶음에 넣을 것: 집 자리 행렬 + 그 집의 단계 모양 (집 하나에 모양 하나) */
type Placed = { house: THREE.Matrix4; shape: THREE.BufferGeometry };

/** 정리를 미뤄 둔 묶음 (개발 모드가 붙였다 뗐다 다시 붙일 때 망가진 묶음을 쓰지 않게. TreeOrnaments와 같은 방법) */
const pendingDispose = new WeakMap<THREE.BatchedMesh, ReturnType<typeof setTimeout>>();

/**
 * 여러 집의 여러 단계 모양을 그리기 명령 1번으로 그립니다.
 * 목록이 바뀔 때(편지로 단계가 오를 때, 밤·낮이 바뀔 때)만 다시 만들고, 장면마다는 아무 계산도 하지 않습니다.
 */
function ShapeBatch({ placed, material }: { placed: Placed[]; material: THREE.Material }) {
  const mesh = useMemo(() => {
    if (placed.length === 0) return null;
    const shapes = [...new Set(placed.map((p) => p.shape))];
    const vertices = shapes.reduce((sum, g) => sum + g.getAttribute("position").count, 0);
    const indices = shapes.reduce((sum, g) => sum + (g.index?.count ?? 0), 0);
    const batch = new THREE.BatchedMesh(placed.length, vertices, indices, material);
    // 정렬은 하지 않습니다 (불투명이라 이득이 없음). 화면 밖 집은 건너뜁니다(집마다 범위 검사, 많아야 수십 개)
    batch.sortObjects = false;
    const ids = new Map(shapes.map((g) => [g, batch.addGeometry(g)]));
    for (const p of placed) batch.setMatrixAt(batch.addInstance(ids.get(p.shape)!), p.house);
    return batch;
  }, [placed, material]);
  useEffect(() => {
    if (!mesh) return;
    clearTimeout(pendingDispose.get(mesh));
    return () => {
      pendingDispose.set(
        mesh,
        setTimeout(() => mesh.dispose()),
      );
    };
  }, [mesh]);
  return mesh ? <primitive object={mesh} /> : null;
}

// ───────── 빛 번짐 (창 둘레 + 별 둘레) ─────────

const haloPlane = new THREE.PlaneGeometry(1, 1);
const WINDOW_HALO = new THREE.Color("#ffa04a");
/** 밤의 별 둘레 빛 */
const STAR_HALO = new THREE.Color("#ffd76a");
/** 별 둘레 빛 판 (별 바로 뒤, 지름 2.6). 크면 별 윤곽이 빛에 묻혀서 밤에만, 은은하게 둡니다 */
const STAR_HALO_SIZE = new THREE.Matrix4().makeScale(2.6, 2.6, 1).setPosition(0, 0, -0.25);
/** 창 빛 번짐 판의 크기·자리 (창 판보다 3.2배, 창 바로 앞) */
const WINDOW_HALO_SIZE = new THREE.Matrix4().makeScale(WINDOW.w * 3.2, WINDOW.h * 3.2, 1).setPosition(0, 0, 0.03);

type Halo = { matrix: THREE.Matrix4; color: THREE.Color };

/**
 * 빛이 번지는 둥근 그림 판들. 창 둘레와 별 둘레를 한 묶음에 넣어 모든 집이 그리기 명령 1번입니다.
 * 판마다 색을 따로 줍니다(instanceColor). 진짜 조명이 아니라 그림이라 가볍습니다.
 */
function GlowHalos({ halos }: { halos: Halo[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const night = useNight();
  const count = halos.length;
  useLayoutEffect(() => {
    const h = ref.current;
    if (!h) return;
    halos.forEach((halo, n) => {
      h.setMatrixAt(n, halo.matrix);
      h.setColorAt(n, halo.color);
    });
    h.instanceMatrix.needsUpdate = true;
    if (h.instanceColor) h.instanceColor.needsUpdate = true;
    h.computeBoundingSphere();
  }, [halos]);
  if (count === 0) return null;
  return (
    <instancedMesh key={count} ref={ref} args={[haloPlane, undefined, count]}>
      <meshBasicMaterial
        map={softDot()}
        transparent
        opacity={night ? 0.6 : 0.28}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

// ───────── 3단계 굴뚝 옆 산타 ─────────

/**
 * 모든 3단계 이상 집의 산타를 한 번에 그립니다 (InstancedMesh, 그리기 명령 1번).
 * 모델: BlendSwap "Low Poly Santa" by davidjames (CC BY 3.0) — public/models/santa/LICENSE.txt
 * 💡 그림 색을 조금 스스로 빛나게 해서 지붕 그늘·밤에도 빨간 옷이 묻히지 않게 합니다
 */
function Santas({ places }: { places: THREE.Matrix4[] }) {
  const gltf = useGLTF(SANTA_MODEL_URL);
  const night = useNight();
  const ref = useRef<THREE.InstancedMesh>(null);
  const source = useMemo(() => {
    let mesh: THREE.Mesh | null = null;
    gltf.scene.traverse((c) => {
      if (!mesh && (c as THREE.Mesh).isMesh) mesh = c as THREE.Mesh;
    });
    return mesh! as THREE.Mesh;
  }, [gltf]);
  // 밤·낮이 바뀔 때만 재질을 새로 만듭니다 (밤엔 조금 더 밝게)
  const material = useMemo(() => {
    const mat = (source.material as THREE.MeshStandardMaterial).clone();
    mat.emissive = new THREE.Color("#ffffff");
    mat.emissiveMap = mat.map;
    mat.emissiveIntensity = night ? 0.3 : 0.15;
    return mat;
  }, [source, night]);
  useEffect(() => () => material.dispose(), [material]);
  const geometry = source.geometry;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    places.forEach((p, i) => mesh.setMatrixAt(i, p));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [places]);
  if (places.length === 0) return null;
  return <instancedMesh key={places.length} ref={ref} args={[geometry, material, places.length]} />;
}

// ───────── 전체 ─────────

export function GuestHouseDecor({ slots, levels, heightAt }: GuestHouseDecorProps) {
  const night = useNight();

  const groups = useMemo(() => {
    const props: Placed[] = [];
    const glows: Placed[] = [];
    const halos: Halo[] = [];
    const santas: THREE.Matrix4[] = [];
    slots.forEach((s, i) => {
      const level = levels[i] ?? 0;
      if (level <= 0) return;
      const house = placement([s.x, 0, s.z], s.rotation);
      // 대문 앞 데크: 집마다 아래 땅 높이에 맞춰 얹습니다 (같은 묶음이라 그리기 명령은 그대로)
      if (level >= GUEST_LOOK_LEVEL.path) {
        const deck = cachedShape("deck", deckShape)!;
        props.push({ house: new THREE.Matrix4().makeTranslation(0, deckBaseY(s, heightAt), 0).multiply(house), shape: deck });
      }
      const prop = cachedShape(`props-${level}`, () => propsShape(level));
      if (prop) props.push({ house, shape: prop });
      const glow = cachedShape(`glow-${level}-${night}`, () => glowShape(level, night));
      if (glow) glows.push({ house, shape: glow });
      for (const win of litWindows(level)) halos.push({ matrix: house.clone().multiply(win).multiply(WINDOW_HALO_SIZE), color: WINDOW_HALO });
      // 산타는 집마다 카메라 쪽 비탈에 (이름표를 가리지 않게 용마루가 아닌 비탈)
      if (level >= GUEST_LOOK_LEVEL.roof) santas.push(house.clone().multiply(santaMatrix(level, s.rotation)));
      if (level >= GUEST_LOOK_LEVEL.gold) {
        // 별은 집 앞면과 나란히, 빛나는 것 묶음에 따로 놓습니다 (같은 묶음이라 그리기 명령은 그대로)
        const star = starMatrix(house, level);
        glows.push({ house: star, shape: cachedShape(`star-${night}`, () => starShape(night))! });
        if (night) halos.push({ matrix: star.clone().multiply(STAR_HALO_SIZE), color: STAR_HALO });
      }
    });
    return { props, glows, halos, santas };
  }, [slots, levels, night, heightAt]);

  return (
    <group>
      <ShapeBatch placed={groups.props} material={guestPropsMaterial()} />
      <ShapeBatch placed={groups.glows} material={guestGlowMaterial()} />
      <GlowHalos halos={groups.halos} />
      {/* 산타 모델을 받는 동안에도 나머지 꾸밈은 먼저 보이게 */}
      <Suspense fallback={null}>
        <Santas places={groups.santas} />
      </Suspense>
    </group>
  );
}
