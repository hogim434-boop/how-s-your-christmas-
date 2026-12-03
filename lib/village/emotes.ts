// 감정표현(Task 029)의 "동작 레시피"와 방송 규칙입니다. 3D 없이 계산만 하는 순수 함수라 테스트(emotes.test.ts)로 확인합니다.
//
// 💡 뼈대 없이 어떻게 동작을 만드나요?
//    캐릭터(chibiModel.ts)는 뼈 대신 "팔다리 각도 숫자"로 움직입니다. 걷기도 이 숫자를 앞뒤로 바꾸는 것뿐입니다.
//    감정표현은 몇 초 동안 이 숫자들을 다른 규칙으로 바꾸고, 몸 전체를 들어 올리거나·기울이거나·늘였다 줄여서 만듭니다.
//    → 새 모델 파일·애니메이션 파일이 없고, 그리기 횟수도 늘지 않습니다.
//
// 💡 1차 수정 (12.2, "감정표현이 어색함" 피드백 → Task 029-2)
//    캐릭터가 휴대폰에서 작고(키 약 60px) 머리가 커서, 팔만 움직이면 머리에 가려 잘 안 보였습니다.
//    그래서 작은 캐릭터 게임들처럼 "몸 전체"로 표현합니다.
//    - 팔을 옆으로도 듭니다(spread). V자 만세처럼 손이 머리 밖으로 나와 잘 보입니다
//    - 찌그러짐·늘어남(stretch): 뛰기 전에 납작, 뛸 때 길쭉 (애니메이션의 squash & stretch)
//    - 몸 기울이기(bow: 앞뒤, sway: 좌우)
//
// 💡 각도의 방향 (chibiModel.ts의 셰이더 계산에서 나온 값)
//    - 앞뒤(leftArm 등): 0 = 아래로 늘어진 기본자세, 음수 = 앞으로 들어 올림 (-π/2 = 앞으로 수평)
//    - 옆(leftSpread·rightSpread): 0 = 기본자세(모델에서 이미 옆으로 48° 벌어져 있음), 양수 = 바깥쪽으로 더 벌림, 음수 = 몸 안쪽으로 모음
//      ⚠️ 실제 팔 각도 = 48° + 이 값입니다. 약 0.73(합쳐서 90°)이 옆으로 수평이고,
//         합쳐서 125°(이 값 약 1.35)를 넘기면 머리가 커서 위에서 보는 카메라에서 손이 머리 뒤로 숨습니다 (12.2 피드백)
//    - bow: 양수 = 앞으로 숙임 / sway: 좌우로 기울임 (둘 다 발을 축으로 몸 전체가 기웁니다)

/** 내 캐릭터의 감정표현을 담는 칸 이름 (다른 주민은 사용자 번호를 씁니다) */
export const MY_EMOTE_ID = "me";
/** 감정표현 종류 (꽃잎 메뉴 순서). 12.2: 🙇 고마워는 사용자 요청으로 삭제 */
export const EMOTE_KINDS = ["hello", "like", "party", "cold", "wow"] as const;
export type EmoteKind = (typeof EMOTE_KINDS)[number];
/**
 * 캐릭터가 할 수 있는 동작 전부 = 메뉴의 감정표현 + 하이파이브(Task 030).
 * 하이파이브는 메뉴에 없고, 누군가의 인사 요청을 받아 맺어졌을 때만 나옵니다 (greetStore.ts)
 */
export type PoseKind = EmoteKind | "highfive";

/** 종류마다: 버튼에 보일 이모지, 동작 길이(초) */
export const EMOTES: Record<PoseKind, { button: string; duration: number }> = {
  hello: { button: "👋", duration: 1.8 },
  like: { button: "🥰", duration: 1.8 },
  party: { button: "🎉", duration: 1.6 },
  cold: { button: "🥶", duration: 1.8 },
  wow: { button: "❗", duration: 1.3 },
  highfive: { button: "✋", duration: 1.5 },
};

/** 동작이 시작할 때 기본자세에서 넘어가는 시간, 끝날 때 돌아오는 시간(초). 뚝 끊기지 않게 섞습니다 */
const FADE_IN = 0.2;
const FADE_OUT = 0.25;

/**
 * 한 순간의 감정표현 자세.
 * - leftArm·rightArm·leftLeg·rightLeg: 앞뒤 각도 / leftSpread·rightSpread: 팔을 옆으로 벌리는 각도 (라디안)
 * - lift: 몸 전체를 들어 올리는 높이 / stretch: 위아래로 늘어나는 정도 (0 = 그대로, +0.1 = 10% 길쭉, -0.1 = 10% 납작)
 *   → 이 둘은 레시피가 시작·끝에 0이 되도록 만들고, 섞지 않고 그대로 더합니다 (점프의 "웅크림"이 흐려지지 않게)
 * - bow·sway: 몸 기울기 (라디안)
 * - weight: 팔다리 각도·기울기를 원래 자세와 얼마나 섞을지 (0 = 원래 자세, 1 = 감정표현 자세)
 */
export type EmotePose = {
  leftArm: number;
  rightArm: number;
  leftLeg: number;
  rightLeg: number;
  leftSpread: number;
  rightSpread: number;
  lift: number;
  stretch: number;
  bow: number;
  sway: number;
  weight: number;
};

/** 모델(make_chibi.py의 ARM_SPREAD)에서 팔이 이미 옆으로 벌어져 있는 각도 (48°) */
export const ARM_REST_SPREAD = (48 * Math.PI) / 180;
/** 손이 머리에 가리지 않는 가장 큰 옆 벌림 (모델 기본 48°와 합쳐 약 125°) */
export const MAX_VISIBLE_SPREAD = (125 * Math.PI) / 180 - ARM_REST_SPREAD;

/** t가 a~b 사이일 때 0 → 1 → 0으로 둥글게 올랐다 내려오는 값 (그 밖에서는 0) */
const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)));

/**
 * 감정표현을 시작하고 t초가 지난 순간의 자세. 아직 시작 전이거나 끝났으면 null.
 * 같은 종류·같은 t면 누구의 화면에서든 같은 자세가 나옵니다.
 */
export function emotePose(kind: PoseKind, t: number): EmotePose | null {
  const duration = EMOTES[kind].duration;
  if (!(t >= 0) || t >= duration) return null;
  const weight = Math.max(0, Math.min(1, t / FADE_IN, (duration - t) / FADE_OUT));
  const p: EmotePose = {
    leftArm: 0,
    rightArm: 0,
    leftLeg: 0,
    rightLeg: 0,
    leftSpread: 0,
    rightSpread: 0,
    lift: 0,
    stretch: 0,
    bow: 0,
    sway: 0,
    weight,
  };

  switch (kind) {
    case "hello":
      // 👋 안녕: 오른팔을 옆으로 들고 좌우로 흔들며, 몸도 박자에 맞춰 살랑살랑
      // 💡 팔은 모델에서 이미 옆으로 48° 벌어져 있어서, 여기 각도에 48°가 더해집니다 (ARM_REST_SPREAD 설명 참고)
      //    예전 값(1.95±0.4)은 합쳐서 약 160°라 팔이 거의 수직으로 서서 손이 머리 뒤로 숨었습니다 (12.2 피드백)
      //    → 손이 "어깨 높이 ~ 어깨보다 약간 위"에서 흔들리게 합니다 (합쳐서 약 85°~120°)
      p.rightSpread = 0.95 + 0.3 * Math.sin(t * 11);
      // 팔을 살짝 앞으로 내밀어, 위에서 내려다보는 카메라에서 손이 머리보다 앞에 보이게 합니다
      p.rightArm = -0.4;
      p.sway = 0.08 * Math.sin(t * 5.5);
      break;
    case "like":
      // 🥰 좋아: 두 손을 가슴 앞에 모으고, 좌우로 몸을 흔들며 작게 통통
      p.leftArm = p.rightArm = -1.1;
      p.leftSpread = p.rightSpread = -0.35;
      p.sway = 0.14 * Math.sin(t * 6);
      p.lift = 0.06 * Math.abs(Math.sin(t * 6)) * weight;
      break;
    case "party": {
      // 🎉 축하: 웅크림(0~0.25초) → 쭉 늘어나며 점프(0.25~0.85초) → 납작 착지(0.85~1.1초) → V자 만세로 마무리
      // 웅크림: 0.25초 동안 서서히 0 → 1, 그 뒤 0.05초 만에 확 펴짐 (튀어 오르는 힘)
      const crouch = t < 0.25 ? Math.sin((Math.PI / 2) * (t / 0.25)) : Math.max(0, 1 - (t - 0.25) / 0.05);
      const air = bump(t, 0.25, 0.85);
      const land = bump(t, 0.85, 1.1);
      p.stretch = -0.15 * crouch + 0.12 * air * (t < 0.55 ? 1 : 0.5) - 0.12 * land;
      p.lift = 0.6 * air;
      // 웅크릴 땐 팔을 살짝 뒤로, 뛰면서 V자로 쭉
      const up = Math.min(1, Math.max(0, (t - 0.2) / 0.15));
      // V자 각도: 모델의 기본 48°에 더해지므로, 2.05로 두면 합쳐서 약 165°라 손이 머리 뒤로 숨었습니다 (12.2 피드백)
      //   → 1.2(합쳐서 약 117°, 손이 어깨보다 약간 위)로 낮추고, 팔을 살짝 앞으로 내밀어 머리에 가리지 않게 합니다
      p.leftSpread = p.rightSpread = 1.2 * up;
      p.leftArm = p.rightArm = 0.3 * (1 - up) - 0.3 * up;
      p.leftLeg = p.rightLeg = 0.3 * air;
      break;
    }
    case "cold":
      // 🥶 추워: 몸을 움츠리고(납작) 두 팔로 몸을 감싼 채 부르르 떨기
      p.stretch = -0.07 * weight;
      p.leftArm = p.rightArm = -0.9;
      p.leftSpread = p.rightSpread = -0.45;
      // 떠는 폭: 0.05(약 3°)는 너무 크다는 피드백(12.2)으로 0.02(약 1°)로 줄임. 빠르기는 그대로
      p.sway = 0.02 * Math.sin(t * 45);
      break;
    case "wow": {
      // ❗ 놀람: "흠칫!" — 뛰지 않고(높이 0), 0.1초 만에 몸이 위로 쭉 굳으며 뒤로 젖혀졌다가 천천히 풀림.
      //   두 손은 얼굴 옆으로 번쩍, 굳어 있는 동안 작게 부들부들
      // 💡 12.2 "축하(🎉)와 너무 겹친다" 피드백으로 바꿈. 축하 = 웅크렸다 높이 점프 + V자 만세이므로,
      //    놀람은 "제자리에서 뒤로 젖히기 + 손은 얼굴 옆"으로 반대 느낌을 냅니다
      const jolt = t < 0.1 ? Math.sin((Math.PI / 2) * (t / 0.1)) : Math.max(0, 1 - (t - 0.1) / 1.0) ** 2;
      p.stretch = 0.1 * jolt;
      p.bow = -0.3 * jolt;
      p.sway = 0.025 * Math.sin(t * 50) * jolt;
      p.leftArm = p.rightArm = -1.4;
      p.leftSpread = p.rightSpread = 0.7;
      break;
    }
    case "highfive": {
      // ✋ 하이파이브 (Task 030): 살짝 웅크렸다(0~0.2초) → 오른손을 위로 쭉 뻗으며 톡 뛰어 "짝!"(0.2~0.6초) → 손을 든 채 착지
      // 💡 몸은 돌리지 않습니다 ("멋대로 돈다" 피드백). 대신 손을 높이 뻗고 💥 효과로 "맞부딪힘"을 보여 줍니다
      const crouch = t < 0.2 ? Math.sin((Math.PI / 2) * (t / 0.2)) : Math.max(0, 1 - (t - 0.2) / 0.05);
      const air = bump(t, 0.2, 0.6);
      const land = bump(t, 0.6, 0.8);
      p.stretch = -0.1 * crouch + 0.1 * air - 0.08 * land;
      p.lift = 0.3 * air;
      const up = Math.min(1, Math.max(0, (t - 0.12) / 0.12));
      // 손을 너무 높이 들면 위에서 내려다보는 카메라에서 머리 뒤로 숨어, 1.3(모델 기본 48°와 합쳐 약 122°)에서 멈춥니다 (안녕·축하와 같은 까닭)
      p.rightSpread = 1.3 * up;
      p.rightArm = -0.5 * up;
      // 왼팔은 반대쪽으로 살짝 벌려 균형
      p.leftSpread = 0.35 * up;
      break;
    }
  }
  return p;
}

// ---------------------------------------------------------------------------
// 실시간 방송 (useLiveWalk.ts가 씀)
// ---------------------------------------------------------------------------

/** 감정표현 방송의 이름. 짧을수록 메시지가 작아집니다 (걷기 "m", 진행률 "p"와 겹치지 않게) */
export const EMOTE_EVENT = "e";

/**
 * 감정표현 방송 한 건: 보낸 사람(id), 종류(kind), 감정표현을 한 자리(x, z).
 * 💡 자리를 함께 보내는 까닭: 걷다가 누르면 그 자리에 멈춰 서서 감정표현을 합니다.
 *    받는 쪽도 그 자리에 세워야, 다른 사람 화면에서 내가 계속 걸어가다 되돌아오지 않습니다.
 */
export type EmoteMessage = { id: string; kind: EmoteKind; x: number; z: number };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** 경계에 딱 붙은 자리가 계산 오차로 버려지지 않게 두는 여유 (liveProtocol.ts의 parseMove와 같은 값) */
const BOUNDS_MARGIN = 0.5;

/** 문자가 감정표현 종류 이름인지 */
export function isEmoteKind(value: unknown): value is EmoteKind {
  return typeof value === "string" && (EMOTE_KINDS as readonly string[]).includes(value);
}

/**
 * 받은 감정표현 방송이 쓸 수 있는 값인지 확인합니다. 이상하면 null.
 * 💡 다른 사람의 브라우저가 보낸 값이라 믿지 않습니다 (모르는 종류·이상한 id·마을 밖 자리는 버림)
 */
export function parseEmote(payload: unknown, boundsRadius: number): EmoteMessage | null {
  if (typeof payload !== "object" || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.id !== "string" || !UUID_PATTERN.test(p.id)) return null;
  if (!isEmoteKind(p.k)) return null;
  const { x, z } = p;
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.hypot(x, z) > boundsRadius + BOUNDS_MARGIN) return null;
  return { id: p.id, kind: p.k, x, z };
}
