"use server";

// 문의하기 화면(/contact)의 "보내기" 버튼이 부르는 서버 동작입니다. (12.4)
// 💡 "use server": 브라우저에서 불러도 실제로는 서버에서 돌아갑니다 (Server Action).
//    그래서 비밀 키와 요청 머리글(IP·브라우저 정보)을 브라우저에 보여 주지 않고 쓸 수 있습니다.

import { headers } from "next/headers";
import { getCurrentUserId } from "@/lib/auth/session";
import { submitContact, type SubmitContactResult } from "@/lib/contact/send";
import { clientIpFrom, hashGuestClient } from "@/lib/clientHash";
import { isChinese, parseLocale } from "@/i18n/messages";

export async function submitContactAction(input: {
  category: string;
  message: string;
  replyEmail: string;
  locale: string;
}): Promise<SubmitContactResult> {
  const h = await headers();
  // 같은 사람 알아보기: IP+브라우저 정보를 되돌릴 수 없는 값으로 (스토리 편지와 같은 방법)
  const clientHash = hashGuestClient(clientIpFrom(h), h.get("user-agent") ?? "");
  // 누가 보냈는지는 브라우저가 보낸 값이 아니라 서버의 로그인 정보로만 정합니다 (로그인 안 했으면 null)
  const userId = await getCurrentUserId().catch(() => null);
  const locale = parseLocale(input.locale) ?? "ja";
  return submitContact({
    category: String(input.category),
    message: String(input.message),
    replyEmail: String(input.replyEmail ?? ""),
    // 데이터베이스는 중국어를 "zh" 하나로만 받습니다(마이그레이션 43). 번체도 zh로 저장합니다 (12.14)
    locale: isChinese(locale) ? "zh" : locale,
    userId,
    clientHash,
  });
}
