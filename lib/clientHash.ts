// 🔒 "같은 사람"을 알아보는 값(해시)을 만드는 도우미입니다. 로그인하지 않은 사람의 연속 작성을 막을 때 씁니다.
//    쓰는 곳: 스토리 편지(lib/guest/send.ts), 문의하기(app/contact/actions.ts)
//
// 💡 HMAC: 서버만 아는 비밀값을 섞어 바꾸므로, 저장된 값을 봐도 원래 IP를 되돌려 알아낼 수 없습니다.
//    비밀값은 새로 만들지 않고 이미 서버에만 있는 Supabase 비밀 키를 씁니다.
// ⚠️ 이 파일을 "use client" 파일에서 가져오면 안 됩니다 (server-only).

import "server-only";
import { createHmac } from "node:crypto";

/** IP + 브라우저 정보 → 되돌릴 수 없는 값 (원래 IP는 어디에도 저장하지 않습니다) */
export function hashGuestClient(ip: string, userAgent: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "";
  return createHmac("sha256", secret).update(`${ip}|${userAgent}`).digest("hex");
}

/** 요청 머리글에서 보낸 사람의 IP를 꺼냅니다 (Vercel은 x-forwarded-for 맨 앞이 실제 IP) */
export function clientIpFrom(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
