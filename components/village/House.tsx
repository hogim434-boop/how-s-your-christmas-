"use client";

// 주민 한 명의 집입니다. Kenney 통나무집 부품(벽·창문·지붕)을 레고처럼 조립한 모양입니다.
// ⚡ 부품 21개를 하나씩 그리지 않고, 미리 2덩어리(벽 / 지붕·기둥)로 합쳐 둔 모양을 씁니다 (houseGeometry.ts)
//
// 이 집이 카메라와 캐릭터 사이를 가리면 반투명해집니다. (11.25 사용자 요청)
// 캐릭터와 집 뒤쪽 우체통이 지붕에 가려 보이지 않던 문제를 막습니다.

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { softDot } from "./particles";
import { candyStripeTexture, goldStripeTexture, useHouseParts } from "./houseGeometry";
import { GUEST_COLORS, GUEST_LOOK_LEVEL, GUEST_TOWER } from "@/lib/guest/houseLooks";
import { emitSparkle } from "./reveal";
import { PLAYER_OBJECT_NAME } from "./FollowCamera";
import { skipShowThrough } from "./showThrough";
import { isOccludingShape } from "@/lib/village/occlusion";

/** 가렸을 때의 불투명도 (0 = 완전 투명, 1 = 원래대로) */
const FADED_OPACITY = 0.3;
/** 흐려지고 돌아오는 빠르기 (클수록 빠름) */
const FADE_SPEED = 10;
/** 캐릭터를 감싸는 상자 (가림 판단용): 반지름, 키 */
const PLAYER_BOX = { radius: 0.45, height: 2.3 };
/**
 * 그리는 순서. 반투명한 집은 ①깊이만 먼저 그리고(PREPASS) ②색을 칠합니다(COLOR).
 * 이렇게 하면 집의 "맨 앞면"만 칠해져서, 부품끼리 겹쳐 그려지며 떨리던 현상이 사라집니다.
 */
const RENDER_ORDER = { PREPASS: 10, COLOR: 11 };

/**
 * 캐릭터 몸의 확인 지점들 (발·허리·가슴·머리, 좌우 어깨). 카메라에서 이 점들로 "시선"을 쏴서
 * 하나라도 집에 먼저 부딪히면 "가려지기 시작했다"고 봅니다.
 */
const BODY_POINTS: [number, number, number][] = [
  [0, 0.2, 0],
  [0, 0.9, 0],
  [0, 1.5, 0],
  [0, 2.1, 0],
  [-0.35, 1.3, 0],
  [0.35, 1.3, 0],
];
/** 반짝임이 터질 자리 계산용 (모든 집이 같이 씀) */
const sparkleAt = new THREE.Vector3();
/** 시선 계산 도구 (모든 집이 같이 씀) */
const raycaster = new THREE.Raycaster();

/** 카메라 → 캐릭터 몸의 지점들로 시선을 쏴서, 이 집의 메시에 먼저 부딪히는지 */
function rayHitsHouse(camera: THREE.Camera, playerPos: THREE.Vector3, meshes: THREE.Mesh[], v: THREE.Vector3): boolean {
  for (const [dx, dy, dz] of BODY_POINTS) {
    v.set(playerPos.x + dx, playerPos.y + dy, playerPos.z + dz);
    const dist = camera.position.distanceTo(v);
    raycaster.set(camera.position, v.sub(camera.position).normalize());
    raycaster.far = dist;
    if (raycaster.intersectObjects(meshes, false).length > 0) return true;
  }
  return false;
}

/** 깊이만 기록하는 재질 (색은 칠하지 않음). 모든 집이 같이 씁니다 */
const PREPASS_MATERIAL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });

/** 재질 목록의 불투명도를 바꿉니다. (three.js 재질은 React 상태가 아니라서 직접 고칩니다) */
function applyOpacity(list: THREE.Material[], value: number) {
  const transparent = value < 0.999;
  for (const m of list) {
    if (m.transparent !== transparent) {
      m.transparent = transparent;
      // 우체통·캐릭터 자리는 칠하지 않아서 또렷하게 보이게 합니다
      skipShowThrough(m, transparent);
      m.needsUpdate = true;
    }
    m.opacity = value;
  }
}

/** 깊이 먼저 그리기용 사본들을 켜고 끕니다 */
function setPrepassVisible(list: THREE.Mesh[], visible: boolean) {
  for (const mesh of list) mesh.visible = visible;
}

/** 집 모델 확대 배율 (한 변 2칸 × 1.9 = 약 3.8) */
export const HOUSE_SCALE = 1.9;

interface HouseProps {
  /** 집 위치 (바닥 기준) */
  position: [number, number, number];
  /** y축 회전(라디안). 앞면이 광장을 보게 layout.ts가 계산해 줍니다. */
  rotation: number;
  /** 벽 색 (theme.ts의 walls 중 하나) */
  wallColor: string;
  /** 마을 밖 편지로 바뀐 집 단계 (0~5, 안 B 12.3). 0이면 지금까지와 똑같이 그립니다. 2부터 사탕 줄무늬 지붕 */
  guestLevel?: number;
}

/** 단계가 오를 때 집이 통 튀는 시간(초)과 높이 배율 */
const BOUNCE_SECONDS = 0.6;
const BOUNCE_AMOUNT = 0.12;

export function House({ position, rotation, wallColor, guestLevel = 0 }: HouseProps) {
  const group = useRef<THREE.Group>(null);
  // 이 집만의 재질 목록. 다른 집과 재질을 같이 쓰면 함께 흐려지므로 집마다 복사해 둡니다
  const materials = useRef<THREE.Material[]>([]);
  // 깊이 먼저 그리기용 사본 메시들 (반투명일 때만 켬)
  const prepass = useRef<THREE.Mesh[]>([]);
  // 집을 감싸는 상자의 꼭짓점 8개 (집 기준 좌표). 화면 위 네모를 계산할 때 씁니다
  const corners = useRef<THREE.Vector3[]>([]);
  // 이 집의 원래 메시들 (시선 검사용)
  const houseMeshes = useRef<THREE.Mesh[]>([]);
  const opacity = useRef(1);
  const player = useRef<THREE.Object3D | null>(null);
  // 계산용 임시 값 (매 프레임 새로 만들지 않게)
  const temp = useRef({ v: new THREE.Vector3(), center: new THREE.Vector3() });

  // 합쳐 둔 집 모양 (모든 집이 같이 씀)
  const parts = useHouseParts();
  // 이 집만의 재질 2개: 벽(집 색) / 지붕·기둥(원래 색). 그리는 순서는 아래 mesh에서 지정합니다
  // 3단계부터 쿠키 벽, 5단계는 황금 지붕
  const cookie = guestLevel >= GUEST_LOOK_LEVEL.cookie;
  const gold = guestLevel >= GUEST_LOOK_LEVEL.gold;
  const own = useMemo(() => {
    const wall = parts.material.clone();
    wall.color.set(cookie ? GUEST_COLORS.cookie : wallColor);
    // 쿠키 벽: 통나무 무늬 그림을 빼고 쿠키 색 하나로 칠해, 원래 집과 확실히 달라 보이게 합니다
    if (cookie) wall.map = null;
    // 사탕 지붕 재질: 원래 재질을 복사해 그림만 줄무늬로 바꿉니다 (빛 받는 정도는 그대로)
    const roof = parts.material.clone();
    roof.map = gold ? goldStripeTexture() : candyStripeTexture();
    // 과자 탑 재질 (4단계부터): 그림 없이 꼭짓점에 적어 둔 색(쿠키·지붕·아이싱)만 씁니다 → 탑 하나가 그리기 1번
    const tower = parts.material.clone();
    tower.map = null;
    tower.color.set("#ffffff");
    tower.vertexColors = true;
    return { wall, other: parts.material.clone(), roof, tower };
  }, [parts, wallColor, cookie, gold]);
  useEffect(() => () => Object.values(own).forEach((m) => m.dispose()), [own]);
  // 2단계부터 사탕 지붕: 지붕을 기둥과 나눠 따로 칠합니다 (보통 집은 덩어리 하나 → 그리기 명령이 늘지 않음)
  const candyRoof = guestLevel >= GUEST_LOOK_LEVEL.candyRoof;
  // 4단계부터 집 옆 과자 탑 (집 그룹 안에 둬서, 캐릭터를 가리면 집과 같이 반투명해집니다)
  const tower = guestLevel >= GUEST_LOOK_LEVEL.tower;

  // 단계가 오르면 집이 한 번 통 튀고 반짝임이 터집니다 (실시간 업그레이드 연출)
  const shownLevel = useRef(guestLevel);
  const bounceStart = useRef<number | null>(null);
  useEffect(() => {
    if (guestLevel > shownLevel.current) bounceStart.current = -1;
    shownLevel.current = guestLevel;
  }, [guestLevel]);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    g.updateWorldMatrix(true, true);
    const toLocal = g.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const meshes: THREE.Mesh[] = [];
    g.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) meshes.push(mesh);
    });

    const extra: THREE.Mesh[] = [];
    for (const mesh of meshes) {
      // 같은 모양으로 깊이만 그리는 사본을 바로 옆에 붙입니다 (평소엔 숨김)
      const depthOnly = new THREE.Mesh(mesh.geometry, PREPASS_MATERIAL);
      depthOnly.renderOrder = RENDER_ORDER.PREPASS;
      depthOnly.visible = false;
      mesh.add(depthOnly);
      extra.push(depthOnly);
      // 집 기준 좌표로 상자 넓히기
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox!.clone().applyMatrix4(toLocal.clone().multiply(mesh.matrixWorld));
      box.union(b);
    }
    materials.current = Object.values(own);
    prepass.current = extra;
    houseMeshes.current = meshes;
    opacity.current = 1;
    corners.current = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) =>
        new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z),
    );
    return () => {
      extra.forEach((m) => m.removeFromParent());
    };
  }, [own, parts, candyRoof, tower]);

  useFrame(({ camera, scene, clock }, delta) => {
    const g = group.current;
    // 단계가 오른 직후: 크기를 잠깐 키웠다 되돌리며 통 튀게 합니다
    if (g && bounceStart.current !== null) {
      if (bounceStart.current < 0) {
        bounceStart.current = clock.elapsedTime;
        emitSparkle(g.localToWorld(sparkleAt.set(0, 2.2, 0)), 2.4);
      }
      const t = (clock.elapsedTime - bounceStart.current) / BOUNCE_SECONDS;
      const k = t >= 1 ? 1 : 1 + Math.sin(t * Math.PI) * BOUNCE_AMOUNT * (1 - t);
      g.scale.set(HOUSE_SCALE * (1 + (k - 1) * 0.5), HOUSE_SCALE * k, HOUSE_SCALE * (1 + (k - 1) * 0.5));
      if (t >= 1) bounceStart.current = null;
    }
    // 캐릭터는 한 번 찾아 두고 재사용합니다 (매 프레임 장면 전체를 뒤지지 않게)
    if (!player.current) player.current = scene.getObjectByName(PLAYER_OBJECT_NAME) ?? null;
    const p = player.current;
    if (!g || !p || corners.current.length === 0) return;
    const { v, center } = temp.current;

    // 화면 위 집의 꼭짓점들
    const housePts = corners.current.map((c) => {
      v.copy(c).applyMatrix4(g.matrixWorld).project(camera);
      return { x: v.x, y: v.y };
    });
    // 화면 위 캐릭터의 꼭짓점들
    const { radius: r, height: h } = PLAYER_BOX;
    const playerPts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      v.set(p.position.x + (i & 1 ? r : -r), i & 2 ? h : 0, p.position.z + (i & 4 ? r : -r)).project(camera);
      return { x: v.x, y: v.y };
    });
    g.getWorldPosition(center);
    // 1단계(빠름): 화면에서 집 윤곽과 캐릭터 윤곽이 겹치는지 대충 확인
    // 2단계(정확): 겹칠 때만 카메라→캐릭터 몸으로 시선을 쏴서 실제로 집에 부딪히는지 확인
    const hiding =
      isOccludingShape(housePts, playerPts, camera.position.distanceTo(center), camera.position.distanceTo(p.position)) &&
      rayHitsHouse(camera, p.position, houseMeshes.current, v);

    const goal = hiding ? FADED_OPACITY : 1;
    if (opacity.current === goal) return; // 이미 목표값이면 아무것도 안 함
    opacity.current += (goal - opacity.current) * (1 - Math.exp(-FADE_SPEED * Math.min(delta, 0.05)));
    if (Math.abs(opacity.current - goal) < 0.01) opacity.current = goal;
    applyOpacity(materials.current, opacity.current);
    setPrepassVisible(prepass.current, opacity.current < 0.999);
  });

  return (
    <>
      <group ref={group} position={position} rotation={[0, rotation, 0]} scale={HOUSE_SCALE}>
        <mesh geometry={parts.wall} material={own.wall} renderOrder={RENDER_ORDER.COLOR} />
        {candyRoof ? (
          <>
            <mesh geometry={parts.logs} material={own.other} renderOrder={RENDER_ORDER.COLOR} />
            <mesh geometry={parts.candyRoof} material={own.roof} renderOrder={RENDER_ORDER.COLOR} />
          </>
        ) : (
          <mesh geometry={parts.other} material={own.other} renderOrder={RENDER_ORDER.COLOR} />
        )}
        {tower && (
          <mesh
            position={[T.x, 0, T.z]}
            geometry={towerGeometry(gold)}
            material={own.tower}
            renderOrder={RENDER_ORDER.COLOR}
          />
        )}
      </group>
      <PhotoWindowGlow position={position} rotation={rotation} />
    </>
  );
}

// ───────── 과자 탑 (마을 밖 편지 Lv4) ─────────
// 그림 담당의 진짜 모델이 나오기 전까지 기본 도형으로 만든 임시 탑입니다: 쿠키 원기둥 + 분홍 원뿔 지붕 + 아이싱 띠

/** 집 그룹은 1.9배로 키워져 있으므로, 실제 크기를 배율로 나눠 그룹 안 크기로 바꿉니다 */
const T = {
  x: GUEST_TOWER.local.x / HOUSE_SCALE,
  z: GUEST_TOWER.local.z / HOUSE_SCALE,
  r: GUEST_TOWER.radius / HOUSE_SCALE,
  h: GUEST_TOWER.height / HOUSE_SCALE,
  roofH: GUEST_TOWER.roofHeight / HOUSE_SCALE,
};
/** 조각에 한 가지 색을 꼭짓점 색으로 칠합니다 (합칠 수 있게 uv는 빼고 위치·방향·색만 남김) */
function colored(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const n = g.getAttribute("position").count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

/**
 * 탑 모양 (분홍 지붕 / 황금 지붕 두 가지만 만들어 모든 집이 같이 씀).
 * ⚡ 트리 장식과 같은 방법: 쿠키 몸통·원뿔 지붕·아이싱 띠 두 개·꼭대기 방울을 색을 꼭짓점에 적어 한 덩어리로 합치고,
 *    완전히 같은 점은 하나로 합칩니다(mergeVertices). 그래서 탑 하나가 그리기 1번입니다 (예전 3번)
 */
const towerCache = new Map<boolean, THREE.BufferGeometry>();
function towerGeometry(gold: boolean): THREE.BufferGeometry {
  let geometry = towerCache.get(gold);
  if (!geometry) {
    const merged = mergeGeometries([
      colored(new THREE.CylinderGeometry(T.r, T.r * 1.08, T.h, 20).translate(0, T.h / 2, 0), GUEST_COLORS.cookie),
      colored(new THREE.ConeGeometry(T.r * 1.4, T.roofH, 20).translate(0, T.h + T.roofH / 2, 0), gold ? GUEST_COLORS.gold : GUEST_COLORS.towerRoof),
      colored(new THREE.TorusGeometry(T.r * 1.25, 0.07, 8, 28).rotateX(Math.PI / 2).translate(0, T.h + 0.02, 0), GUEST_COLORS.icing),
      colored(new THREE.TorusGeometry(T.r * 1.1, 0.06, 8, 28).rotateX(Math.PI / 2).translate(0, 0.05, 0), GUEST_COLORS.icing),
      colored(new THREE.SphereGeometry(0.13, 12, 10).translate(0, T.h + T.roofH + 0.06, 0), GUEST_COLORS.icing),
    ])!;
    geometry = mergeVertices(merged, 1e-6);
    merged.dispose();
    towerCache.set(gold, geometry);
  }
  return geometry;
}

/** 창문 안 따뜻한 실내 불빛 색 (진짜 조명이 아니라 밝힌 색) */
const WINDOW_GLOW = new THREE.Color("#ffb060").multiplyScalar(1.6);

/**
 * 사진 촬영(촬영 모드)에서만: 창문 자리에 따뜻한 빛 판을 덧댑니다 (window.__photoWin).
 * 집 모델은 창문이 벽과 합쳐져 있어서 창문만 따로 밝힐 수 없기 때문입니다. 평소에는 아무것도 그리지 않습니다.
 * 집 그룹 밖에 둬서 "캐릭터를 가리면 흐려지기" 계산에 끼지 않게 합니다.
 */
function PhotoWindowGlow({ position, rotation }: { position: [number, number, number]; rotation: number }) {
  const wins = typeof window !== "undefined" ? window.__photoWin : undefined;
  if (!wins?.length) return null;
  return (
    <group position={position} rotation={[0, rotation, 0]} scale={HOUSE_SCALE}>
      {wins.map((w, i) => (
        <group key={i} position={[w.x, w.y, w.z]} rotation={[0, w.ry, 0]}>
          <mesh>
            <planeGeometry args={[w.w, w.h]} />
            <meshBasicMaterial color={WINDOW_GLOW} toneMapped={false} />
          </mesh>
          {/* 창 둘레로 번지는 빛 */}
          <sprite position={[0, 0, 0.05]} scale={[w.w * 3.2, w.h * 3.2, 1]}>
            <spriteMaterial map={softDot()} color="#ffa04a" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}
