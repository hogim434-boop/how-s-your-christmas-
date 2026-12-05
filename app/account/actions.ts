"use server";

// 메뉴의 "계정 삭제"가 부르는 서버 동작입니다. (12.5 사용자 요청)
// 💡 "use server": 브라우저에서 불러도 실제로는 서버에서 돌아갑니다 (Server Action).
//    계정 지우기에는 비밀 키가 필요해서 반드시 서버에서 해야 합니다.
//
// 순서
//  1. 로그인 정보로 "누가 지우려는지" 확인 (브라우저가 보낸 값은 믿지 않습니다)
//  2. 내가 만든 마을 정리: 다른 주민에게 넘기거나, 혼자뿐이면 마을 삭제 (34 마이그레이션)
//  3. 계정 삭제 → 주민·편지·질문지 답·카카오 토큰 등은 데이터베이스가 cascade로 함께 지움
//  4. 이 브라우저의 로그인 쿠키 지우기

import { getCurrentUserId } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type DeleteAccountResult = { ok: true } | { ok: false; reason: "notSignedIn" | "failed" };

export async function deleteAccountAction(): Promise<DeleteAccountResult> {
  const userId = await getCurrentUserId().catch(() => null);
  if (!userId) return { ok: false, reason: "notSignedIn" };

  const admin = createAdminClient();

  const { error: prepareError } = await admin.rpc("prepare_account_deletion", { p_user: userId });
  if (prepareError) {
    console.error("[deleteAccount] 마을 정리 실패", prepareError);
    return { ok: false, reason: "failed" };
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error("[deleteAccount] 계정 삭제 실패", deleteError);
    return { ok: false, reason: "failed" };
  }

  // 계정은 이미 지워졌으므로, 쿠키 지우기가 실패해도 성공으로 봅니다
  // (scope: "local" → 서버에 묻지 않고 이 브라우저의 로그인 쿠키만 지웁니다)
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});

  return { ok: true };
}
