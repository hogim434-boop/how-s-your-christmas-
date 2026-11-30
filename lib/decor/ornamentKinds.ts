// 주민이 직접 다는 트리 장식의 종류 6가지와, 단계마다 고를 수 있는 무늬의 개수입니다. (11.30, Task 027)
// 화면(3D 모양)과 데이터 확인 코드가 함께 쓰려고, 3D 라이브러리를 모르는 이 파일에 따로 둡니다.
//
// ⚠️ 데이터베이스 쪽 짝: supabase/migrations 의 10 파일 ornaments 표의 kind 값과 pick2·pick3·pick4 범위. 바꿀 때 함께 고칩니다.

/** 색은 주민이 고르므로 빨간 방울·초록 방울을 나누지 않고 "방울" 하나입니다 */
export const ORNAMENT_KINDS = ["bauble", "yellow_bell", "stocking", "candy_cane", "snowflake", "cookie"] as const;
export type OrnamentKind = (typeof ORNAMENT_KINDS)[number];

export function isOrnamentKind(value: unknown): value is OrnamentKind {
  return typeof value === "string" && (ORNAMENT_KINDS as readonly string[]).includes(value);
}

/** 종류마다 2·3·4단계에서 고를 수 있는 무늬의 개수. 쿠키의 3단계(옷)만 세 가지입니다 */
export const PICK_COUNTS: Record<OrnamentKind, readonly [number, number, number]> = {
  bauble: [2, 2, 2],
  yellow_bell: [2, 2, 2],
  stocking: [2, 2, 2],
  candy_cane: [2, 2, 2],
  snowflake: [2, 2, 2],
  cookie: [2, 3, 2],
};
