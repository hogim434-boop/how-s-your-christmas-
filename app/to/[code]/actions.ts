"use server";

// 공개 편지 쓰기 화면(/to/코드)의 "보내기" 버튼이 부르는 서버 동작입니다. (안 B, 12.3)
// 💡 "use server": 이 파일의 함수는 브라우저에서 불러도 실제로는 서버에서 돌아갑니다 (Server Action).
//    그래서 비밀 키와 요청 머리글(IP·브라우저 정보)을 브라우저에 보여 주지 않고 쓸 수 있습니다.

import { headers } from "next/headers";
import { clientIpFrom, hashGuestClient } from "@/lib/clientHash";
import { sendGuestLetter, type SendGuestLetterResult } from "@/lib/guest/send";

export async function sendGuestLetterAction(input: {
  code: string;
  senderName: string;
  content: string;
  paper: string;
}): Promise<SendGuestLetterResult> {
  const h = await headers();
  const clientHash = hashGuestClient(clientIpFrom(h), h.get("user-agent") ?? "");
  // 브라우저가 보낸 값은 믿지 않으므로, 필요한 칸만 글자로 다시 꺼내 넘깁니다 (검사는 sendGuestLetter가 함)
  return sendGuestLetter({
    code: String(input.code),
    senderName: String(input.senderName),
    content: String(input.content),
    paper: String(input.paper),
    clientHash,
  });
}
