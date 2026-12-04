// 🔒 마을 밖 사람이 스토리 링크로 편지를 보내는 서버 동작입니다. (안 B, 12.3)
//
// 💡 왜 비밀 키(createAdminClient)를 쓰나요?
//    편지를 쓰는 사람은 로그인하지 않았습니다. 브라우저에 쓰기 권한을 열어 두면 누구나 직접 마구 넣을 수 있으므로,
//    guest_letters 표는 브라우저 쪽 역할에 아무 권한도 주지 않았고(마이그레이션 21),
//    서버만 비밀 키로 send_guest_letter 함수를 불러 저장합니다. 그 함수가 링크 확인·마감·연속 작성 제한을 한 번에 검사합니다.
//
// 💡 연속 작성 제한: 같은 사람이 같은 링크에 10분 동안 3통, 모든 링크 합쳐 하루 20통까지.
//    "같은 사람"은 IP 주소+브라우저 정보로 알아보는데, 원래 값은 저장하지 않고 알아볼 수 없게 바꾼 값(해시)만 저장합니다.
// ⚠️ 이 파일을 "use client" 파일에서 가져오면 안 됩니다 (server-only).

import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkGuestLetter, parseGuestLetterError, type GuestLetterError, type GuestLetterInput } from "./rules";
import { clampGuestLevel } from "./levels";

export type SendGuestLetterResult = { ok: true; level: number } | { ok: false; error: GuestLetterError };

/**
 * 보낸 사람을 알아보는 값(해시)을 만듭니다.
 * 💡 HMAC: 서버만 아는 비밀값을 섞어 바꾸므로, 저장된 값을 봐도 원래 IP를 되돌려 알아낼 수 없습니다.
 *    비밀값은 새로 만들지 않고 이미 서버에만 있는 Supabase 비밀 키를 씁니다.
 */
export function hashGuestClient(ip: string, userAgent: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "";
  return createHmac("sha256", secret).update(`${ip}|${userAgent}`).digest("hex");
}

/** 요청 머리글에서 보낸 사람의 IP를 꺼냅니다 (Vercel은 x-forwarded-for 맨 앞이 실제 IP) */
export function clientIpFrom(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

export async function sendGuestLetter(input: GuestLetterInput & { clientHash: string }): Promise<SendGuestLetterResult> {
  const checked = checkGuestLetter(input);
  if (!checked.ok) return checked;

  try {
    const { data, error } = await createAdminClient().rpc("send_guest_letter", {
      p_code: input.code,
      p_sender_name: checked.senderName,
      p_content: input.content,
      p_paper: checked.paper,
      p_client_hash: input.clientHash,
    });
    if (error) return { ok: false, error: parseGuestLetterError(error) };
    return { ok: true, level: clampGuestLevel(data) };
  } catch {
    return { ok: false, error: "failed" };
  }
}
