// LINE 앱 안(LIFF)에서 LINE 로그인을 시작하는 주소입니다. 주소: /auth/line/liff  (12.6)
// X 안에서 「LINEではじめる」를 누르면 LIFF 주소로 LINE 앱이 열리고, 첫 화면을 거쳐 이 주소로 옵니다 (lib/auth/liff.ts).
//
// 하는 일
//  1) /auth/line/start 와 똑같이 위조 방지 값을 쿠키에 맡기고 LINE 로그인 화면으로 보냅니다.
//     LINE 앱 안이라서 아이디·비밀번호 없이 로그인됩니다.
//  2) "LIFF로 로그인을 시작했다" 표시 쿠키(10분)를 둡니다. 로그인 상태가 LINE 안의 브라우저에 생기므로,
//     InAppEscape가 이 LIFF 화면을 Safari로 넘기면 로그인이 풀려 버리기 때문입니다 (자세한 방식은 lib/auth/liff.ts).

import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/auth/finish";
import { LIFF_LOGIN_COOKIE, LIFF_LOGIN_COOKIE_MAX_AGE } from "@/lib/auth/liff";
import { prepareLineLogin, setLineStateCookie } from "@/lib/auth/lineStart";
import { loginUrl, safeInviteCode, safeNextPath } from "@/lib/auth/next";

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
  // httpOnly 아님: 화면의 InAppEscape가 읽고 지워야 합니다. 비밀 값이 아니라 "1" 표시뿐입니다
  response.cookies.set(LIFF_LOGIN_COOKIE, "1", {
    path: "/",
    sameSite: "lax",
    secure: prepared.secure,
    maxAge: LIFF_LOGIN_COOKIE_MAX_AGE,
  });
  return response;
}
