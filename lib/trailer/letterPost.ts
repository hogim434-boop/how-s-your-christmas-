// 촬영 모드에서만 쓰는 「손으로 우체통 구멍에 편지 넣기」 동작의 시간표와 자세입니다. (12.7 뽀로로 느낌 쇼츠 2화)
// 서비스에서는 편지 쓰기 창으로 보내서 3D 화면에 이런 동작이 없습니다. 영상용으로만 만든 연출입니다.
//
// 💡 흐름 (시작한 뒤 초). 봉투는 끝까지 손에 쥔 채로 "손이" 구멍에 밀어 넣습니다 (12.8: 날아 들어가면 손으로 넣는 느낌이 약해서)
//   ① 0.00~0.30 봉투가 오른손에 톡 나타나고, 오른팔을 들어 봉투를 구멍 앞에 댑니다
//   ② 0.30~0.50 살짝 웅크리며 손을 조금 뒤로 (밀기 전 준비: 애니메이션의 "예비 동작")
//   ③ 0.50~0.85 한 발 앞으로 내디디며 몸을 숙여 손으로 봉투를 구멍 속으로 밀어 넣습니다 (구멍 앞면 안쪽은 잘려 안 보임)
//      💡 12.8: 까치발(몸 띄우기)은 발목이 없는 캐릭터라 공중에 떠 보여서 뺐습니다. 발은 늘 땅에 붙어 있습니다
//   ④ 0.85~1.00 손을 놓으면 남은 봉투가 쏙 빨려 들어감 → 반짝!
//   ⑤ 1.00~1.50 손을 거두고 팔을 내리며 제자리로
// 💡 캐릭터는 머리가 팔보다 앞으로 나와 있어서, 우체통을 정면으로 보고 서면 손이 닿기 전에 머리가 먼저 박힙니다.
//    그래서 몸을 옆으로 틀어(POST_TURN) 오른쪽 어깨를 우체통 쪽으로 두고, 손이 정확히 구멍에 오도록 몸 자리를 맞춥니다(Player.tsx).
// 계산만 하는 순수 함수라서 같은 시각이면 언제나 같은 자세가 나옵니다 (한국어판·일본어판이 똑같이 움직임)

import type { EmotePose } from "@/lib/village/emotes";

/** 동작 전체 길이(초). 이 시간이 지나면 평소처럼 서 있습니다 */
export const POST_SECONDS = 1.5;
/** 봉투가 손에 나타나는 데 걸리는 시간 */
export const POST_POP = 0.3;
/** 밀어 넣기 시작 */
export const POST_PUSH = 0.5;
/** 손이 구멍에 닿아 봉투를 놓는 시각 */
export const POST_RELEASE = 0.85;
/** 봉투가 구멍 안으로 다 들어간 시각 (반짝임이 터짐) */
export const POST_IN = 1.0;

/** 캐릭터가 편지 구멍 앞면에서 이만큼 떨어져 섭니다 (마을 칸). 밀어 넣는 자세에서 손이 딱 구멍에 닿는 거리 (재서 맞춘 값) */
const POST_STAND = 0.73;
/** 오른손이 편지 구멍 앞에 오도록 캐릭터의 왼쪽으로 이만큼 비켜 세웁니다 (마을 칸, 재서 맞춘 값) */
const POST_SHIFT = 0.11;
/** 몸을 트는 각도 (라디안, 위에서 볼 때 시계 반대 방향 +). 오른쪽 어깨가 우체통 쪽으로 가서 머리가 우체통에 박히지 않습니다 */
export const POST_TURN = 0.75;

/** 우체통 모양별 편지 구멍 자리 (우체통 안쪽 좌표, 크기 배율 적용 전): 높이와 앞면까지 거리 (Mailbox.tsx·coupleMailbox.ts의 편지 구멍과 같은 값) */
export const SLOT_LOCAL = {
  normal: { y: 1.0, front: 0.36 },
  couple: { y: 1.25, front: 0.26 },
} as const;

/** 우체통 크기 배율 (Mailbox.tsx의 MAILBOX_SCALE과 같은 값) */
const MAILBOX_SCALE = 1.5;

/** 우체통 모양별 편지 구멍의 높이와, 우체통 가운데에서 구멍 앞면까지 거리 (마을 칸). 앞면 = 구멍 가운데 + 두께의 반(0.02) */
export function postSlot(couple: boolean): { y: number; front: number } {
  const local = SLOT_LOCAL[couple ? "couple" : "normal"];
  return { y: local.y * MAILBOX_SCALE, front: (local.front + 0.02) * MAILBOX_SCALE };
}

/**
 * 편지를 넣을 때 서는 자리와 바라보는 방향(몸 틀기 전). 우체통 앞면은 facing 쪽을 봅니다.
 * 캐릭터는 우체통을 보고 서고(앞 = -facing), 오른손이 구멍 앞에 오도록 자기 왼쪽으로 조금 비켜 섭니다.
 */
export function postStandPoint(mx: number, mz: number, fx: number, fz: number, slotFront: number) {
  const rotY = Math.atan2(-fx, -fz);
  // 캐릭터의 왼쪽(+X)을 마을 좌표로
  const lx = Math.cos(rotY);
  const lz = -Math.sin(rotY);
  const d = slotFront + POST_STAND;
  return { x: mx + fx * d + lx * POST_SHIFT, z: mz + fz * d + lz * POST_SHIFT, rotY };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** a~b 사이에서 0 → 1 (부드럽게 출발·멈춤) */
const ramp = (t: number, a: number, b: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** 오른팔 자세: 차렷 / 봉투 내밀기 / 뒤로 살짝(예비 동작) / 밀어 넣기 (음수 = 앞으로 들기) */
const ARM_REST = 0;
const ARM_HOLD = -1.55;
const ARM_WINDUP = -1.4;
const ARM_PUSH = -2.1;
/** 오른팔을 옆으로 드는 정도 (양수 = 바깥쪽) */
const SPREAD_HOLD = 0.35;
/** 왼팔은 살짝 들어 균형을 잡습니다 */
const LEFT_HOLD = -0.3;

/** 손을 구멍에 댄 순간, 손과 구멍 앞면 사이 거리 (마을 칸) */
export const POST_GAP_IN = 0.05;

/**
 * 시작하고 t초가 지난 순간의 자세. 아직 시작 전이거나 끝났으면 null.
 * 감정표현과 같은 자세 값(EmotePose)을 돌려줘서, 캐릭터 움직이기(animateChibi)에 그대로 넘길 수 있습니다.
 * 💡 12.8: 발은 땅에 붙인 채(미끄러지지 않게) 몸만 움직입니다. 웅크림 → 앞발 내딛기·숙이기·위로 늘어나기(손을 뻗는 느낌) → 제자리
 * hop: 구멍이 손보다 높은 우체통(하트 우체통)에서만 짧게 콩 뛰어오르는 높이 (postHop). 0이면 뛰지 않음
 */
export function postPose(t: number, hop = 0): EmotePose | null {
  if (!(t >= 0) || t >= POST_SECONDS) return null;
  const up = ramp(t, 0, POST_POP); // 봉투 내밀기
  const windup = ramp(t, 0.3, POST_PUSH) * (1 - ramp(t, POST_PUSH, 0.62)); // 예비 동작 (밀기 시작하면 풀림)
  const push = ramp(t, POST_PUSH, POST_RELEASE); // 밀어 넣기
  const back = ramp(t, POST_IN, 1.4); // 제자리로
  const down = ramp(t, 1.05, POST_SECONDS); // 팔 내리기
  const arm = mix(mix(mix(mix(ARM_REST, ARM_HOLD, up), ARM_WINDUP, windup), ARM_PUSH, push), ARM_REST, down);
  const reach = push * (1 - back);
  // 다 넣은 뒤 "툭" 돌아올 때 살짝 납작했다 펴짐 (부드러운 마무리)
  const settle = Math.sin(Math.PI * clamp01((t - 1.0) / 0.35));
  // 콩 뛰기: 0.6초에 발을 떼서 0.8초쯤 가장 높고 1.0초에 내려옴 (짧게 → 떠 있는 느낌이 들지 않게)
  const air = clamp01((t - HOP_UP) / (HOP_DOWN - HOP_UP));
  const jump = 4 * air * (1 - air) * hop;
  // 뛰기 전 더 웅크리고, 내려앉을 때 납작
  const crouchMore = hop > 0 ? 1 + hop * 2.5 : 1;
  const land = hop > 0 ? Math.sin(Math.PI * clamp01((t - HOP_DOWN) / 0.2)) : 0;
  return {
    leftArm: mix(LEFT_HOLD * up, 0, down) + 0.25 * reach,
    rightArm: arm,
    // 밀 때 오른발을 앞으로, 왼발을 뒤로 (내디딘 자세)
    leftLeg: (hop > 0 ? 0.3 : 0.2) * reach,
    rightLeg: (hop > 0 ? -0.15 : -0.28) * reach,
    leftSpread: mix(0.25 * up, 0.45, reach) * (1 - down),
    rightSpread: mix(SPREAD_HOLD * up, 0, down),
    lift: jump,
    // 웅크리기(-) → 손 뻗으며 위로 늘어나기(+) → 마무리 납작(-)
    stretch: -0.06 * crouchMore * windup + 0.14 * reach - 0.04 * settle - 0.08 * land,
    // 웅크릴 때 살짝 뒤로, 밀 때 앞으로 숙임
    bow: -0.04 * windup + 0.1 * reach,
    sway: 0,
    // 처음과 끝에 평소 자세와 부드럽게 이어지도록
    weight: Math.min(1, t / 0.08, (POST_SECONDS - t) / 0.15),
  };
}

/** 콩 뛰는 시각: 발 떼기 → 내려앉기 */
const HOP_UP = 0.6;
const HOP_DOWN = 1.0;
/** 보통 우체통의 구멍 높이 (이 높이까지는 뛰지 않고 손이 닿습니다) */
const REACH_Y = SLOT_LOCAL.normal.y * MAILBOX_SCALE;

/** 구멍이 손보다 높으면 그만큼 콩 뛰어오릅니다 (하트 우체통) */
export function postHop(slotY: number): number {
  return Math.max(0, slotY - REACH_Y) * 1.4;
}

/** 몸을 트는 정도 (0 → 1): 봉투를 꺼내며 천천히 돌아섭니다 */
export function postTurn(t: number): number {
  return ramp(t, 0, 0.35) * (1 - ramp(t, 1.15, POST_SECONDS));
}

/**
 * 봉투가 손에 쥐여 있는지(hand), 손을 떠나 구멍으로 빨려 들어가는지(in)와 그 안에서의 진행(0~1).
 * hand의 k: 0~POST_POP 동안 톡 나타나는 정도 → 그 뒤로는 1
 */
export function envelopePhase(t: number): { stage: "hidden" | "hand" | "in"; k: number } {
  if (!(t >= 0) || t >= POST_IN) return { stage: "hidden", k: 0 };
  if (t < POST_RELEASE) return { stage: "hand", k: clamp01(t / POST_POP) };
  return { stage: "in", k: ramp(t, POST_RELEASE, POST_IN) };
}

/** 봉투가 손 자리 → 구멍 정면 줄에 맞춰지는 정도 (밀어 넣는 후반에 구멍과 딱 나란해지도록) */
export function envelopeAlign(t: number): number {
  return ramp(t, POST_PUSH + 0.05, POST_RELEASE - 0.08);
}
