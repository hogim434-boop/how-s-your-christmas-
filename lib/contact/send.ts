// 🔒 문의하기 폼의 내용을 저장하는 서버 동작입니다. (12.4)
//
// 💡 왜 비밀 키(createAdminClient)를 쓰나요?
//    로그인하지 않은 사람도 문의할 수 있어야 하는데, 브라우저에 쓰기 권한을 열면 누구나 직접 마구 넣을 수 있습니다.
//    그래서 contact_messages 표는 브라우저 쪽에 권한을 주지 않고(마이그레이션 25),
//    서버만 비밀 키로 submit_contact_message 함수를 불러 저장합니다. 그 함수가 검사와 연속 제한(1시간 3건·하루 10건)을 합니다.
// ⚠️ 이 파일을 "use client" 파일에서 가져오면 안 됩니다 (server-only).

import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Locale } from "@/i18n/messages";
import { checkContact, parseContactError, type ContactError, type ContactInput } from "./rules";

export type SubmitContactResult = { ok: true } | { ok: false; error: ContactError };

export async function submitContact(
  input: ContactInput & { userId: string | null; locale: Locale; clientHash: string },
): Promise<SubmitContactResult> {
  const checked = checkContact(input);
  if (!checked.ok) return checked;

  try {
    const { error } = await createAdminClient().rpc("submit_contact_message", {
      p_category: checked.category,
      p_message: checked.message,
      p_reply_email: checked.replyEmail,
      p_user_id: input.userId,
      p_locale: input.locale,
      p_client_hash: input.clientHash,
    });
    if (error) return { ok: false, error: parseContactError(error) };
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}
