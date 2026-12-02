// 감정표현 꽃잎 메뉴(Task 029-3)의 계산입니다. 화면과 상관없는 순수 함수라 테스트(emoteWheel.test.ts)로 확인합니다.
//
// 💡 어떻게 여나요?
//    내 캐릭터가 멈춰 있으면 머리 위에 작은 😊 배지가 뜨고, 그걸 누르면 감정표현 6개가 꽃잎처럼 부채꼴로 펼쳐집니다.
//    (게임의 감정표현 바퀴를 화면 가운데가 아니라 캐릭터 머리 둘레에 붙인 것. 화면 쪽은 hud/EmoteWheel.tsx)
//    12.2: "캐릭터를 누르면 열기"는 걷기(땅 누르기)와 겹쳐서 없앴습니다.
//
// 💡 배지 자리는 어떻게 아나요?
//    3D 계산을 따로 하지 않고, 내 캐릭터가 "화면에서 어디에 보이는지"를 Player.tsx가 매 장면 적어 둔 값(CharacterScreen)을 씁니다.

/** 내 캐릭터가 화면에 보이는 자리 (CSS px. 캔버스 왼쪽 위가 0) */
export type CharacterScreen = {
  /** 발 자리 */
  footX: number;
  footY: number;
  /** 머리 꼭대기 자리 */
  headX: number;
  headY: number;
  /** 화면 안에 보이는지 (카메라 뒤나 화면 밖이면 false) */
  visible: boolean;
  /** 가만히 서 있는지 (걷거나 감정표현 중이면 false). 배지는 이 값이 잠깐(0.15초) 이어지면 보입니다 */
  still: boolean;
  /**
   * 값이 새로 적힐 때마다(매 장면) 불러 줄 함수들. 배지가 3D와 "같은 장면"에 자리를 옮기도록 씁니다.
   * (12.2: 배지가 따로 타이머로 움직이면 3D 그리기와 박자가 어긋나 떨려 보였음)
   */
  listeners: Set<() => void>;
};

export function createCharacterScreen(): CharacterScreen {
  return { footX: 0, footY: 0, headX: 0, headY: 0, visible: false, still: false, listeners: new Set() };
}

/** 꽃잎 하나의 크기(px). 손가락으로 누르기 좋은 크기(약 44px)에 가깝게 둡니다 */
export const PETAL_SIZE = 42;
/**
 * 꽃잎이 머리 위에서 펼쳐지는 반지름(px)과 부채꼴의 각도 범위(도. 0 = 오른쪽, -90 = 위)
 * 💡 12.2 조정 기록
 *    - 꽃잎 46px·반지름 78: 이웃 꽃잎 사이 거리(약 43px)가 꽃잎보다 짧아 원이 겹침
 *    - 꽃잎 46px·반지름 96: 안 겹치지만 너무 넓게 퍼짐
 *    - 지금 꽃잎 42px·반지름 82: 사이 거리 약 45px → 3px쯤 틈, 전체 폭 약 206px
 */
export const PETAL_RADIUS = 82;
const PETAL_FROM_DEG = -170;
const PETAL_TO_DEG = -10;

/** 꽃잎 n개의 자리: 머리 위를 중심으로 한 부채꼴 위에 고르게 놓습니다 (CSS px, 위가 -) */
export function petalOffsets(n: number, radius = PETAL_RADIUS): { x: number; y: number }[] {
  if (n <= 0) return [];
  if (n === 1) return [{ x: 0, y: -radius }];
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const deg = PETAL_FROM_DEG + ((PETAL_TO_DEG - PETAL_FROM_DEG) * i) / (n - 1);
    const rad = (deg * Math.PI) / 180;
    out.push({ x: Math.round(Math.cos(rad) * radius), y: Math.round(Math.sin(rad) * radius) });
  }
  return out;
}
