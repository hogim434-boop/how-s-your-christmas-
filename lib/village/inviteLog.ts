// 초대 창의 버튼을 누른 기록을 남깁니다. (12.5, 마이그레이션 30)
// 대시보드 private.signup_log 의 「초대보낸횟수」「초대보낸방법」「마지막초대」 칸이 이 기록으로 채워집니다.
//
// 💡 브라우저에서 불러도 안전한 이유: 데이터베이스 함수가 "이 마을 주민인지"를 스스로 확인합니다.
// ⚠️ "버튼을 눌렀다"까지만 알 수 있습니다. 메신저에서 실제로 보냈는지는 웹사이트가 알 수 없습니다.

import { createClient } from "@/lib/supabase/client";
import { readStorage, writeStorage } from "@/lib/storage";

/** 어느 버튼인지: 카카오톡 · LINE · 인스타 DM · 링크 복사 · 다른 앱(휴대폰 공유 창) */
export type InviteShareKind = "kakao" | "line" | "instagram" | "copy" | "more";

/** 초대 버튼 기록. 실패해도 화면 흐름은 막지 않습니다 (기다리지 않고 던져 둠) */
export function recordInviteShare(villageId: string, kind: InviteShareKind): void {
  void createClient()
    .rpc("record_invite_share", { p_village: villageId, p_kind: kind })
    .then(
      () => {},
      () => {},
    );
}

// ── 초대 흐름의 단계 기록 (12.5, 마이그레이션 31) ──
// 대시보드 private.invite_funnel(마을별) · private.invite_funnel_daily(날짜별) 에서 봅니다.

/**
 * 마을 안에서 초대까지 가는 단계
 *  - capacity_open: 처음 「초대」를 눌러 정원 창이 열림
 *  - capacity_next: 정원 창에서 「친구 초대하기」를 누름
 *  - capacity_save: 정원 창에서 저장을 누름 (창이 닫힘)
 *  - capacity_close: 정원 창을 그냥 닫음
 *  - invite_open: 초대 창이 열림
 *  - howto_invite: 이용 방법 마지막 단계에서 「친구 초대하기」를 누름 (12.5, 마이그레이션 32)
 *  - howto_later: 이용 방법 마지막 단계에서 「나중에」를 누름
 *  - newvillage_shown·click·later: 초대받은 사람의 첫 편지 뒤 「다른 친구와도 마을 만들기」 카드 (12.8, 마이그레이션 38)
 */
export type InviteStep =
  | "capacity_open"
  | "capacity_next"
  | "capacity_save"
  | "capacity_close"
  | "invite_open"
  | "howto_invite"
  | "howto_later"
  | "newvillage_shown"
  | "newvillage_click"
  | "newvillage_later";

/** 마을 안 단계 기록. 실패해도 화면 흐름은 막지 않습니다 */
export function recordInviteStep(villageId: string, step: InviteStep): void {
  void createClient()
    .rpc("record_invite_step", { p_village: villageId, p_step: step })
    .then(
      () => {},
      () => {},
    );
}

// 이 브라우저를 구분하는 무작위 글자를 저장해 두는 이름 (사람 정보는 담지 않습니다)
const VISITOR_KEY = "hyc-visitor";

/**
 * 이 브라우저의 무작위 표. 처음이면 새로 만들어 저장합니다 (저장이 막혀 있으면 이번만 쓰는 값)
 * 💡 스토리 편지 페이지 열림 기록(lib/guest/store.ts)도 같은 표를 씁니다
 */
export function visitorKey(): string {
  const saved = readStorage(VISITOR_KEY);
  if (saved) return saved;
  const fresh = crypto.randomUUID();
  writeStorage(VISITOR_KEY, fresh);
  return fresh;
}

/** 초대 링크 입구 화면을 봤다는 기록 (로그인 전에도 됩니다). 실패해도 화면은 그대로 */
export function recordInviteLanding(code: string): void {
  void createClient()
    .rpc("record_invite_landing", { p_code: code, p_visitor: visitorKey() })
    .then(
      () => {},
      () => {},
    );
}

/** 초대받은 사람의 로그인 전 단계 (12.8, 마이그레이션 39) */
export type InviteGuestStep = "guest_dress_done" | "guest_login_tap";

/**
 * 초대받은 사람의 로그인 전 단계 기록. 실패해도 화면은 그대로
 *  - guest_dress_done: 옷 입히기에서 확인을 누름
 *  - guest_login_tap: 로그인 버튼을 누름
 * 💡 로그인 버튼을 누르면 곧바로 LINE·Google로 넘어가서 보통 통신은 끊기기 쉽습니다.
 *    그래서 처음 온 사람 기록과 같은 통로(app/api/start-log, sendBeacon)로 보냅니다.
 */
export function recordInviteGuestStep(code: string, step: InviteGuestStep): void {
  try {
    const body = JSON.stringify({ step, invite: code, visitor: visitorKey() });
    const endpoint = "/api/start-log";
    const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon(endpoint, new Blob([body], { type: "application/json" }));
    if (!sent) void fetch(endpoint, { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch {
    // 기록 실패가 사이트 사용을 막으면 안 되므로 무시합니다
  }
}
