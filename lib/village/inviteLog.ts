// 초대 창의 버튼을 누른 기록을 남깁니다. (12.5, 마이그레이션 30)
// 대시보드 private.signup_log 의 「초대보낸횟수」「초대보낸방법」「마지막초대」 칸이 이 기록으로 채워집니다.
//
// 💡 브라우저에서 불러도 안전한 이유: 데이터베이스 함수가 "이 마을 주민인지"를 스스로 확인합니다.
// ⚠️ "버튼을 눌렀다"까지만 알 수 있습니다. 메신저에서 실제로 보냈는지는 웹사이트가 알 수 없습니다.

import { createClient } from "@/lib/supabase/client";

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
