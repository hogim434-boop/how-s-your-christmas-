// 로그인 전 "마을 만들기" 흐름의 단계 이름입니다. (12.7, 마이그레이션 36과 같은 목록)
// 브라우저(lib/start/funnelLog.ts)와 서버(app/api/start-log)가 함께 씁니다.

export const START_STEPS = [
  /** 첫 화면 HTML이 도착함 (12.8, 마이그레이션 37). 화면 준비 전에 떠난 사람도 셉니다 (components/auth/ArrivalBeacon.tsx) */
  "page_arrive",
  /** 첫 화면(초대 링크가 아닌 /)을 봄 */
  "landing_view",
  /** 「村を作る」를 누름 */
  "start_tap",
  /** 첫 화면의 작은 「ログイン」을 누름 (이미 가입한 사람용) */
  "login_open",
  /** 友達と / 恋人と 를 고름 */
  "kind_pick",
  /** 옷 입히기에서 확인을 누름 */
  "dress_done",
  /** 로그인 버튼을 누름 */
  "login_tap",
  /** 로그인 뒤 마을이 자동으로 만들어짐 */
  "village_made",
] as const;

export type StartStep = (typeof START_STEPS)[number];

export function isStartStep(value: unknown): value is StartStep {
  return typeof value === "string" && (START_STEPS as readonly string[]).includes(value);
}
