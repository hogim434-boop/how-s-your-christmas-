"use client";

// 마을 만들기 마지막 단계(/start의 ③ 로그인)의 배경 장면입니다. (12.8 사용자 결정: 전략 A)
//
// 💡 무엇을 보여 주나요?
//    눈 내리는 밤, 마을 안 "내 집" 앞에 방금 꾸민 내 캐릭터가 서서 손을 흔듭니다.
//    로그인이 "가입"이 아니라 "이 아이를 마을에 살게 하기"처럼 느껴지게 하려는 장면입니다.
//    (옷 입히기 완료 → 로그인 버튼까지 42%가 떠나던 화면. 상자 속 캐릭터는 상품 사진처럼 보여 마을과 이어지지 않았습니다)
//
// 💡 어떻게 만들었나요? (가볍게, 그러면서 진짜 마을 안에 서 있게)
//    - 집·눈밭·밤하늘은 실제 3D 마을을 촬영 도구로 찍은 4.8초 반복 영상입니다 (public/start/home-night.mp4, 684KB, 사진 클립 S01)
//      굴뚝 연기·눈·전구가 실제 마을과 똑같이 움직이고, 끝과 처음을 1.2초 겹쳐 이음새 없이 돕니다
//      (12.9 다시 찍음: 내 집만 2단계 = 창문 불빛·처마 전구 줄·대문 앞 마루. 촬영 명령은 S01 --cam 아래 값 +
//       --photo '{"__photoStart":{"x":0,"z":40},"__photoHouses":[2,0,0,0,0,0]}' --hq --ratio 9:19 --fps 30)
//      (진짜 3D 마을을 통째로 띄우면 로딩·발열 위험이 커서 쓰지 않음)
//    - 그 위에 캐릭터 한 명만 3D로 그리는데, **영상을 찍은 카메라와 똑같은 자리·각도·화각**으로 그립니다.
//      캐릭터도 마을 좌표(내 집 앞 눈밭)에 서 있어서, 원근·발 위치가 영상 속 땅과 정확히 맞습니다.
//      (12.8 1차: 정면에서 따로 그려 붙였더니 "영상에 캐릭터가 붕 떠 있다" → 카메라를 맞춤)
//    - 조명도 마을 밤과 같은 값(푸른 달빛)이고, 발밑 그림자도 마을과 같은 둥근 그림자입니다 (가짜 빛 원칙)
//
// 💡 영상은 화면을 꽉 채우도록 잘립니다(object-cover). 3D 카메라도 setViewOffset으로 "같은 만큼 잘린 화면"을 그려서
//    어떤 폰 비율에서도 캐릭터가 영상 속 같은 자리에 섭니다.

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { CHIBI_MODEL_URL, animateChibi, createChibi, disposeChibi } from "@/components/village/chibiModel";
import { softDot } from "@/components/village/particles";
import { SnowPoints } from "@/components/village/VillageSnow";
import { EMOTES, emotePose } from "@/lib/village/emotes";
import { deckSurfaceAt } from "@/lib/guest/houseLooks";
import { houseSlots } from "@/lib/village/layout";
import type { CharacterParts } from "@/types/domain";

/** 배경 영상과 그 첫 장면 그림 (실제 마을을 찍은 내 집 앞 밤 장면, 1080×2280) */
export const HOME_VIDEO_SRC = "/start/home-night.mp4";
export const HOME_POSTER_SRC = "/start/home-night.jpg";
const VIDEO_W = 1080;
const VIDEO_H = 2280;
/** 영상을 세로로 자를 때 기준 자리 (0 = 위를 남김, 0.5 = 가운데). 아래 CSS object-position과 같은 값 */
const CROP_Y = 0.4;

/** 영상을 찍은 카메라 (scripts/trailer/shoot.cjs S01 --cam 과 같은 값. 바꾸면 영상도 다시 찍어야 합니다) */
const SHOT_CAM = { pos: [-2.5, 5.2, 5.6] as const, look: [-14.3, 1.3, -4.5] as const, fov: 48 };

/**
 * 내 캐릭터가 서는 마을 좌표: 내 집(0번, x -14.3 z -4.5) 앞 눈밭. 이 길 위 어딘가에 섭니다 (땅 높이는 모두 거의 0, lib/village/terrain.ts)
 *  - NEAR: 카메라 가까이 (크게 보임) — 보통 휴대폰
 *  - FAR: 집 대문 앞 (작게, 화면 위쪽) — 화면이 짧아(X 앱 안·아이폰 SE) 가까이 서면 로그인 버튼에 가릴 때
 */
const STAND_NEAR = new THREE.Vector3(-9.9, 0.01, -0.9);
const STAND_FAR = new THREE.Vector3(-12.0, 0, -2.45);
/**
 * 영상 속 내 집의 단계 (12.9 사용자 결정 A안: 「배경이 우울하다」 → 창문 불빛·처마 전구 줄이 있는 2단계로 다시 찍음)
 * 💡 2단계에는 1단계의 대문 앞 나무 마루도 있어서, 마루 위에 선 캐릭터는 마루 높이만큼 올려 세웁니다 (발이 묻히지 않게)
 *    영상을 다시 찍어 집 단계가 바뀌면 이 값도 같이 바꿉니다
 */
const HOME_HOUSE_LEVEL = 2;
/** 영상 속 마루를 얹은 높이 (마을의 deckBaseY 값. 내 집 자리의 땅 높이로 정해지며 주민 수와 상관없이 같음) */
const HOME_DECK_BASE = 0.02;
/** 내 집(0번 주민) 자리 */
const HOME_SLOT = houseSlots(1)[0];

/** 이 자리에 섰을 때 발 높이: 마루·계단 위면 그 바닥 높이, 아니면 원래 높이 */
function standOn(at: THREE.Vector3): THREE.Vector3 {
  const deck = deckSurfaceAt(at.x, at.z, [HOME_SLOT], [HOME_HOUSE_LEVEL], [HOME_DECK_BASE]);
  if (deck !== null) at.y = deck;
  return at;
}

/** 화면 아래에서 이만큼(px)은 로그인 버튼 자리라 발이 그 위에 오게 합니다 */
const BUTTON_ROOM = 175;

/** 손 흔들기를 되풀이하는 간격(초)과 처음 흔들기까지 기다리는 시간(초) */
const WAVE_EVERY = 3.4;
const FIRST_WAVE = 0.6;

/** 영상과 같은 카메라를 만들고, 화면 비율에 맞춰 영상과 같은 만큼 잘라 그리게 합니다 */
function makeShotCamera(width: number, height: number) {
  const camera = new THREE.PerspectiveCamera(SHOT_CAM.fov, VIDEO_W / VIDEO_H, 0.5, 100);
  camera.position.set(...SHOT_CAM.pos);
  camera.lookAt(...SHOT_CAM.look);
  // object-cover: 영상을 화면을 다 덮을 만큼 키운 뒤, 가로는 가운데·세로는 CROP_Y 자리를 남기고 자릅니다
  const scale = Math.max(width / VIDEO_W, height / VIDEO_H);
  const fullW = VIDEO_W * scale;
  const fullH = VIDEO_H * scale;
  camera.setViewOffset(fullW, fullH, (fullW - width) * 0.5, (fullH - height) * CROP_Y, width, height);
  camera.updateMatrixWorld();
  return camera;
}

/** 이 자리에 서면 발이 화면 위에서 몇 px에 오는지 */
function footY(camera: THREE.PerspectiveCamera, at: THREE.Vector3, height: number) {
  const p = at.clone().project(camera);
  return (-p.y * 0.5 + 0.5) * height;
}

/**
 * 어느 화면에서나 같은 자리에 서게 하는 기준 화면 크기 (12.9 사용자 결정 「가」)
 * 💡 예전엔 화면 높이마다 가장 가까운 자리를 따로 골라서, 폰마다 서는 자리가 달라 보였습니다 (긴 화면 = 마루 앞 끝, 짧은 화면 = 문 앞)
 *    이제는 짧은 화면(아이폰 SE를 X 앱 안에서 연 크기)에서 고른 자리, 곧 문 앞 마루 위에 모두 섭니다
 */
const REF_SCREEN = { width: 375, height: 600 };

/** 발이 버튼 자리 위에 오는 가장 가까운 칸 번호 (0 = NEAR … 10 = FAR) */
function nearestFreeStep(camera: THREE.PerspectiveCamera, height: number, from: number) {
  const limit = height - BUTTON_ROOM;
  for (let i = from; i <= 10; i++) {
    if (footY(camera, standOn(STAND_NEAR.clone().lerp(STAND_FAR, i / 10)), height) <= limit) return i;
  }
  return 10;
}

/** 기준 화면에서 고른 칸 번호 (한 번만 계산) */
let refStep: number | null = null;

/** 캐릭터가 설 자리: 기준 화면의 자리. 그보다 더 짧은 화면이면 버튼에 가리지 않게 더 뒤로 */
function pickStand(camera: THREE.PerspectiveCamera, height: number) {
  refStep ??= nearestFreeStep(makeShotCamera(REF_SCREEN.width, REF_SCREEN.height), REF_SCREEN.height, 0);
  const step = nearestFreeStep(camera, height, refStep);
  return standOn(STAND_NEAR.clone().lerp(STAND_FAR, step / 10));
}

/** 3D 화면 속 내용: 영상과 같은 카메라 + 화면 크기에 맞는 자리에 선 캐릭터 */
/** 말풍선 자리 (3D 화면 안 px). 3D 계산으로 머리 위 자리를 구해 바깥 화면 요소에 알려 줍니다 */
type BubbleSpot = { x: number; y: number };

function SceneContents({ parts, onBubble }: { parts: CharacterParts; onBubble: (spot: BubbleSpot) => void }) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const shot = useMemo(() => makeShotCamera(size.width, size.height), [size.width, size.height]);
  const stand = useMemo(() => pickStand(shot, size.height), [shot, size.height]);
  // 머리 위 자리를 화면 px로 바꿔 알려 줍니다 (말풍선은 3D가 아니라 보통 화면 요소라 글자가 또렷함)
  useEffect(() => {
    const p = stand.clone().add(new THREE.Vector3(0, BUBBLE_HEIGHT, 0)).project(shot);
    onBubble({ x: (p.x * 0.5 + 0.5) * size.width, y: (-p.y * 0.5 + 0.5) * size.height });
  }, [shot, stand, size.width, size.height, onBubble]);
  // 3D 도구의 기본 카메라를 영상 카메라와 똑같이 맞춥니다 (자리·각도·화각·잘린 범위 모두)
  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.copy(shot);
    camera.updateProjectionMatrix();
  }, [get, shot]);
  return (
    <>
      <SnowPoints {...FRONT_SNOW} center={[stand.x, stand.z]} />
      <Suspense fallback={null}>
        <WavingCharacter parts={parts} stand={stand} />
      </Suspense>
    </>
  );
}

/**
 * 캐릭터 둘레에도 눈을 내립니다 (12.9 "합성한 느낌이 세다" 대책 ②).
 * 💡 눈이 영상 안에만 있으면 캐릭터 "뒤"로만 내려서, 캐릭터가 영상 위에 붙인 스티커처럼 보였습니다.
 *    마을 눈(VillageSnow)과 같은 모양·속도·촘촘함(반지름 23에 700개 ≈ 1m²에 0.42개)으로, 캐릭터 둘레에만 조금 더 내립니다.
 *    캐릭터보다 앞의 눈은 캐릭터를 가리며 지나가고, 뒤의 눈은 캐릭터에 가려집니다
 */
const FRONT_SNOW = { radius: 3.5, count: 18, color: "#e8eeff", opacity: 0.9 };

/** 말풍선을 띄울 높이 (머리 조금 위, 마을 이름표 높이 CHIBI_NAME_TAG_HEIGHT와 비슷) */
const BUBBLE_HEIGHT = 2.7;

function WavingCharacter({ parts, stand }: { parts: CharacterParts; stand: THREE.Vector3 }) {
  const { scene } = useGLTF(CHIBI_MODEL_URL);
  // 마을 안 캐릭터와 똑같이 만듭니다
  const chibi = useMemo(() => createChibi(scene, parts), [scene, parts]);
  useEffect(() => () => disposeChibi(chibi), [chibi]);
  const time = useRef(0);
  // "움직임 줄이기"를 켠 사람에게는 손을 흔들지 않고 숨쉬기만 합니다
  const still = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // 카메라 쪽을 봅니다 (살짝 우체통 쪽으로 틀어 입체감)
  const faceAngle = Math.atan2(SHOT_CAM.pos[0] - stand.x, SHOT_CAM.pos[2] - stand.z) + 0.15;

  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.1);
    const since = time.current - FIRST_WAVE;
    const t = since < 0 ? -1 : since % WAVE_EVERY;
    const pose = still || t > EMOTES.hello.duration ? null : emotePose("hello", t);
    animateChibi(chibi, delta, false, pose);
  });

  return (
    <group position={stand} rotation={[0, faceAngle, 0]}>
      <primitive object={chibi.mesh} />
      {/* 발밑 둥근 그림자: 마을 밤 화면의 내 캐릭터와 같은 것 (Player.tsx) */}
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[1.3, 1.3]} />
        <meshBasicMaterial map={softDot()} color="#0b1030" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

interface HomeSceneProps {
  parts: CharacterParts;
  /** 집 위 이름표 글자 (「私の家」) */
  houseLabel: string;
  /** 캐릭터 머리 위 말풍선 (「ここに住みたい！」) */
  bubble: string;
  /** 화면 읽기 도구용 설명 */
  label: string;
}

export function HomeScene({ parts, houseLabel, bubble, label }: HomeSceneProps) {
  const [spot, setSpot] = useState<BubbleSpot | null>(null);
  return (
    // fixed: 화면 뒤에 붙어 있습니다. 단계 칸(움직임 transform이 있는 칸) 밖에 두어야 화면에 딱 붙습니다
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex justify-center motion-safe:animate-[sheet-fade_400ms_ease-out_backwards]">
      <div className="relative h-full w-full max-w-md overflow-hidden">
        {/* 소리 없는 반복 영상. 재생이 막힌 폰(저전력 모드 등)에서는 첫 장면 그림이 그대로 보입니다.
            landing-video: 아이폰이 가운데 ▶ 버튼을 띄우지 않게 (app/globals.css) */}
        <video
          src={HOME_VIDEO_SRC}
          poster={HOME_POSTER_SRC}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          className="landing-video absolute inset-0 size-full object-cover object-[50%_40%]"
        />
        {/* 넓은 화면에서 영상 양옆이 뚝 끊기지 않게 가장자리를 밤하늘색으로 흐리게 (휴대폰에서는 화면 밖이라 안 보임) */}
        <div className="absolute inset-y-0 -left-px hidden w-10 bg-gradient-to-r from-[#141a3c] to-transparent md:block" />
        <div className="absolute inset-y-0 -right-px hidden w-10 bg-gradient-to-l from-[#141a3c] to-transparent md:block" />

        {/* 내 캐릭터: 영상과 같은 카메라로 그린 투명한 3D 화면을 영상 위에 그대로 겹칩니다 */}
        <div role="img" aria-label={label} className="absolute inset-0">
          {/* alpha: 뒤의 영상이 비치는 투명한 3D 화면. 색 처리는 마을 화면(VillageScene)과 같게 기본값
              manual: 화면 크기가 바뀔 때 3D 도구가 카메라 비율을 멋대로 바꾸지 않게 (ShotCamera가 직접 맞춤) */}
          <Canvas dpr={[1, 2]} camera={{ near: 0.5, far: 100, manual: true }} gl={{ stencil: true, alpha: true }}>
            {/* 마을 밤과 같은 빛: 푸른 달빛 (NightAtmosphere.tsx) */}
            <hemisphereLight args={["#9fb2f0", "#2c3566", 1.0]} />
            <directionalLight position={[-6, 12, 5]} color="#b9c7ff" intensity={0.9} />
            {/* 정면 빛: 달빛이 캐릭터 뒤쪽에서 와서 얼굴이 어두웠음(12.8 피드백) → 카메라 쪽에서 비추는 빛.
                12.9 "합성한 느낌이 세다" 대책 ①③: 1.6의 따뜻한 빛은 캐릭터만 사진관 조명을 받은 듯 밝고 납작해 보였습니다.
                → 세기를 줄이고 색을 밤 공기 쪽(푸른 기운이 도는 흰색)으로. 얼굴이 보일 만큼만 비춥니다 */}
            <directionalLight position={[8, 7, 9]} color="#dfe4ff" intensity={0.75} />
            {/* 뒤에서 오는 집 불빛: 캐릭터 뒤의 창문·전구 쪽(내 집, x -14.3 z -4.5)에서 오는 따뜻한 빛.
                머리·어깨 가장자리만 주황빛으로 물들어, 불 켜진 집 앞에 서 있는 것처럼 보이게 합니다 (방향만 있는 빛이라 부담 없음) */}
            <directionalLight position={[-12, 5, -8]} color="#ffb066" intensity={1.3} />
            <SceneContents parts={parts} onBubble={setSpot} />
          </Canvas>
        </div>

        {/* 머리 위 말풍선: 로그인을 "가입"이 아니라 "이 아이의 부탁 들어주기"로 느끼게 (12.8) */}
        {spot && (
          <div className="absolute -translate-x-1/2 -translate-y-full" style={{ left: spot.x, top: spot.y }}>
            <div className="relative whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-[#1c2550] shadow-[0_4px_14px_rgba(0,0,0,0.3)] motion-safe:animate-[start-rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_600ms_backwards]">
              {bubble}
              {/* 말풍선 꼬리 */}
              <span className="absolute left-1/2 top-full size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-white" />
            </div>
          </div>
        )}

        {/* 아래쪽을 어둡게: 로그인 버튼이 영상 위에서도 또렷하게 */}
        <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#10142e]/90 via-[#10142e]/40 to-transparent" />

        {/* 집 지붕 위 이름표: 마을 안 이름표와 같은 모양 */}
        <span className="absolute left-1/2 top-[24%] -translate-x-1/2 rounded-full bg-[#1c2550]/75 px-3 py-1 text-[12px] font-semibold text-white shadow-[0_2px_10px_rgba(0,0,0,0.25)] backdrop-blur-sm">
          {houseLabel}
        </span>
      </div>
    </div>
  );
}
