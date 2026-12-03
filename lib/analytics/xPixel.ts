// X(트위터) 광고 픽셀에 "전환"(광고를 보고 온 사람이 한 중요한 일)을 알리는 함수입니다.
//
// 💡 픽셀이란? 우리 사이트에 붙인 작은 코드로, 광고를 보고 들어온 사람이 무엇을 했는지 X에 알려 줍니다.
//    기본 코드(components/analytics/XPixel.tsx)는 "방문"만 알립니다.
//    여기서는 "마을을 만들었다" 같은 특별한 일을 따로 알립니다.
//
// 💡 이벤트 번호는 X 광고 관리자 → Events manager → Add event 로 만들면 받습니다 (모양: tw-rllcx-abcde).
//    .env와 Vercel 환경 변수에 넣어 두면 그때부터 기록됩니다. 비어 있으면 아무 일도 하지 않습니다.

declare global {
  interface Window {
    /** X 픽셀 기본 코드가 만들어 두는 함수 */
    twq?: (...args: unknown[]) => void;
  }
}

/** X 광고 관리자에서 만든 이벤트 번호들 */
const EVENT_IDS = {
  /** 마을 만들기 완료 */
  villageCreated: process.env.NEXT_PUBLIC_X_EVENT_VILLAGE_CREATED,
} as const;

export type XConversion = keyof typeof EVENT_IDS;

/** 전환 하나를 X에 알립니다. 픽셀이 없거나(내 컴퓨터 등) 번호가 비어 있으면 조용히 넘어갑니다 */
export function trackXConversion(name: XConversion): void {
  const id = EVENT_IDS[name];
  if (!id || typeof window === "undefined" || !window.twq) return;
  try {
    window.twq("event", id, {});
  } catch {
    // 광고 기록 실패가 사이트 사용을 막으면 안 되므로 무시합니다
  }
}
