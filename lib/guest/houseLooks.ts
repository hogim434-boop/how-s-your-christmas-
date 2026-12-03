// 마을 밖 편지로 바뀌는 집(안 B "과자집") 3D 모습의 값들을 한곳에 모았습니다. (12.3)
// 그림 담당이 진짜 모델(과자 탑·쿠키 벽 무늬 등)을 만들어 주면 여기 이름·크기만 바꾸면 됩니다.
// 그리는 코드: components/village/House.tsx(벽·지붕·탑), components/village/GuestHouseDecor.tsx(소품)
//
// 💡 "집 안쪽 좌표": 집 가운데가 0, 집 앞면(광장 쪽)이 +z, 오른쪽이 +x. 집 크기 배율(1.9)을 곱한 실제 크기입니다.

/** 단계마다 생기는 꾸밈 (2D 그림 HouseLevelPicture와 같은 순서) */
export const GUEST_LOOK_LEVEL = {
  /** 창문 불빛·리스·문 옆 랜턴 */
  glow: 1,
  /** 사탕 줄무늬 지붕·지붕 전구·분홍 연기 */
  candyRoof: 2,
  /** 쿠키 벽+아이싱·지붕 젤리·사탕 문·지팡이 사탕·진저브레드 맨 */
  cookie: 3,
  /** 분홍 지붕 과자 탑·롤리팝 정원·랜턴 길 */
  tower: 4,
  /** 황금 지붕·큰 별·오로라·반짝이 */
  gold: 5,
} as const;

/** 쓰는 KayKit 모델 이름 (public/models/kaykit-holiday) */
export const GUEST_MODELS = {
  wreath: "wreath",
  lantern: "lantern",
  lanternMini: "lantern_mini",
  candyCane: "candycane_small",
  gingerbread: "gingerbread_man",
} as const;

/** 색 */
export const GUEST_COLORS = {
  /** 쿠키 벽 (Lv3) */
  cookie: "#c9874a",
  /** 아이싱 (하얀 설탕 크림) */
  icing: "#fffaf2",
  /** 탑 지붕 (Lv4) */
  towerRoof: "#ff8fbf",
  /** 젤리·롤리팝 색들 */
  candies: ["#ff4f7b", "#ffc93c", "#5fd38a", "#56b6ff", "#b77cff"],
  /** 황금 (Lv5) */
  gold: "#ffcf4a",
} as const;

/** 과자 탑 (Lv4): 집 왼쪽 뒤에 섭니다 */
export const GUEST_TOWER = {
  /** 탑 가운데 자리 (집 안쪽 좌표) */
  local: { x: -3.4, z: -1.2 },
  /** 몸통 반지름·높이, 지붕(원뿔) 높이 */
  radius: 0.95,
  height: 4.2,
  roofHeight: 2.4,
  /** 캐릭터가 지나가지 못하는 동그라미 반지름 */
  collisionRadius: 1.25,
} as const;

/** 집 자리 + 집 안쪽 좌표 → 마을 좌표 (집이 돌아간 만큼 같이 돌림) */
export function houseLocalToWorld(
  slot: { x: number; z: number; rotation: number },
  local: { x: number; z: number },
): { x: number; z: number } {
  const cos = Math.cos(slot.rotation);
  const sin = Math.sin(slot.rotation);
  return { x: slot.x + local.x * cos + local.z * sin, z: slot.z - local.x * sin + local.z * cos };
}

/** 과자 탑이 서는 마을 좌표 */
export function towerSpot(slot: { x: number; z: number; rotation: number }): { x: number; z: number } {
  return houseLocalToWorld(slot, GUEST_TOWER.local);
}
