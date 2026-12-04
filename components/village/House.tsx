"use client";

// 주민 한 명의 집입니다. Kenney 통나무집 부품(벽·창문·지붕)을 레고처럼 조립한 모양입니다.
// ⚡ 부품 21개를 하나씩 그리지 않고, 미리 2덩어리(벽 / 지붕·기둥)로 합쳐 둔 모양을 씁니다 (houseGeometry.ts)
//
// 이 집이 카메라와 캐릭터 사이를 가리면 반투명해집니다. (11.25 사용자 요청)
// 캐릭터와 집 뒤쪽 우체통이 지붕에 가려 보이지 않던 문제를 막습니다.

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { softDot } from "./particles";
import { useHouseParts } from "./houseGeometry";
import { emitSparkle } from "./reveal";
import { PLAYER_OBJECT_NAME } from "./FollowCamera";
import { skipShowThrough } from "./showThrough";
import { isOccludingShape } from "@/lib/village/occlusion";
import { UPPER_STORY, isTwoStory } from "@/lib/guest/houseLooks";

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

/** 화면 위 점 8개를 담을 그릇 (매 장면 새로 만들지 않고 값만 바꿔 씁니다) */
const makePts = () => Array.from({ length: 8 }, () => ({ x: 0, y: 0 }));
/**
 * 화면 위 캐릭터 윤곽 점 8개 (12.4 집 경량화 ④)
 * 💡 모든 집이 같은 캐릭터를 보므로, 한 장면에 한 번만 계산해 집 20채가 같이 씁니다 (stamp = 그 장면의 시각)
 */
const playerShape = { stamp: -1, pts: makePts() };
const shapeTemp = new THREE.Vector3();
function playerPtsAt(camera: THREE.Camera, p: THREE.Object3D, stamp: number) {
  if (playerShape.stamp === stamp) return playerShape.pts;
  const { radius: r, height: h } = PLAYER_BOX;
  for (let i = 0; i < 8; i++) {
    shapeTemp.set(p.position.x + (i & 1 ? r : -r), i & 2 ? h : 0, p.position.z + (i & 4 ? r : -r)).project(camera);
    playerShape.pts[i].x = shapeTemp.x;
    playerShape.pts[i].y = shapeTemp.y;
  }
  playerShape.stamp = stamp;
  return playerShape.pts;
}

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
  /** 마을 밖 편지로 바뀐 집 단계 (0~5, 안 B 12.3). 0이면 지금까지와 똑같이 그립니다. 꾸밈은 GuestHouseDecor가 그리고, 여기서는 단계가 오를 때 통 튀기만 합니다 */
  guestLevel?: number;
}

/** 단계가 오를 때 집이 통 튀는 시간(초)과 높이 배율 */
const BOUNCE_SECONDS = 0.6;
const BOUNCE_AMOUNT = 0.12;
/** 2층집이 되는 순간 집이 아래에서 솟아오르는 시간(초). 1층 높이(절반)에서 시작해 살짝 넘쳤다가 제자리로 */
const RISE_SECONDS = 1.1;

/** 솟아오르기 시작 높이 = 1층집 높이 ÷ 2층집 높이 (지붕 꼭대기 기준 대략) */
const RISE_FROM = 2.3 / (2.3 + UPPER_STORY);

/**
 * 2층집의 고급 원목 색: 짙은 호두나무(월넛). 12.4 사용자 확정 (오크·체리 시안 중 월넛)
 * 💡 집 벽은 그림(색 팔레트) 위에 색을 곱해 칠합니다. 2층집은 집마다 다른 파스텔색 대신 이 원목 색을 씁니다
 */
const WALNUT = "#a7826d";

/**
 * 원목 결 재질: 통나무 벽에 가는 나뭇결 줄무늬와 은은한 니스 광택을 더합니다 (그림 파일 없이, 그래픽 카드에서 계산)
 * 💡 통나무가 가로로 누워 있어서, 높이(y)를 따라 촘촘한 결 줄을 긋고 가로 위치로 결을 살짝 물결치게 합니다
 */
function woodMaterial(base: THREE.MeshStandardMaterial, tone: string): THREE.MeshStandardMaterial {
  const m = base.clone();
  m.color.set(tone);
  m.roughness = 0.55; // 니스 칠한 듯 은은한 광택 (원래 1 = 무광)
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWoodPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWoodPos = position;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWoodPos;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      float wave = sin(vWoodPos.x * 6.0 + sin(vWoodPos.z * 4.0) * 1.4) + sin(vWoodPos.z * 5.3 + vWoodPos.x * 1.9);
      float ring = fract(vWoodPos.y * 26.0 + wave * 0.35);
      float grain = smoothstep(0.0, 0.45, ring) * smoothstep(1.0, 0.55, ring);
      float knot = sin(vWoodPos.x * 2.3 + vWoodPos.z * 3.1) * 0.5 + 0.5;
      diffuseColor.rgb *= mix(0.84, 1.05, grain) * mix(0.94, 1.03, knot);`,
    );
  };
  m.customProgramCacheKey = () => "house-wood-grain";
  return m;
}

/** 살짝 넘쳤다 돌아오는 움직임 (0 → 1) */
function easeOutBack(t: number): number {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}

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
  const temp = useRef({ v: new THREE.Vector3(), center: new THREE.Vector3(), pts: makePts() });

  // 합쳐 둔 집 모양 (모든 집이 같이 씀)
  const parts = useHouseParts();
  // 4단계부터는 2층집 모양 (12.4 사용자 선택 Ⓐ)
  const tall = isTwoStory(guestLevel);
  const geometry = tall ? { wall: parts.tallWall, other: parts.tallOther } : { wall: parts.wall, other: parts.other };
  // 이 집만의 재질 2개: 벽(집 색) / 지붕·기둥(원래 색). 그리는 순서는 아래 mesh에서 지정합니다
  // 4단계 2층집은 벽을 고급 원목(결 + 니스 광택)으로 바꿉니다 (12.4)
  const own = useMemo(() => {
    if (tall) return { wall: woodMaterial(parts.material, WALNUT), other: parts.material.clone() };
    const wall = parts.material.clone();
    wall.color.set(wallColor);
    return { wall, other: parts.material.clone() };
  }, [parts, wallColor, tall]);
  useEffect(() => () => Object.values(own).forEach((m) => m.dispose()), [own]);
  // 단계가 오르면 집이 한 번 통 튀고 반짝임이 터집니다 (실시간 업그레이드 연출)
  const shownLevel = useRef(guestLevel);
  const bounceStart = useRef<number | null>(null);
  // 2층집이 되는 순간: 통 튀기 대신 아래에서 한 층 솟아오르기
  const riseStart = useRef<number | null>(null);
  useEffect(() => {
    if (guestLevel > shownLevel.current) {
      if (isTwoStory(guestLevel) && !isTwoStory(shownLevel.current)) riseStart.current = -1;
      else bounceStart.current = -1;
    }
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
  }, [own, parts, tall]);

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
    // 2층집이 된 직후: 1층 높이에서 시작해 위로 쑥 솟아오릅니다 (집 높이만 늘렸다 되돌림, 모양은 이미 2층집)
    if (g && riseStart.current !== null) {
      if (riseStart.current < 0) {
        riseStart.current = clock.elapsedTime;
        emitSparkle(g.localToWorld(sparkleAt.set(0, 3.2, 0)), 3.2);
      }
      const t = Math.min(1, (clock.elapsedTime - riseStart.current) / RISE_SECONDS);
      g.scale.set(HOUSE_SCALE, HOUSE_SCALE * (RISE_FROM + (1 - RISE_FROM) * easeOutBack(t)), HOUSE_SCALE);
      if (t >= 1) riseStart.current = null;
    }
    // 캐릭터는 한 번 찾아 두고 재사용합니다 (매 프레임 장면 전체를 뒤지지 않게)
    if (!player.current) player.current = scene.getObjectByName(PLAYER_OBJECT_NAME) ?? null;
    const p = player.current;
    if (!g || !p || corners.current.length === 0) return;
    const { v, center, pts: housePts } = temp.current;

    // 0단계(가장 빠름): 집이 캐릭터보다 카메라에서 멀면 가릴 수 없습니다 (isOccludingShape의 첫 검사와 같은 조건)
    //   → 화면 좌표 계산을 건너뜁니다. 캐릭터 뒤쪽 집 대부분이 여기서 끝납니다 (12.4 집 경량화 ④)
    g.getWorldPosition(center);
    const houseDistance = camera.position.distanceTo(center);
    const playerDistance = camera.position.distanceTo(p.position);
    let hiding = false;
    if (houseDistance < playerDistance) {
      // 화면 위 집의 꼭짓점들 (그릇은 재사용)
      corners.current.forEach((c, i) => {
        v.copy(c).applyMatrix4(g.matrixWorld).project(camera);
        housePts[i].x = v.x;
        housePts[i].y = v.y;
      });
      // 1단계(빠름): 화면에서 집 윤곽과 캐릭터 윤곽이 겹치는지 대충 확인
      // 2단계(정확): 겹칠 때만 카메라→캐릭터 몸으로 시선을 쏴서 실제로 집에 부딪히는지 확인
      hiding =
        isOccludingShape(housePts, playerPtsAt(camera, p, clock.elapsedTime), houseDistance, playerDistance) &&
        rayHitsHouse(camera, p.position, houseMeshes.current, v);
    }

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
        <mesh geometry={geometry.wall} material={own.wall} renderOrder={RENDER_ORDER.COLOR} />
        <mesh geometry={geometry.other} material={own.other} renderOrder={RENDER_ORDER.COLOR} />
      </group>
      <PhotoWindowGlow position={position} rotation={rotation} />
    </>
  );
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
