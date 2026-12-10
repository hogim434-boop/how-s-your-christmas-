"use client";

// 캐릭터 뒤를 따라다니는 펫 (12.10, 모델: scripts/blender/make_pets.py → pets.glb)
//
// 💡 따라다니는 방법 (12.10 실제 게임 조사 뒤 다듬음: Minecraft 늑대·Enter the Gungeon 동료·"도착" 조종 방식)
//  1) 목표 자리: 캐릭터와 펫 사이에 보이지 않는 줄(FOLLOW_GAP)이 있어, 캐릭터가 걸어가면 줄 끝(anchor)이 끌려옵니다.
//     목표 = 줄 끝에서 화면 오른쪽으로 조금 비켜선 자리. → 펫은 늘 캐릭터가 지나온 길 뒤쪽에 섭니다.
//  2) 반 박자 늦은 출발: 목표가 START_DISTANCE만큼 멀어져야 걷기 시작합니다 (주인이 조금 움직일 때마다 움찔하지 않게).
//  3) 따라가기: 목표가 움직이는 빠르기를 그대로 따라가고, 벌어진 거리는 "멈출 수 있는 빠르기"로 좁힙니다.
//     → 걷는 동안에도 거리가 늘어나지 않고(고무줄 느낌 없음), 뒤처지면 잠깐 더 빨리 종종 달려 따라잡습니다.
//  4) 멈추기: 브레이크를 일정하게 밟듯 멈춥니다 → 멈출 때 질질 끌리지 않습니다.
//
// 💡 다리 (통통 뛰기는 12.10 사용자 요청으로 없앰): 모델의 다리 점마다 "어느 다리 묶음인지"와 골반 자리가
//    적혀 있고(make_pets.py의 _LEG), 그래픽 칩이 그 점만 골반을 축으로 앞뒤로 돌립니다.
//    다리 빠르기는 몸이 가는 빠르기에서 계산해서 발이 땅 위에서 미끄러지지 않습니다. 빠를수록 보폭도 커집니다.
// 💡 숨쉬기·꼬리: 그래픽 칩이 "시계" 값 하나로 알아서 계산합니다 (서 있을 때 숨쉬기, 꼬리는 늘 살랑살랑, 서 있을 땐 더 신나게).
//
// ⚡ 가볍게 그리기
//  - 12.11: 펫 다섯 종류를 BatchedMesh 하나에 담습니다. 종류가 섞여 있어도, 30명이 펫을 데리고 있어도 그리기 명령은 1번입니다.
//    (다섯 종류가 재질 하나를 함께 쓰고 모양만 달라서 가능합니다. 예전엔 종류마다 InstancedMesh라 최대 5번)
//    펫마다 다른 걸음 값(걸음 위치·다리 폭)은 작은 그림(DataTexture) 한 줄에 적어 두고, 그래픽 칩이 "몇 번째 펫인지"로 읽습니다.
//  - 펫 한 마리는 삼각형 약 1,200~1,600개, 그림(텍스처)·뼈대 없이 점에 칠한 색만 씁니다.
//  - 펫을 데리고 있는 사람이 없으면 이 부품 자체를 그리지 않아(VillageScene.tsx) 모델 파일도 받지 않습니다.
//  - 계산은 매 장면 펫마다 숫자 몇 개뿐입니다. 다른 주민의 캐릭터는 이름으로 찾아 두고 다시 찾지 않습니다.
//  - 숨쉬기·꼬리는 CPU가 펫마다 계산하지 않고, 모두가 함께 쓰는 시계 값 하나만 넘깁니다.

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { MAX_REMOTE_AVATARS } from "@/lib/village/liveProtocol";
import { useRemoteIds, type RemoteStore } from "@/lib/village/remoteStore";
import { PET_KEYS, PET_MODEL_URL, PET_SIZE, type PetKey } from "@/lib/character/pets";
import { CHIBI_NIGHT_GLOW, CHIBI_SCALE, GLOW_EMISSIVE, GLOW_PARS } from "./chibiModel";
import { DRESS_FACING } from "./FollowCamera";
import { dressPetSpot } from "./petDressSpot";
import { useNight } from "./nightContext";
import { softDot } from "./particles";
import { NO_SHADOW_CAST, PLAYER_SCALE } from "./Player";
import { markShowThrough } from "./showThrough";

/** 펫을 데리고 있는 캐릭터 한 명 */
export type PetOwner = {
  /** 다른 주민의 id. 내 캐릭터면 null */
  id: string | null;
  /** 장면에서 그 캐릭터를 찾을 이름 (내 캐릭터 "player", 다른 주민 "remote:<id>") */
  objectName: string;
  kind: PetKey;
};

/** 캐릭터와 펫 사이 줄 길이 (캐릭터 발에서 펫 발까지). 캐릭터 키가 약 2.1이라 반 걸음쯤 뒤입니다 */
const FOLLOW_GAP = 1.4;
/**
 * 줄 끝에서 옆으로 비켜서는 거리.
 * 💡 정확히 뒤에만 서면 펫이 캐릭터 몸에 가려지기 쉬워서 옆으로 비켜섭니다 (12.10 확인).
 *    방향은 "캐릭터가 걸어온 길의 옆, 그중 카메라에 가까운 쪽"입니다.
 *    처음에는 화면 오른쪽으로 고정했더니, 왼쪽으로 걷다 멈추면 멀찍이 서고 오른쪽으로 걷다 멈추면
 *    캐릭터 몸 뒤에 겹쳐 서는 차이가 생겼습니다 (12.10 사용자 확인). 지금은 왼쪽·오른쪽이 거울처럼 같습니다.
 */
const SIDE_STEP = 0.8;
/**
 * 양옆이 카메라와 거리가 비슷하면(위·아래로 걸을 때) 펫이 지금 있는 쪽을 그대로 씁니다.
 * 이 값보다 한쪽이 확실히 카메라에 가까울 때만 그쪽으로 바꿉니다 (왔다 갔다 하지 않게)
 */
const SIDE_SWITCH = 0.35;
/** 목표가 이만큼 멀어져야 걷기 시작합니다 (Minecraft 늑대의 "따라가기 시작 거리"와 같은 생각) */
const START_DISTANCE = 0.45;
/**
 * 주인이 서 있을 때는 펫이 "주인에게서" 이만큼 넘게 떨어져 있을 때만 다시 걷습니다.
 * 그보다 가까우면 멈춘 그 자리에 그대로 있습니다 (제자리를 찾아 되돌아가지 않게, 12.10 사용자 요청)
 */
const IDLE_LEASH = FOLLOW_GAP + SIDE_STEP + 0.6;
/** 목표에 이만큼 가까워지고 목표도 서 있으면 멈춥니다 */
const STOP_DISTANCE = 0.04;
/** 가장 빠른 빠르기 (캐릭터 4.5보다 조금 빨라야 뒤처졌을 때 따라잡습니다. Gungeon의 "따라잡기 빠르기") */
const MAX_SPEED = 6.5;
/** 빨라지고 느려지는 정도 (1초에 바꿀 수 있는 빠르기) */
const ACCEL = 18;
/** 목표를 지나쳤을 때 브레이크 세기 (세게 밟아 주인 몸에 너무 다가가지 않게) */
const PASS_BRAKE = 32;
/** 목표에 다가갈 때 브레이크 세기 (클수록 늦게까지 빠르게 오다가 짧게 멈춤) */
const BRAKE = 9;
/** 목표 바로 앞(약 0.2칸 안)에서는 거리에 비례해 부드럽게 다가갑니다 (떨림 방지) */
const NEAR_GAIN = 10;
/** 이보다 멀어지면(순간 이동·다시 접속) 쫓아가지 않고 바로 뒤에 세웁니다 */
const SNAP_DISTANCE = 8;
/**
 * 다리를 흔드는 폭 (라디안): 천천히 걸을 때 ~ 종종 달릴 때. 그 사이는 빠르기에 따라 섞습니다.
 * RUN_FROM ~ RUN_TO 빠르기 사이에서 걷기 폭 → 달리기 폭으로 바뀝니다
 */
const WALK_SWING = 0.45;
const RUN_SWING = 1.0;
const RUN_FROM = 1.5;
const RUN_TO = 4;
/**
 * 다리 흔드는 빠르기 상한 (1초에 도는 각도). 다리가 짧아 발이 미끄러지지 않으려면 아주 빨라야 하는데,
 * 너무 빠르면 다리가 바쁘게 떨려 보여서 여기서 멈춥니다.
 * 12.10: 36(1초에 약 5.7번 왕복)은 "너무 빠르다"는 사용자 의견으로 20(약 3.2번)으로 낮춤.
 * 대신 달릴 때 보폭(RUN_SWING)을 키워 미끄러짐을 약 2배로 막았습니다 (처음 3.8배)
 */
const MAX_STRIDE_RATE = 20;
/** 걷기 ↔ 서 있기를 바꾸는 빠르기 (클수록 빨리 바뀜) */
const WALK_BLEND_RATE = 10;
/**
 * 종류별 다리 길이 (모델 안 단위, 골반에서 발까지). 다리 빠르기 계산에 씁니다.
 * 펭귄은 발목만 들썩여서 실제 보폭이 거의 없으므로, 뒤뚱거리는 박자가 보기 좋게 길이를 정했습니다
 */
const LEG_LENGTH: Record<PetKey, number> = { dog: 0.09, cat: 0.09, rabbit: 0.086, penguin: 0.12, reindeer: 0.094 };
/** 펭귄이 뒤뚱거리며 몸을 좌우로 기울이는 각도 (라디안) */
const PENGUIN_WADDLE = 0.14;
/** 몸을 돌리는 빠르기 (걸을 때 / 멈춰서 캐릭터 쪽을 볼 때) */
const TURN_RATE_MOVING = 10;
const TURN_RATE_IDLE = 3;
/** 한 번에 그릴 수 있는 펫 수: 다른 주민 상한(30) + 나 + 여유 */
const CAPACITY = MAX_REMOTE_AVATARS + 1 + 4;
/** 밤 발밑 그림자 (캐릭터보다 작게) */
const SHADOW_SIZE = 0.8 * PET_SIZE;
const SHADOW_Y = 0.06;

/** 펫 한 마리의 움직임 상태 (React 상태가 아니라 매 장면 직접 읽고 씁니다) */
type PetState = {
  /** 줄 끝 자리 */
  ax: number;
  az: number;
  /** 지난 장면의 목표 자리 (목표가 움직이는 빠르기를 구하는 데 씀) */
  tx: number;
  tz: number;
  /** 펫 자리와 움직이는 빠르기(속도) */
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** 따라가는 중인지 (출발·멈춤을 서로 다른 거리로 정해 움찔거리지 않게) */
  following: boolean;
  /** 길의 어느 옆에 서는지 (+1 / -1) */
  side: number;
  rotY: number;
  /** 걸음 위치(라디안), 걷는 정도(0~1), 지금 다리 흔드는 폭 */
  phase: number;
  amount: number;
  swing: number;
};

// 계산용 임시 값 (매 장면 새로 만들지 않게 하나씩만 만들어 재사용합니다)
const MATRIX = new THREE.Matrix4();
const POSITION = new THREE.Vector3();
const QUATERNION = new THREE.Quaternion();
const SCALE = new THREE.Vector3().setScalar(CHIBI_SCALE * PLAYER_SCALE * PET_SIZE);
const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const ROLL = new THREE.Quaternion();
const SHADOW_MATRIX = new THREE.Matrix4();
/** 화면 오른쪽 방향, 카메라 쪽 방향 (땅 위, 길이 1). 매 장면 카메라에서 구합니다 */
const SIDE = { x: 1, z: 0 };
const TOWARD_CAMERA = { x: 0, z: 1 };

// 셰이더(그래픽 장치에서 도는 작은 프로그램)에 끼워 넣는 조각
//  _leg  = (묶음: 다리 +1/-1, 꼬리 2, 몸 0 / 축 높이 / 축 앞뒤)  ← 모델 파일에 들어 있음
//  aWalk = (걸음 위치, 다리 흔드는 폭)                          ← 펫마다 매 장면 uPetWalk 그림의 "몇 번째 펫" 칸에 적음
//  uTime = 시계 (초)                                            ← 모두 함께 하나
//  몇 번째 펫인지 = getIndirectIndex(gl_DrawID): BatchedMesh가 그리는 순서 → 펫 번호로 바꿔 주는 three.js 함수
//  펫마다 숨쉬기·꼬리 박자를 조금씩 다르게: 그 펫 번호를 씁니다
const LEG_PARS = /* glsl */ `
attribute vec3 _leg;
uniform highp sampler2D uPetWalk;
uniform float uTime;
`;
const LEG_POSITION = /* glsl */ `
{
  float petIndex = getIndirectIndex( gl_DrawID );
  vec2 aWalk = texelFetch( uPetWalk, ivec2( int( petIndex ), 0 ), 0 ).xy;
  float petSeed = petIndex * 1.7;
  // 서 있는 정도 (다리를 흔들지 않을수록 1)
  float petIdle = 1.0 - clamp( aWalk.y / 0.3, 0.0, 1.0 );
  if ( abs( _leg.x ) < 1.5 && _leg.x != 0.0 ) {
    // 다리: 골반을 축으로 앞뒤로
    float legAngle = sin( aWalk.x ) * _leg.x * aWalk.y;
    vec2 fromHip = transformed.yz - _leg.yz;
    float c = cos( legAngle );
    float s = sin( legAngle );
    transformed.yz = _leg.yz + vec2( c * fromHip.x - s * fromHip.y, s * fromHip.x + c * fromHip.y );
  } else if ( _leg.x > 1.5 ) {
    // 꼬리: 뿌리를 축으로 좌우로 살랑살랑 (서 있을 땐 더 빠르고 크게)
    float wag = sin( uTime * mix( 7.0, 12.0, petIdle ) + petSeed ) * mix( 0.2, 0.4, petIdle );
    vec2 fromRoot = vec2( transformed.x, transformed.z - _leg.z );
    float c = cos( wag );
    float s = sin( wag );
    transformed.xz = vec2( c * fromRoot.x + s * fromRoot.y, -s * fromRoot.x + c * fromRoot.y + _leg.z );
  }
  // 숨쉬기: 서 있을 때만 발바닥을 기준으로 아주 살짝 부풀었다 줄어듭니다
  float breath = sin( uTime * 2.6 + petSeed ) * petIdle;
  transformed.y *= 1.0 + breath * 0.022;
  transformed.xz *= 1.0 - breath * 0.011;
}
`;

interface PetsProps {
  owners: readonly PetOwner[];
  /** 다른 주민 보관함: 지금 접속해 있는 주민의 펫만 그립니다 */
  remoteStore: RemoteStore;
  /** 땅 높이 (캐릭터와 같은 함수) */
  heightAt: (x: number, z: number) => number;
  /** 꾸미기 중이면 내 펫을 캐릭터 옆 정해진 자리에 세웁니다 (12.11) */
  dressView?: boolean;
}

export function Pets({ owners, remoteStore, heightAt, dressView = false }: PetsProps) {
  const night = useNight();
  const scene = useThree((s) => s.scene);
  const { scene: model } = useGLTF(PET_MODEL_URL);
  const onlineIds = useRemoteIds(remoteStore);

  // 다섯 종류를 모두 담은 "한 번에 그리기" 묶음 (아래 PetBatch). 모델이 바뀔 때만 새로 만듭니다
  const pets = useMemo(() => new PetBatch(model), [model]);
  useEffect(() => {
    // 정리를 한 박자 미룹니다: 개발 모드가 붙였다 뗐다 다시 붙일 때 이미 정리된 묶음을 쓰지 않게 (KitBatch.tsx와 같은 방법)
    clearTimeout(pendingDispose.get(pets));
    return () => {
      pendingDispose.set(
        pets,
        setTimeout(() => pets.dispose()),
      );
    };
  }, [pets]);
  useEffect(() => pets.setNight(night), [pets, night]);
  const shadows = useRef<THREE.InstancedMesh>(null);
  const shadowGeometry = useMemo(() => new THREE.PlaneGeometry(SHADOW_SIZE, SHADOW_SIZE).rotateX(-Math.PI / 2), []);
  useEffect(() => () => shadowGeometry.dispose(), [shadowGeometry]);

  // 지금 그릴 펫: 내 펫 + 접속해 있는 주민의 펫
  const visibleOwners = useMemo(() => {
    const online = new Set(onlineIds);
    return owners.filter((o) => o.id === null || online.has(o.id));
  }, [owners, onlineIds]);

  // 펫마다 움직임 상태, 캐릭터 물체 (이름으로 한 번 찾아 두고, 장면에서 빠지면 다시 찾습니다)
  const states = useRef(new Map<string, PetState>());
  const found = useRef(new Map<string, THREE.Object3D>());
  // 찾지 못한 캐릭터가 있을 때만, 그것도 20장면에 한 번만 장면을 훑습니다 (다른 주민은 한 장면에 한 명씩 나타나서)
  const lookupWait = useRef(0);

  useFrame(({ camera }, rawDelta) => {
    // 탭을 다녀오는 등 오래 멈췄던 장면은 한 번에 크게 움직이지 않게 자릅니다
    const delta = Math.min(rawDelta, 0.1);
    pets.tick(delta);
    let petCount = 0;
    let shadowCount = 0;
    // 화면 오른쪽 방향 = 카메라의 오른쪽(가로축)을 땅에 눕힌 것
    const e = camera.matrixWorld.elements;
    const sideLen = Math.hypot(e[0], e[2]) || 1;
    SIDE.x = e[0] / sideLen;
    SIDE.z = e[2] / sideLen;
    // 카메라 쪽 방향 = 카메라의 뒤쪽(깊이 축)을 땅에 눕힌 것
    const backLen = Math.hypot(e[8], e[10]) || 1;
    TOWARD_CAMERA.x = e[8] / backLen;
    TOWARD_CAMERA.z = e[10] / backLen;

    // 캐릭터 찾기
    const missing = visibleOwners.some((o) => {
      const obj = found.current.get(o.objectName);
      return !obj || !obj.parent;
    });
    if (missing && --lookupWait.current <= 0) {
      lookupWait.current = 20;
      for (const o of visibleOwners) {
        const obj = scene.getObjectByName(o.objectName);
        if (obj) found.current.set(o.objectName, obj);
        else found.current.delete(o.objectName);
      }
    }

    for (const o of visibleOwners) {
      const owner = found.current.get(o.objectName);
      if (!owner || !owner.parent) continue;
      const ox = owner.position.x;
      const oz = owner.position.z;
      let s = states.current.get(o.objectName);
      if (!s || Math.hypot(s.x - ox, s.z - oz) > SNAP_DISTANCE) {
        // 처음이거나 너무 멀어짐: 캐릭터가 보는 방향의 바로 뒤에 세웁니다 (캐릭터는 +Z가 앞)
        const bx = ox - Math.sin(owner.rotation.y) * FOLLOW_GAP;
        const bz = oz - Math.cos(owner.rotation.y) * FOLLOW_GAP;
        const x = bx + SIDE.x * SIDE_STEP;
        const z = bz + SIDE.z * SIDE_STEP;
        s = { ax: bx, az: bz, tx: x, tz: z, x, z, vx: 0, vz: 0, following: false, side: 1, rotY: owner.rotation.y, phase: 0, amount: 0, swing: 0 };
        states.current.set(o.objectName, s);
      }
      if (dressView && o.id === null) {
        // 꾸미기: 캐릭터 옆 정해진 자리에 서서 캐릭터와 같은 쪽(카메라 쪽)을 봅니다. 다리는 멈춤
        // (꾸미기를 닫으면 이 자리에서부터 평소처럼 따라 걷습니다)
        placeForDress(s, ox, oz);
      } else {
        followOwner(s, ox, oz, TOWARD_CAMERA.x, TOWARD_CAMERA.z, LEG_LENGTH[o.kind] * CHIBI_SCALE * PLAYER_SCALE * PET_SIZE, delta);
      }

      const kind = o.kind;
      if (petCount < CAPACITY) {
        POSITION.set(s.x, heightAt(s.x, s.z), s.z);
        QUATERNION.setFromAxisAngle(UP, s.rotY);
        // 펭귄: 발을 번갈아 내딛을 때마다 몸을 좌우로 기울여 뒤뚱뒤뚱
        if (kind === "penguin") QUATERNION.multiply(ROLL.setFromAxisAngle(FORWARD, Math.sin(s.phase) * PENGUIN_WADDLE * s.amount));
        MATRIX.compose(POSITION, QUATERNION, SCALE);
        pets.write(petCount++, kind, MATRIX, s.phase, s.swing);
      }
      const shadow = shadows.current;
      if (shadow && shadowCount < CAPACITY) {
        SHADOW_MATRIX.makeTranslation(s.x, heightAt(s.x, s.z) + SHADOW_Y, s.z);
        shadow.setMatrixAt(shadowCount++, SHADOW_MATRIX);
      }
    }

    pets.finish(petCount);
    if (shadows.current) {
      shadows.current.count = shadowCount;
      shadows.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    // 그림자를 따로 만들지 않습니다 (캐릭터처럼 밤에만 발밑 둥근 그림자로 대신, ShadowFlags.tsx)
    <group userData={NO_SHADOW_CAST}>
      <primitive object={pets.mesh} />
      {night && (
        <instancedMesh ref={shadows} args={[shadowGeometry, undefined, CAPACITY]} count={0} renderOrder={2} frustumCulled={false}>
          <meshBasicMaterial map={softDot()} color="#0b1030" transparent opacity={0.5} depthWrite={false} />
        </instancedMesh>
      )}
    </group>
  );
}

/** 정리(dispose)를 미뤄 둔 묶음 */
const pendingDispose = new WeakMap<PetBatch, ReturnType<typeof setTimeout>>();

/**
 * 펫 다섯 종류를 BatchedMesh 하나로 그리는 묶음 (12.11).
 * 💡 모양 자료(점 자리·색·다리 표시 _leg)는 처음에 묶음 안으로 한 번 복사되고,
 *    그다음부터는 펫마다 "칸 번호 + 자리 + 모양(종류) 번호"만 바꿉니다.
 *    칸은 지우지 않고, 펫이 줄면 숨겨 둡니다 (다시 늘면 그 칸을 그대로 씁니다).
 */
class PetBatch {
  readonly mesh: THREE.BatchedMesh;
  /** 종류 → 묶음 안 모양 번호 (모델에 없는 종류는 빠짐) */
  private readonly geometryIds: Partial<Record<PetKey, number>> = {};
  private readonly material: THREE.MeshStandardMaterial;
  /** 펫마다 걸음 값(걸음 위치, 다리 흔드는 폭)을 적는 한 줄짜리 그림: 가로 CAPACITY칸 × 세로 1칸, 칸마다 숫자 2개(RG) */
  private readonly walkTexture: THREE.DataTexture;
  private readonly walk: Float32Array;
  /** 셰이더에 넘기는 값 (밤 밝기, 시계, 걸음 값 그림) */
  private readonly uniforms: { uGlow: { value: number }; uTime: { value: number }; uPetWalk: { value: THREE.Texture } };
  /** 묶음 안에 만들어 둔 칸 수 */
  private slots = 0;

  constructor(model: THREE.Object3D) {
    this.walk = new Float32Array(CAPACITY * 2);
    this.walkTexture = new THREE.DataTexture(this.walk, CAPACITY, 1, THREE.RGFormat, THREE.FloatType);
    this.walkTexture.needsUpdate = true;
    const uniforms = { uGlow: { value: 0 }, uTime: { value: 0 }, uPetWalk: { value: this.walkTexture as THREE.Texture } };
    this.uniforms = uniforms;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    // 밤에는 캐릭터와 같은 만큼 자기 색을 스스로 밝힙니다 (chibiModel.ts의 setChibiNight와 같은 계산)
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uGlow = uniforms.uGlow;
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uPetWalk = uniforms.uPetWalk;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + GLOW_PARS)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + GLOW_EMISSIVE);
      // begin_vertex는 BatchedMesh의 batching_vertex 뒤에 오므로 getIndirectIndex를 쓸 수 있습니다
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + LEG_PARS)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + LEG_POSITION);
    };
    m.customProgramCacheKey = () => "pet-walk-batched";
    this.material = m;

    const sources = PET_KEYS.map((kind) => (model.getObjectByName(`pet_${kind}`) as THREE.Mesh | undefined)?.geometry);
    let vertices = 0;
    let indices = 0;
    for (const g of sources) {
      vertices += g?.getAttribute("position").count ?? 0;
      indices += g?.index?.count ?? 0;
    }
    const mesh = new THREE.BatchedMesh(CAPACITY, Math.max(vertices, 1), Math.max(indices, 1), m);
    PET_KEYS.forEach((kind, i) => {
      const g = sources[i];
      if (g) this.geometryIds[kind] = mesh.addGeometry(g);
    });
    // 펫들이 계속 움직여서, 처음 계산한 "묶음 둘레"로 화면 밖 판정을 하면 잘못 사라질 수 있습니다
    // (펫 한 마리씩의 화면 밖 판정은 BatchedMesh가 따로 합니다: perObjectFrustumCulled)
    mesh.frustumCulled = false;
    // 불투명한 펫이라 앞뒤 정렬이 필요 없습니다 (정렬 계산을 아낌)
    mesh.sortObjects = false;
    // 반투명해진 집 뒤에 있어도 펫이 또렷하게 보이게 (캐릭터와 같음)
    markShowThrough(mesh);
    this.mesh = mesh;
  }

  setNight(night: boolean) {
    this.uniforms.uGlow.value = night ? CHIBI_NIGHT_GLOW : 0;
  }

  /** 시계를 넘깁니다. 하루 넘게 켜 두어도 숫자가 너무 커지지 않게 1시간마다 되돌립니다 (박자가 한 번 살짝 바뀌는 정도) */
  tick(delta: number) {
    this.uniforms.uTime.value = (this.uniforms.uTime.value + delta) % 3600;
  }

  /** slot번째 칸에 펫 한 마리를 적습니다 */
  write(slot: number, kind: PetKey, matrix: THREE.Matrix4, phase: number, swing: number) {
    const geometryId = this.geometryIds[kind];
    if (geometryId === undefined) return;
    const mesh = this.mesh;
    // 칸이 모자라면 하나 만들고, 이미 있으면 종류만 맞춥니다 (바뀐 경우만 알려야 그리기 목록을 다시 짜지 않습니다)
    if (slot >= this.slots) this.slots = mesh.addInstance(geometryId) + 1;
    else if (mesh.getGeometryIdAt(slot) !== geometryId) mesh.setGeometryIdAt(slot, geometryId);
    if (!mesh.getVisibleAt(slot)) mesh.setVisibleAt(slot, true);
    mesh.setMatrixAt(slot, matrix);
    this.walk[slot * 2] = phase;
    this.walk[slot * 2 + 1] = swing;
  }

  /** 이번 장면에 쓰지 않은 칸(count번째부터)을 숨기고, 걸음 값을 그래픽 칩에 보냅니다 */
  finish(count: number) {
    for (let slot = count; slot < this.slots; slot++) {
      if (this.mesh.getVisibleAt(slot)) this.mesh.setVisibleAt(slot, false);
    }
    if (count > 0) this.walkTexture.needsUpdate = true;
  }

  dispose() {
    this.mesh.dispose();
    this.material.dispose();
    this.walkTexture.dispose();
  }
}

/** 꾸미기 보기: 펫을 캐릭터 옆 정해진 자리에 세우고, 캐릭터와 같은 방향을 보게 합니다 */
function placeForDress(s: PetState, ox: number, oz: number) {
  const spot = dressPetSpot(ox, oz);
  s.x = spot.x;
  s.z = spot.z;
  s.rotY = DRESS_FACING;
  s.vx = 0;
  s.vz = 0;
  s.following = false;
  s.amount = 0;
  s.swing = 0;
  s.phase = 0;
  // 줄 끝·목표도 지금 자리에 맞춰 둡니다 (꾸미기를 닫는 순간 목표가 순간 이동한 것처럼 보여 뛰어가지 않게)
  s.ax = ox + (s.x - ox) * (FOLLOW_GAP / Math.hypot(s.x - ox, s.z - oz));
  s.az = oz + (s.z - oz) * (FOLLOW_GAP / Math.hypot(s.x - ox, s.z - oz));
  s.tx = s.x;
  s.tz = s.z;
}

/**
 * 한 장면만큼 펫을 움직입니다.
 * (ox, oz) = 캐릭터 발 자리, (sx, sz) = 줄 끝에서 비켜설 만큼, legLength = 다리 길이(장면 단위)
 * (three.js·숫자만 고치는 계산이라 컴포넌트 밖 함수로 둡니다)
 */
function followOwner(s: PetState, ox: number, oz: number, camX: number, camZ: number, legLength: number, delta: number) {
  if (delta <= 0) return;
  // 1) 줄 끝: 캐릭터에서 줄 길이보다 멀어지면 캐릭터 쪽으로 끌려옵니다
  const dx = s.ax - ox;
  const dz = s.az - oz;
  const len = Math.hypot(dx, dz);
  if (len > FOLLOW_GAP) {
    s.ax = ox + (dx / len) * FOLLOW_GAP;
    s.az = oz + (dz / len) * FOLLOW_GAP;
  }
  // 2) 목표 = 줄 끝에서 길 옆으로 비켜선 자리. 목표가 움직이는 빠르기도 구합니다
  //    길 옆 방향 = 캐릭터→줄 끝 방향을 90도 돌린 것. 두 옆 중 카메라에 가까운 쪽을 고릅니다
  const back = Math.hypot(s.ax - ox, s.az - oz) || 1;
  const px = -(s.az - oz) / back;
  const pz = (s.ax - ox) / back;
  const towardCamera = px * camX + pz * camZ;
  if (Math.abs(towardCamera) > SIDE_SWITCH) s.side = towardCamera > 0 ? 1 : -1;
  const tx = s.ax + px * s.side * SIDE_STEP;
  const tz = s.az + pz * s.side * SIDE_STEP;
  const tvx = (tx - s.tx) / delta;
  const tvz = (tz - s.tz) / delta;
  s.tx = tx;
  s.tz = tz;
  const ex = tx - s.x;
  const ez = tz - s.z;
  const dist = Math.hypot(ex, ez);
  const targetMoving = Math.hypot(tvx, tvz) > 0.05;
  // 3) 출발: 주인이 걸으면 목표가 출발 거리보다 멀어질 때, 주인이 서 있으면 주인에게서 너무 멀 때만 걷기 시작합니다
  //    (주인이 선 뒤에는 펫도 멈춘 자리에 그대로 있습니다)
  if (!s.following && (targetMoving ? dist > START_DISTANCE : Math.hypot(s.x - ox, s.z - oz) > IDLE_LEASH)) s.following = true;
  // 주인이 갑자기 서서 펫이 목표를 지나쳤으면, 되돌아가지 않고 그 자리에서 멈춥니다 (진짜 강아지처럼)
  const passed = !targetMoving && ex * s.vx + ez * s.vz < 0;
  // 4) 원하는 속도 = 목표의 속도 + 벌어진 거리를 좁히는 속도
  //    좁히는 빠르기는 √(2 × 브레이크 × 거리): 이 빠르기면 브레이크를 일정하게 밟아 딱 목표에서 멈춥니다
  let wx = 0;
  let wz = 0;
  if (s.following && !passed) {
    const close = dist > 1e-4 ? Math.min(Math.sqrt(2 * BRAKE * dist), NEAR_GAIN * dist) / dist : 0;
    wx = tvx + ex * close;
    wz = tvz + ez * close;
    const w = Math.hypot(wx, wz);
    if (w > MAX_SPEED) {
      wx *= MAX_SPEED / w;
      wz *= MAX_SPEED / w;
    }
  }
  // 5) 지금 속도를 원하는 속도 쪽으로 바꿉니다 (한 장면에 바꿀 수 있는 양에 한계 → 갑자기 튀어 나가지 않음)
  const cx = wx - s.vx;
  const cz = wz - s.vz;
  const change = Math.hypot(cx, cz);
  const maxChange = (passed ? PASS_BRAKE : ACCEL) * delta;
  const k = change > maxChange ? maxChange / change : 1;
  s.vx += cx * k;
  s.vz += cz * k;
  // 목표가 서 있을 때 이번 장면에 목표에 닿으면 딱 그 자리에 섭니다
  let mx = s.vx * delta;
  let mz = s.vz * delta;
  if (!targetMoving && !passed && Math.hypot(mx, mz) > dist) {
    mx = ex;
    mz = ez;
  }
  s.x += mx;
  s.z += mz;
  // 5-1) 멈춤: 목표가 서 있고 펫이 목표에 닿았거나(지나쳐서) 거의 섰으면 따라가기를 끝냅니다
  if (s.following && !targetMoving && (dist < STOP_DISTANCE || (passed && Math.hypot(s.vx, s.vz) < 0.1))) {
    s.following = false;
    s.vx = 0;
    s.vz = 0;
  }
  const speed = Math.hypot(mx, mz) / delta;
  const moving = speed > 0.15;
  // 6) 방향: 걸을 땐 가는 쪽, 멈추면 캐릭터 쪽 (각도의 가장 짧은 길로 돕니다)
  const want = moving ? Math.atan2(mx, mz) : Math.atan2(ox - s.x, oz - s.z);
  let diff = want - s.rotY;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  s.rotY += diff * Math.min(1, (moving ? TURN_RATE_MOVING : TURN_RATE_IDLE) * delta);
  // 7) 다리: 빠를수록 보폭을 크게, 그리고 몸이 가는 만큼 발이 땅을 밀도록 흔드는 빠르기를 정합니다
  //    한 번 흔들 때(반 바퀴) 발이 땅 위를 지나는 거리 = 2 × 다리 길이 × sin(폭)
  s.amount += ((moving ? 1 : 0) - s.amount) * Math.min(1, WALK_BLEND_RATE * delta);
  const run = Math.min(1, Math.max(0, (speed - RUN_FROM) / (RUN_TO - RUN_FROM)));
  const swing = WALK_SWING + (RUN_SWING - WALK_SWING) * run;
  s.swing = swing * s.amount;
  const perRadian = (2 * legLength * Math.sin(swing)) / Math.PI;
  const rate = Math.min(MAX_STRIDE_RATE, speed / perRadian);
  if (s.amount > 0.01) s.phase = (s.phase + rate * delta) % (Math.PI * 2);
  else s.phase = 0;
}
