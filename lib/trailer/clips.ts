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
];

export function findClip(id: string | undefined): Clip | undefined {
  return id ? CLIPS.find((clip) => clip.id === id) : undefined;
}

