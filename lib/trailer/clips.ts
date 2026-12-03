// 홍보 릴스용 원본 클립 목록입니다. (docs/marketing/intro-reel-prompt.md의 3번 "클립표")
// 연습용 마을을 /village/demo?shoot=C13&lang=ko 처럼 열면 이 목록의 클립 하나를 "촬영 모드"로 보여 줍니다.
// 실제로 한 장씩 찍어 mp4로 만드는 일은 scripts/trailer/shoot.cjs가 합니다.
//
// 💡 숫자(시간·자리·시야각)만 고쳐서 다시 찍을 수 있게 모아 두었습니다.
//    - 시간 단위: 초 / 자리 단위: 마을 칸 (대왕 트리 높이 = 15.4칸, 트리는 (0, 0)에 있음)
//    - 정면(+z)은 마을 앞쪽입니다. 6명 마을에서 내 집은 왼쪽 뒤, 편지 받는 친구(6번째 주민) 집은 오른쪽 앞입니다.

import type { CharacterParts } from "@/types/domain";
import type { SkyMode } from "@/lib/village/theme";
import { houseSlots, type HouseSlot } from "@/lib/village/layout";
import type { OrnamentDesigns } from "@/lib/decor/treeOrnaments";
import { approachPoint } from "@/lib/village/proximity";
import { BASE_DEFAULTS } from "@/lib/character/parts";
import {
  around,
  deg,
  fromPlayer,
  linear,
  mix,
  mixPose,
  mixVec,
  phase,
  type CamContext,
  type CamPose,
  type Vec3,
} from "./camera";

export type ShootLang = "ko" | "ja";
type Point = { x: number; z: number };

/** 촬영 모드의 주민 수 (나 + 친구 5명) */
export const SHOOT_RESIDENTS = 6;
/** 편지를 받는 친구: 6번째 주민(오른쪽 앞 집). 걷는 길이 트리 앞 광장을 지나가서 예쁘게 보입니다 */
export const FRIEND = 5;

/** 언어별 가짜 주민 이름 (0번이 나). 5번이 편지 받는 친구 */
export const SHOOT_NAMES: Record<ShootLang, readonly string[]> = {
  ko: ["유나", "민준", "서연", "지우", "도윤", "하은"],
  ja: ["ゆうき", "はると", "ひなた", "りん", "あおい", "さくら"],
};
/** 걸어 다니는 다른 주민(가짜 주민)의 이름 */
export const SHOOT_GHOST_NAMES: Record<ShootLang, readonly string[]> = {
  ko: ["민준", "서연", "지우", "도윤"],
  ja: ["はると", "ひなた", "りん", "あおい"],
};

/** 촬영 감독이 클립 안에서 할 수 있는 일 (components/village/trailer/ShootDirector.tsx가 실제로 해 줍니다) */
export interface ShootApi {
  lang: ShootLang;
  setLevel(level: number): void;
  setSky(sky: SkyMode): void;
  walkTo(p: Point): void;
  /** i번째 주민의 우체통 앞으로 걸어가기 */
  walkToMailbox(index: number): void;
  openWrite(index: number): void;
  openCustomize(): void;
  /** 편지 쓰기 칸에 글자를 seconds초 동안 한 글자씩 씁니다 (0이면 바로) */
  type(text: string, seconds: number): void;
  /** 화면의 버튼을 누릅니다. 누른 자리에 손가락 동그라미(탭 표시)가 퍼집니다 */
  tap(selector: string): void;
  /** 꾸미기 창에서 옷 모양을 누릅니다 (예: "sweater") */
  tapShape(shape: string): void;
  /** i번째 주민의 우체통에서 편지가 트리 꼭대기로 날아갑니다 (C27, 촬영 모드에서만 있는 효과) */
  flyLetter(index: number): void;
  /** 내 캐릭터 앞의 i번째 주민 우체통에 편지가 쏙 들어갑니다 (V02, 촬영 모드에서만 있는 효과) */
  dropLetter(index: number): void;
  /** i번째 주민 우체통에 "보냄" 불을 켭니다 (창 없이) */
  markSent(index: number): void;
}

export type ShootEvent = { t: number; run: (api: ShootApi) => void };

export type Clip = {
  id: string;
  /** 파일 이름에 붙는 내용 (예: "장식10") */
  name: string;
  /** 길이(초) */
  duration: number;
  level: number;
  sky: SkyMode;
  /** 내 캐릭터의 옷 */
  parts: CharacterParts;
  /** 내 캐릭터가 처음 서 있을 자리 */
  start: (slots: HouseSlot[]) => Point;
  /** 트리 장식 디자인 (없으면 기본) */
  designs?: OrnamentDesigns;
  /** 걸어 다니는 가짜 주민 수 */
  ghosts?: number;
  /** 가짜 주민이 걷는 길을 정하는 시드 (주소의 ?ghostseed= 가 있으면 그쪽이 먼저) */
  ghostSeed?: number;
  /** 가짜 주민의 머리 색을 모두 이 색으로 (예: "black"). 없으면 주민마다 무작위 */
  ghostHairColor?: string;
  /** 이 날짜인 것처럼 (D-n 표시, 12.25 연출) */
  date?: string;
  /** 집 이름표를 보일지 (기본 true) */
  nameTags?: boolean;
  /** 우체통 가까이에서 뜨는 "편지 쓰기" 말풍선 버튼을 보일지 (기본 false) */
  prompt?: boolean;
  /** 촬영 시작 전에 해 둘 일 (창 열어 두기 등). 끝난 뒤 화면이 자리 잡을 때까지 기다렸다가 찍기 시작합니다 */
  prepare?: (api: ShootApi) => void;
  events: ShootEvent[];
  /** 카메라 자세. t는 클립 안의 시간(초) */
  camera: (ctx: CamContext) => CamPose;
  /** 카메라가 목표 자세를 따라가는 느슨함(초). 0이면 바로. 캐릭터를 따라갈 때 흔들림을 줄입니다 */
  smooth?: number;
};

// ───────── 자주 쓰는 값 ─────────

/** 옷 묶음 (여자 캐릭터 기준) */
const GIRL = BASE_DEFAULTS.girl;
const OUTFIT = {
  /** 기본 옷 (꾸미기 화면 첫 모습) */
  basic: { ...GIRL, topColor: "red" },
  sweater: { ...GIRL, top: "sweater", topColor: "red", bottom: "skirt", bottomColor: "navy", scarf: "muffler", scarfColor: "cream", gloves: "mitten", glovesColor: "red", shoes: "boots", shoesColor: "brown" },
  santa: { ...GIRL, top: "santa", topColor: "red", bottom: "skirt", bottomColor: "red", scarf: "muffler", scarfColor: "cream", gloves: "mitten", glovesColor: "cream", shoes: "boots", shoesColor: "black" },
} satisfies Record<string, CharacterParts>;

/** 장식 단계 클립(C01·C04~C12·C29)이 함께 쓰는 고정 카메라. 하드컷으로 이어도 트리가 1px도 움직이지 않습니다 */
const TREE_FIXED: CamPose = { pos: [0, 6.0, 20], look: [0, 7.0, 0], fov: 60 };

/** 내 우체통 앞 / 친구 우체통 앞 */
const myMailbox = (slots: HouseSlot[]) => approachPoint(slots[0].mailbox);
const friendMailbox = (slots: HouseSlot[]) => approachPoint(slots[FRIEND].mailbox);

/** C24: 내 집 우체통 앞 → 광장 쪽으로 걸어 나오는 길 */
const C24_FROM = myMailbox(houseSlots(SHOOT_RESIDENTS));
// 광장 쪽 (-3.5, 6.5)까지 가면 가로등이 캐릭터를 가려서, 그 길의 55%까지만 걷습니다
const C24_TARGET: Point = { x: C24_FROM.x + (-3.5 - C24_FROM.x) * 0.55, z: C24_FROM.z + (6.5 - C24_FROM.z) * 0.55 };
const C24_DIR: [number, number] = (() => {
  const dx = C24_TARGET.x - C24_FROM.x;
  const dz = C24_TARGET.z - C24_FROM.z;
  const len = Math.hypot(dx, dz) || 1;
  return [dx / len, dz / len];
})();

/** 캐릭터 뒤에서 따라가는 카메라 (체이스 캠) */
function chase(ctx: CamContext, back = 7.5, up = 6.2, lookAhead = 6, lookUp = 0.6, fov = 48): CamPose {
  const p = ctx.player ?? { x: 0, y: 0, z: 0, rot: 0 };
  return { pos: fromPlayer(p, -back, 0, up), look: fromPlayer(p, lookAhead, 0, lookUp), fov };
}

/** 친구 우체통을 크게 보는 자리 (C26 끝 = C27 시작) */
const MAILBOX_CLOSE: CamPose = { pos: [8.3, 2.5, 8.6], look: [4.3, 1.3, 11.0], fov: 36 };

/** 장식 디자인 모음: 40자리에 종류·색·무늬를 돌려 가며 넣습니다 */
function designSet(list: readonly OrnamentDesigns[number][]): OrnamentDesigns {
  const out: Record<number, OrnamentDesigns[number]> = {};
  for (let slot = 0; slot < 40; slot++) out[slot] = list[slot % list.length];
  return out;
}
/** C15: 곰 인형 양말, 쿠키(소녀 옷), 리본 단 금색 종, 눈꽃, 타탄 체크 방울 */
const SHOWCASE = designSet([
  { kind: "stocking", color: "red", picks: [0, 1, 0] },
  { kind: "cookie", color: "brown", picks: [0, 1, 0] },
  { kind: "yellow_bell", color: "yellow", picks: [0, 0, 1] },
  { kind: "snowflake", color: "sky", picks: [1, 0, 1] },
  { kind: "bauble", color: "red", picks: [1, 0, 0] },
  { kind: "candy_cane", color: "red", picks: [0, 0, 0] },
]);
/** C29b: 빨강·금색 방울 */
const RED_GOLD = designSet([
  { kind: "bauble", color: "red", picks: [1, 0, 0] },
  { kind: "bauble", color: "yellow", picks: [0, 0, 0] },
  { kind: "yellow_bell", color: "yellow", picks: [0, 0, 0] },
]);
/** C29c: 분홍·하늘·크림의 양말·쿠키·지팡이 사탕 */
const PASTEL = designSet([
  { kind: "stocking", color: "pink", picks: [1, 1, 0] },
  { kind: "cookie", color: "brown", picks: [1, 2, 0] },
  { kind: "candy_cane", color: "sky", picks: [1, 0, 0] },
  { kind: "bauble", color: "purple", picks: [0, 1, 0] },
]);

// ───────── 「산타의 편지」 v2 릴스 (V01~V08) ─────────
// 구성안: ~/Downloads/하유크 메인 릴스「산타의 편지」v2 구성안.md
// 화면에 글자가 보이지 않게 이름표를 모두 꺼서, 한 번만 찍어 한국어·일본어판에 함께 씁니다.

/** V04·V05: 빨강으로 가득한 장식 (방울·양말·지팡이 사탕·눈꽃 모두 빨강) */
const ALL_RED = designSet([
  { kind: "bauble", color: "red", picks: [0, 0, 0] },
  { kind: "bauble", color: "red", picks: [1, 0, 0] },
  { kind: "stocking", color: "red", picks: [0, 1, 0] },
  { kind: "candy_cane", color: "red", picks: [0, 0, 0] },
  { kind: "snowflake", color: "red", picks: [0, 0, 0] },
]);
/** V06: 색 톤을 바꾼 장식 (하늘색·보라·남색, 빨강과 가장 대비가 큼) */
const ICY_BLUE = designSet([
  { kind: "bauble", color: "sky", picks: [0, 0, 0] },
  { kind: "snowflake", color: "sky", picks: [1, 0, 0] },
  { kind: "bauble", color: "purple", picks: [1, 0, 0] },
  { kind: "yellow_bell", color: "navy", picks: [0, 0, 0] },
  { kind: "stocking", color: "sky", picks: [0, 1, 0] },
]);

/** V01·V02: 산타 옷 캐릭터가 출발하는 자리 (트리 앞 왼쪽) → 친구(오른쪽 앞 집) 우체통으로 걸어감
 *  💡 캐릭터는 걸어온 방향을 그대로 보고 섭니다. 그래서 앞모습을 찍으려면 카메라를 걸어가는 쪽 앞
 *     (오른쪽 앞 바깥, 집 3번과 5번 사이 틈)에 두고 마을 안쪽을 보게 합니다 */
const V_WALK_FROM: Point = { x: -4.5, z: 6.5 };
/** V04~V06: 위에서 내려다보는 카메라. 트리 둘레 angleDeg 방향, 클립 동안 2°만 아주 천천히 돕니다 */
function topView(angleDeg: number) {
  return ({ t }: CamContext): CamPose => ({
    pos: around(deg(angleDeg + mix(0, 2, linear(t / 4))), 19, 22),
    look: [0, 5.5, 0],
    fov: 54,
  });
}
/** V04~V06: 내 캐릭터도 트리 앞 광장을 가로질러 걸어서, 화면이 멈춰 보이지 않게 합니다 (컷마다 방향을 바꿈)
 *  화면 밖(옆으로 10칸)에서 출발해 반대쪽 화면 밖까지 20칸 = 약 4.4초라, 4초 내내 걷습니다 */
function crossWalk(id: string, name: string, level: number, sky: SkyMode, designs: OrnamentDesigns, angleDeg: number, fromX: number): Clip {
  // 카메라 방향(angleDeg)에서 본 "트리 앞" 줄을 따라 걷습니다
  const a = deg(angleDeg);
  const at = (side: number): Point => ({ x: Math.sin(a) * 7.5 + Math.cos(a) * side, z: Math.cos(a) * 7.5 - Math.sin(a) * side });
  return {
    id,
    name,
    duration: 4,
    level,
    sky,
    parts: OUTFIT.santa,
    start: () => at(fromX),
    designs,
    ghosts: 4,
    nameTags: false,
    events: [{ t: 0.1, run: (api) => api.walkTo(at(-fromX)) }],
    camera: topView(angleDeg),
  };
}

const SANTA_LETTER_CLIPS: Clip[] = [
  {
    // 와이드: 트리는 왼쪽 뒤, 우체통은 오른쪽. 산타 옷 캐릭터가 비스듬한 앞모습으로 걸어감
    // 카메라는 오른쪽 앞 바깥(집 3번과 5번 사이 틈 너머)에 둬서 집 벽이 가리지 않게 합니다
    id: "V01",
    name: "와이드걷기",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => V_WALK_FROM,
    nameTags: false,
    events: [{ t: 0.8, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: () => ({ pos: [16.5, 5.0, 19.5], look: [1.5, 4.6, 6.5], fov: 52 }),
  },
  {
    // V01과 같은 장면 + 뒤에서 다른 주민(가짜 주민) 2명이 걸어 다님. 서 있는 앞부분은 편집에서 잘라 씁니다
    // 시드 6: 두 주민이 트리 앞 광장(내 캐릭터 뒤)에서만 걸어 다님 (1~8을 찍어 비교해 고름)
    id: "V01b",
    name: "와이드걷기_주민",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => V_WALK_FROM,
    nameTags: false,
    ghosts: 2,
    ghostSeed: 6,
    events: [{ t: 0.8, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: () => ({ pos: [16.5, 5.0, 19.5], look: [1.5, 4.6, 6.5], fov: 52 }),
  },
  {
    // V01b의 가로(16:9) 판. X 광고(사진·영상 카드)는 16:9만 받아서 따로 찍습니다
    // 찍는 법: node scripts/trailer/shoot.cjs V01w --landscape  (편집에서 앞 0.6초를 잘라 씀)
    // 세로 카메라를 그대로 쓰면 캐릭터가 점처럼 작아져서, 조금 당기고 시선을 낮춰 우체통까지 다 들어오게 했습니다
    // 시드 1: 두 주민이 트리 앞 광장 가운데를 걸어 잘 보이고, 내 캐릭터를 가리지 않음 (가로 화면 기준 1~8 비교)
    id: "V01w",
    name: "와이드걷기_주민_가로",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => V_WALK_FROM,
    nameTags: false,
    ghosts: 2,
    ghostSeed: 1,
    // 다른 주민은 모두 검은 머리 (주인공 갈색 머리가 눈에 띄게)
    ghostHairColor: "black",
    events: [{ t: 0.8, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: () => ({ pos: [16.0, 6.2, 21.5], look: [0.5, 3.6, 7.0], fov: 36 }),
  },
  {
    // V01w의 정사각형(1:1) 판. X 광고에서 영상과 사진을 함께 넣을 때 1:1끼리 맞춥니다
    // 찍는 법: node scripts/trailer/shoot.cjs V01s --square --hq  (편집에서 앞 0.6초를 잘라 씀)
    // 정사각형은 좌우가 좁아서 시야각을 넓히고(36→46), 트리 꼭대기가 들어오게 시선을 올렸습니다
    id: "V01s",
    name: "와이드걷기_주민_정사각",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => V_WALK_FROM,
    nameTags: false,
    ghosts: 2,
    ghostSeed: 1,
    ghostHairColor: "black",
    events: [{ t: 0.8, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: () => ({ pos: [16.0, 6.2, 21.5], look: [0.5, 4.8, 7.0], fov: 46 }),
  },
  {
    // 한 단계 가까이: 캐릭터 전신 + 우체통 + 뒤의 트리 일부. 도착 → 편지 쏙 → "보냄" 불
    id: "V02",
    name: "우체통앞",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: -3.5, z: 8 }),
    nameTags: false,
    events: [
      { t: 0.3, run: (api) => api.walkToMailbox(FRIEND) },
      { t: 2.5, run: (api) => api.dropLetter(FRIEND) },
      { t: 3.1, run: (api) => api.markSent(FRIEND) },
    ],
    camera: () => ({ pos: [11.5, 4.2, 15.5], look: [3.4, 2.6, 9.2], fov: 50 }),
  },
  // V03a·b: 같은 고정 카메라로 전구 줄이 없는 트리(20%)와 있는 트리(30%). 편집에서 마스크로 아래→위로 겹칩니다
  ...([["V03a", "전구없음", 2], ["V03b", "전구있음", 3]] as const).map(
    ([id, name, level]): Clip => ({
      id,
      name,
      duration: 3,
      level,
      sky: "night",
      parts: OUTFIT.santa,
      start: () => ({ x: 0, z: 40 }),
      nameTags: false,
      events: [],
      camera: () => TREE_FIXED,
    }),
  ),
  crossWalk("V04", "빨강80_낮", 8, "day", ALL_RED, 0, -10),
  crossWalk("V05", "빨강90_밤", 9, "night", ALL_RED, 30, 10),
  crossWalk("V06", "색바꿈90_밤", 9, "night", ICY_BLUE, 60, -10),
  {
    // 트리 아래에서 꼭대기를 올려다봄 → 1초에 100%가 되며 대왕별
    id: "V07",
    name: "꼭대기올려다보기",
    duration: 5,
    level: 9,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: 0, z: 40 }),
    designs: ICY_BLUE,
    nameTags: false,
    events: [{ t: 1.0, run: (api) => api.setLevel(10) }],
    camera: ({ t }) => ({ pos: around(deg(mix(-8, 6, linear(t / 5))), 6.2, 0.9), look: [0, 15.6, 0], fov: 62 }),
  },
  {
    // 별과 밤하늘 + 폭죽 (100%에서는 폭죽이 계속 터집니다). 아주 느리게 확대
    id: "V08",
    name: "별과밤하늘",
    duration: 6,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: 0, z: 40 }),
    designs: ICY_BLUE,
    nameTags: false,
    events: [],
    camera: ({ t }) => ({ pos: around(deg(10), 17, 9), look: [0, 16.5, 0], fov: mix(56, 51, linear(t / 6)) }),
  },
];

/** 같은 고정 카메라에서 장식 단계 하나를 올리는 클립 (C04~C12) */
function stageClip(level: number): Clip {
  return {
    id: `C${String(level + 3).padStart(2, "0")}`,
    name: `장식${level * 10}`,
    duration: 3,
    level: level - 1,
    sky: "night",
    parts: OUTFIT.sweater,
    start: () => ({ x: 0, z: 40 }), // 캐릭터는 화면 밖에
    events: [{ t: 0.2, run: (api) => api.setLevel(level) }],
    camera: () => TREE_FIXED,
  };
}

/** C29a~c: 90% 트리, 장식 디자인만 다르게 */
function designClip(id: string, name: string, designs?: OrnamentDesigns): Clip {
  return {
    id,
    name,
    duration: 3,
    level: 9,
    sky: "night",
    parts: OUTFIT.sweater,
    start: () => ({ x: 0, z: 40 }),
    designs,
    events: [],
    camera: () => TREE_FIXED,
  };
}

/** 꾸미기 화면 클립 (C18~C22): 앞 클립의 옷에서 시작해 0.2초에 상의를 바꿉니다 */
function outfitClip(id: string, name: string, from: string, to: string | null): Clip {
  return {
    id,
    name,
    duration: 3,
    level: 10,
    sky: "night",
    parts: { ...OUTFIT.basic, top: from },
    start: (slots) => myMailbox(slots),
    prepare: (api) => api.openCustomize(),
    events: to ? [{ t: 0.2, run: (api) => api.tapShape(to) }] : [],
    camera: (ctx) => chase(ctx),
  };
}

// ───────── 홍보 사진(SNS용 한 장짜리)을 찍는 장면 ─────────
// 영상과 달리 카메라 자리를 촬영 프로그램이 정합니다: 페이지를 열기 전에 window.__photoCam 에 자세를 넣어 두면 그 자리에서 찍어요.
// (그래서 자리를 바꿔 볼 때마다 다시 빌드하지 않아도 됩니다. 넣지 않으면 마을 전경)
// window.__photoStart 를 넣으면 내 캐릭터가 그 자리에 서 있어요. window.__photoLevel 로 트리 단계를 정해요 (기본 6).

declare global {
  interface Window {
    __photoCam?: CamPose;
    __photoStart?: Point;
    /** 트리 장식 단계 (0~10, 넣지 않으면 6) */
    __photoLevel?: number;
    /** S01: 내 캐릭터가 이 자리 쪽으로 한 걸음 걸어 그쪽을 보게 합니다 (캐릭터는 걸어온 방향을 보고 섭니다) */
    __photoFace?: Point;
    /** 사진 전용: 집 창문 자리에 덧대는 따뜻한 빛 판 (집 기준 좌표, 집 크기 배율 전). 진짜 조명이 아니라 밝은 색 판입니다 */
    __photoWin?: { x: number; y: number; z: number; ry: number; w: number; h: number }[];
    /** 사진 전용: 숨길 가로등 번호 (0~7, layout.ts의 lampPositions 순서) */
    __photoHideLamps?: number[];
    /** 사진 전용: 굴뚝 연기 길이·굵기 배율 (1 = 평소) */
    __photoSmoke?: number;
    /** 사진 전용: 내 캐릭터 옆에 함께 설 친구 캐릭터 (from에서 to로 걸어와 to 쪽을 봄) */
    __photoBuddy?: { from: Point; to: Point; parts: CharacterParts };
    /** 사진 전용: 울타리에서 빼낼 각도 구간 [시작, 끝] (라디안, 0 = +z 방향). 카메라를 울타리 밖에 둘 때 */
    __photoHideFenceArc?: [number, number];
    /** 사진 전용: 눈송이 한 알의 최대 크기 (화면 픽셀). 큰 눈송이를 없앨 때 */
    __photoSnowMax?: number;
  }
}

const PHOTO_DEFAULT_CAM: CamPose = { pos: around(deg(-14), 40, 24), look: [0, 4, 0], fov: 40 };
const photoCam = (): CamPose => (typeof window !== "undefined" && window.__photoCam) || PHOTO_DEFAULT_CAM;
const photoStart = (): Point => (typeof window !== "undefined" && window.__photoStart) || { x: -2.5, z: 9.5 };

function photoClip(id: string, name: string, sky: SkyMode, nameTags: boolean): Clip {
  return {
    id,
    name,
    duration: 6,
    // 페이지를 열 때 읽도록 getter로 둡니다 (window.__photoLevel)
    get level() {
      return (typeof window !== "undefined" && window.__photoLevel) || 6;
    },
    sky,
    parts: OUTFIT.santa,
    start: photoStart,
    ghosts: 4,
    nameTags,
    events: [],
    camera: photoCam,
  };
}

const PHOTO_CLIPS: Clip[] = [
  photoClip("P01", "사진_밤_이름표", "night", true),
  photoClip("P02", "사진_밤", "night", false),
  photoClip("P03", "사진_낮_이름표", "day", true),
  photoClip("P04", "사진_낮", "day", false),
  {
    // 세로 3:4 캐릭터 사진: 단발머리 산타 옷 여자 캐릭터가 집 앞에 서 있음 (가짜 주민 없음, 이름표 없음)
    id: "S01",
    name: "사진_산타단발",
    duration: 6,
    get level() {
      return (typeof window !== "undefined" && window.__photoLevel) || 6;
    },
    sky: "night",
    parts: { ...OUTFIT.santa, hair: "wavy_bob", hairColor: "brown" },
    start: photoStart,
    nameTags: false,
    events: [
      {
        t: 0.1,
        run: (api) => {
          const face = typeof window !== "undefined" ? window.__photoFace : undefined;
          if (face) api.walkTo(face);
        },
      },
    ],
    camera: photoCam,
  },
];

// ───────── 클립 목록 ─────────

const LETTER_TEXT: Record<ShootLang, string> = { ko: "올해 고마웠어", ja: "今年もありがとう" };
/** 편지 쓰기 창의 "보내기" 버튼 */
const SEND_BUTTON = '[role="dialog"] button[type="submit"]';
/** 우체통 가까이에서 뜨는 말풍선 버튼 (편지 아이콘이 들어 있는 버튼) */
const PROMPT_BUTTON = "button:has(.lucide-mail)";

export const CLIPS: readonly Clip[] = [
  {
    id: "C01",
    name: "빈트리",
    duration: 5,
    level: 0,
    sky: "night",
    parts: OUTFIT.sweater,
    start: () => ({ x: 0, z: 40 }),
    events: [],
    camera: () => TREE_FIXED,
  },
  {
    // 내 집 앞에서 친구 집 우체통까지 걸어감. 뒤따라가는 카메라
    id: "C02",
    name: "우체통까지걷기",
    duration: 6,
    level: 4,
    sky: "night",
    parts: OUTFIT.sweater,
    start: (slots) => myMailbox(slots),
    events: [{ t: 0.3, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: (ctx) => chase(ctx),
    smooth: 0.45,
  },
  {
    // 말풍선 버튼 누르기 → 편지 쓰기 창 → 한 글자씩 → 보내기
    id: "C03",
    name: "편지쓰기",
    duration: 6,
    level: 4,
    sky: "night",
    parts: OUTFIT.sweater,
    start: (slots) => friendMailbox(slots),
    prompt: true,
    events: [
      { t: 0.4, run: (api) => api.tap(PROMPT_BUTTON) },
      { t: 1.1, run: (api) => api.type(LETTER_TEXT[api.lang], 2.4) },
      { t: 4.0, run: (api) => api.tap(SEND_BUTTON) },
    ],
    camera: () => ({ pos: [1.6, 3.6, 5.4], look: [4.3, 1.4, 11.0], fov: 40 }),
  },
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(stageClip),
  {
    // 90%에서 시작해 0.5초에 100% → 대왕별 + 폭죽. 트리 밑에서 올려다보며 나선으로 올라감
    id: "C13",
    name: "트리100",
    duration: 8,
    level: 9,
    sky: "night",
    parts: OUTFIT.sweater,
    start: () => ({ x: 0, z: 40 }),
    events: [{ t: 0.5, run: (api) => api.setLevel(10) }],
    camera: ({ t }) => {
      const k = phase(t, 0, 8);
      const angle = deg(mix(-12, 78, k));
      return {
        pos: around(angle, mix(11, 23, k), mix(1.0, 13.5, k)),
        look: [0, mix(9.5, 16.2, k), 0],
        fov: mix(58, 50, k),
      };
    },
  },
  {
    // 편지함: 잠긴 편지 · 12월 25일에 열려요 (D-n)
    id: "C14",
    name: "잠긴편지",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.sweater,
    start: (slots) => myMailbox(slots),
    prompt: true,
    date: "2026-12-04T20:00",
    events: [{ t: 0.4, run: (api) => api.tap(PROMPT_BUTTON) }],
    camera: () => ({ pos: [-5.5, 3.8, 1.0], look: [-11.2, 1.4, -3.4], fov: 42 }),
  },
  {
    // 100% 트리의 장식을 가까이에서 스치듯 지나감 (장식 디자인을 미리 바꿔 둠)
    id: "C15",
    name: "장식클로즈업",
    duration: 10,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: Math.sin(deg(8)) * 6.6, z: Math.cos(deg(8)) * 6.6 }),
    designs: SHOWCASE,
    nameTags: false,
    events: [],
    camera: ({ t }) => {
      const a = deg(mix(-55, 35, linear(t / 10)));
      return { pos: around(a, 8.4, 2.4), look: around(a + 0.55, 4.0, 3.6), fov: 44 };
    },
  },
  {
    // 아침 2초 → 밤 (앱처럼 한 번에 바뀜)
    id: "C16",
    name: "낮밤전환",
    duration: 6,
    level: 10,
    sky: "day",
    parts: OUTFIT.sweater,
    start: () => ({ x: -2.5, z: 9.5 }),
    ghosts: 3,
    events: [{ t: 2.0, run: (api) => api.setSky("night") }],
    camera: ({ t }) => ({ pos: [0, 8, mix(31, 27.5, linear(t / 6))], look: [0, 5.5, 0], fov: 45 }),
  },
  // C16b: 편집에서 낮·밤을 녹아들듯 겹치려고, 같은 카메라로 낮판·밤판을 따로 찍습니다
  ...(["day", "night"] as const).map(
    (sky): Clip => ({
      id: `C16b-${sky}`,
      name: sky === "day" ? "낮밤겹치기_낮" : "낮밤겹치기_밤",
      duration: 3,
      level: 10,
      sky,
      parts: OUTFIT.sweater,
      start: () => ({ x: -2.5, z: 9.5 }),
      ghosts: 3,
      events: [],
      camera: ({ t }) => ({ pos: [0, 8, mix(30, 28.5, linear(t / 3))], look: [0, 5.5, 0], fov: 45 }),
    }),
  ),
  {
    // 높은 곳에서 마을 전체를 아주 천천히 돌기
    id: "C17",
    name: "마을전경밤",
    duration: 5,
    level: 10,
    sky: "night",
    parts: OUTFIT.sweater,
    start: () => ({ x: -2.5, z: 9.5 }),
    ghosts: 4,
    events: [],
    camera: ({ t }) => {
      const a = deg(mix(-18, -6, linear(t / 5)));
      return { pos: around(a, 44, 31), look: [0, 2.5, 0], fov: 40 };
    },
  },
  outfitClip("C18", "꾸미기화면", "cardigan", null),
  outfitClip("C19", "니트", "cardigan", "sweater"),
  outfitClip("C20", "패딩", "sweater", "puffer"),
  outfitClip("C21", "후드티", "puffer", "hoodie"),
  outfitClip("C22", "산타옷", "hoodie", "santa"),
  {
    // 산타 옷 캐릭터가 트리 쪽으로 걸어가는 뒷모습
    id: "C23",
    name: "마을로걸어나가기",
    duration: 5,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: 0, z: 17.5 }),
    events: [{ t: 0.2, run: (api) => api.walkTo({ x: 0, z: 7.6 }) }],
    // 캐릭터가 도는 방향을 따라가면 처음에 카메라가 반 바퀴 휙 돌아서, 늘 트리 쪽(-z)을 보는 고정 방향으로 따라갑니다
    camera: (ctx) => {
      const p = ctx.player ?? { x: 0, y: 0, z: 17.5, rot: 0 };
      return { pos: [p.x, 3.4, p.z + 6.2], look: [p.x, 4.6, p.z - 6], fov: 50 };
    },
    smooth: 0.4,
  },
  {
    // 산타 옷 여자 캐릭터가 내 집 앞에서 걸어 나옴. 캐릭터 정면, 다가오는 만큼 카메라가 뒷걸음질
    id: "C24",
    name: "산타집에서나오기",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => myMailbox(slots),
    events: [{ t: 0.4, run: (api) => api.walkTo(C24_TARGET) }],
    // 걸어오는 방향(내 집 → 목표)의 앞쪽에 카메라를 두고, 캐릭터가 다가오는 만큼 같이 뒷걸음질합니다.
    // (캐릭터가 도는 방향을 쓰면 걷기 시작할 때 카메라가 휙 돌아서, 방향을 미리 정해 둡니다)
    camera: (ctx) => {
      const p = ctx.player ?? { x: C24_FROM.x, y: 0, z: C24_FROM.z, rot: 0 };
      const [dx, dz] = C24_DIR;
      return {
        pos: [p.x + dx * 6 - dz * 1.1, p.y + 2.2, p.z + dz * 6 + dx * 1.1],
        look: [p.x, p.y + 1.15, p.z],
        fov: 42,
      };
    },
    // 느슨하게 따라가면 다가오는 캐릭터에 카메라가 붙어 버려서, 아주 조금만 늦게 따라갑니다
    smooth: 0.12,
  },
  {
    // 친구 집 우체통까지: 뒤따라가다가 옆으로 돌아 나와 나란히 따라감
    id: "C25",
    name: "친구집까지걷기",
    duration: 8,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => myMailbox(slots),
    events: [{ t: 0.3, run: (api) => api.walkToMailbox(FRIEND) }],
    camera: (ctx) => {
      const p = ctx.player ?? { x: 0, y: 0, z: 0, rot: 0 };
      const side: CamPose = { pos: fromPlayer(p, 0.8, -4.8, 1.9), look: fromPlayer(p, 1.4, 0, 1.3), fov: 45 };
      return mixPose(chase(ctx), side, phase(ctx.t, 2.6, 3.8));
    },
    smooth: 0.45,
  },
  {
    // 이미 써 둔 편지를 보내고(봉투에 담기는 연출) → 우체통에 "넣었음" 불이 켜짐
    id: "C26",
    name: "편지넣기",
    duration: 5,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => friendMailbox(slots),
    prepare: (api) => {
      api.openWrite(FRIEND);
      api.type(LETTER_TEXT[api.lang], 0);
    },
    events: [{ t: 0.6, run: (api) => api.tap(SEND_BUTTON) }],
    camera: () => MAILBOX_CLOSE,
  },
  {
    // 우체통에서 빛나는 편지가 트리 꼭대기로 날아감 (촬영 모드에서만 있는 효과)
    id: "C27",
    name: "편지날아가기",
    duration: 2.6,
    level: 4,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => friendMailbox(slots),
    events: [{ t: 0.15, run: (api) => api.flyLetter(FRIEND) }],
    camera: (ctx) => {
      const k = phase(ctx.t, 0.1, 2.0);
      const follow: Vec3 = ctx.letter ?? MAILBOX_CLOSE.look;
      return {
        pos: mixVec(MAILBOX_CLOSE.pos, [3.4, 3.2, 15.5], k),
        look: mixVec(MAILBOX_CLOSE.look, follow, phase(ctx.t, 0.15, 0.6)),
        fov: mix(34, 60, k),
      };
    },
    smooth: 0.18,
  },
  designClip("C29a", "장식디자인_기본"),
  designClip("C29b", "장식디자인_빨강금색", RED_GOLD),
  designClip("C29c", "장식디자인_파스텔", PASTEL),
  ...SANTA_LETTER_CLIPS,
  ...PHOTO_CLIPS,
];

export function findClip(id: string | undefined): Clip | undefined {
  return id ? CLIPS.find((clip) => clip.id === id) : undefined;
}

