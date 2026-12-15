"use client";

// /start ② 옷 입히기와 ③ 로그인의 배경 장면입니다. (12.10 사용자 결정: E2 회전 캐러셀 + 배경은 10단계 트리로 고정)
//
// (12.10) ③ 로그인도 이 장면 그대로: 옷을 다 입힌 캐릭터가 같은 자리에서 손을 흔들고, 머리 위에 「村で待ってるね！」 말풍선이 뜹니다.
//   예전에는 ③에서 "내 집 앞" 영상(HomeScene.tsx, 삭제)으로 배경이 바뀌었는데, 사용자 결정으로 트리 앞에 그대로 머뭅니다.
//
// 💡 무엇을 보여 주나요?
//    눈 내리는 밤, 장식이 다 달린(10단계) 크리스마스트리 앞에 내 캐릭터가 서 있습니다.
//    마을 안에서 꾸미기를 열었을 때(카메라가 내 캐릭터 앞으로 다가감)와 똑같은 구도라, 처음 온 사람도 "마을 속에서 옷을 입는" 느낌을 받습니다.
//    아래의 고르기 화면(DressCarousel)에서 고르는 순간 이 캐릭터가 바로 갈아입습니다.
//
// 💡 어떻게 만들었나요? (예전 로그인 장면과 같은 방법: 실제 마을 사진 + 같은 카메라로 그린 3D 캐릭터)
//    - 트리·광장·밤하늘은 실제 3D 마을을 찍은 사진 한 장입니다 (public/start/dress-tree-wide.jpg, 캐릭터만 숨기고 찍음)
//      찍는 법: scripts/trailer/shoot-dress-bg.cjs. 진짜 3D 마을을 통째로 띄우면 처음 온 사람의 로딩·발열이 커서 쓰지 않습니다
//    - 그 위에 캐릭터 한 명만 3D로 그리는데, **사진을 찍은 카메라와 똑같은 자리·각도·화각**으로 그려 발이 사진 속 땅에 딱 맞습니다
//    - 빛도 마을 밤과 같은 값(푸른 달빛 + 캐릭터 스스로 조금 밝히기)이라 사진 속 마을과 색이 맞습니다
//    - (12.11) 펫을 고르면 캐릭터 왼쪽 옆에 펫이 서 있습니다 (마을 꾸미기와 같은 자리·방향, petDressSpot.ts).
//      펫 모델은 펫을 고른 사람만 받습니다 (고르기 전에는 이 장면이 펫 파일을 받지 않음)

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import {
  CHIBI_MODEL_URL,
  CHIBI_NIGHT_GLOW,
  CHIBI_SCALE,
  GLOW_EMISSIVE,
  GLOW_PARS,
  animateChibi,
  createChibi,
  disposeChibi,
  setChibiNight,
} from "@/components/village/chibiModel";
import {
  DRESS_CAM,
  DRESS_FACING,
  CAMERA_FOV,
} from "@/components/village/FollowCamera";
import { softDot } from "@/components/village/particles";
import { dressPetSpot } from "@/components/village/petDressSpot";
import {
  PET_MODEL_URL,
  PET_SIZE,
  isPetKey,
  type PetKey,
} from "@/lib/character/pets";
import { SnowPoints } from "@/components/village/VillageSnow";
import { EMOTES, emotePose } from "@/lib/village/emotes";
import { PLAYER_START } from "@/lib/village/layout";
import type { CharacterParts } from "@/types/domain";

/**
 * 배경 사진 (1404×2280)
 * 💡 (12.11) 휴대폰 비율(1080)보다 좌우를 넓게 찍었습니다. 키 큰 화면은 높이에 맞춰 양옆을 잘라 예전과 똑같이 보이고,
 *    아이폰 Safari처럼 주소창 때문에 짧은 화면은 위아래 대신 양옆을 잘라 캐릭터·배경이 확대돼 보이지 않습니다
 *    파일 이름을 바꾼 것은 휴대폰에 남은 예전 사진(1080 폭)이 새 계산과 섞여 캐릭터 자리가 어긋나지 않게 하려는 것입니다
 */
export const DRESS_BG_SRC = "/start/dress-tree-wide.jpg";
const PHOTO_W = 1404;
const PHOTO_H = 2280;
/**
 * 사진을 세로로 자를 때 기준 자리 (0 = 위를 남김, 1 = 아래를 남김).
 * 💡 위쪽을 더 잘라야 캐릭터가 위로 올라가 아래 고르기 화면에 가리지 않습니다
 */
const CROP_Y = 0.6;
/**
 * 짧은 화면(높이 740 미만, 색 막대가 가로 줄이 되는 화면 = DressCarousel과 같은 기준)에서 아래 고르기 화면이 차지하는 높이(px).
 * 아이폰 Safari(650)·SE(553)에서 재어 보니 색 막대 위끝이 화면 아래에서 약 355px였습니다 (12.11)
 */
const SHORT_SCREEN = 740;
const SHORT_PANEL = 360;

/** 캐릭터가 서는 자리 = 사진을 찍을 때 숨긴 캐릭터 자리 (마을의 시작 자리, 땅 높이 0) */
const STAND = new THREE.Vector3(PLAYER_START.x, 0, PLAYER_START.z);

/** 사진을 찍은 카메라 (잘라 그리기 전, 사진 한 장 전체를 보는 카메라) */
function makeBaseCamera() {
  const camera = new THREE.PerspectiveCamera(
    CAMERA_FOV,
    PHOTO_W / PHOTO_H,
    0.5,
    200,
  );
  camera.position.set(
    STAND.x + DRESS_CAM.offset[0],
    STAND.y + DRESS_CAM.offset[1],
    STAND.z + DRESS_CAM.offset[2],
  );
  camera.lookAt(
    STAND.x + DRESS_CAM.look[0],
    STAND.y + DRESS_CAM.look[1],
    STAND.z + DRESS_CAM.look[2],
  );
  camera.updateMatrixWorld();
  return camera;
}
/** 캐릭터 발이 사진 위에서부터 몇 % 자리에 있는지 (0~1) */
const FEET_Y = (() => {
  const p = STAND.clone().project(makeBaseCamera());
  return -p.y * 0.5 + 0.5;
})();

/** 화면에 사진을 놓는 자리 (px). 사진(img)과 3D 카메라가 이 값 하나를 같이 써서 늘 딱 겹칩니다 */
export type PhotoLayout = {
  width: number;
  height: number;
  fullW: number;
  fullH: number;
  left: number;
  top: number;
};

/**
 * 화면 크기에 맞춰 사진을 놓을 자리를 정합니다.
 * 1) 사진이 화면을 다 덮을 만큼 키웁니다 (가로는 가운데, 세로는 CROP_Y 자리를 남기고 자름)
 * 2) 짧은 화면에서 캐릭터 발이 아래 고르기 화면에 가리면, 사진을 통째로 그만큼 올립니다.
 *    💡 사진 아래 끝이 화면 안으로 들어오지만, 그 자리는 고르기 화면 뒤라 밤하늘색으로 흐리게 이어 둡니다 (12.11)
 */
function photoLayout(width: number, height: number): PhotoLayout {
  const scale = Math.max(width / PHOTO_W, height / PHOTO_H);
  const fullW = PHOTO_W * scale;
  const fullH = PHOTO_H * scale;
  let top = (fullH - height) * CROP_Y;
  if (height < SHORT_SCREEN) {
    const feet = FEET_Y * fullH - top;
    const goal = height - SHORT_PANEL;
    if (feet > goal) top += feet - goal;
  }
  return { width, height, fullW, fullH, left: (fullW - width) * 0.5, top };
}

/** 사진과 같은 카메라를 만들고, 사진을 놓은 자리와 똑같이 잘라 그리게 합니다 */
function makePhotoCamera(layout: PhotoLayout) {
  const camera = makeBaseCamera();
  camera.setViewOffset(
    layout.fullW,
    layout.fullH,
    layout.left,
    layout.top,
    layout.width,
    layout.height,
  );
  camera.updateMatrixWorld();
  return camera;
}

/** 캐릭터 둘레에 조금 더 내리는 눈 (사진 속 눈과 같이 내려, 캐릭터가 사진에 붙인 스티커처럼 보이지 않게. 마을 눈과 같은 모양·속도) */
const FRONT_SNOW = { radius: 3.5, count: 18, color: "#e8eeff", opacity: 0.9 };

/** 손 흔들기를 되풀이하는 간격(초)과 처음 흔들기까지 기다리는 시간(초) — 예전 로그인 장면과 같은 값 */
const WAVE_EVERY = 3.4;
const FIRST_WAVE = 0.6;
/** 말풍선을 띄울 높이 (머리카락 바로 위. 카메라가 가까워 조금만 높여도 화면에서는 많이 올라갑니다) */
const BUBBLE_HEIGHT = 2.45;
/** 말풍선 아래 끝이 이보다 위로 가지 않게(px): 위 줄(뒤로 가기·언어 버튼)에 가리지 않도록 */
const BUBBLE_MIN_Y = 104;

/** 말풍선 자리 (3D 화면 안 px). 3D 계산으로 머리 위 자리를 구해 바깥 화면 요소에 알려 줍니다 */
type BubbleSpot = { x: number; y: number };

function SceneContents({
  parts,
  wave,
  layout,
  onBubble,
}: {
  parts: CharacterParts;
  wave: boolean;
  layout: PhotoLayout;
  onBubble: (spot: BubbleSpot) => void;
}) {
  const get = useThree((s) => s.get);
  const size = layout;
  const shot = useMemo(() => makePhotoCamera(layout), [layout]);
  // 머리 위 자리를 화면 px로 바꿔 알려 줍니다 (말풍선은 3D가 아니라 보통 화면 요소라 글자가 또렷함)
  useEffect(() => {
    const p = STAND.clone()
      .add(new THREE.Vector3(0, BUBBLE_HEIGHT, 0))
      .project(shot);
    onBubble({
      x: (p.x * 0.5 + 0.5) * size.width,
      y: (-p.y * 0.5 + 0.5) * size.height,
    });
  }, [shot, size.width, size.height, onBubble]);
  // 3D 도구의 기본 카메라를 사진 카메라와 똑같이 맞춥니다 (자리·각도·화각·잘린 범위 모두)
  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.copy(shot);
    camera.updateProjectionMatrix();
  }, [get, shot]);
  return (
    <>
      <SnowPoints {...FRONT_SNOW} center={[STAND.x, STAND.z]} />
      <Suspense fallback={null}>
        <StandingCharacter parts={parts} wave={wave} />
      </Suspense>
      {/* 펫은 따로 받습니다: 펫 파일을 받는 동안에도 캐릭터는 먼저 보이게 */}
      {isPetKey(parts.pet) && (
        <Suspense fallback={null}>
          <StandingPet kind={parts.pet} />
        </Suspense>
      )}
    </>
  );
}

/**
 * 카메라 쪽을 보고 서서 숨 쉬듯 살짝 흔들리는 캐릭터 (마을 안 캐릭터와 똑같이 만듭니다)
 * wave가 켜지면(③ 로그인) 그 자리에서 손을 흔듭니다 (마을 감정표현 「안녕」과 같은 동작)
 */
function StandingCharacter({
  parts,
  wave,
}: {
  parts: CharacterParts;
  wave: boolean;
}) {
  const { scene } = useGLTF(CHIBI_MODEL_URL);
  const chibi = useMemo(() => createChibi(scene, parts), [scene, parts]);
  // 옷을 갈아입어 새로 만들었거나 화면을 떠날 때, 전에 쓰던 것을 놓아 줍니다
  useEffect(() => () => disposeChibi(chibi), [chibi]);
  // 마을 밤과 같이: 캐릭터가 자기 색을 스스로 조금 밝혀 어두운 밤에도 잘 보이게
  useEffect(() => setChibiNight(chibi, true), [chibi]);
  // 손 흔들기 시계: wave가 켜질 때마다 처음부터 (켜지고 FIRST_WAVE초 뒤 첫 인사)
  const time = useRef(0);
  useEffect(() => {
    time.current = 0;
  }, [wave]);
  // "움직임 줄이기"를 켠 사람에게는 손을 흔들지 않고 숨쉬기만 합니다
  const still = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame((_, delta) => {
    let pose = null;
    if (wave && !still) {
      time.current += Math.min(delta, 0.1);
      const since = time.current - FIRST_WAVE;
      const t = since < 0 ? -1 : since % WAVE_EVERY;
      pose = t < 0 || t > EMOTES.hello.duration ? null : emotePose("hello", t);
    }
    animateChibi(chibi, delta, false, pose);
  });
  return (
    <group position={STAND} rotation={[0, DRESS_FACING, 0]}>
      <primitive object={chibi.mesh} />
      {/* 발밑 둥근 그림자: 마을 밤 화면의 내 캐릭터와 같은 것 (Player.tsx) */}
      <mesh
        position={[0, 0.07, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <planeGeometry args={[1.3, 1.3]} />
        <meshBasicMaterial
          map={softDot()}
          color="#0b1030"
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** 펫이 서는 자리 (마을 꾸미기와 같은 자리) */
const PET_SPOT = dressPetSpot(STAND.x, STAND.z);
/** 펫 발밑 둥근 그림자 크기 (마을 Pets.tsx와 같은 값) */
const PET_SHADOW_SIZE = 0.8 * PET_SIZE;

/**
 * 캐릭터 옆에 서서 카메라 쪽을 보는 펫 한 마리 (12.11)
 * 💡 이 장면에는 펫이 한 마리뿐이라 마을처럼 묶어 그리지 않고 보통 물체 하나로 그립니다.
 *    서 있기만 해서 다리를 움직이는 셰이더도 쓰지 않습니다. 밤 밝기는 캐릭터와 같은 만큼 스스로 밝힙니다
 */
function StandingPet({ kind }: { kind: PetKey }) {
  const { scene } = useGLTF(PET_MODEL_URL);
  const geometry = (
    scene.getObjectByName(`pet_${kind}`) as THREE.Mesh | undefined
  )?.geometry;
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uGlow = { value: CHIBI_NIGHT_GLOW };
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + GLOW_PARS)
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n" + GLOW_EMISSIVE,
        );
    };
    m.customProgramCacheKey = () => "start-pet-glow";
    return m;
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  if (!geometry) return null;
  return (
    <group position={[PET_SPOT.x, STAND.y, PET_SPOT.z]}>
      <mesh
        geometry={geometry}
        material={material}
        rotation={[0, DRESS_FACING, 0]}
        scale={CHIBI_SCALE * PET_SIZE}
      />
      <mesh
        position={[0, 0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      >
        <planeGeometry args={[PET_SHADOW_SIZE, PET_SHADOW_SIZE]} />
        <meshBasicMaterial
          map={softDot()}
          color="#0b1030"
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

interface StartDressSceneProps {
  parts: CharacterParts;
  /** 화면 읽기 도구용 설명 */
  label: string;
  /** true면 ③ 로그인: 손을 흔들고, 말풍선과 아래쪽 어둡게(로그인 버튼용)를 보여 줍니다 */
  wave?: boolean;
  /** 손을 흔들 때 머리 위 말풍선 (「村で待ってるね！」) */
  bubble?: string;
  /** true면 손을 흔들지 않을 때(② 옷 입히기)도 말풍선을 보여 줍니다 (초대받은 사람에게 어느 마을인지 알려 줄 때, 12.15) */
  alwaysBubble?: boolean;
}

export function StartDressScene({
  parts,
  label,
  wave = false,
  bubble,
  alwaysBubble = false,
}: StartDressSceneProps) {
  const [spot, setSpot] = useState<BubbleSpot | null>(null);
  // 사진 칸의 크기를 재서, 사진과 3D 카메라를 놓을 자리를 정합니다 (화면을 돌리거나 Safari 주소창이 접힐 때도 다시 잼)
  const boxRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<PhotoLayout | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      setLayout((prev) =>
        prev && prev.width === w && prev.height === h
          ? prev
          : photoLayout(w, h),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return (
    // fixed: 화면 뒤에 붙어 있습니다. 단계 칸(움직임 transform이 있는 칸) 밖에 두어야 화면에 딱 붙습니다
    <div className="pointer-events-none fixed inset-0 flex justify-center bg-[#1c2346] motion-safe:animate-[sheet-fade_400ms_ease-out_backwards]">
      <div
        ref={boxRef}
        className="relative h-full w-full max-w-md overflow-hidden"
      >
        {layout && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 화면을 덮는 사진 한 장이라 Next 이미지 최적화 대신 그대로 씁니다 (3D 카메라와 자르는 자리를 맞추기 위해) */}
            <img
              src={DRESS_BG_SRC}
              alt=""
              className="absolute max-w-none"
              style={{
                width: layout.fullW,
                height: layout.fullH,
                left: -layout.left,
                top: -layout.top,
              }}
              draggable={false}
            />
            {/* 사진을 올려 아래 끝이 화면 안에 들어올 때, 눈밭과 밤하늘색 바탕이 뚝 끊기지 않게 흐리게 잇기 */}
            {layout.fullH - layout.top < layout.height && (
              <div
                className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent to-[#1c2346]"
                style={{ top: layout.fullH - layout.top - 96 }}
              />
            )}
          </>
        )}
        {/* 넓은 화면에서 사진 양옆이 뚝 끊기지 않게 가장자리를 밤하늘색으로 흐리게 (휴대폰에서는 화면 밖이라 안 보임) */}
        <div className="absolute inset-y-0 -left-px hidden w-10 bg-gradient-to-r from-[#1c2346] to-transparent md:block" />
        <div className="absolute inset-y-0 -right-px hidden w-10 bg-gradient-to-l from-[#1c2346] to-transparent md:block" />
        <div role="img" aria-label={label} className="absolute inset-0">
          {/* alpha: 뒤의 사진이 비치는 투명한 3D 화면 / manual: 화면 크기가 바뀔 때 카메라 비율을 멋대로 바꾸지 않게 */}
          {layout && (
            <Canvas
              dpr={[1, 2]}
              camera={{ near: 0.5, far: 200, manual: true }}
              gl={{ stencil: true, alpha: true }}
            >
              {/* 마을 밤과 같은 빛 (NightAtmosphere.tsx): 푸른 하늘빛 + 달빛 */}
              <hemisphereLight args={["#9fb2f0", "#2c3566", 1.0]} />
              <directionalLight
                position={[-6, 12, 5]}
                color="#b9c7ff"
                intensity={0.9}
              />
              <SceneContents
                parts={parts}
                wave={wave}
                layout={layout}
                onBubble={setSpot}
              />
            </Canvas>
          )}
        </div>

        {/* ③ 머리 위 말풍선: 로그인을 "가입"이 아니라 "이 아이의 부탁 들어주기"로 느끼게 (12.8, 예전 로그인 장면과 같은 모양) */}
        {/* 초대받은 사람은 ②·③ 모두 "어느 마을에서 기다리는지" 말풍선을 봅니다 (예전 금색 초대 알약을 대신함, 12.15) */}
        {(wave || alwaysBubble) && bubble && spot && (
          <div
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ left: spot.x, top: Math.max(spot.y, BUBBLE_MIN_Y) }}
          >
            <div className="relative w-max max-w-[min(80vw,20rem)] text-balance break-words rounded-[18px] bg-white px-3.5 py-1.5 text-center text-[13px] font-bold text-[#1c2550] shadow-[0_4px_14px_rgba(0,0,0,0.3)] motion-safe:animate-[start-rise_450ms_cubic-bezier(0.2,0.8,0.2,1)_600ms_backwards]">
              {bubble}
              {/* 말풍선 꼬리 */}
              <span className="absolute left-1/2 top-full size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-white" />
            </div>
          </div>
        )}

        {/* ③ 아래쪽을 어둡게: 로그인 버튼이 밝은 눈밭 위에서도 또렷하게 */}
        {wave && (
          <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-[#10142e]/90 via-[#10142e]/45 to-transparent motion-safe:animate-[sheet-fade_400ms_ease-out_backwards]" />
        )}
      </div>
    </div>
  );
}
