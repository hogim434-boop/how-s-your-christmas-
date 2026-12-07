// 로그인 전 "마을 만들기" 흐름의 단계 기록을 보냅니다. (12.7)
// 받는 곳: app/api/start-log → 데이터베이스 start_funnel_events (마이그레이션 36)
//
// 💡 실패해도 화면 흐름은 막지 않습니다 (기다리지 않고 던져 둠).
// 💡 sendBeacon: 페이지를 떠나는 순간(로그인 버튼으로 LINE·구글에 넘어갈 때)에도 끝까지 보내 주는 전송입니다.

import { visitorKey } from "@/lib/village/inviteLog";
import type { StartStep } from "./funnelSteps";

const ENDPOINT = "/api/start-log";

/**
 * 단계 하나를 기록합니다.
 * - detail: 어떤 것을 골랐는지 (friends·couple, line·kakao·google 등). 없으면 생략
 * - visitor: 기록할 브라우저 표. 보통은 이 브라우저의 표, 로그인 뒤에는 로그인 전 브라우저가 주소에 실어 보낸 표
 */
export function recordStartStep(step: StartStep, detail?: string, visitor: string = visitorKey()): void {
  try {
    const body = JSON.stringify({ step, detail, visitor });
    // sendBeacon이 없거나 거절하면 보통 전송으로 (keepalive: 페이지를 떠나도 끝까지 보내기)
    const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "application/json" }));
    if (!sent) void fetch(ENDPOINT, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch {
    // 기록 실패가 사이트 사용을 막으면 안 되므로 무시합니다
  }
}
