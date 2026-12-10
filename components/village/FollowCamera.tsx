"use client";

// 캐릭터를 부드럽게 따라다니는 카메라입니다. (OrbitControls는 쓰지 않아서 탭 걷기와 충돌하지 않음)
// - 평소: 캐릭터 뒤쪽 위에서 약 28도(낮고 넓게)로 내려다봅니다.
// - treeView가 true면: 트리 전체(뿌리부터 꼭대기까지)가 한 화면에 들어오는 자리로 이동합니다.
// - dressView가 true면: 꾸미기 중. 캐릭터 정면 가까이로 다가가 캐릭터를 화면 위쪽 절반에 크게 보여 줍니다 (12.10 E2)

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PLAYER_START, TREE_HEIGHT } from "@/lib/village/layout";

/** 카메라 시야각(세로, 도) */
export const CAMERA_FOV = 50;
/** 평소 카메라가 수평선보다 몇 도 위에서 내려다보는지 */
const FOLLOW_PITCH_DEG = 30;
/**
 * 평소 카메라와 캐릭터 사이 거리.
 * 터치로 걸어 다니기 좋게 캐릭터 가까이 확대했습니다 (11.25 사용자 요청: 40 → 26).
 * 트리 윗부분이 잘려도 괜찮음 — 전체는 "트리 전체 보기" 버튼으로 봅니다
 */
const FOLLOW_DISTANCE = 26;
/** 바라보는 점을 캐릭터보다 트리 쪽(뒤)·위로 옮기는 정도. 캐릭터가 화면 아래쪽에, 트리가 위쪽에 자리 잡습니다 */
const LOOK_OFFSET = { y: 3, z: -2 };
/** 트리 전체 보기: 수평선 위 각도와 거리 */
const TREE_VIEW_PITCH_DEG = 10;
const TREE_VIEW_DISTANCE = 44;
/**
 * 따라가는 빠르기 (클수록 빨리 따라옴)
 * 걷는 동안 카메라가 뒤처지는 거리 ≈ 걷는 빠르기(초당 4.5칸) ÷ 이 값
 * - 3: 약 1.5칸 뒤처짐 → 12.2 "조금만 더 빨리 따라오게" 요청으로 4.5(약 1칸)로 올림
 */
const FOLLOW_SPEED = 4.5;

/**
 * 꾸미기 보기 (12.10 E2): 캐릭터 발 기준으로 카메라를 둘 자리와 바라볼 점.
 * 캐릭터 정면에서 살짝 왼쪽 위(입체감) — 캐릭터는 이 카메라 쪽으로 몸을 돌립니다(Player.tsx).
 * 바라보는 점을 발보다 아래로 두어, 캐릭터가 화면 위쪽 절반(아래 절반은 고르기 화면)에 서게 합니다.
 * 💡 /start의 10단계 트리 배경 사진(StartDressScene.tsx)도 이 값으로 찍었습니다. 바꾸면 사진도 다시 찍어야 합니다
 */
export const DRESS_CAM = { offset: [-2.1, 1.9, 6.1] as const, look: [0, 0.1, 0] as const };
/** 꾸미기 보기에서 캐릭터가 서 있는 쪽 방향(라디안): 카메라 쪽 */
export const DRESS_FACING = Math.atan2(DRESS_CAM.offset[0], DRESS_CAM.offset[2]);
/** 짧은 화면(아이폰 SE 등)에서는 고르기 화면이 차지하는 비율이 커서, 바라보는 점을 이만큼 더 내려 캐릭터를 위로 올립니다 */
const DRESS_SHORT_SCREEN = 740;
const DRESS_SHORT_DROP = 0.55;

/** 장면 안의 캐릭터를 찾을 때 쓰는 이름 (Player.tsx와 같은 값) */
export const PLAYER_OBJECT_NAME = "player";

/**
 * 장면에서 캐릭터를 찾습니다. 한 번 찾으면 기억해 두고(cache), 캐릭터가 장면에서 빠졌을 때만 다시 찾습니다.
 * ⚡ 매 장면마다 마을 전체(나무·장식·집 수백 개)를 뒤지면 그것만으로 CPU 시간이 꽤 들어서 이렇게 합니다. (11.30 측정: 전체의 약 8%)
 */
export function findPlayer(scene: THREE.Object3D, cache: { current: THREE.Object3D | null }): THREE.Object3D | null {
  const known = cache.current;
  if (known && known.parent) return known;
  cache.current = scene.getObjectByName(PLAYER_OBJECT_NAME) ?? null;
  return cache.current;
}

interface FollowCameraProps {
  /** true면 트리 전체 보기 자리로 이동 */
  treeView?: boolean;
  /** true면 꾸미기 보기 자리로 이동 (트리 전체 보기보다 먼저) */
  dressView?: boolean;
}

export function FollowCamera({ treeView = false, dressView = false }: FollowCameraProps) {
  // 지금 카메라가 바라보는 점 (부드럽게 움직이는 값)
  const look = useRef(new THREE.Vector3(PLAYER_START.x, 1, PLAYER_START.z));
  const started = useRef(false);
  const goalPos = useRef(new THREE.Vector3());
  const goalLook = useRef(new THREE.Vector3());
  const playerRef = useRef<THREE.Object3D | null>(null);

  // 우선순위 -1: 다른 모든 useFrame(캐릭터·이름표·감정표현 효과)보다 먼저 카메라를 옮깁니다
  useFrame(({ camera, scene, size }, delta) => {
    const player = findPlayer(scene, playerRef);
    const playerPos = player ? player.position : new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);

    // 목표 자리 계산
    if (dressView) {
      const drop = size.height < DRESS_SHORT_SCREEN ? DRESS_SHORT_DROP : 0;
      goalLook.current.set(playerPos.x + DRESS_CAM.look[0], playerPos.y + DRESS_CAM.look[1] - drop, playerPos.z + DRESS_CAM.look[2]);
      goalPos.current.set(playerPos.x + DRESS_CAM.offset[0], playerPos.y + DRESS_CAM.offset[1], playerPos.z + DRESS_CAM.offset[2]);
    } else if (treeView) {
      const pitch = THREE.MathUtils.degToRad(TREE_VIEW_PITCH_DEG);
      goalLook.current.set(0, TREE_HEIGHT * 0.5, 0);
      goalPos.current.set(
        0,
        goalLook.current.y + Math.sin(pitch) * TREE_VIEW_DISTANCE,
        Math.cos(pitch) * TREE_VIEW_DISTANCE,
      );
    } else {
      const pitch = THREE.MathUtils.degToRad(FOLLOW_PITCH_DEG);
      goalLook.current.set(playerPos.x, LOOK_OFFSET.y, playerPos.z + LOOK_OFFSET.z);
      goalPos.current.set(
        playerPos.x,
        goalLook.current.y + Math.sin(pitch) * FOLLOW_DISTANCE,
        goalLook.current.z + Math.cos(pitch) * FOLLOW_DISTANCE,
      );
    }

    // 처음 한 번은 바로 그 자리에 놓고, 그 뒤로는 조금씩 다가갑니다 (lerp)
    const t = started.current ? 1 - Math.exp(-FOLLOW_SPEED * delta) : 1;
    started.current = true;
    camera.position.lerp(goalPos.current, t);
    look.current.lerp(goalLook.current, t);
    camera.lookAt(look.current);
    // 💡 카메라의 "화면 계산용 행렬"은 원래 그리는 순간에야 새로 계산됩니다.
    //    여기서 바로 갱신해야, 이어서 머리 위 배지·효과·이름표 자리를 계산하는 코드가 "이번 장면" 카메라로 계산합니다.
    //    (12.2: 안 하면 한 장면 늦은 카메라로 계산돼, 카메라가 따라오는 동안 배지가 떨려 보였음)
    camera.updateMatrixWorld();
  }, -1);

  return null;
}
