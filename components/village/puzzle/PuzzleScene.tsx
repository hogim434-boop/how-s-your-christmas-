"use client";

// 인스타그램 퍼즐 피드(3×3 = 9조각)용 큰 그림을 찍는 3D 장면입니다. 주소: /dev/puzzle
// 서비스에서 쓰는 진짜 부품(대왕 트리·장식 10단계·통나무집·우체통·가로등·꾸미기 캐릭터)을 그대로 세우고,
// 9칸 구도에 맞춰 자리와 카메라만 정했습니다. 그림체를 새로 만들지 않기 위해서입니다.
//
// 찍는 법: scripts/puzzle/shoot.cjs (3240×4320으로 찍고 1080×1440 조각 9개로 자름)
// 화면에 #grid 를 붙이면 자르는 선(가로·세로 1/3, 2/3)이 겹쳐 보입니다. (확인용, 촬영 때는 안 붙임)

import { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import { GiantTree } from "../GiantTree";
import { House } from "../House";
import { Mailbox, MailboxWreaths } from "../Mailbox";
import { Lamps } from "../Lamps";
import { Ground } from "../Ground";
import { Fence } from "../Fence";
import { Forest } from "../Forest";
import { Decorations, sparkle } from "../Decorations";
import type { FireworkShell } from "../VfxFireworks";
import { NightAtmosphere } from "../NightAtmosphere";
import { ShadowFlags } from "../ShadowFlags";
import { SkyEffects } from "../SkyEffects";
import { ChimneySmoke } from "../ChimneySmoke";
import { NightContext } from "../nightContext";
import { softDot } from "../particles";
import { CHIBI_MODEL_URL, createChibi, disposeChibi, setChibiNight } from "../chibiModel";
import { HOUSE_SCALE } from "../House";
import { FENCE_MARGIN, type HouseSlot } from "@/lib/village/layout";
import { createTerrain } from "@/lib/village/terrain";
import { treeOrnaments } from "@/lib/decor/treeOrnaments";
import { SKY_THEMES, VILLAGE_COLORS } from "@/lib/village/theme";
import type { CharacterParts } from "@/types/domain";
import { TREE_HEIGHT } from "@/lib/village/layout";

/** 집이 놓인 원의 반지름 (울타리·숲 위치 계산용. 실제 마을의 가장 작은 마을과 같은 값) */
const VILLAGE_RADIUS = 15;

/** 집 자리를 만듭니다: 집 앞면(+z)이 to 쪽을 보게 돌리고, 우체통은 따로 정한 자리에 둡니다 */
function slot(x: number, z: number, to: { x: number; z: number }, mailbox: { x: number; z: number }): HouseSlot {
  return { x, z, rotation: Math.atan2(to.x - x, to.z - z), mailbox };
}

/**
 * 집 두 채. 순서가 중요합니다: Decorations가 집 번호 % 3 으로 옆 장식을 고릅니다
 * (0번 = 장식된 작은 트리, 1번 = 눈사람). 왼쪽 집에 눈사람이 오도록 왼쪽 집을 1번에 둡니다.
 */
const SLOTS: HouseSlot[] = [
  // 0번: 오른쪽 집 (가운데 줄 오른쪽). 우체통은 집 앞에 붙여 둡니다
  slot(9.45, -17, { x: 2, z: 48 }, { x: 7.8, z: -13 }),
  // 1번: 왼쪽 집 (가운데 줄 왼쪽). 이 집의 우체통은 앞쪽(아래 줄 왼쪽)으로 끌어와 캐릭터가 편지를 넣게 합니다
  slot(-9.45, -17, { x: -2, z: 48 }, { x: -7.1, z: 9.35 }),
];

/**
 * 퍼즐 그림의 폭죽 자리. 마을 폭죽은 트리 바로 뒤에서 크게 터져 자르는 선을 넘고 글자 넣을 빈칸을 가리므로,
 * 윗줄 왼쪽·오른쪽 칸 가운데에 오도록 멀리(z = -60) 옮겨 작게 보이게 합니다.
 * height는 트리 높이(15.4) 위로 얼마나인지입니다 (음수면 트리 꼭대기보다 낮지만, 멀어서 화면에서는 위쪽에 보입니다)
 */
const PUZZLE_SHELLS: FireworkShell[] = [
  { shape: "chrysanthemum", x: -15.2, height: -6, z: -60, delay: 0, period: 4.4 },
  { shape: "ring", x: 15.2, height: -6, z: -60, delay: 0.6, period: 4.6 },
  { shape: "willow", x: -13.5, height: -4.5, z: -62, delay: 2.2, period: 4.8 },
  { shape: "chrysanthemum", x: 13.8, height: -4.8, z: -62, delay: 2.6, period: 5.0 },
];

/**
 * 트리 앞을 가로막는 큰 캔디케인 물음표 ("뭔가 있는데 아직 안 보여 줄 거야" 하는 느낌으로 궁금하게 만들기)
 * 글꼴 파일 없이, 둥근 관(Tube)을 "?" 모양 길을 따라 만들고 아래에 공(점)을 둡니다.
 * 진짜 조명은 쓰지 않고, 스스로 빛나는 색(emissive)과 뒤쪽 빛 번짐 그림으로 빛나 보이게 합니다.
 */
/** 트리 실루엣 색 (밤하늘·숲과 구분되는 차분한 초록 한 가지) */
const TREE_SILHOUETTE = "#2f6b47";
/** classic 트리 색에 곱하는 색: 밝은 연두 → 짙고 차분한 초록 (참고 그림처럼) */
const CLASSIC_TREE_TINT = "#5a7a62";

/** 캐릭터 한 명의 자리·옷·자세 */
type Pose = {
  parts: CharacterParts;
  position: [number, number, number];
  /** 몸이 바라보는 방향 (y축 회전, 라디안. 0 = 카메라 쪽) */
  turn: number;
  /** 팔 각도 (왼팔, 오른팔). 0 = 내림, 음수로 갈수록 앞으로 들어 올림 (-π 가까이면 머리 위) */
  arms: [number, number];
  /** 편지를 든 손 (그 손 앞에 봉투를 그립니다) */
  letter?: "left" | "right";
};

const santaGirl: CharacterParts = {
  base: "girl",
  hair: "wavy",
  hairColor: "brown",
  top: "santa",
  topColor: "red",
  bottom: "skirt",
  bottomColor: "red",
  gloves: "mitten",
  glovesColor: "cream",
  scarf: "none",
  scarfColor: "red",
  shoes: "boots",
  shoesColor: "black",
};
const friendBoy: CharacterParts = {
  base: "boy",
  hair: "spiky",
  hairColor: "chocolate",
  top: "puffer",
  topColor: "green",
  bottom: "pants",
  bottomColor: "navy",
  gloves: "knit",
  glovesColor: "red",
  scarf: "muffler",
  scarfColor: "red",
  shoes: "boots",
  shoesColor: "brown",
};
const friendGirl: CharacterParts = {
  base: "girl",
  hair: "wavy",
  hairColor: "brown",
  top: "sweater",
  topColor: "yellow",
  bottom: "skirt",
  bottomColor: "navy",
  gloves: "mitten",
  glovesColor: "red",
  scarf: "muffler",
  scarfColor: "cream",
  shoes: "boots",
  shoesColor: "brown",
};

const MAILBOX = SLOTS[1].mailbox;

const POSES: Pose[] = [
  // 아래 줄 왼쪽: 산타 옷 여자 캐릭터가 우체통 앞에서 편지를 넣는 모습
  // 우체통은 캐릭터의 앞쪽 왼편(카메라 쪽)에 있습니다. 카메라를 거의 마주 보게 서서 얼굴이 보이고, 오른팔로 편지를 내밉니다
  // (카메라가 위에서 내려다보므로 옆모습이면 긴 머리에 얼굴이 가려집니다)
  {
    parts: santaGirl,
    position: [MAILBOX.x + 1.35, 0, MAILBOX.z - 0.35],
    turn: -1.05,
    arms: [-0.1, -1.75],
    letter: "right",
  },
  // 아래 줄 오른쪽: 손 흔드는 친구 둘
  { parts: friendBoy, position: [4.9, 0, 9.4], turn: -0.25, arms: [0.05, -2.75] },
  { parts: friendGirl, position: [6.6, 0, 8.8], turn: -0.45, arms: [-2.75, 0.05] },
];

/** 포즈 그대로 서 있는 캐릭터 한 명 (걷지 않음) */
function PosedChibi({ pose }: { pose: Pose }) {
  const { scene } = useGLTF(CHIBI_MODEL_URL);
  const chibi = useMemo(() => createChibi(scene, pose.parts), [scene, pose.parts]);
  useEffect(() => () => disposeChibi(chibi), [chibi]);
  useEffect(() => {
    setChibiNight(chibi, true);
    // 팔다리 각도: 왼팔, 오른팔, 왼다리, 오른다리
    chibi.swing.set(pose.arms[0], pose.arms[1], 0, 0);
  }, [chibi, pose.arms]);
  return (
    <group position={pose.position} rotation={[0, pose.turn, 0]}>
      <primitive object={chibi.mesh} />
      {/* 발밑의 둥근 그림자 (Player.tsx와 같은 값) */}
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[1.3, 1.3]} />
        <meshBasicMaterial map={softDot()} color="#0b1030" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {pose.letter && (
        // 오른손 앞에 든 편지 (촬영 모드의 날아가는 편지와 같은 색: 크림색 봉투 + 빨간 봉인)
        <group position={[pose.letter === "left" ? 0.27 : -0.27, 1.32, 0.5]} rotation={[-0.6, 0, 0.1]}>
          <mesh>
            <boxGeometry args={[0.5, 0.34, 0.04]} />
            <meshBasicMaterial color="#fff4dc" toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.01, 0.025]}>
            <circleGeometry args={[0.07, 20]} />
            <meshBasicMaterial color="#d9433b" toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * 창문 불빛 (가짜 빛). 서비스의 집 창문은 불이 꺼진 모양이라, 퍼즐 그림에서만 창문 유리 위에
 * 따뜻한 색판을 "더하기"로 겹쳐(창살은 그대로 보임) 불이 켜진 것처럼 보이게 합니다. 진짜 조명은 쓰지 않습니다.
 * 자리는 집 안쪽 좌표(houseGeometry.ts의 부품 칸, 집 배율을 곱하기 전)입니다.
 */
const WINDOWS: { position: [number, number, number]; turn: number }[] = [
  // 앞면 창문 (문 오른쪽)
  { position: [0.5, 0.47, 1.0], turn: 0 },
  // 오른쪽 면 창문
  { position: [1.0, 0.47, 0.5], turn: Math.PI / 2 },
];
const WINDOW_COLOR = new THREE.Color("#ffd27a").multiplyScalar(1.6);

function WindowGlows({ slot: s }: { slot: HouseSlot }) {
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, s.rotation, 0]} scale={HOUSE_SCALE}>
      {WINDOWS.map((w, i) => (
        <group key={i} position={w.position} rotation={[0, w.turn, 0]}>
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.36, 0.36]} />
            <meshBasicMaterial color={WINDOW_COLOR} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </mesh>
          <sprite position={[0, 0, 0.08]} scale={0.9}>
            <spriteMaterial map={softDot()} color="#ffc77a" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        </group>
      ))}
    </group>
  );
}

/** 별 둘레의 작은 반짝이 자리 (별 기준 좌표, 크기). 위·옆으로 흩어 놓아 반짝반짝한 느낌을 냅니다 */
const STAR_TWINKLES: [number, number, number][] = [
  [-1.5, 0.9, 0.9],
  [1.4, 1.2, 1.1],
  [-1.1, -0.7, 0.6],
  [1.3, -0.5, 0.7],
  [0.25, 1.9, 0.8],
];

/**
 * "classic" 그림용 트리 꼭대기의 작은 금색 별 (뾰족한 끝 5개).
 * 마을의 큰 별(빛살이 긴 4갈래 별) 대신, 참고 그림처럼 단정한 오각별을 꽂습니다.
 * 진짜 조명 없이 스스로 빛나는 색(emissive)과 뒤쪽의 둥근 빛 번짐 그림으로만 빛나 보이게 합니다.
 */
function GoldStarTopper() {
  const geometry = useMemo(() => {
    // 별 테두리: 바깥 끝 5개와 안쪽 골짜기 5개를 번갈아 잇습니다 (맨 위 끝부터)
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.45;
      const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    // 앞뒤로 두께를 주고 모서리를 비스듬히 깎아(bevel) 입체 금속처럼 보이게
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 });
    g.center();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group position={[0, TREE_HEIGHT + 0.95, 0]}>
      {/* 둥근 빛 번짐 */}
      {/* 연한 노란 빛 번짐. 너무 진하면 별의 뾰족한 끝이 묻혀 별 모양이 흐려지므로 옅게 둡니다 */}
      <sprite scale={3.2}>
        <spriteMaterial map={softDot()} color="#ffd93b" transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      {/* 큰 십자 빛살(✦) + 45도 돌린 작은 빛살 → 8갈래로 반짝여 보입니다.
          별 몸통 뒤에 두어(z 음수) 금색 몸통이 하얗게 바래지 않게 합니다 */}
      <sprite scale={5.2} position={[0, 0, -0.4]}>
        <spriteMaterial map={sparkle()} color="#fff3c8" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite scale={3.2} position={[0, 0, -0.4]}>
        <spriteMaterial map={sparkle()} rotation={Math.PI / 4} color="#ffe39a" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <mesh geometry={geometry} scale={0.95}>
        {/* 밝은 노란색 + 강하게 스스로 빛남. toneMapped={false}: 화면 색 보정이 밝은 노랑을 누렇게 누르지 않게 */}
        <meshStandardMaterial color="#ffe45c" emissive="#ffd21f" emissiveIntensity={1.15} roughness={0.25} metalness={0} flatShading toneMapped={false} />
      </mesh>
      {/* 둘레의 작은 반짝이들 */}
      {STAR_TWINKLES.map(([x, y, size], i) => (
        <sprite key={i} position={[x, y, 0.4]} scale={size}>
          <spriteMaterial map={sparkle()} color="#fff6dc" transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

/** 카메라 자리: 주소 뒤 ?cam=x,y,z&look=x,y,z&fov=n 으로 바꿔 볼 수 있습니다 (구도 맞추기용) */
export type PuzzleCamera = { position: [number, number, number]; look: [number, number, number]; fov: number };

function CameraRig({ cam }: { cam: PuzzleCamera }) {
  // 카메라는 three.js 물체라 직접 고칩니다 (get()으로 꺼내 효과 안에서만 바꿈)
  const get = useThree((s) => s.get);
  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.position.set(...cam.position);
    camera.fov = cam.fov;
    camera.lookAt(...cam.look);
    camera.updateProjectionMatrix();
  }, [get, cam]);
  return null;
}

/** 모델을 다 받고 조금 지나면 window.__puzzleReady = true (촬영 프로그램이 기다립니다) */
function ReadyFlag() {
  const { active, progress } = useProgress();
  useEffect(() => {
    if (active || progress < 100) return;
    const timer = setTimeout(() => ((window as unknown as { __puzzleReady?: boolean }).__puzzleReady = true), 2500);
    return () => clearTimeout(timer);
  }, [active, progress]);
  return null;
}

/**
 * 트리 모양 고르기 (주소 뒤 ?tree=...)
 *  - silhouette(기본): 한 가지 색 실루엣 트리 + 그 위에 얹는 "?" (궁금증 유발 그림)
 *  - classic: 장식 없이 짙은 초록 트리 + 따뜻한 금빛 전구 줄 + 작은 금색 오각별 (참고 그림 느낌, 12.2)
 */
export type PuzzleTree = "silhouette" | "classic";

export default function PuzzleScene({ cam, grid, tree = "silhouette" }: { cam: PuzzleCamera; grid: boolean; tree?: PuzzleTree }) {
  const classic = tree === "classic";
  const fence = VILLAGE_RADIUS + FENCE_MARGIN;
  const detailRadius = fence + 30;
  const terrain = useMemo(() => createTerrain(SLOTS, fence, detailRadius), [fence, detailRadius]);
  // 100% 마을의 트리 장식 (기본 디자인)
  const ornaments = useMemo(() => treeOrnaments(10), []);
  const sky = SKY_THEMES.night;

  return (
    // 3:4 세로 화면. 촬영은 810×1080 화면을 4배로 찍어 3240×4320이 됩니다
    <div className="relative h-dvh w-full bg-black">
      <div className="absolute inset-0">
        <Canvas
          // 촬영 배율(4배)을 그대로 쓰도록 화면의 배율을 따릅니다
          dpr={typeof window === "undefined" ? 1 : window.devicePixelRatio}
          camera={{ fov: cam.fov, near: 0.5, far: 300, position: cam.position }}
          gl={{ stencil: true, preserveDrawingBuffer: true }}
          shadows
        >
          <NightContext.Provider value>
            <color attach="background" args={[sky.sky]} />
            <fog attach="fog" args={[sky.sky, ...sky.fog]} />
            <CameraRig cam={cam} />
            <Suspense fallback={null}>
              <NightAtmosphere villageRadius={fence} slots={SLOTS} heightAt={terrain.heightAt} />
            </Suspense>
            <ShadowFlags />
            <SkyEffects />
            <Suspense fallback={null}>
              <Ground radius={VILLAGE_RADIUS + 80} detailRadius={detailRadius} terrain={terrain} />
              {/* 트리는 모양(실루엣)만 한 가지 색으로 보이고, 장식(오너먼트·전구·별)은 모두 뺍니다.
                  "?"는 촬영 뒤 그림 위에 얹습니다 (scripts/puzzle/gold_text.py) — 얼굴 대신 물음표를 넣은 프로필 그림처럼 */}
              {classic ? <GiantTree tint={CLASSIC_TREE_TINT} /> : <GiantTree silhouette={TREE_SILHOUETTE} />}
              {classic && <GoldStarTopper />}
              <Lamps />
              <Fence radius={fence} />
              <Forest villageRadius={fence} heightAt={terrain.heightAt} />
              {SLOTS.map((s, i) => (
                <group key={i}>
                  <House position={[s.x, 0, s.z]} rotation={s.rotation} wallColor={VILLAGE_COLORS.walls[i]} />
                  <WindowGlows slot={s} />
                  <Mailbox
                    residentId={String(i)}
                    label={`mailbox-${i}`}
                    position={[s.mailbox.x, 0, s.mailbox.z]}
                    // 왼쪽 앞 우체통은 편지 구멍이 뒤쪽 오른편에 선 캐릭터 쪽을 보게 돌립니다
                    rotation={i === 1 ? 1.83 : s.rotation}
                    sent={false}
                    onSelect={() => {}}
                  />
                </group>
              ))}
              <MailboxWreaths slots={[SLOTS[0]]} />
              <Decorations level={10} slots={SLOTS} ornaments={ornaments} fireworkShells={PUZZLE_SHELLS}
                hideStar
                // classic: 오너먼트·전구 줄은 빼고 꼬마 불빛만 드문드문, 루돌프 썰매는 둡니다
                hideSantaRudolph={!classic}
                hideTreeDecor={!classic}
                sparseTreeLights={classic}
              />
              <ChimneySmoke slots={SLOTS} sky="night" />
              {POSES.map((p, i) => (
                <PosedChibi key={i} pose={p} />
              ))}
              <ReadyFlag />
            </Suspense>
          </NightContext.Provider>
        </Canvas>
      </div>
      {grid && (
        // 자르는 선 확인용 (가로·세로 1/3, 2/3)
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="border border-white/60" />
          ))}
        </div>
      )}
    </div>
  );
}
