// LINE 앱 안(LIFF)에서 LINE 로그인을 시작하는 주소입니다. 주소: /auth/line/liff  (12.6)
// X 안에서 「LINEではじめる」를 누르면 LIFF 주소로 LINE 앱이 열리고, 첫 화면을 거쳐 이 주소로 옵니다 (lib/auth/liff.ts).
//
// 하는 일
//  1) /auth/line/start 와 똑같이 위조 방지 값을 쿠키에 맡기고 LINE 로그인 화면으로 보냅니다.
//     LINE 앱 안이라서 아이디·비밀번호 없이 로그인됩니다.
//  2) "LINE 앱 안에서 계속 쓰기" 표시 쿠키를 둡니다. 로그인 상태가 LINE 안의 브라우저에 생기므로,
//     InAppEscape가 Safari로 넘기면 로그인이 풀려 버리기 때문입니다.

import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/auth/finish";
import { STAY_IN_LINE_COOKIE } from "@/lib/auth/liff";
import { prepareLineLogin, setLineStateCookie } from "@/lib/auth/lineStart";
import { loginUrl, safeInviteCode, safeNextPath } from "@/lib/auth/next";

/** 표시 쿠키를 두는 기간(초): 30일. 크리스마스가 지날 때까지 LINE 안에서 다시 열어도 Safari로 넘기지 않습니다 */
const STAY_MAX_AGE = 60 * 60 * 24 * 30;

export async function GET(request: NextRequest) {
  const prepared = prepareLineLogin(request);
  if (!prepared) {
    const params = request.nextUrl.searchParams;
    return redirectTo(
      request,
      loginUrl({ next: safeNextPath(params.get("next")), invite: safeInviteCode(params.get("invite")), error: "config" }),
    );
  }
  const response = setLineStateCookie(NextResponse.redirect(prepared.url), prepared);
  // httpOnly 아님: 화면의 InAppEscape가 읽어야 합니다. 비밀 값이 아니라 "1" 표시뿐입니다
  response.cookies.set(STAY_IN_LINE_COOKIE, "1", {
    path: "/",
    sameSite: "lax",
    secure: prepared.secure,
    maxAge: STAY_MAX_AGE,
  });
  return response;
}
