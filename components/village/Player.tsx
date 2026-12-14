"use client";

// 마을을 걸어 다니는 내 캐릭터입니다. (꾸미기 캐릭터, chibiModel.ts)
// - 땅을 누르면(target이 바뀌면) 그 자리로 일정한 속도로 걸어갑니다.
// - 가는 방향으로 부드럽게 몸을 돌리고, 도착하면 멈춥니다.
// - 걸을 땐 팔다리를 앞뒤로 흔들고, 서 있을 땐 숨 쉬듯 살짝 흔들립니다 (chibiModel.ts의 animateChibi).
// - 감정표현 버튼을 누르면 그 자리에 멈춰, 보던 방향 그대로 동작합니다. 머리 주변에 효과가 터집니다 (Task 029, lib/village/emotes.ts).
// - 꾸미기 중(dressing)에는 그 자리에 멈춰 카메라 쪽으로 천천히 몸을 돌립니다 (12.10 E2, FollowCamera의 꾸미기 보기)
// - 트리·집·우체통·가로등과 마을 경계는 buildObstacles가 만든 동그라미로 막습니다.
// 💡 "한 장면 동안 얼마나 걷는지" 계산은 lib/village/walker.ts에 있습니다. (Task 025-2)
//    같은 마을에 접속한 다른 주민(RemotePlayers.tsx)도 같은 계산을 써서, 누구의 화면에서든 똑같이 걷습니다.

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { buildObstacles, type Point } from "@/lib/village/collision";
import { PLAYER_START, type HouseSlot } from "@/lib/village/layout";
import { createWalker, planRoute, stepWalker } from "@/lib/village/walker";
import { useWalkTarget, type WalkStore } from "@/lib/village/walkStore";
import { DRESS_FACING, PLAYER_OBJECT_NAME } from "./FollowCamera";
import type { CharacterParts } from "@/types/domain";
import { CHIBI_MODEL_URL, animateChibi, chibiHandWorld, createChibi, disposeChibi, setChibiNight } from "./chibiModel";
import { useNight } from "./nightContext";
import { softDot } from "./particles";
import { EMOTE_EFFECT_HEIGHT, placeEmoteBursts, placeEmoteEffect } from "./EmoteEffects";
import { MY_EMOTE_ID, currentEmotePose, type EmoteStore } from "@/lib/village/emoteStore";
import type { CharacterScreen } from "@/lib/village/emoteWheel";
import { shootState, shootTime } from "@/lib/trailer/shootState";
import { buildCurvePath, pointAt, walkProgress, type CurvePath } from "@/lib/trailer/curveWalk";
import { WALK_SPEED } from "@/lib/village/walker";
import { POST_SECONDS, POST_TURN, postHop, postPose, postStandPoint, postTurn } from "@/lib/trailer/letterPost";

/** 효과 자리 계산용 임시 좌표 (매 장면 새로 만들지 않게 하나를 재사용합니다) */
const EFFECT_POINT = new THREE.Vector3();
/** 손 자리 계산용 임시 좌표 (촬영 모드의 손으로 편지 넣기) */
const HAND_R = new THREE.Vector3();
/** 캐릭터가 화면 어디에 보이는지 계산용 임시 좌표 */
const SCREEN_POINT = new THREE.Vector3();
/** 머리 꼭대기 높이 (발에서부터). 머리 위 감정표현 배지와 꽃잎 메뉴 자리에 씁니다 */
const HEAD_TOP = 2.3;

/** 캐릭터를 감싸는 묶음의 크기 배율 (캐릭터 자체의 크기는 chibiModel.ts의 CHIBI_SCALE) */
export const PLAYER_SCALE = 1;
/** 그림자를 만들지 않는 물체라는 표시 (ShadowFlags.tsx가 읽습니다). 움직이는 캐릭터는 발밑의 둥근 그림자로 대신합니다 */
export const NO_SHADOW_CAST = { noShadowCast: true } as const;

interface PlayerProps {
  /** 꾸미기 값 (여자·남자, 부위별 모양과 색). 바뀌면 캐릭터를 새로 만듭니다 */
  parts: CharacterParts;
  /** 걸어갈 목표가 담긴 보관함. 목표가 바뀌면 캐릭터만 다시 그려집니다 (lib/village/walkStore.ts) */
  store: WalkStore;
  /** 집 자리 (충돌 계산용) */
  slots: HouseSlot[];
  /** 집마다의 마을 밖 편지 단계 (4단계 이상이면 집 옆 과자 탑도 지나가지 못함) */
  houseLevels?: readonly number[];
  /** 마을 경계 반지름 (이 안에서만 걸을 수 있음) */
  boundsRadius: number;
  /** 땅 높이. 눈 둔덕을 오르내리며 걷도록 발 높이를 맞춥니다 */
  heightAt: (x: number, z: number) => number;
  /** 처음 서 있을 자리. 주지 않으면 광장 앞 기본 자리(PLAYER_START) */
  start?: Point;
  /** 감정표현 보관함 (Task 029). 주면 내 감정표현 동작과 머리 주변 효과를 보여 줍니다 */
  emoteStore?: EmoteStore;
  /** 내 캐릭터가 화면 어디에 보이는지 적어 둘 곳 (Task 029-3: 머리 위 감정표현 배지·꽃잎 메뉴). 매 장면 값만 고칩니다 */
  screen?: CharacterScreen;
  /** true면 꾸미기 중: 멈춰 서서 카메라(꾸미기 보기) 쪽으로 몸을 돌립니다 */
  dressing?: boolean;
}

export function Player({ parts, store, slots, houseLevels, boundsRadius, heightAt, start, emoteStore, screen, dressing = false }: PlayerProps) {
  // 걸어갈 목표. 땅을 누를 때마다 id가 바뀝니다. 없으면 제자리
  const target = useWalkTarget(store);
  const night = useNight();
  const group = useRef<THREE.Group>(null);
  const { scene } = useGLTF(CHIBI_MODEL_URL);

  // 받아 온 모델 파일에서, 고른 옷을 입은 캐릭터 한 명을 만듭니다 (chibiModel.ts)
  const chibi = useMemo(() => createChibi(scene, parts), [scene, parts]);
  // 옷을 갈아입어 새로 만들었거나 화면을 떠날 때, 전에 쓰던 것을 놓아 줍니다
  useEffect(() => () => disposeChibi(chibi), [chibi]);
  // 밤에는 캐릭터가 자기 색을 스스로 조금 밝혀, 어두운 눈밭에서도 잘 보이게 합니다
  useEffect(() => setChibiNight(chibi, night), [chibi, night]);
  const obstacles = useMemo(() => buildObstacles(slots, houseLevels), [slots, houseLevels]);

  // 처음 서 있을 자리 (처음 한 번만 정합니다. 나중에 값이 바뀌어도 캐릭터가 갑자기 옮겨 가지 않게)
  const [spawn] = useState(() => {
    const p = start ?? PLAYER_START;
    return { x: p.x, y: start ? heightAt(p.x, p.z) : 0, z: p.z };
  });

  // 걷기 상태 (자리·방향·앞으로 지나갈 경유지). 화면을 다시 그리지 않고 프레임마다 바로 읽고 씁니다
  const walker = useRef(createWalker(spawn.x, spawn.z));
  const walking = useRef(false);
  // 감정표현: 마지막으로 반영한 감정표현 번호
  const emoteSeq = useRef(-1);
  // 걸음 빠르기 배율 (촬영 모드의 곡선 걷기에서만 1이 아님)
  const strideScale = useRef(1);
  // 촬영 모드의 곡선 걷기: 지금 따라가는 곡선 (shootState.walk가 바뀌면 새로 만듭니다)
  const curve = useRef<{ key: object; path: CurvePath } | null>(null);

  // 새 목표가 들어오면 지금 서 있는 곳에서 그 목표까지, 트리·집을 돌아가는 길을 찾습니다 (walker.ts의 planRoute)
  useEffect(() => {
    if (!target) return;
    planRoute(walker.current, target, obstacles, boundsRadius);
  }, [target, obstacles, boundsRadius]);

  // 꾸미기를 시작하면 걷던 길을 멈춥니다 (다른 주민에게도 "여기 멈췄어요"가 전해짐)
  useEffect(() => {
    if (!dressing) return;
    const w = walker.current;
    if (w.route.length > 0) {
      w.route = [];
      walking.current = false;
      store.stop();
    }
  }, [dressing, store]);

  // 처음 선 자리를 보관함에 적어 둡니다 (함께 걷기에서 다른 주민에게 내 자리를 알릴 때 씁니다)
  useEffect(() => {
    store.setPos(walker.current.x, walker.current.z);
  }, [store]);

  // 걷는 중인지 적어 둡니다. 동작을 부드럽게 바꾸는 일은 animateChibi가 합니다
  const setWalking = (next: boolean) => {
    walking.current = next;
  };

  /**
   * 촬영 모드의 곡선 걷기 (학생회 스토리 트레일러, lib/trailer/curveWalk.ts)
   * 지금 자리에서 출발해 경유지를 지나는 둥근 곡선 위를, 천천히 출발 → 일정하게 → 천천히 멈춤으로 걷습니다.
   * 💡 평소 화면에서는 shootState.walk가 늘 비어 있어 이 함수를 부르지 않습니다.
   */
  const moveOnCurve = (g: THREE.Group, delta: number, walk: NonNullable<typeof shootState.walk>) => {
    const w = walker.current;
    if (curve.current?.key !== walk) {
      // 새 곡선: 지금 서 있는 자리를 첫 점으로 넣습니다 (첫 경유지가 바로 이 자리이고 점이 2개 이상일 때만 빼요.
      //  점이 하나뿐인 곡선은 방향을 정할 수 없어서입니다)
      const first = walk.points[0];
      const same = walk.points.length >= 2 && first && Math.hypot(first.x - w.x, first.z - w.z) < 1e-3;
      const from = same ? [] : [{ x: w.x, z: w.z }];
      curve.current = { key: walk, path: buildCurvePath([...from, ...walk.points]) };
      w.route = [];
    }
    const path = curve.current.path;
    const k = (shootTime() - walk.at) / walk.seconds;
    if (k <= 0) return;
    const p = pointAt(path, walkProgress(k));
    const moved = Math.hypot(p.x - w.x, p.z - w.z);
    // 몸 방향: 곡선이 향하는 쪽으로 부드럽게 (각도의 가장 짧은 길로). 도착한 뒤에도 마지막 방향을 마저 돌아봅니다
    let diff = p.heading - w.rotY;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    w.rotY += diff * Math.min(1, 14 * Math.min(delta, 0.05));
    w.x = p.x;
    w.z = p.z;
    g.rotation.y = w.rotY;
    g.position.set(w.x, heightAt(w.x, w.z), w.z);
    store.setPos(w.x, w.z);
    // 실제 빠르기에 맞춰 걸음 빠르기를 바꿉니다 (천천히 걸을 땐 다리도 천천히)
    const speed = delta > 0 ? moved / delta : 0;
    strideScale.current = Math.min(1.5, Math.max(0.35, speed / WALK_SPEED));
    setWalking(k < 1 && moved > 1e-4);
  };

  /** 한 장면만큼 걷습니다 (서 있는 중이면 아무것도 하지 않음) */
  const move = (g: THREE.Group, delta: number) => {
    if (shootState.walk) {
      moveOnCurve(g, delta, shootState.walk);
      return;
    }
    const w = walker.current;
    // 서 있는 중이면(경유지가 없으면) 아무것도 하지 않습니다
    if (w.route.length === 0) return;
    const before = w.route.length;
    const x = w.x;
    const z = w.z;
    const stillWalking = stepWalker(w, delta, obstacles, boundsRadius);
    if (!stillWalking) {
      // 도착했거나 막혀서 멈춤
      setWalking(false);
      return;
    }
    // 경유지 하나에 막 도착한 장면: 자리는 그대로이고 다음 경유지로 넘어가기만 합니다
    if (w.route.length !== before && w.x === x && w.z === z) return;
    g.rotation.y = w.rotY;
    g.position.x = w.x;
    g.position.z = w.z;
    // 둔덕 높이에 발을 맞춥니다 (계산은 이 한 점뿐이라 가볍습니다)
    g.position.y = heightAt(w.x, w.z);
    store.setPos(w.x, w.z);
    setWalking(true);
  };

  /**
   * 감정표현을 막 시작한 장면 (Task 029-2): 걷는 중이었으면 그 자리에 멈춥니다.
   * (store.stop → 다른 사람에게도 "여기 멈췄어요"가 전해짐)
   * 💡 몸 방향은 바꾸지 않습니다. 친구·카메라 쪽으로 저절로 돌게 했더니 "멋대로 돈다"는 피드백(12.2)이 있어 뺐습니다.
   */
  const startEmote = () => {
    const w = walker.current;
    if (w.route.length > 0) {
      w.route = [];
      setWalking(false);
      store.stop();
    }
  };

  /**
   * 우체통 앞의 정해진 자리(postStandPoint)에 서서 우체통을 봅니다. 걷던 중이면 멈춥니다.
   * 봉투를 꺼내며 오른쪽 어깨가 우체통 쪽으로 가게 POST_TURN만큼 천천히 몸을 틉니다 (머리가 우체통에 박히지 않게)
   * 💡 발이 미끄러지지 않도록 자리는 내내 그대로이고, 손이 구멍에 닿는 건 자세(숙이기·내딛기)로 합니다
   */
  const standAtMailbox = (g: THREE.Group, post: NonNullable<typeof shootState.post>, t: number) => {
    const w = walker.current;
    const spot = postStandPoint(post.mailbox[0], post.mailbox[2], post.facing[0], post.facing[1], post.slotFront);
    w.rotY = spot.rotY + POST_TURN * postTurn(t);
    w.route = [];
    w.x = spot.x;
    w.z = spot.z;
    shootState.walk = null;
    setWalking(false);
    g.rotation.y = w.rotY;
    g.position.set(w.x, heightAt(w.x, w.z), w.z);
    store.setPos(w.x, w.z);
  };

  /** 꾸미기 중: 카메라 쪽(DRESS_FACING)으로 각도의 가장 짧은 길로 천천히 돕니다 */
  const faceCamera = (g: THREE.Group, delta: number) => {
    const w = walker.current;
    let diff = DRESS_FACING - w.rotY;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) < 1e-3) return;
    w.rotY += diff * Math.min(1, 6 * Math.min(delta, 0.05));
    g.rotation.y = w.rotY;
  };

  useFrame(({ camera, size }, delta) => {
    const g = group.current;
    if (!g) return;
    // 감정표현 (Task 029): 새로 시작했는지 보고, 지금 순간의 자세를 구합니다
    const entry = emoteStore?.read(MY_EMOTE_ID);
    if (entry && entry.seq !== emoteSeq.current) {
      emoteSeq.current = entry.seq;
      startEmote();
    }
    // 촬영 모드의 손으로 편지 넣기(lib/trailer/letterPost.ts): 우체통 앞에 서서 우체통을 보고, 감정표현 대신 그 자세를 씁니다
    // 💡 평소 화면에서는 shootState.post가 늘 비어 있어 아무 일도 하지 않습니다
    const post = shootState.post;
    const postT = post ? shootTime() - post.at : -1;
    const posting = post !== null && postT >= 0 && postT < POST_SECONDS;
    if (post && posting) standAtMailbox(g, post, postT);
    const emote = post && posting ? postPose(postT, postHop(post.slotY)) : emoteStore ? currentEmotePose(emoteStore, MY_EMOTE_ID, performance.now()) : null;
    // 팔다리 동작 (서 있을 때도 숨 쉬듯 조금 움직이므로 매 장면 부릅니다). 감정표현 중이면 그 자세를 섞습니다
    animateChibi(chibi, delta, walking.current, emote, strideScale.current);
    move(g, delta);
    if (dressing) faceCamera(g, delta);
    if (posting) {
      // 봉투(LetterPost.tsx)가 따라갈 오른손 자리
      chibiHandWorld(chibi, 2, HAND_R);
      shootState.postHands = [HAND_R.x, HAND_R.y, HAND_R.z];
    }
    // 감정표현 효과를 머리 위로 옮깁니다. 캐릭터를 옮긴 "뒤"에 해야 한 장면씩 늦게 따라오지 않습니다
    if (emoteStore) {
      EFFECT_POINT.set(g.position.x, g.position.y + EMOTE_EFFECT_HEIGHT, g.position.z);
      placeEmoteEffect(emoteStore, MY_EMOTE_ID, EFFECT_POINT, camera, size);
      placeEmoteBursts(emoteStore, camera, size, heightAt);
    }
    // 내 캐릭터가 화면에 보이는 자리(발·머리)를 적어 둡니다. 머리 위 배지·꽃잎 메뉴가 이 값을 따라갑니다
    // still(가만히 서 있음): 머리 위 감정표현 배지를 보일지 정하는 데 씁니다 (hud/EmoteWheel.tsx)
    // 💡 동작(emote)이 끝나도 머리 위 효과(손·하트 등)가 남아 있는 동안은 still이 아닙니다.
    //    (12.2: 인사 요청의 손은 5초 떠 있는데 동작은 1.8초에 끝나, 그 사이 배지가 다시 떠서 손과 겹쳤음)
    if (screen) writeScreen(screen, g.position, camera, size, !walking.current && !emoteStore?.read(MY_EMOTE_ID));
  });

  return (
    <group
      ref={group}
      name={PLAYER_OBJECT_NAME}
      position={[spawn.x, spawn.y, spawn.z]}
      scale={PLAYER_SCALE}
      userData={NO_SHADOW_CAST}
    >
      <primitive object={chibi.mesh} />
      {/* 밤: 발밑의 둥근 그림자 (달빛 그림자를 매번 다시 그리지 않으려고 캐릭터 그림자는 이걸로 대신합니다) */}
      {night && (
        <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <planeGeometry args={[1.3, 1.3]} />
          <meshBasicMaterial map={softDot()} color="#0b1030" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** 발과 머리 꼭대기를 화면 좌표(CSS px)로 바꿔 screen에 적습니다. still = 가만히 서 있는지 */
function writeScreen(
  screen: CharacterScreen,
  pos: THREE.Vector3,
  camera: THREE.Camera,
  size: { width: number; height: number },
  still: boolean,
) {
  screen.still = still;
  SCREEN_POINT.set(pos.x, pos.y, pos.z).project(camera);
  const footInFront = SCREEN_POINT.z <= 1;
  screen.footX = (SCREEN_POINT.x * 0.5 + 0.5) * size.width;
  screen.footY = (-SCREEN_POINT.y * 0.5 + 0.5) * size.height;
  SCREEN_POINT.set(pos.x, pos.y + HEAD_TOP, pos.z).project(camera);
  screen.headX = (SCREEN_POINT.x * 0.5 + 0.5) * size.width;
  screen.headY = (-SCREEN_POINT.y * 0.5 + 0.5) * size.height;
  screen.visible =
    footInFront && screen.footX > 0 && screen.footX < size.width && screen.headY > 0 && screen.footY < size.height;
  // 배지(hud/EmoteWheel.tsx)가 이 장면 안에서 바로 자리를 옮기게 알립니다
  screen.listeners.forEach((listener) => listener());
}

useGLTF.preload(CHIBI_MODEL_URL);
