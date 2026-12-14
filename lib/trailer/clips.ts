// 홍보 릴스용 원본 클립 목록입니다. (docs/marketing/intro-reel-prompt.md의 3번 "클립표")
// 연습용 마을을 /village/demo?shoot=C13&lang=ko 처럼 열면 이 목록의 클립 하나를 "촬영 모드"로 보여 줍니다.
// 실제로 한 장씩 찍어 mp4로 만드는 일은 scripts/trailer/shoot.cjs가 합니다.
//
// 💡 숫자(시간·자리·시야각)만 고쳐서 다시 찍을 수 있게 모아 두었습니다.
//    - 시간 단위: 초 / 자리 단위: 마을 칸 (대왕 트리 높이 = 15.4칸, 트리는 (0, 0)에 있음)
//    - 정면(+z)은 마을 앞쪽입니다. 6명 마을에서 내 집은 왼쪽 뒤, 편지 받는 친구(6번째 주민) 집은 오른쪽 앞입니다.

import type { CharacterParts } from "@/types/domain";
import type { Messages } from "@/i18n/messages";
import { postSlot, postStandPoint } from "./letterPost";
import type { SkyMode } from "@/lib/village/theme";
import { houseSlots, type HouseSlot } from "@/lib/village/layout";
import type { OrnamentDesigns } from "@/lib/decor/treeOrnaments";
import { approachPoint } from "@/lib/village/proximity";
import { BASE_DEFAULTS, NONE } from "@/lib/character/parts";
import {
  around,
  curvePose,
  glide,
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
/** 촬영 모드의 초대 창에 보이는 링크: 운영 주소 + 진짜처럼 생긴 가짜 초대 코드 (헷갈리는 글자를 뺀 12자, 데이터베이스 규칙과 같은 모양) */
export const SHOOT_INVITE_ORIGIN = "https://www.howsyourchristmas.com";
export const SHOOT_INVITE_CODE = "x7k2m9qp4hwt";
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
  /**
   * 지금 자리에서 points를 차례로 지나는 둥근 곡선으로 seconds초 동안 걷기 (천천히 출발 → 천천히 멈춤).
   * 💡 장애물을 피해 가지 않으니, 트리·집·가로등(트리에서 7.8칸 둘레)을 비켜 가게 점을 정하세요 (lib/trailer/curveWalk.ts)
   */
  walkCurve(points: Point[], seconds: number): void;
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
  /** 내 캐릭터가 i번째 주민 우체통 앞에 서서, 손으로 편지를 구멍에 쏙 넣습니다 (12.7 쇼츠 2화, 촬영 모드에서만 있는 효과, lib/trailer/letterPost.ts) */
  postLetter(index: number): void;
  /** i번째 주민 우체통에 "보냄" 불을 켭니다 (창 없이) */
  markSent(index: number): void;
  /** 이 언어의 화면 문구 묶음 (버튼 이름으로 누를 때 씁니다) */
  t: Messages;
  /** 화면 읽기 이름(aria-label)이나 글자가 text인 버튼을 누릅니다. 예: api.tapText(api.t.menu) */
  tapText(text: string): void;
  /** 편지가 도착한 것처럼 내 집 단계를 level로 올립니다 → 위쪽 배너 + "Lv.n!" 폭죽 (12.5 홍보 샷 U1·U2) */
  raiseHouse(level: number): void;
  /** "없는 동안 내 집이 레벨 업했어요" 배너를 띄웁니다 (다시 들어왔을 때의 알림, 홍보 샷 U3) */
  showHouseRevisit(): void;
  /** ghostSpots의 i번째 주민이 내 인사(👋 안녕)를 받아 하이파이브합니다 (홍보 샷 F2~F4) */
  acceptGreet(index: number): void;
  /** 마을에 보이는 집(주민) 수를 n으로 바꿉니다. 늘어난 집은 톡 솟아오르듯 나타납니다 (사용법 영상 1편 HT1c) */
  setResidents(n: number): void;
  /** 초대 창을 엽니다 (정원 창을 건너뜀). 링크는 운영 주소로 보입니다 (HT1b) */
  openInvite(): void;
  /** 화면 읽기 이름이나 글자가 text인 버튼 자리에 손가락 동그라미만 그립니다 (누르지 않음. LINE처럼 누르면 다른 곳으로 가는 버튼용) */
  ringText(text: string): void;
  /** 화면의 (가로 x, 세로 y) 비율 자리(0~1)에 손가락 동그라미만 그립니다. 3D 속 물건(트리 장식 등)을 누르는 모습용 */
  ringAt(x: number, y: number): void;
  /** 트리의 slot번 장식을 누른 것처럼 장식 바꾸기 창을 엽니다 (사용법 영상 2편 HT2c) */
  pickOrnament(slot: number): void;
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
  /** true면 내 집이 레벨 업할 때 위쪽 배너("편지가 와서 내 집이 레벨 업했어요")를 띄우지 않음. 가운데 "Lv.n!" 폭죽만 (티저 2, 12.7) */
  noHouseBanner?: boolean;
  /** 가운데 "Lv.n!" 폭죽 글자를 이만큼(px) 아래로 내림 (티저 2, 12.7) */
  levelUpDrop?: number;
  /** 우체통 가까이에서 뜨는 "편지 쓰기" 말풍선 버튼을 보일지 (기본 false) */
  prompt?: boolean;
  /** true면 평소 화면 UI(위쪽 막대·메뉴 버튼·배너·토스트·감정표현)를 그대로 보여 줍니다 (기본 false = 3D만). 서비스 화면 캡처용 */
  hud?: boolean;
  /** 주민 이름 (0번이 나). 없으면 SHOOT_NAMES */
  names?: readonly string[];
  /** 위쪽 막대에 보일 마을 이름 (hud 클립용). 없으면 연습용 마을 이름 */
  villageName?: string;
  /** 가짜 주민 이름. 없으면 SHOOT_GHOST_NAMES */
  ghostNames?: readonly string[];
  /** 내 집 단계 (마을 밖 편지, 0~5). 없으면 0 */
  myHouse?: number;
  /** 집마다 단계 (주민 번호 순서, 0~5). 있으면 myHouse 대신 씀. 집 업그레이드를 한 장에 보여 주는 사진용 (12.7) */
  houseLevels?: readonly number[];
  /**
   * 걸어 다니지 않고 정해진 자리에 서는 가짜 주민 (ghosts 대신 씀). 촬영이 시작되면 from에서 to로 한 걸음 걸어와 그쪽을 보고 섭니다.
   * acceptGreet(i)로 내 인사를 받게 할 수 있습니다
   */
  ghostSpots?: { from: Point; to: Point }[];
  /** true면 hud 클립에서도 화면 아래 줄(트리 보기 버튼·안내 문구·메뉴 버튼)은 빼고 보여 줍니다 */
  hideBottomBar?: boolean;
  /** true면 hud 클립에서도 위쪽 막대(마을 이름·D-n·진행률)는 빼고 보여 줍니다. 그 자리에 영상 글자를 얹을 때 */
  hideTopBar?: boolean;
  /** 가짜 주민의 옷·머리 중 바꿀 칸만 (번호 순서). 나머지는 평소처럼 주민마다 정해진 무작위 모습 */
  ghostPartsPatch?: readonly Partial<CharacterParts>[];
  /** true면 둘만 사는 커플 마을 (하트 우체통). residents·ghosts는 쓰지 않는 것이 좋습니다 */
  couple?: boolean;
  /** 처음에 보일 집(주민) 수 (1~6). 없으면 6. 내 집은 늘 0번이라 1이면 내 집만 있는 마을 */
  residents?: number;
  /** 촬영 시작 전에 해 둘 일 (창 열어 두기 등). 끝난 뒤 화면이 자리 잡을 때까지 기다렸다가 찍기 시작합니다 */
  prepare?: (api: ShootApi) => void;
  events: ShootEvent[];
  /** 카메라 자세. t는 클립 안의 시간(초) */
  camera: (ctx: CamContext) => CamPose;
  /** 카메라가 목표 자세를 따라가는 느슨함(초). 0이면 바로. 캐릭터를 따라갈 때 흔들림을 줄입니다 */
  smooth?: number;
  /**
   * true면 촬영 중 장마다 캐릭터 머리 위(말풍선 꼬리 자리)의 화면 위치를 콘솔에 적습니다 ("[shoot] head ...").
   * 편집에서 말풍선을 머리에 붙여 따라가게 할 때 씁니다 (2화 말풍선, 12.8)
   */
  trackHeads?: boolean;
  /** true면 화면을 누른 자리 동그라미를 그리지 않습니다 (감정표현을 누르는 순간이 영상에 들어갈 때) */
  hideTapRings?: boolean;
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
    /** 사진 전용: 집마다 단계 (주민 번호 순서, 0~5). 집 업그레이드 사진용 */
    __photoHouses?: number[];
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
    // 페이지를 열 때 읽도록 getter로 둡니다 (window.__photoHouses)
    get houseLevels() {
      return (typeof window !== "undefined" && window.__photoHouses) || undefined;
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
    // 집마다 단계 (window.__photoHouses). 12.9: 로그인 장면 배경에서 내 집만 2단계(창문 불빛·전구 줄)로 찍으려고 추가
    get houseLevels() {
      return (typeof window !== "undefined" && window.__photoHouses) || undefined;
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

// ───────── X 광고 사진: 집 8채 마을 전·후 비교 + 강아지 산책 (12.12) ─────────
// 카메라·캐릭터 자리는 다른 사진 클립처럼 --cam / --photo 로 정합니다 (다시 빌드하지 않아도 됨)

/** X 광고 사진의 집(주민) 수 */
const XAD_RESIDENTS = 8;
const XAD_NAMES = ["ゆうき", "はると", "ひなた", "りん", "あおい", "さくら", "そうた", "めい"];
/** 전·후 비교의 "후" 집 단계 (주민 번호 순서). 모두 같으면 단조로워서 3~5단계를 섞습니다 */
const XAD_HOUSES_AFTER = [5, 4, 5, 3, 4, 5, 3, 4];
/** 내 캐릭터: 갈색 웨이브 머리 + 빨간 니트·남색 치마 + 강아지 */
const XAD_ME: CharacterParts = { ...OUTFIT.sweater, hair: "wavy", hairColor: "brown", pet: "dog" };
/**
 * 걸어 다니는 주민의 옷 (번호 순서). 남자는 모두 바지, 여자는 바지 또는 치마.
 * 머리는 갈색·진갈색·검정을 섞고, 절반은 강아지를 데리고 다닙니다
 */
const XAD_GHOSTS: CharacterParts[] = [
  { base: "boy", hair: "spiky", hairColor: "black", top: "puffer", topColor: "navy", bottom: "pants", bottomColor: "black", gloves: NONE, glovesColor: "red", scarf: "muffler", scarfColor: "red", shoes: "sneaker", shoesColor: "cream", pet: "dog" },
  { base: "girl", hair: "wavy_bob", hairColor: "black", top: "cardigan", topColor: "pink", bottom: "pants", bottomColor: "cream", gloves: NONE, glovesColor: "red", scarf: NONE, scarfColor: "red", shoes: "boots", shoesColor: "brown", pet: "dog" },
  { base: "boy", hair: "spiky", hairColor: "chocolate", top: "hoodie", topColor: "green", bottom: "pants", bottomColor: "navy", gloves: NONE, glovesColor: "red", scarf: "muffler", scarfColor: "cream", shoes: "sneaker", shoesColor: "black" },
  { base: "girl", hair: "wavy_bun", hairColor: "chocolate", top: "puffer", topColor: "cream", bottom: "skirt", bottomColor: "red", gloves: "mitten", glovesColor: "red", scarf: NONE, scarfColor: "red", shoes: "boots", shoesColor: "black", pet: "dog" },
  { base: "boy", hair: "spiky", hairColor: "brown", top: "sweater", topColor: "cream", bottom: "pants", bottomColor: "brown", gloves: "knit", glovesColor: "navy", scarf: NONE, scarfColor: "red", shoes: "boots", shoesColor: "brown" },
  { base: "girl", hair: "wavy", hairColor: "black", top: "sweater", topColor: "navy", bottom: "skirt", bottomColor: "black", gloves: NONE, glovesColor: "red", scarf: "muffler", scarfColor: "red", shoes: "loafer", shoesColor: "black", pet: "dog" },
];

function xadClip(id: string, name: string, after: boolean): Clip {
  return {
    id,
    name,
    duration: 6,
    // 전: 장식 없는 트리 + 0단계 집 / 후: 다 꾸민 트리 + 3~5단계 집
    level: after ? 10 : 0,
    houseLevels: after ? XAD_HOUSES_AFTER : XAD_HOUSES_AFTER.map(() => 0),
    sky: "night",
    parts: XAD_ME,
    start: photoStart,
    residents: XAD_RESIDENTS,
    names: XAD_NAMES,
    nameTags: false,
    // 전 사진은 아직 아무도 없는 마을처럼 가짜 주민을 두지 않습니다
    ghosts: after ? XAD_GHOSTS.length : 0,
    ghostSeed: 3,
    ghostPartsPatch: XAD_GHOSTS,
    events: [],
    camera: photoCam,
  };
}

const XAD_CLIPS: Clip[] = [
  xadClip("XB", "X광고_전", false),
  xadClip("XA", "X광고_후", true),
  // 강아지 산책: 내 캐릭터가 강아지를 데리고 광장을 가로질러 걷고, 다른 주민들도 강아지와 돌아다님
  {
    ...xadClip("XD", "X광고_강아지산책", true),
    // 트리 쪽에서 카메라 쪽으로 강아지를 데리고 걸어 나오는 주민 4명 (얼굴과 강아지가 보이게). 남자 2·여자 2, 모두 강아지
    // 자리는 촬영할 때 --photo '{"__photoSpots":[...]}' 로 넣습니다 (다시 빌드하지 않아도 되게). 없으면 아래 기본 자리
    get ghostSpots() {
      const spots = typeof window !== "undefined" ? (window as unknown as { __photoSpots?: { from: Point; to: Point }[] }).__photoSpots : undefined;
      return (
        spots ?? [
          { from: { x: -5, z: 5.5 }, to: { x: -2.6, z: 11 } },
          { from: { x: 5, z: 5.5 }, to: { x: 2.6, z: 11 } },
          { from: { x: -7, z: 8 }, to: { x: -4.8, z: 13 } },
          { from: { x: 7, z: 8 }, to: { x: 4.8, z: 13 } },
        ]
      );
    },
    ghostPartsPatch: [XAD_GHOSTS[0], XAD_GHOSTS[1], { ...XAD_GHOSTS[2], pet: "dog" }, XAD_GHOSTS[3]],
    events: [
      {
        t: 0.1,
        run: (api) => {
          const path = typeof window !== "undefined" ? (window as unknown as { __photoPath?: Point[] }).__photoPath : undefined;
          if (path) api.walkCurve(path, 5.5);
        },
      },
    ],
  },
];

// ───────── 인스타 업데이트 게시물: 집 업그레이드·감정표현 (12.5) ─────────
// 요청서: 콘텐츠제작부서 「서비스 화면 캡처 요청: 감정표현 · 집 업그레이드 (한국어 UI)」
// 한국어판만 찍습니다(--lang ko). 샷 앞뒤로 2초씩 여유를 둡니다. 결과물 이름 정리는 docs/marketing/trailer-howto.md 참고.
// 💡 서비스 화면 그대로가 필요한 샷(U·S·E·F)은 hud: true로 평소 UI를 보여 줍니다.

/** 요청서의 테스트 계정 이름: 지은(나, 받는 사람) + 민수·서연·하준. 나머지 두 집은 가짜 이름 */
const PROMO_NAMES = ["지은", "민수", "서연", "하준", "유나", "도윤"];
/** 하이파이브에 함께하는 주민 (집 주인 1~3번과 같은 이름) */
const PROMO_GHOSTS = ["민수", "서연", "하준"];
/** 트리 장식 단계 (80%: 화려하지만 아직 "완성 전"인 마을) */
const PROMO_LEVEL = 8;
/** 내 캐릭터를 화면 밖에 둘 자리 (집만 찍는 샷) */
const OFFSCREEN: Point = { x: 0, z: 40 };

/**
 * H·U·S1 샷이 함께 쓰는 고정 카메라: 내 집(0번, 왼쪽 뒤)을 정면에서 12° 비껴 조금 위에서 내려다봄.
 * 💡 집 정면은 광장 트리 쪽을 봐서, 집이 화면 폭의 55~60%가 되는 거리에서는 카메라가 트리 가지 속에 들어갑니다.
 *    그래서 near(8.5칸)로 렌즈 바로 앞의 트리만 그리지 않습니다. 12° 비낀 것은 광장 가로등이 우체통·문을 가리지 않게 하려고요
 */
const MY_HOUSE_CAM: CamPose = { pos: [0.5, 7.5, 3.85], look: [-14.3, 2.4, -4.5], fov: 52, near: 8.5 };
/** 서비스 화면 샷의 마을 이름 */
const PROMO_VILLAGE = "지은이네 마을";
/** E 샷: 트리 앞 광장에 선 내 캐릭터 전신 (화면 높이의 35~40%) */
const EMOTE_SPOT: Point = { x: 0, z: 8 };
const EMOTE_CAM: CamPose = { pos: [0, 2.8, 16.5], look: [0, 1.15, 8], fov: 36 };
/** F 샷: 광장에서 2~4명이 한 화면에 (캐릭터 하나가 화면 높이의 15~20%) */
const HIGHFIVE_SPOT: Point = { x: 0, z: 10 };
const HIGHFIVE_CAM: CamPose = { pos: [0, 6.5, 24], look: [0, 1.2, 9.6], fov: 46 };
/** 하이파이브 주민이 걸어와 설 자리: 내 왼쪽·오른쪽·왼쪽 뒤
 *  💡 캐릭터는 걸어온 방향을 보고 서서, 트리 쪽(뒤)에서 카메라 쪽으로 걸어 나오게 해 얼굴이 보이게 합니다.
 *     뒤에 선 주민은 내 캐릭터에 가리지 않게 나와 왼쪽 주민 사이로 비껴 세웁니다 */
const HIGHFIVE_FRIENDS: { from: Point; to: Point }[] = [
  { from: { x: -3.4, z: 7.0 }, to: { x: -2.4, z: 9.8 } },
  { from: { x: 3.4, z: 7.0 }, to: { x: 2.4, z: 9.8 } },
  { from: { x: -1.6, z: 5.0 }, to: { x: -1.3, z: 7.6 } },
];
/** 꾸민 옷 (니트·치마·목도리) */
const PROMO_OUTFIT = OUTFIT.sweater;

/** 꽃잎 메뉴 열기 → 감정표현 하나 누르기 (메뉴 이름은 화면 읽기 이름으로 찾음) */
const tapEmote = (kind: keyof Messages["emoteNames"]) => (api: ShootApi) => api.tapText(api.t.emoteNames[kind]);
const openEmoteMenu = (api: ShootApi) => api.tapText(api.t.emote);
/** 레벨 업 배너(위쪽 남색 알약)의 본문 버튼 */
const REVISIT_BANNER = '[role="status"] > button';

/** H0~H5: 집 단계별 정지 화면 (10초 = 앞뒤 여유 2초 + 6초). PNG는 --stills 5 로 */
function houseClip(level: number): Clip {
  return {
    id: `H${level}`,
    name: `house_lv${level}`,
    duration: 10,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => OFFSCREEN,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    myHouse: level,
    events: [],
    camera: () => MY_HOUSE_CAM,
  };
}

/** U1·U2: 편지가 도착해 내 집 레벨이 오르는 순간 → 배너·폭죽 → 배너를 눌러 업그레이드 창 */
function levelUpClip(id: string, from: number): Clip {
  return {
    id,
    name: `levelup_lv${from}to${from + 1}`,
    duration: 12,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => OFFSCREEN,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    myHouse: from,
    hud: true,
    events: [
      { t: 2.0, run: (api) => api.raiseHouse(from + 1) },
      // 가운데 폭죽 "Lv.n!"은 4초 동안 → 사라진 뒤 배너를 누릅니다 (배너는 누르면 닫히고 창이 열림)
      { t: 6.6, run: (api) => api.tap(REVISIT_BANNER) },
    ],
    camera: () => MY_HOUSE_CAM,
  };
}

/** E1~E5: 감정표현 하나 (꽃잎 메뉴 열기 → 누르기 → 동작 → 여유) */
function emoteClip(id: string, kind: keyof Messages["emoteNames"]): Clip {
  return {
    id,
    name: `emote_${kind}`,
    duration: 6.5,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => EMOTE_SPOT,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    hud: true,
    events: [
      { t: 1.2, run: openEmoteMenu },
      { t: 2.0, run: tapEmote(kind) },
    ],
    camera: () => EMOTE_CAM,
  };
}

/** F2~F4: 내가 👋 안녕(인사 요청) → 1~3명이 차례로 받아 하이파이브 → 배너가 사라질 때까지 */
function highfiveClip(people: 2 | 3 | 4): Clip {
  const friends = HIGHFIVE_FRIENDS.slice(0, people - 1);
  return {
    id: `F${people}`,
    name: `highfive_${people}`,
    // 마지막으로 받은 뒤 배너 2.6초 + 여유 2초
    duration: 3.2 + (people - 2) * 0.7 + 2.6 + 2.2,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => HIGHFIVE_SPOT,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    ghostNames: PROMO_GHOSTS,
    ghostSpots: friends,
    hud: true,
    events: [
      { t: 1.4, run: openEmoteMenu },
      { t: 2.0, run: tapEmote("hello") },
      // 가짜 주민이 1초 뒤부터 0.7초 간격으로 받습니다 (평소 ?ghostaccept= 시험과 같은 박자)
      ...friends.map((_, i): ShootEvent => ({ t: 3.2 + i * 0.7, run: (api) => api.acceptGreet(i) })),
    ],
    camera: () => HIGHFIVE_CAM,
  };
}

/**
 * F3ja: F3(셋이서 하이파이브)의 일본어판 (12.6). 이름·마을 이름을 일본어로,
 * 남자 주민(はると = 한국어판 민수)은 분홍 머리·치마 대신 검정 머리·남색 바지, 화면 아래 버튼·안내 문구는 뺌
 */
const PROMO_NAMES_JA = ["ゆい", "はると", "ひなた", "そうた", "りん", "さくら"];
const F3_JA: Clip = {
  ...highfiveClip(3),
  id: "F3ja",
  name: "highfive_3",
  names: PROMO_NAMES_JA,
  villageName: "ゆいの村",
  ghostNames: PROMO_NAMES_JA.slice(1, 4),
  ghostPartsPatch: [{ hairColor: "black", bottom: "pants", bottomColor: "navy" }],
  hideBottomBar: true,
};

const PROMO_CLIPS: Clip[] = [
  ...[0, 1, 2, 3, 4, 5].map(houseClip),
  // 집은 Lv.5가 마지막이라 요청서의 "Lv.5→6"은 Lv.4→5로 찍습니다
  levelUpClip("U1", 1),
  levelUpClip("U2", 4),
  {
    // 다시 들어왔을 때(재접속) "없는 동안 내 집이 레벨 업했어요" 배너 → 눌러서 업그레이드 창
    id: "U3",
    name: "revisit_lv3",
    duration: 9,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => OFFSCREEN,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    myHouse: 3,
    hud: true,
    events: [
      { t: 1.0, run: (api) => api.showHouseRevisit() },
      { t: 4.5, run: (api) => api.tap(REVISIT_BANNER) },
    ],
    camera: () => MY_HOUSE_CAM,
  },
  {
    // 메뉴 → 「내 집 업그레이드」 창 → 2초 넘게 가만히 → 「스토리」 누르기 → 링크 복사 안내 토스트
    // 스토리 이미지(1080×1920)는 촬영 프로그램이 S2_story_image.png로 따로 저장합니다
    id: "S1",
    name: "story_share",
    duration: 10,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: (slots) => myMailbox(slots),
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    myHouse: 2,
    hud: true,
    events: [
      { t: 1.5, run: (api) => api.tapText(api.t.menu) },
      { t: 2.4, run: (api) => api.tapText(api.t.storyShare) },
      { t: 5.6, run: (api) => api.tapText(api.t.storyIconStory) },
    ],
    camera: () => MY_HOUSE_CAM,
  },
  {
    // E0: 감정표현 꽃잎 메뉴를 연 화면 (PNG는 --stills 3)
    id: "E0",
    name: "emote_menu",
    duration: 4,
    level: PROMO_LEVEL,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => EMOTE_SPOT,
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    hud: true,
    events: [{ t: 1.0, run: openEmoteMenu }],
    camera: () => EMOTE_CAM,
  },
  emoteClip("E1", "hello"),
  emoteClip("E2", "like"),
  emoteClip("E3", "party"),
  emoteClip("E4", "cold"),
  emoteClip("E5", "wow"),
  highfiveClip(2),
  highfiveClip(3),
  highfiveClip(4),
  F3_JA,
  {
    // 엔딩 배경: 밤·눈, 마을을 위에서 넓게. 위쪽 25%는 금색 타이틀 자리라 비워 둡니다. 아주 천천히 왼쪽→오른쪽
    id: "V1",
    name: "village_ending",
    duration: 10,
    level: 10,
    sky: "night",
    parts: PROMO_OUTFIT,
    start: () => ({ x: -2.5, z: 9.5 }),
    names: PROMO_NAMES,
    villageName: PROMO_VILLAGE,
    ghosts: 3,
    ghostNames: PROMO_GHOSTS,
    nameTags: false,
    events: [],
    // 트리 꼭대기 별이 화면 위 27%쯤에 오도록 시선을 높게 둡니다 (위 25%는 밤하늘만)
    camera: ({ t }) => {
      const a = deg(mix(-16, -4, linear(t / 10)));
      return { pos: around(a, 42.8, 30), look: [0, 9.5, 0], fov: 50 };
    },
  },
];

// ───────── 클립 목록 ─────────

// ───────── 모교 학생회 인스타 스토리 트레일러 (12초, 12.5 추가) ─────────
// 구성: docs/marketing/school-story-prompt.md / 편집: scripts/trailer/school-story.py
// 💡 이 묶음은 "뚝뚝 끊기지 않는 움직임"이 목표입니다.
//    - 카메라: 여러 자세를 곡선(curvePose)으로 잇고, 시간은 glide로 흘려 클립 끝에서도 멈추지 않습니다
//    - 캐릭터: walkCurve로 둥근 길을 천천히 출발 → 천천히 멈춤
//    - 이름표·화면 UI가 없어 글자가 없으므로 한 번 찍어 한국어·일본어판에 함께 씁니다

/** SS2: 산타 캐릭터가 출발하는 자리 (트리 앞 왼쪽, 가로등 둘레 바깥) */
const SS_WALK_FROM: Point = { x: -5.8, z: 6.9 };
/** SS2: 트리를 둥글게 돌아 친구(오른쪽 앞 집) 우체통 앞까지 가는 경유지. 가로등(트리에서 7.8칸)보다 바깥쪽입니다 */
const SS_WALK_PATH: Point[] = [
  { x: -3.3, z: 8.6 },
  { x: -0.4, z: 9.2 },
  { x: 2.3, z: 8.7 },
  { x: 3.85, z: 9.77 },
];
/** SS2 끝 = SS3 시작 카메라: 캐릭터가 걸어오는 쪽 앞(광장 오른쪽)에서 우체통과 캐릭터를 비스듬히. 우체통이 캐릭터를 가리지 않는 각도 */
const SS_MAILBOX: CamPose = { pos: [10.4, 3.8, 7.2], look: [4.0, 1.5, 10.6], fov: 44 };

/** SS3: SS2 끝에서 캐릭터가 보던 방향(마지막 경유지 쪽)으로 아주 조금 걸은 점. 디졸브로 이어질 때 몸 방향이 같아 보이게 합니다 */
const SS_FACE_POINT: Point = (() => {
  const a = SS_WALK_PATH[SS_WALK_PATH.length - 2];
  const b = SS_WALK_PATH[SS_WALK_PATH.length - 1];
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: b.x + ((b.x - a.x) / len) * 0.02, z: b.z + ((b.z - a.z) / len) * 0.02 };
})();

/** 캐릭터 머리 쪽 (카메라가 바라볼 점) */
const headOf = (ctx: CamContext, fallback: Vec3): Vec3 => (ctx.player ? [ctx.player.x, ctx.player.y + 1.4, ctx.player.z] : fallback);

const SCHOOL_STORY_CLIPS: Clip[] = [
  {
    // 오프닝: 높은 곳에서 밤 마을을 휘감듯 호를 그리며 내려옴. 장식 30% 트리, 친구들(가짜 주민)이 걸어 다님
    id: "SS1",
    name: "오프닝",
    duration: 3.2,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => SS_WALK_FROM,
    ghosts: 4,
    nameTags: false,
    events: [],
    camera: ({ t }) =>
      curvePose(
        [
          // 집 4번(-21.5°) 지붕 위를 지나가면 지붕이 화면을 가려서, 집 4·5번 사이 틈(0° 근처)에서만 돕니다
          { pos: around(deg(-10), 34, 26), look: [0, 5.0, 0], fov: 50 },
          { pos: around(deg(-5), 28, 16), look: [0, 5.5, 1.5], fov: 48 },
          { pos: around(deg(4), 23.5, 9), look: [0, 6.0, 3.0], fov: 46 },
        ],
        glide(t, 0, 3.2, 0.4),
      ),
  },
  {
    // 걸어가기: 트리를 둥글게 돌아 친구 우체통까지 → 편지 쏙 → "보냄" 불
    // 카메라는 캐릭터가 걸어오는 쪽 앞(광장 오른쪽, 집 3번 앞)에서 앞모습을 보며 곡선으로 다가감
    id: "SS2",
    name: "걸어가기",
    duration: 4.2,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => SS_WALK_FROM,
    nameTags: false,
    events: [
      { t: 0.15, run: (api) => api.walkCurve(SS_WALK_PATH, 3.1) },
      { t: 3.35, run: (api) => api.dropLetter(FRIEND) },
      { t: 3.9, run: (api) => api.markSent(FRIEND) },
    ],
    camera: (ctx) => {
      const base = curvePose(
        [
          { pos: [9.8, 5.6, 3.6], look: [-3.5, 1.5, 8.0], fov: 42 },
          { pos: [10.4, 4.6, 5.6], look: [0.5, 1.6, 9.2], fov: 42 },
          SS_MAILBOX,
        ],
        glide(ctx.t, 0, 4.2, 0.5),
      );
      // 바라보는 점은 곡선 길과 캐릭터 머리를 반씩 섞어, 캐릭터를 놓치지 않으면서도 흔들리지 않게 합니다
      // 끝으로 갈수록 캐릭터보다 우체통 쪽을 더 봅니다 (편지가 들어가는 순간이 잘 보이게)
      return { ...base, look: mixVec(base.look, headOf(ctx, base.look), mix(0.5, 0.25, phase(ctx.t, 2.4, 3.4))) };
    },
    smooth: 0.2,
  },
  {
    // 편지 날기: 우체통에서 빛나는 편지가 트리 꼭대기로. 카메라는 뒤로 물러나며 곡선으로 올려다봄
    id: "SS3",
    name: "편지날기",
    duration: 2.6,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => friendMailbox(slots),
    nameTags: false,
    prepare: (api) => {
      api.markSent(FRIEND);
      // 촬영 시작 직후 0.25초 동안 SS2 끝과 같은 방향으로 몸을 돌립니다 (편집에서는 0.3초부터 씀)
      api.walkCurve([SS_FACE_POINT], 0.05);
    },
    events: [{ t: 0.2, run: (api) => api.flyLetter(FRIEND) }],
    camera: (ctx) => {
      const base = curvePose(
        [
          // 집 5번(5.5, 14)과 집 3번(13.5, 6.5) 사이로 곧게 물러나며 올려다봅니다 (굴뚝 연기가 트리 꼭대기 뒤에 오지 않는 방향)
          SS_MAILBOX,
          { pos: [10.9, 5.0, 13.5], look: [2.5, 6.0, 7.0], fov: 50 },
          { pos: [9.3, 6.5, 19.9], look: [0, 14.0, 0], fov: 58 },
        ],
        glide(ctx.t, 0, 2.6, 0.5),
      );
      const follow = ctx.letter ?? base.look;
      return { ...base, look: mixVec(base.look, follow, 0.55 * phase(ctx.t, 0.2, 0.7)) };
    },
    smooth: 0.18,
  },
  {
    // 트리 자라기: 트리 둘레를 나선으로 돌며 올라가는 원테이크. 0.4초마다 장식이 늘고 2.75초에 100% → 대왕별 + 폭죽
    // (대왕별이 다 나타나는 데 약 0.7초가 걸려서, 엔딩으로 넘어가기 전에 완성된 별이 보이게 100%를 앞당겼습니다)
    id: "SS4",
    name: "트리자라기",
    duration: 4.6,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => OFFSCREEN,
    nameTags: false,
    events: [
      ...[4, 5, 6, 7, 8, 9].map((level, i) => ({ t: 0.3 + i * 0.4, run: (api: ShootApi) => api.setLevel(level) })),
      { t: 2.75, run: (api) => api.setLevel(10) },
    ],
    // 💡 대왕별은 정면(+z)을 보는 납작한 모양이라, 옆·아래에서 보면 번개처럼 찌그러져 보입니다.
    //    그래서 나선은 정면 근처(6°)에서, 별과 비슷한 높이로 끝냅니다. 집(트리에서 15칸)에 부딪히지 않게 반지름은 12칸 이하
    camera: ({ t }) => {
      const k = glide(t, 0, 4.6, 0.35);
      return {
        pos: around(deg(mix(-45, 6, k)), mix(12, 10.5, k), mix(2.5, 14.5, k)),
        look: [0, mix(5.5, 15.4, k), 0],
        fov: mix(56, 52, k),
      };
    },
  },
  {
    // 엔딩: 100% 마을 전경, 폭죽. 천천히 뒤로 빠지며 옆으로 흐름. 뒤 3초는 로고가 얹히고 페이드아웃되는 자리 (15초판)
    id: "SS5",
    name: "엔딩",
    duration: 6.0,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: 0, z: 9.2 }),
    ghosts: 4,
    nameTags: false,
    events: [],
    camera: ({ t }) =>
      curvePose(
        [
          { pos: around(deg(24), 21, 10), look: [0, 8.0, 0], fov: 50 },
          { pos: around(deg(32), 27, 14), look: [0, 7.5, 0], fov: 51 },
          { pos: around(deg(38), 33, 17), look: [0, 7.0, 0], fov: 52 },
        ],
        glide(t, 0, 6.0, 0.3),
      ),
  },
];

// ───────── 사용법 영상 1편 「村を作って友達を招待」 (HT1a~HT1c, 12.6 추가) ─────────
// 구성: docs/marketing/howto-series.md. 학생회 스토리 트레일러처럼 곡선 카메라·디졸브로 잇되,
// 실제 앱 화면(꾸미기 창·초대 창)을 보여 줍니다. 마을 만들기 화면(K1)은 /dev/create-demo에서 찍습니다 (components/guest/GuestShootDirector.tsx)
// 💡 막 만든 마을이라 트리 장식은 0단계(아직 편지 없음), 처음에는 내 집 한 채뿐입니다

/** 사용법 1편의 내 캐릭터가 서 있는 자리 (트리 앞 광장) */
const HT_STAND: Point = { x: 0, z: 9.2 };
/** 사용법 1편 위쪽 막대의 마을 이름: 만들면 자동으로 붙는 이름(「○○さんの村」)과 같은 모양. 0번 주민(나) 이름 */
const HT_VILLAGE = "ゆうきさんの村";

const HOWTO1_CLIPS: Clip[] = [
  {
    // 꾸미기 창: 상의를 니트 → 패딩 → 산타 옷으로 차례로 누름 (만들자마자 꾸미기 창이 열리는 실제 흐름)
    // 산타 옷 칸은 목록의 화면 밖이라, 2.3초에 옆으로 넘긴 뒤 2.85초에 누릅니다 (tapShape가 알아서 넘김)
    id: "HT1a",
    name: "꾸미기",
    duration: 4.4,
    level: 0,
    sky: "night",
    parts: { ...OUTFIT.basic, top: "cardigan" },
    start: () => HT_STAND,
    residents: 1,
    hud: true,
    hideTopBar: true,
    villageName: HT_VILLAGE,
    prepare: (api) => api.openCustomize(),
    events: [
      { t: 0.6, run: (api) => api.tapShape("sweater") },
      { t: 1.4, run: (api) => api.tapShape("puffer") },
      { t: 2.3, run: (api) => api.tapShape("santa") },
    ],
    camera: (ctx) => chase(ctx),
  },
  {
    // 초대 창: 링크와 LINE 버튼 → LINE 버튼 자리에 손가락 동그라미 (누르면 LINE으로 넘어가서, 동그라미만)
    id: "HT1b",
    name: "초대",
    duration: 3.2,
    level: 0,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => HT_STAND,
    residents: 1,
    hud: true,
    hideTopBar: true,
    villageName: HT_VILLAGE,
    prepare: (api) => api.openInvite(),
    events: [{ t: 1.1, run: (api) => api.ringText(api.t.inviteShareLine) }],
    // 창 위(화면 위 1/4)로 트리 꼭대기가 보이는 자리 (학생회 스토리와 다른 왼쪽 앞)
    camera: () => ({ pos: around(deg(-18), 22, 9), look: [0, 9.0, 0], fov: 50 }),
  },
  {
    // 친구 집이 하나씩 톡톡 생김 (이름표와 함께) → 천천히 뒤로 빠지며 마을 전경. 뒤 3초는 로고가 얹히는 자리
    id: "HT1c",
    name: "친구집",
    duration: 7.0,
    level: 0,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => HT_STAND,
    residents: 1,
    events: [2, 3, 4, 5, 6].map((n, i) => ({ t: 0.7 + i * 0.55, run: (api: ShootApi) => api.setResidents(n) })),
    // 집이 좌우 ±14칸까지 퍼져 있어서, 세로 화면에 6채가 다 들어오도록 높은 곳에서 내려다봅니다. 아주 천천히 돌며 물러남
    // 바라보는 점을 왼쪽(-x)으로 조금 옮겨, 내 집(왼쪽 뒤) 이름표가 화면 왼쪽에서 잘리지 않게 합니다
    camera: ({ t }) =>
      curvePose(
        [
          { pos: around(deg(-4), 41, 43), look: [-1.4, -1, -1.5], fov: 57 },
          { pos: around(deg(0), 44, 45.5), look: [-1.4, -1, -2.0], fov: 57 },
          { pos: around(deg(4), 47, 48), look: [-1.4, -1, -2.5], fov: 57 },
        ],
        glide(t, 0, 7.0, 0.3),
      ),
  },
];

// ───────── 사용법 영상 2편 「手紙でツリーが育つ」 (HT2a·HT2b·HT2g·HT2c·HT2e, 12.6 추가) ─────────
// 구성: docs/marketing/howto-series.md. 학생회 스토리 트레일러와 "느낌"(곡선 카메라·디졸브)만 같게 하고,
// 카메라 구도는 모두 새로 정했습니다 (12.6 사용자 요청: 트레일러 구도를 그대로 쓰지 말 것)
//  - 트레일러: 우체통을 오른쪽에서 / 집 사이로 물러나며 올려다봄 / 나선으로 올라감 / 오른쪽 위에서 물러남
//  - 2편:     우체통을 왼쪽 앞에서 / 크게 돌아 왼쪽 앞에서 올려다봄 / 정면에서 옆으로 미끄러짐 / 왼쪽 앞 낮은 곳에서 크레인으로 오름
// 💡 잠긴 편지함 화면은 항목이 많아 복잡해서 빼고, 「12月25日に一斉に開く」는 엔딩(HT2e) 위 글자로 보여 줍니다

/** 편지 쓰기 끝 = 편지 날기 시작 카메라: 우체통 왼쪽 앞에서 캐릭터와 우체통을 비스듬히 */
const HT2_MAILBOX: CamPose = { pos: [-0.6, 2.9, 13.2], look: [4.6, 1.45, 10.2], fov: 40 };
/**
 * 친구 우체통 앞에 선 캐릭터가 "우체통과 카메라 사이" 쪽을 보도록 아주 조금 걸은 점.
 * 💡 캐릭터는 걸어온 방향을 보고 섭니다. 우체통만 보면 왼쪽 앞 카메라에는 옆모습(머리카락)만 보여서, 얼굴이 3/4쯤 보이게 돌립니다
 */
const HT2_FACE: Point = (() => {
  const slot = houseSlots(SHOOT_RESIDENTS)[FRIEND];
  const from = approachPoint(slot.mailbox);
  const unit = (x: number, z: number) => {
    const len = Math.hypot(x, z) || 1;
    return [x / len, z / len];
  };
  const [mx, mz] = unit(slot.mailbox.x - from.x, slot.mailbox.z - from.z);
  const [cx, cz] = unit(HT2_MAILBOX.pos[0] - from.x, HT2_MAILBOX.pos[2] - from.z);
  const [dx, dz] = unit(mx + cx, mz + cz);
  return { x: from.x + dx * 0.02, z: from.z + dz * 0.02 };
})();

/** 사용법 2편에서 누르는 장식: 트리 정면 가운데의 분홍 양말 (자리 (-0.18, 4.62, 3.50)) */
const HT2_ORNAMENT = 19;
/** 그 장식을 정면에서 비스듬히 위로 보는 카메라. 장식이 화면 위쪽 1/3에 오고, 아래는 장식 바꾸기 창 자리 */
const HT2_ORNAMENT_CAM: CamPose = { pos: [0.9, 4.2, 9.6], look: [-0.1, 3.35, 3.5], fov: 40 };

const HOWTO2_CLIPS: Clip[] = [
  {
    // 친구 우체통 앞: 말풍선 버튼 → 편지 쓰기 창 → 한 글자씩 → 보내기 (C03과 같은 흐름을 실제 화면 UI와 함께)
    // 편지 창이 화면을 거의 다 덮어서, 처음 1.4초는 3D(우체통 앞)만 보이게 두고 그 위에 영상 글자를 얹습니다
    id: "HT2a",
    name: "편지쓰기",
    duration: 5.2,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => friendMailbox(slots),
    prompt: true,
    hud: true,
    hideTopBar: true,
    // 우체통 쪽을 보고 섬
    prepare: (api) => api.walkCurve([HT2_FACE], 0.05),
    events: [
      { t: 1.4, run: (api) => api.tap(PROMPT_BUTTON) },
      { t: 1.9, run: (api) => api.type(LETTER_TEXT[api.lang], 1.4) },
      { t: 3.7, run: (api) => api.tap(SEND_BUTTON) },
    ],
    // 왼쪽 앞 조금 먼 곳에서 곡선으로 천천히 다가가 HT2_MAILBOX에서 멈추지 않고 흐름 (다음 장면이 거기서 시작)
    camera: ({ t }) =>
      curvePose(
        [
          { pos: [-3.2, 3.6, 15.0], look: [4.2, 1.6, 9.8], fov: 42 },
          { pos: [-1.8, 3.2, 14.2], look: [4.4, 1.5, 10.0], fov: 41 },
          HT2_MAILBOX,
        ],
        glide(t, 0, 5.2, 0.4),
      ),
  },
  {
    // 편지 날기: 우체통에서 빛나는 편지가 트리 꼭대기로. 카메라는 광장 쪽으로 크게 돌아 나와 왼쪽 앞에서 트리 꼭대기를 올려다봄
    id: "HT2b",
    name: "편지날기",
    duration: 2.8,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: (slots) => friendMailbox(slots),
    nameTags: false,
    prepare: (api) => {
      api.markSent(FRIEND);
      api.walkCurve([HT2_FACE], 0.05);
    },
    events: [{ t: 0.25, run: (api) => api.flyLetter(FRIEND) }],
    camera: (ctx) => {
      const base = curvePose(
        [
          HT2_MAILBOX,
          { pos: [-3.5, 4.5, 15.5], look: [1.5, 6.0, 6.0], fov: 50 },
          { pos: around(deg(-24), 19, 9.5), look: [0, 14.5, 0], fov: 56 },
        ],
        glide(ctx.t, 0, 2.8, 0.5),
      );
      // 날아가는 편지를 반쯤 따라 봅니다
      const follow = ctx.letter ?? base.look;
      return { ...base, look: mixVec(base.look, follow, 0.5 * phase(ctx.t, 0.25, 0.8)) };
    },
    smooth: 0.18,
  },
  {
    // 트리 자라기: 트리 전체가 보이는 정면에서 왼쪽 → 오른쪽으로 천천히 미끄러지며, 0.4초마다 장식 → 2.75초에 100% 대왕별
    // 💡 대왕별이 정면(+z)을 보는 모양이라, 100%가 되는 순간에는 정면 근처(0° 부근)를 지나게 합니다
    id: "HT2g",
    name: "트리자라기",
    duration: 4.4,
    level: 3,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => OFFSCREEN,
    nameTags: false,
    events: [
      ...[4, 5, 6, 7, 8, 9].map((level, i) => ({ t: 0.3 + i * 0.4, run: (api: ShootApi) => api.setLevel(level) })),
      { t: 2.75, run: (api) => api.setLevel(10) },
    ],
    camera: ({ t }) => {
      const k = glide(t, 0, 4.4, 0.3);
      // 집 4번(-21°)·5번(+21°) 사이 틈(-10° ~ +10°)에서만 움직여 지붕이 화면을 가리지 않게 합니다
      return { pos: around(deg(mix(-6, 10, k)), mix(24, 22, k), mix(8.0, 9.0, k)), look: [0, mix(7.8, 8.6, k), 0], fov: 52 };
    },
  },
  {
    // 엔딩: 100% 마을. 왼쪽 앞 낮은 곳(주민들이 걷는 광장 높이)에서 크레인처럼 올라가며 물러남. 뒤 3초는 로고 자리
    id: "HT2e",
    name: "엔딩",
    duration: 6.0,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => ({ x: -2.0, z: 10.5 }),
    ghosts: 4,
    nameTags: false,
    events: [],
    camera: ({ t }) =>
      curvePose(
        [
          { pos: around(deg(-30), 22, 2.6), look: [0, 9.0, 0], fov: 54 },
          { pos: around(deg(-24), 26, 6.5), look: [0, 8.5, 0], fov: 53 },
          { pos: around(deg(-18), 30, 10.5), look: [0, 8.0, 0], fov: 52 },
        ],
        glide(t, 0, 6.0, 0.3),
      ),
  },
  {
    // 100% 트리의 장식을 누름 → 장식 바꾸기 창 → 모양을 「ボール」로 → 「色」 탭에서 빨강 → 결정
    id: "HT2c",
    name: "장식바꾸기",
    duration: 4.6,
    level: 10,
    sky: "night",
    parts: OUTFIT.santa,
    start: () => OFFSCREEN,
    nameTags: false,
    hud: true,
    hideTopBar: true,
    hideBottomBar: true,
    events: [
      { t: 0.4, run: (api) => api.ringAt(0.5, 0.35) },
      { t: 0.5, run: (api) => api.pickOrnament(HT2_ORNAMENT) },
      { t: 1.3, run: (api) => api.tapText(api.t.ornamentKindNames.bauble) },
      { t: 2.1, run: (api) => api.tapText(api.t.ornamentColor) },
      { t: 2.6, run: (api) => api.tapText(api.t.colorNames.red) },
      { t: 3.6, run: (api) => api.tapText(api.t.ornamentEditButton) },
    ],
    camera: ({ t }) => ({ ...HT2_ORNAMENT_CAM, pos: mixVec(HT2_ORNAMENT_CAM.pos, [0.5, 4.3, 9.0], glide(t, 0, 4.6, 0.3)) }),
  },
];

// ───────── 티저 2 「우리 마을의 하루」 (T2a~T2h, 18초, 12.6 추가) ─────────
// 편집: scripts/trailer/teaser2.py. 글자 자막 없이 게임 플레이 화면처럼 (이름표·감정표현은 보임)
// 💡 1편 티저(SS)·사용법 영상(HT)과 카메라 구도가 겹치지 않게 모두 새로 정했습니다 (12.6 사용자 요청)
//    - 어깨 뒤 낮은 시점 / 옆에서 넓게 미끄러짐 / 두 사람 옆모습 / 감정표현 3각도 / 집 앞 크레인 / 땅에서 올려다봄 / 무리 둘레 / 별 속으로
// 💡 남자는 모두 바지, 머리는 검정·갈색 계열만 (사용자 요청)

/** 티저 2의 주민 이름 (0번 = 나 = 남자 주인공). 집 이름표에 보입니다 */
const T2_NAMES = ["민준", "서연", "지호", "하은", "도윤", "유나"];
/** 걸어오거나 서 있는 친구들 (집 주인 1~5번과 같은 이름) */
const T2_GHOST_NAMES = T2_NAMES.slice(1);
/** 남자 주인공: 검정 머리, 초록 니트, 남색 바지, 크림 목도리, 갈색 부츠 */
const T2_ME: CharacterParts = {
  base: "boy", hair: "spiky", hairColor: "black",
  top: "sweater", topColor: "green", bottom: "pants", bottomColor: "navy",
  gloves: "none", glovesColor: "red", scarf: "muffler", scarfColor: "cream", shoes: "boots", shoesColor: "brown",
};
/** 친구들 (0번 = 하이파이브하는 여자 친구 서연: 갈색 긴 머리, 크림 패딩, 빨강 치마) */
const T2_FRIENDS: readonly CharacterParts[] = [
  { base: "girl", hair: "wavy", hairColor: "brown", top: "puffer", topColor: "cream", bottom: "skirt", bottomColor: "red",
    gloves: "mitten", glovesColor: "red", scarf: "muffler", scarfColor: "red", shoes: "boots", shoesColor: "brown" },
  { base: "boy", hair: "spiky", hairColor: "chocolate", top: "hoodie", topColor: "sky", bottom: "pants", bottomColor: "black",
    gloves: "none", glovesColor: "red", scarf: "none", scarfColor: "red", shoes: "sneaker", shoesColor: "cream" },
  { base: "girl", hair: "wavy_bob", hairColor: "black", top: "sweater", topColor: "yellow", bottom: "skirt", bottomColor: "navy",
    gloves: "knit", glovesColor: "cream", scarf: "muffler", scarfColor: "green", shoes: "boots", shoesColor: "black" },
  { base: "boy", hair: "spiky", hairColor: "black", top: "puffer", topColor: "red", bottom: "pants", bottomColor: "brown",
    gloves: "mitten", glovesColor: "navy", scarf: "none", scarfColor: "red", shoes: "boots", shoesColor: "black" },
  { base: "girl", hair: "wavy_bun", hairColor: "chocolate", top: "cardigan", topColor: "pink", bottom: "skirt", bottomColor: "brown",
    gloves: "none", glovesColor: "red", scarf: "muffler", scarfColor: "cream", shoes: "loafer", shoesColor: "brown" },
];
/** 티저 2 공통: 이름·친구 모습 */
const T2_BASE = {
  parts: T2_ME,
  names: T2_NAMES,
  ghostNames: T2_GHOST_NAMES,
  ghostPartsPatch: T2_FRIENDS,
} satisfies Partial<Clip>;
/** 감정표현·인사를 쓰는 샷: 게임 화면처럼 감정표현 메뉴는 보이고, 위·아래 막대는 뺍니다 */
const T2_HUD = { hud: true, hideTopBar: true, hideBottomBar: true } satisfies Partial<Clip>;

/** 내 집(0번, 왼쪽 뒤)과 집이 보는 방향(광장 쪽) */
const T2_MY_HOUSE = houseSlots(SHOOT_RESIDENTS)[0];
const T2_HOUSE_DIR = { x: Math.sin(T2_MY_HOUSE.rotation), z: Math.cos(T2_MY_HOUSE.rotation) };
/** 집 앞 d칸, 높이 y의 자리 */
const t2HouseFront = (d: number, y: number, side = 0): Vec3 => [
  T2_MY_HOUSE.x + T2_HOUSE_DIR.x * d - T2_HOUSE_DIR.z * side,
  y,
  T2_MY_HOUSE.z + T2_HOUSE_DIR.z * d + T2_HOUSE_DIR.x * side,
];

/** 하이파이브·감정표현 자리 (트리 앞 광장) */
const T2_STAGE: Point = { x: 0, z: 10.2 };
/** 밤에 트리 앞에 모인 6명: 나는 가운데 앞, 친구들은 양옆으로 둥글게. 트리 쪽에서 한 걸음 걸어 나와 카메라(앞)를 봅니다 */
const T2_GROUP_ME: Point = { x: 0, z: 10.3 };
const T2_GROUP: { from: Point; to: Point }[] = [
  { x: 1.2, z: 9.9 },
  { x: -1.3, z: 9.6 },
  { x: 2.5, z: 9.1 },
  { x: -2.6, z: 8.8 },
  { x: 3.5, z: 8.1 },
].map((to) => ({ from: { x: to.x * 0.9, z: to.z - 1.4 }, to }));
/** 무리 가운데 */
const T2_GROUP_C: Vec3 = [0.2, 1.2, 9.3];

/** 감정표현 한 컷 (0.6초쯤 씀): 메뉴 열기 → 누르기. 카메라는 컷마다 다른 각도 */
function t2EmoteClip(id: string, kind: keyof Messages["emoteNames"], cam: CamPose, drift: Vec3): Clip {
  return {
    ...T2_BASE,
    ...T2_HUD,
    id,
    name: `티저2_감정_${kind}`,
    duration: 3.0,
    level: 6,
    sky: "day",
    start: () => T2_STAGE,
    ghosts: 0,
    events: [
      { t: 0.5, run: openEmoteMenu },
      { t: 0.9, run: tapEmote(kind) },
    ],
    camera: ({ t }) => ({ ...cam, pos: mixVec(cam.pos, drift, glide(t, 0, 3.0, 0.2)) }),
  };
}

const TEASER2_CLIPS: Clip[] = [
  {
    // 아침: 남자 주인공이 내 집 앞에서 광장 쪽으로 걸어 나감. 어깨 뒤 낮은 시점 (아직 내 집 한 채뿐)
    ...T2_BASE,
    id: "T2a",
    name: "티저2_출발",
    duration: 3.0,
    level: 6,
    sky: "day",
    start: () => ({ x: -8.7, z: -2.1 }),
    residents: 1,
    events: [{ t: 0.05, run: (api) => api.walkCurve([{ x: -7.4, z: -0.6 }, { x: -5.4, z: 1.9 }, { x: -3.8, z: 4.6 }], 2.9) }],
    camera: (ctx) => {
      const p = ctx.player;
      if (!p) return { pos: [-12, 2, -5], look: [0, 3, 0], fov: 52 };
      // 캐릭터 오른쪽 어깨 뒤 (뒤 3.9칸, 오른쪽 1.1칸, 위 2.3칸) → 캐릭터 너머로 트리를 봅니다
      return { pos: fromPlayer(p, -3.9, 1.1, 2.3), look: fromPlayer(p, 8, -0.4, 2.4), fov: 52 };
    },
    smooth: 0.3,
  },
  {
    // 친구 집이 톡, 톡 솟아오름 (이름표와 함께). 마을 오른쪽 바깥 높은 곳에서 옆으로 미끄러지며 넓게
    ...T2_BASE,
    id: "T2b",
    name: "티저2_친구집",
    duration: 3.6,
    level: 6,
    sky: "day",
    start: () => OFFSCREEN,
    residents: 1,
    events: [2, 3, 4, 5, 6].map((n, i) => ({ t: 0.45 + i * 0.32, run: (api: ShootApi) => api.setResidents(n) })),
    camera: ({ t }) => {
      const k = glide(t, 0, 3.6, 0.3);
      return { pos: around(deg(mix(52, 64, k)), mix(37, 35, k), 17), look: [-1.5, 0.5, 1.5], fov: 50 };
    },
  },
  {
    // 서연이 걸어와 마주 섬 → 내가 👋 인사 → 서연이 받아 하이파이브. 두 사람 옆모습 (뒤로 트리)
    ...T2_BASE,
    ...T2_HUD,
    id: "T2c",
    name: "티저2_하이파이브",
    duration: 5.4,
    level: 6,
    sky: "day",
    start: () => ({ x: T2_STAGE.x - 1.0, z: T2_STAGE.z }),
    ghostSpots: [{ from: { x: 4.8, z: 9.4 }, to: { x: 0.95, z: T2_STAGE.z } }],
    events: [
      // 오른쪽(서연 쪽)으로 한 걸음 → 서로 마주 봄
      { t: 0.05, run: (api) => api.walkTo({ x: T2_STAGE.x - 0.35, z: T2_STAGE.z }) },
      { t: 1.6, run: openEmoteMenu },
      { t: 2.0, run: tapEmote("hello") },
      { t: 2.9, run: (api) => api.acceptGreet(0) },
    ],
    camera: ({ t }) => {
      const k = glide(t, 0, 5.4, 0.3);
      return { pos: [mix(0.6, 0.3, k), mix(1.6, 1.5, k), mix(17.6, 16.9, k)], look: [0.25, 1.0, T2_STAGE.z], fov: 34 };
    },
  },
  // 감정표현 3컷 (박자마다 하드컷): 🎉 왼쪽 아래 / 👍 오른쪽 옆 / 🥶 정면 위
  t2EmoteClip("T2d", "party", { pos: [-2.1, 1.15, 14.9], look: [0, 1.45, T2_STAGE.z], fov: 38 }, [-1.8, 1.2, 14.5]),
  t2EmoteClip("T2e", "like", { pos: [3.1, 2.1, 14.1], look: [0, 1.35, T2_STAGE.z], fov: 36 }, [2.8, 2.1, 13.8]),
  t2EmoteClip("T2f", "cold", { pos: [0, 3.0, 15.4], look: [0, 1.3, T2_STAGE.z], fov: 36 }, [0, 2.8, 15.0]),
  {
    // 편지가 도착해 내 집이 Lv.2 → Lv.3. 집 앞 낮은 곳에서 크레인처럼 올라가며 (게임 화면의 폭죽 "Lv.3!" 보임)
    ...T2_BASE,
    ...T2_HUD,
    id: "T2g",
    name: "티저2_집레벨업",
    duration: 4.0,
    // 가운데 "Lv.3! 엘프가 놀러 온 집"만 남기고 위쪽 배너·집 이름표는 숨김 (12.7 사용자 요청)
    nameTags: false,
    noHouseBanner: true,
    // "Lv.3!" 글자를 조금 아래로 (12.7 사용자 요청)
    levelUpDrop: 56,
    level: 6,
    sky: "day",
    start: () => OFFSCREEN,
    myHouse: 2,
    events: [{ t: 0.7, run: (api) => api.raiseHouse(3) }],
    camera: ({ t }) => {
      const k = glide(t, 0, 4.0, 0.3);
      return {
        pos: mixVec(t2HouseFront(10.2, 1.3, -1.6), t2HouseFront(10.8, 4.0, -0.6), k),
        look: mixVec(t2HouseFront(0, 2.3), t2HouseFront(0, 2.7), k),
        fov: 50,
        near: 3.8,
      };
    },
  },
  // 하늘: 같은 카메라로 낮판·밤판을 찍어 편집에서 노을빛을 거쳐 녹아들게 (땅바닥 높이에서 트리를 올려다봄)
  ...(["day", "night"] as const).map(
    (sky): Clip => ({
      ...T2_BASE,
      id: `T2h-${sky}`,
      name: sky === "day" ? "티저2_하늘_낮" : "티저2_하늘_밤",
      duration: 3.6,
      level: 8,
      sky,
      start: () => OFFSCREEN,
      ghosts: 3,
      ghostSeed: 5,
      nameTags: false,
      events: [],
      camera: ({ t }) => {
        // 집 4·5번 사이 틈(정면 0° 근처)에서만 돌아 집 지붕이 끼어들지 않게
        const a = deg(mix(-7, 5, linear(t / 3.6)));
        return { pos: around(a, 10.2, 0.5), look: [0, 11.5, 0], fov: 64 };
      },
    }),
  ),
  {
    // 밤: 6명이 트리 앞에 모여 섬. 무리 둘레를 낮게 돎
    ...T2_BASE,
    id: "T2i",
    name: "티저2_모임",
    duration: 3.6,
    level: 10,
    sky: "night",
    start: () => T2_GROUP_ME,
    ghostSpots: T2_GROUP,
    events: [],
    camera: ({ t }) => {
      // 집 4번(-21.5°)이 앞을 가리지 않게 -12°~+8°에서만 돎
      const a = deg(mix(-12, 8, glide(t, 0, 3.6, 0.4)));
      const r = 8.6;
      return { pos: [T2_GROUP_C[0] + Math.sin(a) * r, 1.7, T2_GROUP_C[2] + Math.cos(a) * r], look: [T2_GROUP_C[0], 1.9, T2_GROUP_C[2] - 2], fov: 50 };
    },
  },
  {
    // 엔딩으로: 무리 앞에서 위로 솟아 트리 꼭대기 대왕별 속으로 빨려 들어감 (편집에서 별빛 → 로고 별로 매치 컷)
    ...T2_BASE,
    id: "T2j",
    name: "티저2_별속으로",
    duration: 2.6,
    level: 10,
    sky: "night",
    start: () => T2_GROUP_ME,
    ghostSpots: T2_GROUP,
    nameTags: false,
    events: [],
    camera: ({ t }) => {
      const k = glide(t, 0, 2.6, 0.15);
      const pose = curvePose(
        [
          { pos: [1.6, 2.2, 16.5], look: [0, 4.5, 4], fov: 50 },
          { pos: [0.8, 9.5, 11.5], look: [0, 15.5, 0], fov: 48 },
          { pos: [0.0, 17.1, 3.2], look: [0, 17.15, 0], fov: 40 },
          { pos: [0.0, 17.15, 1.15], look: [0, 17.15, 0], fov: 34 },
        ],
        // 끝으로 갈수록 빨라지게 (빨려 들어가는 느낌)
        k * k * 0.35 + k * 0.65,
      );
      return { ...pose, near: 0.05 };
    },
  },
];

const LETTER_TEXT: Record<ShootLang, string> = { ko: "올해 고마웠어", ja: "今年もありがとう" };
/** 편지 쓰기 창의 "보내기" 버튼 */
const SEND_BUTTON = '[role="dialog"] button[type="submit"]';
/** 우체통 가까이에서 뜨는 말풍선 버튼 (편지 아이콘이 들어 있는 버튼) */
const PROMPT_BUTTON = "button:has(.lucide-mail)";

// ───────── 뽀로로 느낌 쇼츠 2화 「트리를 꾸며라!」: 손으로 편지 넣기 미리보기 (12.7) ─────────
// 효과: lib/trailer/letterPost.ts(시간표·자세) + components/village/trailer/LetterPost.tsx(봉투)

/** i번째 우체통 앞에 서는 자리와, 그 우체통을 옆에서 보는 카메라 재료 */
function postGeometry(count: number, index: number, couple: boolean) {
  const m = houseSlots(count)[index].mailbox;
  const len = Math.hypot(m.x, m.z) || 1;
  // 우체통 앞면이 보는 방향(트리 쪽)과 그 옆 방향
  const f: [number, number] = [-m.x / len, -m.z / len];
  const side: [number, number] = [-f[1], f[0]];
  // 편지를 넣을 때 서는 자리 (Player.tsx의 standAtMailbox와 같은 계산). 클립은 처음부터 여기 서 있습니다
  const spot = postStandPoint(m.x, m.z, f[0], f[1], postSlot(couple).front);
  const stand: Point = { x: spot.x, z: spot.z };
  /** 우체통 기준 자리: along = 앞쪽(캐릭터 쪽)으로, across = 옆으로, up = 높이 */
  const at = (along: number, across: number, up: number): Vec3 => [
    m.x + f[0] * along + side[0] * across,
    up,
    m.z + f[1] * along + side[1] * across,
  ];
  return { stand, at };
}

/** 손으로 편지 넣기 미리보기 클립 (3초, 0.6초에 시작) */
function postPreviewClip(id: string, name: string, couple: boolean, cam: (at: ReturnType<typeof postGeometry>["at"]) => CamPose): Clip {
  const geo = postGeometry(couple ? 2 : SHOOT_RESIDENTS, couple ? 1 : FRIEND, couple);
  return {
    id,
    name,
    duration: 3,
    level: 4,
    sky: "day",
    parts: OUTFIT.sweater,
    couple,
    start: () => geo.stand,
    nameTags: false,
    events: [{ t: 0.6, run: (api) => api.postLetter(couple ? 1 : FRIEND) }],
    camera: () => cam(geo.at),
  };
}

const POST_PREVIEW_CLIPS: Clip[] = [
  // 옆에서: 손 → 봉투 → 구멍이 한 화면에
  postPreviewClip("PL1", "손으로넣기_옆", false, (at) => ({ pos: at(1.2, 8.5, 2.2), look: at(0.9, 0, 1.2), fov: 32 })),
  // 우체통 옆 비스듬히 앞에서: 캐릭터 얼굴과 봉투가 보임
  postPreviewClip("PL2", "손으로넣기_앞", false, (at) => ({ pos: at(-0.7, 7.0, 2.0), look: at(1.0, 0, 1.2), fov: 34 })),
  // 커플 마을의 하트 우체통
  postPreviewClip("PL3", "손으로넣기_하트", true, (at) => ({ pos: at(1.2, 8.5, 2.3), look: at(0.9, 0, 1.35), fov: 32 })),
];

// ───────── 뽀로로 느낌 쇼츠 2화 「트리를 꾸며라!」 본편 (E2a~E2m, 20초, 12.8) ─────────
// 편집: 한국어판만, 해설 없이 자막+음악. 컷 0.5~1.5초의 빠른 템포
// 💡 이전 영상(트레일러·티저·사용법)과 미리보기(PL) 구도를 다시 쓰지 않고 모두 새로 정했습니다 (12.6 사용자 요청)
// 흐름: 텅 빈 트리 😮 → 0% → 손으로 편지 넣기 ×2 → 50% → 넣기 ×2(하트 우체통 포함) → 80% 👍 → 초고속(보냄 불 + 밤) → 슬로 마지막 편지 → 100% 대왕별 → 하이파이브 🎉

/** 손으로 편지 넣기 한 컷. 캐릭터는 처음부터 우체통 앞 자리에 서 있고 0.3초에 넣기 시작 (1.5초 걸림) */
function e2PostClip(
  id: string,
  name: string,
  o: {
    index: number;
    couple?: boolean;
    parts: CharacterParts;
    level: number;
    sky?: SkyMode;
    cam: (at: ReturnType<typeof postGeometry>["at"]) => { from: CamPose; to: Vec3 };
  },
): Clip {
  const couple = o.couple ?? false;
  const geo = postGeometry(couple ? 2 : SHOOT_RESIDENTS, o.index, couple);
  const { from, to } = o.cam(geo.at);
  return {
    id,
    name,
    duration: 2.2,
    level: o.level,
    sky: o.sky ?? "day",
    parts: o.parts,
    couple,
    start: () => geo.stand,
    nameTags: false,
    ghosts: 0,
    events: [{ t: 0.3, run: (api) => api.postLetter(o.index) }],
    trackHeads: true,
    // 살짝 다가가는 카메라 (멈춘 화면보다 생기 있게)
    camera: ({ t }) => ({ ...from, pos: mixVec(from.pos, to, glide(t, 0, 2.2, 0.3)) }),
  };
}

/** 2화 등장인물 옷 (넣는 사람을 바꿔 가며 "모두가 보낸다"는 느낌) */
const E2_GIRL = OUTFIT.sweater;
const E2_BOY = T2_ME;
const E2_FRIEND = T2_FRIENDS[0];
const E2_FRIEND2 = T2_FRIENDS[1];

/** 2화 끝 장면에서 카메라가 날아드는 트리 구슬 (자리 39번, 4단계 bauble). c: 구슬 가운데, out: 트리 바깥 방향, end: 마지막 카메라 거리 */
const E2_BAUBLE = { c: [1.23, 7.08, 2.54] as Vec3, out: [0.436, 0, 0.9] as Vec3, end: 0.9 };

/** 2화 첫 장면의 카메라 줌 펀치 시각 (클립 안 초). 말풍선도 이때 뜸 (scripts/trailer/ep2.py BUBBLES) */
const E2A_PUNCH = 1.28;

const EP2_CLIPS: Clip[] = [
  {
    // 텅 빈 트리 앞에서 😮. 캐릭터 뒤 낮은 곳에서 커다란 빈 트리를 올려다봄
    ...T2_HUD,
    id: "E2a",
    name: "2화_빈트리_놀람",
    duration: 3.2,
    level: 0,
    sky: "day",
    parts: E2_GIRL,
    start: () => ({ x: 0.7, z: 11.0 }),
    ghosts: 0,
    nameTags: false,
    events: [
      // 트리 쪽으로 한 걸음 → 트리를 봄
      { t: 0.05, run: (api) => api.walkTo({ x: 0.5, z: 10.2 }) },
      // 💡 12.8 C안 (첫 1초 임팩트): ❗ 감정표현이 팍 → 1.3초에 카메라가 텅 빈 트리 쪽으로 훅 → 말풍선 「잠깐, 크리스마스 트리가 왜 이래?!」(편집)
      //    편집은 0.9초부터 쓰므로 메뉴는 그 전에 열고 누름 (누른 자리 동그라미는 그리지 않음)
      { t: 0.45, run: openEmoteMenu },
      { t: 0.85, run: tapEmote("wow") },
    ],
    hideTapRings: true,
    trackHeads: true,
    camera: ({ t }) => {
      const pos = mixVec([1.1, 0.9, 15.6], [1.0, 0.95, 15.0], glide(t, 0, 3.2, 0.3));
      // 줌 펀치: 카메라는 그대로, 렌즈만 0.28초 만에 확 당겼다가 살짝 되돌아오며 멈춤 (예능의 "훅" 느낌)
      //   (카메라를 앞으로 옮기면 캐릭터 뒤통수가 화면을 가려서 렌즈로만)
      const x = Math.min(1, Math.max(0, (t - E2A_PUNCH) / 0.28));
      const c = 1.9;
      const punch = x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
      return { pos, look: [-0.3, 6.0, 0], fov: 52 - 12 * punch };
    },
  },
  {
    // 제목 「트리를 꾸며라!」 + 0%: 하늘 높은 곳에서 텅 빈 마을로 내려옴
    id: "E2b",
    name: "2화_제목_0",
    duration: 2.6,
    level: 0,
    sky: "day",
    parts: E2_GIRL,
    start: () => OFFSCREEN,
    ghosts: 0,
    nameTags: false,
    events: [],
    camera: ({ t }) => {
      const k = glide(t, 0, 2.6, 0.3);
      // 앞쪽 집 두 채(±21.5°) 사이로 내려와 지붕이 끼어들지 않게
      return { pos: around(deg(mix(7, 1, k)), mix(30, 24, k), mix(16, 11, k)), look: [0, 4.5, 0], fov: 50 };
    },
  },
  // 넣기 1: 오른쪽 앞 집, 비스듬히 낮은 앞에서
  e2PostClip("E2c", "2화_넣기1", {
    index: FRIEND,
    parts: E2_GIRL,
    level: 1,
    cam: (at) => ({ from: { pos: at(3.0, 5.0, 1.4), look: at(0.8, 0.4, 1.4), fov: 40 }, to: at(2.8, 4.7, 1.4) }),
  }),
  // 넣기 2: 왼쪽 뒤 집, 남자 친구, 높은 곳에서
  e2PostClip("E2d", "2화_넣기2", {
    index: 2,
    parts: E2_BOY,
    level: 2,
    cam: (at) => ({ from: { pos: at(4.6, 3.6, 2.7), look: at(0.8, 0.2, 1.2), fov: 40 }, to: at(4.3, 3.4, 2.6) }),
  }),
  {
    // 50%: 장식이 톡톡. 트리 옆 중간 높이에서
    id: "E2e",
    name: "2화_50",
    duration: 2.4,
    level: 4,
    sky: "day",
    parts: E2_GIRL,
    start: () => OFFSCREEN,
    ghosts: 0,
    nameTags: false,
    events: [{ t: 0.35, run: (api) => api.setLevel(5) }],
    camera: ({ t }) => {
      const k = glide(t, 0, 2.4, 0.3);
      return { pos: around(deg(mix(-40, -30, k)), 15, 7.5), look: [0, 6.5, 0], fov: 56 };
    },
  },
  // 넣기 3: 오른쪽 옆 집, 친구(크림 패딩), 옆모습 넓게
  e2PostClip("E2f", "2화_넣기3", {
    index: 3,
    parts: E2_FRIEND,
    level: 6,
    cam: (at) => ({ from: { pos: at(1.3, 4.2, 1.6), look: at(1.0, 0.4, 1.3), fov: 36 }, to: at(1.4, 3.9, 1.6) }),
  }),
  // 넣기 4: 커플 마을의 하트 우체통 (콩 뛰어 넣기)
  e2PostClip("E2g", "2화_넣기4_하트", {
    index: 1,
    couple: true,
    parts: E2_FRIEND2,
    level: 6,
    cam: (at) => ({ from: { pos: at(4.2, 4.4, 2.0), look: at(0.7, 0.3, 1.6), fov: 40 }, to: at(3.9, 4.1, 2.0) }),
  }),
  {
    // 80% + 👍: 캐릭터 왼쪽 앞 낮은 곳에서, 캐릭터 너머로 트리
    ...T2_HUD,
    id: "E2i",
    name: "2화_80_좋아",
    duration: 3.0,
    level: 7,
    sky: "day",
    parts: E2_GIRL,
    start: () => ({ x: -1.6, z: 10.0 }),
    ghosts: 0,
    nameTags: false,
    events: [
      { t: 0.05, run: (api) => api.walkTo({ x: -1.4, z: 9.4 }) },
      { t: 0.3, run: (api) => api.setLevel(8) },
      { t: 0.9, run: openEmoteMenu },
      { t: 1.3, run: tapEmote("like") },
    ],
    // 왼쪽 앞 우체통(-4.4, 11.3)이 가리지 않게 그 오른쪽에서
    camera: ({ t }) => ({ pos: mixVec([-0.3, 1.2, 14.8], [-0.35, 1.3, 14.2], glide(t, 0, 3.0, 0.3)), look: [-1.0, 3.4, 4], fov: 48 }),
  },
  {
    // 초고속: 마을 바로 위에서 돌며 우체통마다 "보냄" 불이 톡톡 → 90% → 밤으로
    id: "E2j",
    name: "2화_초고속",
    duration: 2.4,
    level: 8,
    sky: "day",
    parts: E2_GIRL,
    start: () => OFFSCREEN,
    ghosts: 0,
    nameTags: false,
    events: [
      ...[1, 2, 3, 4, 5].map((i, n) => ({ t: 0.2 + n * 0.2, run: (api: ShootApi) => api.markSent(i) })),
      { t: 1.3, run: (api) => api.setLevel(9) },
      { t: 1.7, run: (api) => api.setSky("night") },
    ],
    camera: ({ t }) => ({ pos: around(deg(mix(0, 35, linear(t / 2.4))), 3.0, 36), look: [0, 0, 0], fov: 52 }),
  },
  // 마지막 편지 (편집에서 느리게): 멀리서 좁게 당겨 편지 구멍과 얼굴을 크게
  e2PostClip("E2k", "2화_마지막편지", {
    index: 4,
    parts: E2_GIRL,
    level: 9,
    sky: "night",
    cam: (at) => ({ from: { pos: at(3.4, 5.6, 1.6), look: at(0.75, 0.3, 1.5), fov: 22 }, to: at(3.2, 5.3, 1.6) }),
  }),
  {
    // 100% 대왕별: 트리 옆에서 비스듬히 솟아오르며 꼭대기 별을 마을과 함께
    id: "E2l",
    name: "2화_100_대왕별",
    duration: 3.0,
    level: 9,
    sky: "night",
    parts: E2_GIRL,
    start: () => OFFSCREEN,
    ghosts: 0,
    nameTags: false,
    events: [{ t: 0.9, run: (api) => api.setLevel(10) }],
    camera: ({ t }) => {
      const k = glide(t, 0, 3.0, 0.3);
      return { pos: around(deg(35), mix(12, 9, k), mix(6, 15, k)), look: [0, mix(8, 15.5, k), 0], fov: 50 };
    },
  },
  {
    // 밤: 친구가 옆으로 걸어와 나란히 서서 둘 다 앞(카메라)을 봄 → 🎉
    // 💡 12.8: 하이파이브는 서로 마주 봐서 얼굴이 포개져 보여 뺐습니다 (사용자 요청)
    // 엔딩으로: 🎉 뒤 카메라가 위로 솟아 트리 꼭대기 대왕별까지 (편집에서 별빛 → 로고 별로 매치 컷, scripts/trailer/ep2.py)
    ...T2_HUD,
    id: "E2m",
    name: "2화_나란히_축하",
    duration: 4.8,
    level: 10,
    sky: "night",
    parts: E2_GIRL,
    names: T2_NAMES,
    ghostNames: T2_GHOST_NAMES,
    ghostPartsPatch: [E2_BOY],
    nameTags: false,
    start: () => ({ x: 0.0, z: 9.9 }),
    // 친구는 트리 쪽(뒤)에서 한 걸음 걸어 나와 앞을 보고 섬
    ghostSpots: [{ from: { x: -1.5, z: 9.0 }, to: { x: -1.5, z: 10.4 } }],
    events: [
      // 앞(카메라 쪽)으로 한 걸음 → 앞을 봄
      { t: 0.05, run: (api) => api.walkTo({ x: 0.0, z: 10.4 }) },
      { t: 1.0, run: openEmoteMenu },
      { t: 1.4, run: tapEmote("party") },
    ],
    camera: ({ t }) => {
      // 두 사람 앞 땅바닥 가까이에서 올려다봄 (뒤로 빛나는 트리) → 2.6초부터 트리의 구슬로 날아들어감
      const low: CamPose = { pos: mixVec([-0.75, 0.9, 16.4], [-0.75, 0.95, 15.8], glide(t, 0, 2.6, 0.3)), look: [-0.75, 2.6, 10.4], fov: 50 };
      if (t < 2.6) return low;
      const k = phase(t, 2.6, 4.8);
      // 끝에서 구슬이 화면 가운데를 채움 → 편집에서 구슬 속 로고로 넘어감
      const b = E2_BAUBLE;
      const out = (d: number, up = 0): Vec3 => [b.c[0] + b.out[0] * d, b.c[1] + up, b.c[2] + b.out[2] * d];
      const pose = curvePose(
        [
          low,
          // 먼저 두 사람 머리 위로 떠오른 뒤 구슬 쪽으로 (얼굴 바로 앞을 스치지 않게)
          { pos: [-0.6, 3.6, 15.4], look: [0.2, 5.5, 3], fov: 46 },
          { pos: out(8, 1.2), look: b.c, fov: 44 },
          { pos: out(3, 0.3), look: b.c, fov: 38 },
          { pos: out(b.end), look: b.c, fov: 34 },
        ],
        // 끝으로 갈수록 빨라지게 (구슬로 빨려 들어가는 느낌)
        k * k * 0.4 + k * 0.6,
      );
      return { ...pose, near: 0.05 };
    },
  },
];

// ── 2화 끝 전환 후보 비교용 (12.8 사용자 요청: 구슬 말고 다른 안도 미리보기로) ──
// E2m과 같은 장면(나란히 🎉)에 카메라만 다름. 전환 그림은 편집(scripts/trailer/ep2.py --ending ...)에서 얹음
{
  const base = EP2_CLIPS.find((c) => c.id === "E2m")!;
  const low = (t: number, until: number, to: Vec3 = [-0.75, 0.95, 15.8]): CamPose => ({
    pos: mixVec([-0.75, 0.9, 16.4], to, glide(t, 0, until, 0.3)),
    look: [-0.75, 2.6, 10.4],
    fov: 50,
  });
  EP2_CLIPS.push(
    {
      // 대왕별: 🎉 뒤 트리 꼭대기 별까지 솟아오름 (처음 최종본, 티저 2와 같은 별빛 → 로고)
      ...base,
      id: "E2n",
      name: "2화_엔딩후보_대왕별",
      camera: ({ t }) => {
        const start = low(t, 2.6);
        if (t < 2.6) return start;
        const k = phase(t, 2.6, 4.8);
        const pose = curvePose(
          [
            start,
            { pos: [-0.5, 6.5, 13.8], look: [-0.2, 11.5, 3], fov: 48 },
            { pos: [-0.1, 14.5, 7.0], look: [0, 17.0, 0], fov: 44 },
            { pos: [0.0, 17.15, 1.3], look: [0, 17.15, 0], fov: 36 },
          ],
          k * k * 0.4 + k * 0.6,
        );
        return { ...pose, near: 0.05 };
      },
    },
    {
      // 제자리: 두 사람 앞에서 아주 천천히 다가가기만 (편지봉투·눈보라가 화면을 덮음)
      ...base,
      id: "E2o",
      name: "2화_엔딩후보_제자리",
      camera: ({ t }) => low(t, 4.8, [-0.75, 1.0, 14.9]),
    },
    {
      // 하늘: 🎉 뒤 카메라가 트리 위 밤하늘(불꽃놀이)로 고개를 듦 (폭죽이 팡 터지며 로고)
      ...base,
      id: "E2p",
      name: "2화_엔딩후보_하늘",
      // 💡 12.8 최종: 말풍선 두 개(「해냈다!!」·「편지는 25일에 열어 보자!」)를 편집에서 얹고, 🎉 감정표현도 함께 (사용자 요청으로 다시 살림)
      //    - 편집은 1.0초부터 쓰므로 감정표현 메뉴는 그 전에 열고 눌러 화면에 메뉴가 안 보이게 (🎉는 1.6초 동안 → 0.85~2.45초, 누른 자리 동그라미는 그리지 않음)
      //    - 말풍선을 읽을 시간을 위해 고개 드는 때를 2.9초로 늦춤
      events: [...base.events.filter((e) => e.t < 0.5), { t: 0.45, run: openEmoteMenu }, { t: 0.85, run: tapEmote("party") }],
      hideTapRings: true,
      trackHeads: true,
      camera: ({ t }) => {
        const start = low(t, 2.9);
        if (t < 2.9) return start;
        const k = glide(t, 2.9, 4.8, 1);
        return { pos: mixVec(start.pos, [-0.5, 2.2, 17.5], k), look: mixVec(start.look, [0, 19, 0], k), fov: 50 + 6 * k };
      },
    },
  );
}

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
  ...XAD_CLIPS,
  ...PROMO_CLIPS,
  ...SCHOOL_STORY_CLIPS,
  ...HOWTO1_CLIPS,
  ...HOWTO2_CLIPS,
  ...TEASER2_CLIPS,
  ...POST_PREVIEW_CLIPS,
  ...EP2_CLIPS,
];

export function findClip(id: string | undefined): Clip | undefined {
  return id ? CLIPS.find((clip) => clip.id === id) : undefined;
}

